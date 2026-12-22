import { mineralScale } from './minerals'
import { masonry } from './masonry'
// The ground plane is XZ in metres. +Z faces the western atrium, +X the south aisle.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Mesh,
  Vector3,
  Matrix4,
  Frustum,
  Sphere,
  InstancedMesh,
} from 'three/webgpu'

export const PI = Math.PI,
  TAU = PI * 2
export const { sin, cos, sqrt, abs, max, min, hypot } = Math
let seed = 23051
export const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const range = (min, max) => min + (max - min) * rand()
export const choose = (a) => a[Math.floor(rand() * a.length)]
export const obstacles = []
export const galleryObstacles = []
const buckets = new Map()
const ornaments = new Map()
let distantCarving = false
const colors = new Map()
let X = 0,
  Y = 0,
  Z = 0,
  C = 1,
  S = 0,
  zone = 'central'
export function region(name) {
  zone = name
}
export function place(x, y, z, angle, build) {
  const old = [X, Y, Z, C, S]
  ;[X, Y, Z, C, S] = [
    X + x * C + z * S,
    Y + y,
    Z + z * C - x * S,
    C * cos(angle) - S * sin(angle),
    S * cos(angle) + C * sin(angle),
  ]
  build()
  ;[X, Y, Z, C, S] = old
}
export function world(x, y, z) {
  return [X + x * C + z * S, Y + y, Z + z * C - x * S]
}
export function block(x, z, w, d, list = obstacles) {
  const [cx, , cz] = world(x, 0, z)
  list.push({ x: cx, z: cz, a: w / 2, b: d / 2, c: C, s: S })
}
export function circle(x, z, r, list = obstacles) {
  const [cx, , cz] = world(x, 0, z)
  list.push({ x: cx, z: cz, r })
}

// Repeat a carving at its actual scale and orientation. Reuse the vertex
// data, keeping the simpler supporting stone in the static shadow bake.
export function ornament(name, x, y, z, scale, build) {
  const [a, b, c] = world(x, y, z)
  const transform = new Matrix4().makeRotationY(Math.atan2(S, C))
  transform.scale(new Vector3(scale, scale, scale)).setPosition(a, b, c)
  const bounds = new Sphere(new Vector3(a, b - scale, c), 2.44 * scale)
  for (const distant of [false, true]) {
    const key = distant ? name + 'Distant' : name
    if (!ornaments.has(key)) {
      const saved = [X, Y, Z, C, S, zone]
      ;[X, Y, Z, C, S, zone] = [0, 0, 0, 1, 0, key]
      distantCarving = distant
      build()
      distantCarving = false
      ;[X, Y, Z, C, S, zone] = saved
      ornaments.set(key, { placements: [], meshes: [], distant })
    }
    ornaments.get(key).placements.push({ transform, bounds })
  }
}

const frustum = new Frustum(),
  projection = new Matrix4()
export function visibleOrnaments(camera) {
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    camera.coordinateSystem,
    camera.reversedDepth,
  )
  for (const { placements, meshes, distant } of ornaments.values()) {
    let count = 0
    for (const { transform, bounds } of placements) {
      const small = bounds.center.distanceToSquared(camera.position) > (bounds.radius * 20) ** 2
      if (small !== distant || !frustum.intersectsSphere(bounds)) continue
      for (const mesh of meshes) mesh.setMatrixAt(count, transform)
      count++
    }
    for (const mesh of meshes) {
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
export function shade(m, factor) {
  return [m[0], m[1], (m[2] ?? 1) * factor]
}
function batch(m) {
  const key = zone + ':' + m[0]
  let b = buckets.get(key)
  if (!b) {
    b = { tag: zone, name: m[0], p: [], t: [], i: [], col: [] }
    if (mineralScale[b.name]) b.period = []
    buckets.set(key, b)
  }
  if (!colors.has(m[1])) colors.set(m[1], new Color(m[1]))
  const rgb = colors.get(m[1]),
    f = m[2] ?? 1
  b.r = rgb.r * f
  b.g = rgb.g * f
  b.b = rgb.b * f
  return b
}
function point(b, x, y, z, u, v, l = 1, period = 256) {
  b.p.push(X + x * C + z * S, Y + y, Z + z * C - x * S)
  b.col.push(b.r * l, b.g * l, b.b * l)
  if (b.period) b.period.push(period)
  b.t.push(u, v)
}
const cutMaterials = new Set([...Object.keys(mineralScale), 'marmara', 'stone', 'lime', 'granite', 'breccia'])
function grainOffset(name, x, y, z) {
  if (!cutMaterials.has(name)) return [0, 0]
  const [i, j, k] = world(x, y, z)
  return [43 * sin(5.672 * i + 1.357 * j + 2.19 * k), 47 * cos(1.87 * i + 2.472 * j - 1.39 * k)]
}
function isBrick(name) {
  return name === 'brick' || name === 'rampBrick'
}
function quad(b, a, c, d, e, w, h) {
  const i = b.p.length / 3
  // Each cut block gets new grain. Laid masonry shares its courses across
  // separate boxes, window jambs, piers and infill at the same elevation.
  let [u, v] = grainOffset(b.name, ...a)
  if (b.name === 'tiles') {
    const [x, y, z] = world(...a)
    u = x + y * 0.63
    v = -z + y * 1.23
  }
  if (isBrick(b.name) && w > 0) {
    const [x, y, z] = world(...a)
    const [toX, , toZ] = world(...c)
    u = (x * (toX - x) + z * (toZ - z)) / w
    v = a[1] === e[1] ? -z : y
  }
  point(b, ...a, u, v)
  point(b, ...c, u + w, v)
  point(b, ...d, u + w, v + h)
  point(b, ...e, u, v + h)
  b.i.push(i, i + 1, i + 2, i, i + 2, i + 3)
}
// Cut stones, with planar UVs that can be shared across adjacent triangles.
export function triangle(m, a, c, d) {
  const b = batch(m)
  const i = b.p.length / 3
  point(b, ...a)
  point(b, ...c)
  point(b, ...d)
  b.i.push(i, i + 1, i + 2)
}
// fn returns [x,y,z] or [x,y,z,u,v,local brightness]
export function patch(m, nx, ny, fn) {
  // At a distance keep the scrolls and all leaf tips, with fewer vertices
  // along each curve. Never collapse a ridge into a single flat quad.
  if (distantCarving) {
    nx = Math.max(nx > 1 ? 2 : 1, Math.round(nx * 0.47))
    ny = Math.max(ny > 1 ? 2 : 1, Math.round(ny * 0.44))
  }
  const b = batch(m)
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / ny,
        k = b.p.length / 3,
        next = k + nx + 1
      const p = fn(u, v)
      point(b, p[0], p[1], p[2], p[3] ?? u, p[4] ?? v, p[5], p[6])
      if (i < nx && j < ny) b.i.push(k, k + 1, next + 1, k, next + 1, next)
    }
}
export function box(m, x, y, z, w, h, d, solid = false) {
  if (solid) block(x, z, w, d)
  const b = batch(m)
  const l = x - w / 2,
    r = x + w / 2,
    f = z + d / 2,
    t = z - d / 2,
    k = y - h / 2,
    p = y + h / 2
  quad(b, [l, k, f], [r, k, f], [r, p, f], [l, p, f], w, h)
  quad(b, [r, k, t], [l, k, t], [l, p, t], [r, p, t], w, h)
  quad(b, [l, k, t], [l, k, f], [l, p, f], [l, p, t], d, h)
  quad(b, [r, k, f], [r, k, t], [r, p, t], [r, p, f], d, h)
  quad(b, [l, p, f], [r, p, f], [r, p, t], [l, p, t], w, d)
  quad(b, [l, k, t], [r, k, t], [r, k, f], [l, k, f], w, d)
}
export function floor(m, x, y, z, w, d) {
  quad(
    batch(m),
    [x - w / 2, y, z + d / 2],
    [x + w / 2, y, z + d / 2],
    [x + w / 2, y, z - d / 2],
    [x - w / 2, y, z - d / 2],
    w,
    d,
  )
}
export function wall(m, x, y, z, w, h) {
  quad(batch(m), [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], w, h)
}
export function lathe(m, x, y, z, path, n = 20, start = 0, sweep = TAU) {
  const b = batch(m)
  const [ox, oy] = grainOffset(b.name, x, y, z)
  const laid = isBrick(b.name)
  let len = 0
  for (let j = 0; j < path.length - 1; j++) {
    const [r, h] = path[j],
      [R, H] = path[j + 1],
      next = len + hypot(R - r, H - h)
    for (let i = 0; i <= n; i++) {
      const a = start + (sweep * i) / n,
        u = (sweep * (r + R) * i) / (n * 2),
        s = sin(a),
        c = cos(a),
        k = b.p.length / 3
      const wall = laid && h !== H
      point(b, x + r * s, y + h, z + r * c, ox + u, wall ? Y + y + h : oy + len)
      point(b, x + R * s, y + H, z + R * c, ox + u, wall ? Y + y + H : oy + next)
      if (i < n) b.i.push(k, k + 2, k + 3, k, k + 3, k + 1)
    }
    len = next
  }
}
export function cyl(m, x, y, z, r, h, n = 20, R = r) {
  lathe(
    m,
    x,
    y,
    z,
    [
      [0, 0],
      [r, 0],
      [R, h],
      [0, h],
    ],
    n,
  )
}
export function ring(m, x, y, z, r, w, h, n = 36, start = 0, sweep = TAU) {
  lathe(
    m,
    x,
    y,
    z,
    [
      [r - w, 0],
      [r, 0],
      [r, h],
      [r - w, h],
      [r - w, 0],
    ],
    n,
    start,
    sweep,
  )
}
export function oval(m, x, y, z, w, h, d, n = 12) {
  patch(m, n, Math.ceil(n * 0.55), (u, v) => {
    const a = u * TAU,
      b = v * PI - PI / 2
    return [x + w * cos(b) * sin(a), y + h * sin(b), z + d * cos(b) * cos(a), u * w * TAU, v * h * PI]
  })
}
export function beam(m, a, b, r, s = r, n = 8) {
  const p = new Vector3(...a),
    q = new Vector3(...b),
    dir = q.clone().sub(p).normalize()
  const u = dir
    .clone()
    .cross(Math.abs(dir.y) > 0.98 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
    .normalize()
  const v = dir.clone().cross(u)
  const length = p.distanceTo(q)
  patch(m, n, 1, (i, j) => {
    const radius = j ? s : r
    const t = (j ? q : p)
      .clone()
      .addScaledVector(u, radius * cos(i * TAU))
      .addScaledVector(v, radius * sin(i * TAU))
    return [t.x, t.y, t.z, r * TAU * i, j * length]
  })
}
// Vault strip along Z axis.
export function vault(m, x, y, z, r, h, d, n = 24, start = 0, sweep = PI, courseRadius = r, lengthScale = 1) {
  const [ox, oy] = grainOffset(m[0], x, y, z)
  const laid = isBrick(m[0])
  patch(m, n, 1, (u, v) => {
    const a = start + u * sweep
    return [
      x + r * cos(a),
      y + h * sin(a),
      z + (v - 0.5) * d,
      laid ? v * d * lengthScale : ox + u * sweep * r,
      laid ? a * courseRadius : oy + v * d,
    ]
  })
}
// Voussoir, arch moulding or circular frame facing west
export function arch(m, x, y, z, r, w, d, n = 20, a0 = 0, sweep = PI, brickLength = masonry.face) {
  const R = r + w
  const [ox, oy] = grainOffset(m[0], x, y, z)
  // Turn the shallow faces radially and keep the courses aligned between
  // the intrados, the visible ring of the arch and the outer curve.
  const laid = isBrick(m[0])
  const middle = r + w / 2
  const lengthScale = masonry.face / brickLength
  for (const sign of [-1, 1]) {
    patch(m, n, 1, (u, v) => {
      const a = a0 + u * sweep,
        t = r + w * v
      return [
        x + cos(a) * t,
        y + sin(a) * t,
        z + (sign * d) / 2,
        laid ? v * w * lengthScale : ox + u * sweep * r,
        laid ? a * middle : oy + v * w,
      ]
    })
  }
  vault(m, x, y, z, r, r, d, n, a0, sweep, middle, lengthScale)
  vault(m, x, y, z, R, R, d, n, a0, sweep, middle, lengthScale)
  if (sweep < TAU)
    for (const a of [a0, a0 + sweep])
      patch(m, 1, 1, (u, v) => [
        x + cos(a) * (r + w * u),
        y + sin(a) * (r + w * u),
        z + (v - 0.5) * d,
        u * w,
        v * d,
      ])
}
// Solid infill between a curved opening and the rectangular wall above.
export function spandrel(m, x, y, z, r, top, d, n = 20) {
  let [ox, oy] = grainOffset(m[0], x, y, z)
  if (isBrick(m[0])) {
    ox = X * C - Z * S + x - r
    oy = Y
  }
  for (const f of [-1, 1])
    patch(m, n, 1, (u, v) => {
      const l = r * cos(PI * u),
        h = y + r * sin(PI * u)
      return [x + l, h + (top - h) * v, z + (f * d) / 2, ox + l + r, oy + h + (top - h) * v]
    })
  vault(m, x, y, z, r, r, d, n)
}
export function disc(m, x, y, z, r, n = 36) {
  const [ox, oy] = grainOffset(m[0], x, y, z)
  patch(m, n, 1, (u, v) => [
    x + cos(u * TAU) * r * v,
    y + sin(u * TAU) * r * v,
    z,
    ox + 0.5 + (cos(u * TAU) * v) / 2,
    oy + 0.5 + (sin(u * TAU) * v) / 2,
  ])
}
export function flush(scene, materials) {
  let triangles = 0
  for (const b of buckets.values()) {
    const detail = ornaments.get(b.tag)
    if (detail && !scene.isScene && (detail.distant || !scene.addInstances)) continue
    if (!materials[b.name]) throw Error('Unknown material ' + b.name)
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(b.p, 3))
    g.setAttribute('uv', new Float32BufferAttribute(b.t, 2))
    g.setAttribute('color', new Float32BufferAttribute(b.col, 3))
    if (b.period) g.setAttribute('stonePeriod', new Float32BufferAttribute(b.period, 1))
    g.setIndex(b.i)
    if (detail && !scene.isScene) {
      // Offline surface tests can expand the carved relief at full detail
      // independently of the visitor's frustum and distance.
      scene.addInstances(b.tag + ':' + b.name, g, detail.placements)
      continue
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh = detail
      ? new InstancedMesh(g, materials[b.name], detail.placements.length)
      : new Mesh(g, materials[b.name])
    if (detail) {
      detail.meshes.push(mesh)
      mesh.frustumCulled = false
    }
    mesh.name = b.tag + ':' + b.name
    mesh.castShadow =
      !detail &&
      b.tag !== 'coast' &&
      !['stream', 'window', 'light', 'water', 'sea', 'mist', 'sky', 'glass'].includes(b.name)
    mesh.receiveShadow = true
    mesh.matrixAutoUpdate = false
    scene.add(mesh)
    triangles += b.i.length / 3
    b.p = b.t = b.col = b.i = b.period = null
  }
  buckets.clear()
  return triangles
}
