// The sea at y = 0 (Marmara, Bosphorus, Golden Horn) and still water indoors.
//
// Water is drawn after everything opaque, inside the same pass. Just before the first water surface the colour and depth
// drawn so far are copied, so the shader can look through the surface (refraction, absorption, the sea floor) and
// across it (screen-space reflections of shore, walls and hulls). It then writes the ordinary G-buffer.
// Waves come from waves.js. How rough the water is in each place follows from the open water upwind of it.
import * as THREE from 'three/webgpu'
import {
  Break, Discard, Fn, If, Loop, abs, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, dot, exp, float, floor, fract, int, ivec2,
  length, log2, max, min, mix, normalize, positionGeometry, positionWorld, pow, reflect, refract, screenCoordinate, sin, smoothstep, sqrt, texture, textureLoad,
  uniform, uniformArray, vec2, vec3, vec4,
} from 'three/tsl'
import { ambientOut, motion, noise, normalOut, restlessOut, shared, skyIrradiance, skyRadiance, sunShadow, u } from '../engine/shading.js'
import { noiseMap, velocityOut } from '../engine/archmat.js'
import { TILES, Waves } from './waves.js'
import { sink } from './horizon.js'

const ORDER = 20
const UP = vec3(0, 1, 0)

// ------------------------------------------------------------------ what lies behind and around the surface

/** Copies colour and depth out of the running pass, once per frame, right before the first water surface is drawn. */
class SceneCopy {
  constructor(scene) {
    this.color = new THREE.FramebufferTexture(4, 4)
    this.color.type = THREE.HalfFloatType
    this.color.minFilter = this.color.magFilter = THREE.LinearFilter
    this.depth = new THREE.DepthTexture(4, 4, THREE.FloatType)
    this.size = uniform(new THREE.Vector2(4, 4))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3))
    const m = new THREE.NodeMaterial()
    m.lights = m.fog = false
    m.transparent = true
    m.depthWrite = false
    m.blending = THREE.NoBlending
    m.positionNode = vec3(0, -1e6, 0)
    m.colorNode = Fn(() => {
      Discard()
      return vec4(0)
    })()
    const mesh = (this.mesh = new THREE.Mesh(g, m))
    mesh.name = 'copy for water'
    mesh.frustumCulled = false
    mesh.renderOrder = ORDER
    mesh.onBeforeRender = (renderer) => {
      const rt = renderer.getRenderTarget()
      if (!rt) return
      if (this.size.value.x !== rt.width || this.size.value.y !== rt.height) {
        this.size.value.set(rt.width, rt.height)
        for (const t of [this.color, this.depth]) {
          t.image.width = rt.width
          t.image.height = rt.height
          t.needsUpdate = true
        }
      }
      renderer.copyFramebufferToTexture(this.color)
      renderer.copyFramebufferToTexture(this.depth)
    }
    scene.add(mesh)
    this.colorNode = texture(this.color)
  }
  /** Distance along the view axis of whatever was drawn at uv. */
  w(uv) {
    const d = textureLoad(this.depth, ivec2(clamp(uv, 0, 0.99999).mul(this.size))).r
    return cameraProjectionMatrix.element(3).z.div(d.add(cameraProjectionMatrix.element(2).z))
  }
  rgb(uv) {
    return this.colorNode.sample(clamp(uv, 0.001, 0.999)).level(0).rgb
  }
}
const project = (p) => cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(p, 1)))
const toUv = (xy) => xy.mul(vec2(0.5, -0.5)).add(0.5)

/** Follows a reflected ray over the screen. Returns colour and how far it can be trusted. far 0…1: even steps and thick things. */
const trace = (copy, p, r, steps, jitter, reach, far = float(0)) => {
  const a = project(p).toVar(), axis = cameraViewMatrix.mul(vec4(r, 0)).z.negate()
  const len = axis.lessThan(0).select(min(reach, a.w.sub(0.12).mul(0.98).div(axis.negate().max(1e-4))), reach)
  const b = project(p.add(r.mul(len))).toVar()
  const from = a.xy.div(a.w).toVar(), delta = b.xy.div(b.w).sub(from).toVar()
  const k0 = float(1).div(a.w).toVar(), k1 = float(1).div(b.w).toVar()
  // Stop at the edge of the picture.
  const side = delta.sign().sub(from).div(delta.add(delta.sign().mul(1e-6)))
  const end = min(min(side.x, side.y), 1).max(0).toVar()
  const hit = vec4(0).toVar(), before = float(0).toVar(), found = float(-1).toVar()
  Loop({ start: 0, end: steps, name: 'step' }, ({ step }) => {
    const t = float(step).add(jitter.mul(0.9)).add(0.1).div(steps)
    const s = mix(pow(t, 1.8), t, far).mul(end).toVar() // short steps first: most reflections are near
    const ray = float(1).div(mix(k0, k1, s)).toVar(), prev = float(1).div(mix(k0, k1, before))
    const gap = ray.sub(copy.w(toUv(from.add(delta.mul(s))))).toVar()
    If(gap.greaterThan(ray.mul(0.0015)).and(gap.lessThan(abs(ray.sub(prev)).mul(1.6).add(ray.mul(far.mul(0.13).add(0.02))).add(0.4))), () => {
      found.assign(s)
      Break()
    })
    before.assign(s)
  })
  If(found.greaterThan(0), () => {
    const lo = before.toVar(), hi = found.toVar()
    Loop({ start: 0, end: 4, name: 'half' }, () => {
      const s = lo.add(hi).mul(0.5).toVar()
      const inside = float(1).div(mix(k0, k1, s)).greaterThan(copy.w(toUv(from.add(delta.mul(s)))))
      hi.assign(inside.select(s, hi))
      lo.assign(inside.select(lo, s))
    })
    const at = from.add(delta.mul(hi)).toVar(), e = max(abs(at.x), abs(at.y))
    hit.assign(vec4(copy.rgb(toUv(at)), smoothstep(1, 0.86, e)))
  })
  return hit
}

// ------------------------------------------------------------------ small textures made at start-up

/** Lace of bubbles: r = net of foam, g = fine bubbles. Tiles. */
function foamTexture(size = 256) {
  let seed = 5
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39) >>> 0) / 4294967296
  const cells = (n) => {
    const pts = Array.from({ length: n * n }, () => [rand(), rand()])
    return (x, y) => {
      const i = Math.floor(x * n), j = Math.floor(y * n)
      let a = 9, b = 9
      for (let q = -1; q <= 1; q++)
        for (let p = -1; p <= 1; p++) {
          const c = pts[((j + q + n) % n) * n + ((i + p + n) % n)]
          const d = Math.hypot(i + p + c[0] - x * n, j + q + c[1] - y * n)
          if (d < a) [a, b] = [d, a]
          else if (d < b) b = d
        }
      return [a, b]
    }
  }
  const big = cells(9), mid = cells(21), small = cells(52), d = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const s = x / size, t = y / size, wx = s + 0.02 * Math.sin(t * 25.13) + 0.012 * Math.sin(s * 37.7 + t * 50.27), wy = t + 0.02 * Math.sin(s * 25.13) + 0.012 * Math.sin(t * 37.7 - s * 50.27)
      const m = (v) => ((v % 1) + 1) % 1
      const A = big(m(wx), m(wy)), B = mid(m(wx), m(wy)), C = small(s, t)
      const line = (c, w) => Math.max(0, 1 - (c[1] - c[0]) / w)
      d[(y * size + x) * 4] = 255 * Math.min(1, line(A, 0.42) * 0.62 + line(B, 0.5) * 0.36 + line(C, 0.7) * 0.14)
      d[(y * size + x) * 4 + 1] = 255 * Math.min(1, line(C, 0.6) * 0.7 + (1 - C[0]) * 0.4)
      d[(y * size + x) * 4 + 3] = 255
    }
  const t = new THREE.DataTexture(d, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/** Open water upwind of every place → how much of the long (r) and short (g) waves reach it. b = cloudy inshore water. `field`: { x0, z0, size, cell, at }. */
function shelter(field, toward) {
  const n = 256, step = (field.size * field.cell) / n, wet = new Uint8Array(n * n), out = new Float32Array(n * n * 3)
  const at = (i, j) => field.at(field.x0 + (i + 0.5) * step, field.z0 + (j + 0.5) * step)
  const depth = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) wet[j * n + i] = (depth[j * n + i] = at(i, j)) < -0.3 ? 1 : 0
  const rays = [-0.7, -0.35, 0, 0.35, 0.7].map((a) => {
    const c = Math.cos(a), s = Math.sin(a), w = Math.cos(a) ** 2
    return [-(toward[0] * c - toward[1] * s), -(toward[0] * s + toward[1] * c), w]
  })
  const around = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)])
  const far = Math.round(5760 / step), close = Math.round(1536 / step)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      if (!wet[k]) continue
      const run = (dx, dz, limit) => {
        for (let d = 1; d <= limit; d++) {
          const a = Math.round(i + dx * d), b = Math.round(j + dz * d)
          if (a < 0 || b < 0 || a >= n || b >= n) return limit
          if (!wet[b * n + a]) return d
        }
        return limit
      }
      let f = 0, w = 0, open = 0
      for (const [dx, dz, q] of rays) (f += run(dx, dz, far) * step * q), (w += q)
      for (const [dx, dz] of around) open += run(dx, dz, close) / close / around.length
      f /= w
      out[k * 3] = Math.min(1.15, Math.sqrt(f / 5000)) * (0.25 + 0.75 * Math.min(1, open * 1.5))
      out[k * 3 + 1] = 0.34 + 0.66 * Math.min(1, f / 1500) * Math.min(1, 0.3 + open * 1.6)
      out[k * 3 + 2] = Math.max(0, 1 - open * 2.1)
    }
  // Spread values over the shore, then soften.
  const data = new Uint8Array(n * n * 4)
  let src = out
  for (let pass = 0; pass < 5; pass++) {
    const dst = new Float32Array(n * n * 3)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let w = 0
        for (let q = -1; q <= 1; q++)
          for (let p = -1; p <= 1; p++) {
            const a = Math.min(n - 1, Math.max(0, i + p)), b = Math.min(n - 1, Math.max(0, j + q)), k = b * n + a
            const v = src[k * 3 + 1] > 0 ? 1 : 0
            w += v
            for (let c = 0; c < 3; c++) dst[(j * n + i) * 3 + c] += src[k * 3 + c] * v
          }
        for (let c = 0; c < 3; c++) dst[(j * n + i) * 3 + c] /= Math.max(w, 1)
      }
    src = dst
  }
  for (let k = 0; k < n * n; k++) data.set([src[k * 3] * 200, src[k * 3 + 1] * 200, src[k * 3 + 2] * 200, 255], k * 4)
  const t = new THREE.DataTexture(data, n, n)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  t.values = src
  return t
}

// ------------------------------------------------------------------ shading shared by sea and basins

/** Light that comes up through the surface: what is below, dimmed and tinted by the water in between. */
const below = (copy, { p, n, v, depth, tint, glow, murk, caustic }) => {
  const uv = screenCoordinate.xy.div(copy.size), w = project(p).w.toVar()
  const t = refract(v.negate(), n, float(1 / 1.333)).toVar(), down = max(t.y.negate(), 0.35).toVar()
  // The place on the floor that the bent ray reaches, if it is on screen.
  const floorAt = p.add(t.mul(depth.div(down))).toVar(), c = project(floorAt).toVar()
  const bent = clamp(toUv(c.xy.div(c.w)), 0.002, 0.998).toVar() // the floor just outside the picture looks like that at its edge
  const seen = copy.w(bent).toVar()
  const height = cameraPosition.y.add(floorAt.y.sub(cameraPosition.y).mul(seen.div(c.w)))
  const good = abs(height.sub(floorAt.y)).lessThan(depth.mul(0.3).add(0.3).add(w.mul(0.004))).and(c.w.greaterThan(0.1)).toVar()
  const nv = cameraViewMatrix.mul(vec4(n, 0)).xy
  const straight = uv.add(nv.mul(vec2(0.045, -0.045)).mul(smoothstep(0, 0.8, depth)).div(max(w.mul(0.25), 1))).toVar()
  const behind = copy.w(straight).toVar()
  If(behind.lessThan(w), () => {
    straight.assign(uv)
    behind.assign(copy.w(uv))
  })
  const drop = max(v.y, 0.02).mul(p.distance(cameraPosition)).mul(behind.div(w).sub(1)).max(0)
  const deep = good.select(depth, drop).toVar(), path = deep.div(down)
  const light = copy.rgb(good.select(bent, straight)).toVar()
  if (caustic) light.mulAssign(caustic(floorAt, deep))
  const out = exp(tint.negate().mul(path.add(deep.mul(1.12)))).mul(murk.mul(path).negate().exp())
  const scatter = glow.mul(exp(tint.mul(0.9).add(murk).add(0.16).mul(path.add(deep.mul(0.5))).negate()).oneMinus())
  return { light: light.mul(out).add(scatter), deep }
}
const finish = (p, n, rough, restless = 1) => {
  restlessOut.assign(restless)
  velocityOut.assign(motion(p))
  ambientOut.assign(vec3(0))
  normalOut.assign(vec4(cameraViewMatrix.mul(vec4(n, 0)).xyz.mul(0.5).add(0.5), rough))
}
const surfaceMaterial = () => {
  const m = new THREE.NodeMaterial()
  m.lights = m.fog = false
  m.transparent = true
  m.blending = THREE.NoBlending
  m.depthWrite = true
  m.side = THREE.DoubleSide
  return m
}

// ------------------------------------------------------------------ the sea

const SECTORS = 16, ALONG = 24, RINGS = 48, GROW = 2.18
export const WAKES = 12

export class Water {
  /** `terrain` supplies heights for depth; `field` is the height grid on the CPU. */
  constructor({ renderer, scene, terrain, heights, horizon }, options = {}) {
    this.field = heights
    this.terrain = terrain
    this.heights = heights
    this.horizon = horizon
    this.copy = new SceneCopy(scene)
    const to = [-0.62, 0.78]
    this.waves = new Waves(renderer, { to, ...options.waves })
    this.shelter = shelter(heights, to)
    this.basins = []
    this.scene = scene
    this.foam = texture(foamTexture())
    const { size, cell, x0, z0 } = heights
    const span = size * cell
    const mapUv = (xz) => xz.sub(vec2(x0, z0)).div(span)
    const offset = texture(this.waves.offset), slope = texture(this.waves.slope), shelterMap = texture(this.shelter)
    // Beyond the inner map: heights and shelter of the far relief. y = 0 there means the plane that sink() bends down.
    const heightAt = horizon?.heightNode ?? terrain.heightNode, wideSpan = 65536
    const wideMap = horizon && texture(shelter({ x0: -wideSpan / 2, z0: -wideSpan / 2, size: 256, cell: wideSpan / 256, at: horizon.far.at }, to))
    const shelterAt = (xz) => {
      const near = shelterMap.sample(mapUv(xz)).level(0)
      if (!horizon) return near
      const e = max(max(xz.x.abs(), xz.y.abs()).sub(span / 2), 0)
      return mix(near, wideMap.sample(xz.div(wideSpan).add(0.5)).level(0), smoothstep(-900, 900, e.sub(max(float(span / 2).sub(max(xz.x.abs(), xz.y.abs())), 0))))
    }
    const copy = this.copy, foam = this.foam

    // Wind comes in gusts that drift downwind and leave smoother lanes between them, five times as long as wide.
    // From afar, where whole fields of them are in view, they differ less: otherwise the glitter breaks up into islands.
    const speed = Math.hypot(...to)
    const gusts = (xz, dist) => {
      const along = dot(xz, vec2(to[0] / speed, to[1] / speed)).sub(u.time.mul(2.2)), across = dot(xz, vec2(-to[1] / speed, to[0] / speed)).add(sin(along.mul(0.0021)).mul(46))
      const q = vec2(along.div(5), across)
      const a = noiseMap.sample(q.div(700)).level(0), b = noiseMap.sample(q.add(vec2(37, 91)).div(213)).level(0), c = noiseMap.sample(q.add(vec2(410, 130)).div(1900)).level(0)
      const g = smoothstep(0.3, 0.7, a.r.mul(0.42).add(b.g.mul(0.26)).add(c.b.mul(0.32)))
      return mix(g, g.mul(0.41).add(0.39), smoothstep(250, 700, dist))
    }
    const strength = (where, depth, gust) => vec3(
      where.r.mul(smoothstep(0.1, 5, depth)),
      where.g.mul(where.r.mul(0.7).add(0.3)).mul(smoothstep(0.04, 1.5, depth)).mul(gust.mul(0.4).add(0.7)),
      where.g.mul(smoothstep(0, 0.35, depth).mul(0.75).add(0.25)).mul(gust.mul(0.85).add(0.42)),
    )
    // Ships under way, set by ships.js: [x, z of the hull's middle, heading], [metres to the bow, to the stern, half beam, speed in m/s].
    const wakes = (this.wakes = { at: shared(uniformArray(Array.from({ length: WAKES }, () => new THREE.Vector4()))), hull: shared(uniformArray(Array.from({ length: WAKES }, () => new THREE.Vector4()))), count: shared(uniform(0, 'int')) })
    /** What they do to the water at xz: foam along the hull and behind it, crests that spread in a V, a smooth lane. */
    const wakeAt = (xz, dist) => {
      const foam = float(0).toVar(), bend = vec2(0).toVar(), lane = float(0).toVar()
      If(dist.lessThan(1600), () => {
        Loop({ start: int(0), end: wakes.count, type: 'int', condition: '<', name: 'w' }, ({ w }) => {
          const at = wakes.at.element(w), hull = wakes.hull.element(w), q = xz.sub(at.xy).toVar()
          const ahead = dot(q, at.zw).toVar(), side = q.y.mul(at.z).sub(q.x.mul(at.w)).toVar()
          const s = hull.x.sub(ahead).toVar(), o = abs(side).toVar() // metres behind the bow, metres off the keel
          If(s.greaterThan(-2).and(s.lessThan(130)).and(o.lessThan(48)), () => {
            const long = hull.x.add(hull.y), aft = s.sub(long).toVar(), power = hull.w.div(2.2).min(1.3)
            const shape = hull.z.mul(sqrt(s.div(long.mul(0.4)).clamp(0, 1))).mul(smoothstep(long.mul(1.15), long.mul(0.7), s).mul(0.45).add(0.55))
            const edge = o.sub(shape), lift = smoothstep(-0.8, 0.4, s)
            const bow = smoothstep(s.mul(0.09).add(0.5), 0, edge).mul(smoothstep(long.mul(0.55), 0, s)).mul(lift)
            const flank = smoothstep(0.55, 0, edge).mul(smoothstep(1.5, 0, aft)).mul(lift).mul(0.55)
            const t = max(aft, 0), width = hull.z.mul(0.75).add(t.mul(0.045))
            const trail = smoothstep(-1.2, 0.8, aft).mul(smoothstep(width.add(0.8), width.mul(0.35), o)).toVar()
            const stern = trail.mul(exp(t.div(-17)).mul(0.52).add(exp(t.div(-60)).mul(0.24)))
            // Crests of the diverging waves, some 15° off the course
            const off = o.sub(hull.z.mul(0.5)).sub(s.mul(0.27)).toVar(), fade = exp(max(s, 0).div(-36)).mul(smoothstep(0.5, 6, s))
            const arm = exp(off.div(s.mul(0.045).add(0.9)).pow(2).negate()).mul(fade).toVar()
            foam.addAssign(bow.mul(0.85).add(flank).add(stern).add(arm.mul(smoothstep(34, 4, s)).mul(0.5)).mul(power))
            const out = vec2(at.z.mul(0.26).sub(at.w.mul(side.sign()).mul(0.965)), at.w.mul(0.26).add(at.z.mul(side.sign()).mul(0.965)))
            bend.addAssign(out.mul(cos(off.mul(2.3))).mul(arm).mul(0.42).mul(power))
            lane.addAssign(trail.mul(exp(t.div(-60))))
          })
        })
      })
      return { foam: foam.min(1), bend, lane: lane.min(1) }
    }
    const m = (this.material = surfaceMaterial())
    const node = attribute('node', 'vec4')
    const place = Fn(() => {
      const g = positionGeometry, a = node.x.add(g.x.mul((2 * Math.PI) / SECTORS))
      const r = node.y.greaterThan(0).select(node.y.mul(pow(node.z.div(node.y.max(1e-3)), g.z)), node.z.mul(g.z))
      return vec3(cameraPosition.x.add(cos(a).mul(r)), r, cameraPosition.z.add(sin(a).mul(r)))
    })().toVar()
    const rest = place.xz.toVarying('vRest')
    m.positionNode = Fn(() => {
      const xz = place.xz, r = place.y, spacing = max(r.mul(0.0164), 0.03)
      const h = heightAt(xz), depth = max(h.negate(), 0)
      const where = shelterAt(xz).mul(255 / 200)
      const k = strength(where, depth, float(0.6)).toVar()
      const d = vec3(0).toVar()
      TILES.forEach((L, c) => {
        const level = log2(spacing.mul(256 / L).max(1)).add(0.4)
        const keep = smoothstep(L / 5, L / 14, spacing)
        d.addAssign(offset.sample(xz.div(L)).depth(int(c)).level(level).xyz.mul(k.element(c)).mul(keep))
      })
      // The edge breathes on the beaches.
      const t = u.time, lap = sin(t.mul(0.83).add(xz.x.mul(0.043)).add(sin(xz.y.mul(0.031)).mul(2))).add(sin(t.mul(0.51).sub(xz.y.mul(0.037)).add(xz.x.mul(0.011))))
      const swash = lap.mul(where.r.mul(0.028).add(0.006)).mul(smoothstep(4, 0.2, depth))
      const flat = smoothstep(1100, 700, r)
      return vec3(xz.x.add(d.x.mul(flat)), d.y.add(swash).mul(flat).sub(sink(xz)), xz.y.add(d.z.mul(flat)))
    })()

    m.colorNode = Fn(() => {
      const p = positionWorld, xz = rest, eye = cameraPosition.sub(p), dist = length(eye).toVar(), v = eye.div(dist).toVar()
      const ground = heightAt(p.xz).toVar(), depth = max(p.y.add(sink(p.xz)).sub(ground), 0).toVar()
      Discard(ground.greaterThan(2.5))
      const where = shelterAt(p.xz).mul(255 / 200).toVar()
      const gust = gusts(p.xz, dist).toVar()
      const k = strength(where, depth, gust).toVar(), wake = wakeAt(p.xz, dist)
      k.assign(k.mul(wake.lane.mul(vec3(0, -0.25, -0.5)).add(1)))
      // Slopes that this pixel can resolve, and the spread of those it cannot.
      const turned = vec2(xz.x.mul(0.832).sub(xz.y.mul(0.555)), xz.x.mul(0.555).add(xz.y.mul(0.832)))
      const s0 = slope.sample(xz.div(TILES[0])).depth(int(0)), s1 = slope.sample(xz.div(TILES[1])).depth(int(1)), s2 = slope.sample(xz.div(TILES[2])).depth(int(2))
      const s3 = slope.sample(turned.div(2.37).add(vec2(u.time.mul(0.03), 0))).depth(int(2)), s3w = vec2(s3.x.mul(0.832).add(s3.y.mul(0.555)), s3.y.mul(0.832).sub(s3.x.mul(0.555)))
      const fine = k.z.mul(0.5)
      const s = s0.xy.mul(k.x).add(s1.xy.mul(k.y)).add(s2.xy.mul(k.z)).add(s3w.mul(fine)).add(wake.bend).toVar()
      const lost = (t, a) => max(t.z.sub(dot(t.xy, t.xy)), 0).mul(a.mul(a))
      const spread = lost(s0, k.x).add(lost(s1, k.y)).add(lost(s2, k.z)).add(lost(s3, fine)).add(k.z.mul(k.z).mul(0.0045)).add(0.0003).toVar()
      const n = normalize(vec3(s.x.negate(), 1, s.y.negate())).toVar()
      const facing = dot(n, v)
      If(facing.lessThan(0.02), () => { n.assign(normalize(n.add(v.mul(float(0.03).sub(facing))))) })
      const nv = max(dot(n, v), 0.001).toVar(), sigma = sqrt(spread.mul(0.5)).toVar()
      // Fresnel term averaged over the hidden waves (Bruneton et al. 2010).
      const F = pow(nv.oneMinus(), exp(sigma.mul(-2.69)).mul(5)).div(pow(sigma, 1.5).mul(22.7).add(1)).mul(0.98).add(0.02).mul(smoothstep(0, 0.05, depth).mul(0.85).add(0.15)).min(1).toVar()

      // Reflection: sky, and whatever stands on the shore.
      const dither = noise(3), other = noise(29)
      const wobble = vec2(cos(dither.mul(6.283)), sin(dither.mul(6.283))).mul(sqrt(other)).mul(sigma)
      const mirror = reflect(v.negate(), n).toVar()
      const lift = (r, up) => normalize(vec3(r.x, abs(r.y).add(up), r.z))
      const rough = sqrt(sqrt(spread)).toVar()
      const skyDir = lift(mirror, sigma.mul(smoothstep(0.5, 0, mirror.y)).mul(1.1))
      const away = skyRadiance(skyDir, sqrt(rough).mul(8.2)).toVar()
      const ray = (w) => lift(reflect(v.negate(), normalize(n.add(vec3(w.x, 0, w.y)))), 0.002)
      If(dist.lessThan(25), () => {
        const hit = trace(copy, p.add(vec3(0, 0.02, 0)), ray(wobble), 20, noise(11), max(dist.mul(6), 120))
        away.assign(mix(away, min(hit.rgb, vec3(6)), hit.a))
      }).ElseIf(dist.lessThan(4500), () => {
        // Farther out a pixel holds many waves, some of which show the shore and some the sky. One ray would make dots of them:
        // four shorter ones, for facets tilted evenly from away to towards the eye, make a mixture.
        const sum = vec4(0).toVar(), toEye = normalize(v.xz).toVar(), start = noise(11).toVar()
        Loop({ start: 0, end: 4, name: 'facet' }, ({ facet }) => {
          const tilt = float(facet).add(dither).div(2).sub(1).mul(sigma)
          const hit = trace(copy, p.add(vec3(0, 0.02, 0)), ray(toEye.mul(tilt)), 9, start, max(dist.mul(6), 120), smoothstep(150, 500, dist)).toVar()
          sum.addAssign(vec4(min(hit.rgb, vec3(6)).mul(hit.a), hit.a))
        })
        const share = smoothstep(400, 1200, dist).mul(-0.6).add(1).div(4)
        away.assign(away.mul(sum.a.mul(share).oneMinus()).add(sum.rgb.mul(share)))
      })

      // Sun: the share of hidden facets that happen to mirror it into the eye.
      const sun = sunShadow(p, UP).toVar(), l = u.sunDir
      const h = normalize(v.add(l)), want = h.xz.negate().div(h.y), sv = spread.mul(0.5).add(0.00012)
      const off = want.sub(s), chance = exp(dot(off, off).div(sv.mul(-2))).div(sv.mul(2 * Math.PI))
      const vh = max(dot(v, h), 0), Fs = pow(vh.oneMinus(), 5).mul(0.98).add(0.02)
      const glint = u.sunColor.mul(Fs.mul(chance).div(pow(h.y, 4).mul(4).mul(max(v.y, 0).add(sigma.mul(0.6)).add(0.02)))).mul(sun).min(vec3(260))

      // The body of the water. Coefficients per metre for red, green, blue.
      const day = u.sunColor.mul(l.y.mul(0.9)).mul(sun.mul(0.85).add(0.15)).add(skyIrradiance(UP)).div(Math.PI).toVar()
      const cloudy = where.b.clamp(0, 1).toVar()
      const tint = mix(vec3(0.36, 0.118, 0.092), vec3(0.58, 0.3, 0.36), cloudy)
      const glow = mix(vec3(0.0048, 0.0155, 0.0225), vec3(0.0145, 0.0215, 0.02), cloudy).mul(day)
      const caustic = (at, deep) => {
        const q = at.xz.add(l.xz.div(l.y).mul(deep.mul(0.75))), near = smoothstep(60, 12, dist).mul(smoothstep(6, 1.2, deep)).mul(smoothstep(0.02, 0.35, deep)).mul(sun)
        const level = log2(deep.mul(1.2).add(dist.mul(0.12)).max(1))
        const f = offset.sample(q.div(TILES[2])).depth(int(2)).level(level).w.mul(0.65).add(offset.sample(q.div(TILES[1])).depth(int(1)).level(level).w.mul(0.35))
        return mix(float(1), f.sub(0.25).clamp(0.45, 3.2), near.mul(0.75))
      }
      const under = below(copy, { p, n, v, depth, tint, glow, murk: cloudy.mul(0.25).add(0.07), caustic })
      const color = mix(under.light, away, F).add(glint).toVar()

      // Foam: breaking crests in open water, a ragged line where the sea meets land or stone.
      const crest = s0.w.mul(k.x).add(s1.w.mul(k.y).mul(0.8)).mul(where.r).mul(gust.mul(0.9).add(0.35))
      const lace = foam.sample(xz.mul(0.23).add(s.mul(0.03))), lace2 = foam.sample(turned.mul(0.61).add(vec2(u.time.mul(0.01), 0)))
      const net = lace.r.mul(0.65).add(lace2.r.mul(0.35)).toVar()
      const drift = noiseMap.sample(p.xz.mul(0.043)).r
      const wave = sin(depth.mul(9).add(drift.mul(9)).add(u.time.mul(0.85))).mul(0.5).add(0.5)
      const lively = where.r.mul(0.9).add(0.16)
      const shore = smoothstep(0.75, 0.12, depth).mul(pow(wave, 3)).mul(0.75).add(smoothstep(0.16, 0.02, depth).mul(0.55)).mul(lively)
      const stone = smoothstep(0.5, 0.05, under.deep).mul(smoothstep(0.35, 0.8, depth)).mul(0.6).mul(lively)
      const cover = clamp(crest.mul(0.9).add(shore).add(stone).add(wake.foam), 0, 1)
      const amount = smoothstep(cover.mul(1.12).oneMinus(), cover.mul(1.12).oneMinus().add(0.42), net).mul(smoothstep(0, 0.06, cover)).mul(0.9)
      color.assign(mix(color, day.mul(0.82), amount))
      finish(p, n, clamp(rough, 0.05, 1), smoothstep(250, 1200, dist).mul(-0.4).add(0.55))
      return vec4(color, 1)
    })()

    // One wedge of a polar grid, repeated at growing scales, so that a quad covers about the same angle everywhere.
    const g = new THREE.InstancedBufferGeometry(), pos = [], idx = []
    for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= ALONG; i++) pos.push(i / ALONG, 0, j / RINGS)
    for (let j = 0; j < RINGS; j++)
      for (let i = 0; i < ALONG; i++) {
        const a = j * (ALONG + 1) + i, b = a + 1, c = a + ALONG + 1, e = c + 1
        ;(i + j) % 2 ? idx.push(a, b, c, b, e, c) : idx.push(a, b, e, a, e, c)
      }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    this.chunks = []
    const edge = horizon ? 152000 : 19900 // as far as the horizon of an eye 1400 m up
    for (let r = 1.6, inner = 0; r < edge; inner = r, r = Math.min(r * GROW, edge)) {
      for (let s = 0; s < SECTORS; s++) this.chunks.push([(s / SECTORS) * 2 * Math.PI, inner, r])
      if (r >= edge) break
    }
    this.nodes = new Float32Array(this.chunks.length * 4)
    this.nodeAttr = new THREE.InstancedBufferAttribute(this.nodes, 4)
    this.nodeAttr.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('node', this.nodeAttr)
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.name = 'sea'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = ORDER + 4
    scene.add(this.mesh)
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.box = new THREE.Box3()
    this.square = new THREE.Box3()
  }
  /** True if the whole box is well above the sea. */
  dry(box) {
    const { bounds, field, span, depth } = this.terrain
    const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
    const level = Math.max(0, Math.min(depth, Math.floor(Math.log2(span / size)))), n = 1 << level, s = span / n
    const i0 = Math.floor((box.min.x - field.x0) / s), i1 = Math.floor((box.max.x - field.x0) / s), j0 = Math.floor((box.min.z - field.z0) / s), j1 = Math.floor((box.max.z - field.z0) / s)
    if (i1 < 0 || j1 < 0 || i0 >= n || j0 >= n) return this.horizon?.dry(box.min.x, box.min.z, size) ?? false
    if (i0 < 0 || j0 < 0 || i1 >= n || j1 >= n) return false
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (bounds[level][0][j * n + i] < 1) return false
    return true
  }
  /** Can any of the sea be seen, or does it all lie behind hills and houses? Squares of water, halved down to 256 m. */
  inSight(x, z, size) {
    const b = this.square, o = this.occlusion?.()
    b.min.set(x, -1.5, z)
    b.max.set(x + size, 1.5, z + size)
    if (!o?.active) return true
    if (!this.frustum.intersectsBox(b) || this.dry(b) || o.box(b)) return false
    if (size <= 256) return true
    const h = size / 2
    return this.inSight(x, z, h) || this.inSight(x + h, z, h) || this.inSight(x, z + h, h) || this.inSight(x + h, z + h, h)
  }
  update(dt, camera) {
    const { frustum, m4, box, nodes } = this, { x, z } = camera.position
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    this.unseen = this.inSight(-32768, -32768, 65536) ? 0 : (this.unseen ?? 0) + 1
    let n = 0
    if (this.unseen < 20) for (const [a, r0, r1] of this.chunks) {
      const b = a + (2 * Math.PI) / SECTORS, mid = (a + b) / 2, R = r1 * 1.02
      box.makeEmpty()
      box.min.y = -1.5 - (r1 * r1) / 14e6
      box.max.y = 1.5
      for (const [t, r] of [[a, r0], [b, r0], [a, r1], [b, r1], [mid, R]]) {
        const px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r
        box.min.x = Math.min(box.min.x, px)
        box.max.x = Math.max(box.max.x, px)
        box.min.z = Math.min(box.min.z, pz)
        box.max.z = Math.max(box.max.z, pz)
      }
      if (!frustum.intersectsBox(box) || this.dry(box)) continue
      nodes.set([a, r0, r1, 0], n++ * 4)
    }
    this.mesh.geometry.instanceCount = n
    this.mesh.visible = n > 0
    if (n) {
      this.nodeAttr.clearUpdateRanges()
      this.nodeAttr.addUpdateRange(0, n * 4)
      this.nodeAttr.needsUpdate = true
      this.waves.update(u.time.value, dt)
    }
    let still = false
    for (const b of this.basins) {
      // Indoor water is out of sight from the streets above it.
      b.visible = b.box.distanceToPoint(camera.position) < b.far && (b.sky || camera.position.y < b.box.max.y + 14) && frustum.intersectsBox(b.box)
      still ||= b.visible
    }
    this.copy.mesh.visible = n > 0 || still
    return n * ALONG * RINGS * 2
  }
  /** Rough height of the sea at x,z and its slopes, for floating things: a few long waves are enough. */
  shelterAt(x, z) {
    const { x0, z0, size, cell } = this.field, n = 256
    const i = Math.min(n - 1, Math.max(0, Math.floor(((x - x0) / (size * cell)) * n))), j = Math.min(n - 1, Math.max(0, Math.floor(((z - z0) / (size * cell)) * n)))
    return this.shelter.values[(j * n + i) * 3]
  }
  /** A pool, cistern or fountain basin. See stillWater(). */
  /** Walls around a sunken basin: sides where the ground eight metres out stands well above the water. */
  around({ poly, rect, y }) {
    if (!poly || rect || poly.length > 8) return []
    const turn = Math.sign(poly.reduce((s, [x, z], i) => { const [a, b] = poly[(i + 1) % poly.length]; return s + x * b - a * z }, 0))
    return poly.flatMap(([x, z], i) => {
      const [a, b] = poly[(i + 1) % poly.length], l = Math.hypot(a - x, b - z), nx = ((b - z) / l) * turn, nz = ((x - a) / l) * turn
      const h = [0.2, 0.5, 0.8].map((t) => this.heights.at(x + (a - x) * t + nx * 8, z + (b - z) * t + nz * 8) - y).sort((p, q) => p - q)[1]
      return l > 10 && h > 1 ? [{ x, z, nx, nz, h }] : []
    })
  }
  still(options) {
    const mesh = stillWater({ walls: options.sky ? this.around(options) : [], ...options, copy: this.copy })
    this.basins.push(mesh)
    this.scene.add(mesh)
    return mesh
  }
}

/**
 * Still water with a flat surface at world height y. Outline: poly [[x,z]…] or rect { x, z, w, d, yaw }.
 * tint: colour that a metre of it lets through. dark: light that comes back where a reflection leaves the screen
 * (linear RGB, about the brightness of the room), or `sky: true` for a basin under the open sky.
 * walls: [{ x, z, nx, nz, h }] sides of a sunken basin (a point, the direction outwards, metres above the water): seen
 * where a reflection leaves the screen. still() finds them from the height map.
 * ripple 0..1. drips: rings spreading from falling drops. Usually called through world.water.still({...}).
 */
export function stillWater({ poly, rect, y = 0, tint = 0x9db8a4, dark = [0.0045, 0.003, 0.0018], sky = false, ripple = 0.35, drips = !sky, murk = 0.12, copy, far = sky ? 2500 : 120, walls = [] }) {
  if (rect) {
    const { x, z, w, d, yaw = 0 } = rect, c = Math.cos(yaw), s = Math.sin(yaw)
    poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + ((a * w) / 2) * c + ((b * d) / 2) * s, z - ((a * w) / 2) * s + ((b * d) / 2) * c])
  }
  const flat = poly.map(([a, b]) => new THREE.Vector2(a, b))
  if (THREE.ShapeUtils.area(flat) < 0) flat.reverse()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(flat.flatMap((q) => [q.x, y, q.y]), 3))
  g.setIndex(THREE.ShapeUtils.triangulateShape(flat, []).flat())
  const m = surfaceMaterial()
  const pass = new THREE.Color(tint), absorb = vec3(...['r', 'g', 'b'].map((c) => -Math.log(Math.max(pass[c], 0.02))))
  m.colorNode = Fn(() => {
    const p = positionWorld, eye = cameraPosition.sub(p), dist = length(eye).toVar(), v = eye.div(dist).toVar(), t = u.time
    const near = smoothstep(45, 6, dist)
    // Slow movement of the whole surface, and rings from drops that fall on a loose grid.
    const a = noiseMap.sample(p.xz.mul(0.16).add(vec2(t.mul(0.011), t.mul(0.007)))), b = noiseMap.sample(p.zx.mul(0.37).sub(vec2(t.mul(0.017), t.mul(-0.012))))
    const s = a.rg.add(b.gr).sub(1).mul(0.021 * ripple).toVar()
    if (drips)
      for (const [size, salt] of [[2.7, 0], [4.1, 7.3]]) {
        const q = p.xz.div(size).add(salt), c = floor(q)
        const h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))).mul(43758.5453))
        const age = fract(t.div(h.z.mul(5).add(5)).add(h.x)).mul(h.z.mul(5).add(5)), o = fract(q).sub(h.xy.mul(0.4).add(0.3)).mul(size), r = length(o)
        const front = age.mul(0.24), ring = sin(r.sub(front).mul(74)).mul(exp(pow(r.sub(front).mul(9), 2).negate())).mul(exp(age.mul(-0.95))).mul(smoothstep(0.3 * size, 0.2 * size, r))
        s.addAssign(o.div(max(r, 0.01)).mul(ring).mul(0.16 * ripple).mul(near))
      }
    const n = normalize(vec3(s.x.negate(), 1, s.y.negate())).toVar(), nv = max(dot(n, v), 0.001)
    const F = pow(nv.oneMinus(), 5).mul(0.98).add(0.02)
    const r = reflect(v.negate(), n).toVar()
    r.y.assign(abs(r.y).max(0.004))
    const away = (sky ? skyRadiance(r, 1) : vec3(...dark)).toVar()
    const reach = float(60).toVar()
    if (walls.length) {
      // The first wall that the reflected ray meets, and how far below its top.
      reach.assign(400)
      const top = float(0).toVar(), out = vec3(0).toVar()
      for (const w of walls) {
        const along = dot(r.xz, vec2(w.nx, w.nz)), d = dot(vec2(w.x, w.z).sub(p.xz), vec2(w.nx, w.nz)).max(0).div(along.max(1e-4))
        If(along.greaterThan(1e-3).and(d.lessThan(reach)), () => { reach.assign(d); top.assign(w.h); out.assign(vec3(-w.nx, 0, -w.nz)) })
      }
      const high = reach.mul(r.y), q = p.add(r.mul(reach.sub(0.3)))
      const wall = vec3(0.3, 0.255, 0.21).mul(skyIrradiance(out).mul(0.55).add(u.sunColor.mul(max(dot(out, u.sunDir), 0).mul(sunShadow(q, out)).add(0.03)))).div(Math.PI)
      away.assign(mix(away, wall, smoothstep(top.add(0.25), top.sub(0.25), high)))
      // The march can step over the top of the wall: look once exactly where the ray meets it.
      const on = project(p.add(r.mul(reach))).toVar(), at = on.xy.div(on.w).toVar()
      const seen = abs(copy.w(toUv(at)).sub(on.w)).lessThan(on.w.mul(0.012).add(0.8)).and(on.w.greaterThan(0.1))
      away.assign(mix(away, copy.rgb(toUv(at)), seen.select(smoothstep(1, 0.86, max(abs(at.x), abs(at.y))), float(0))))
      // Only a ray that clears the wall may go on to the houses and trees behind it.
      reach.assign(high.lessThan(top).select(reach.mul(1.02).add(1), reach.mul(1.2).add(30)).min(280))
    }
    const hit = trace(copy, p.add(vec3(0, 0.004, 0)), r, walls.length ? 56 : 32, noise(11), reach)
    away.assign(mix(away, hit.rgb, hit.a))
    const day = sky ? skyIrradiance(UP).add(u.sunColor.mul(0.45)).div(Math.PI) : vec3(...dark).mul(1.4)
    // Depth is measured on the straight line through the surface: basins have no height map.
    const uv = screenCoordinate.xy.div(copy.size), w = project(p).w, bent = uv.add(cameraViewMatrix.mul(vec4(n.x, 0, n.z, 0)).xy.mul(vec2(0.35, -0.35)).div(max(w, 1))).toVar()
    If(copy.w(bent).lessThan(w), () => { bent.assign(uv) })
    const deep = v.y.max(0.02).mul(dist).mul(copy.w(bent).div(w).sub(1)).max(0)
    const slant = sqrt(float(1).sub(float(1).sub(v.y.mul(v.y)).div(1.777))), path = deep.div(slant)
    const under = copy.rgb(bent).mul(exp(absorb.add(murk).mul(path.add(deep)).negate())).add(pass3(pass).mul(day).mul(0.05).mul(exp(path.mul(-0.6)).oneMinus()))
    const color = mix(under, away, F).toVar()
    if (sky) {
      const h = normalize(v.add(u.sunDir)), off = h.xz.negate().div(h.y).sub(s), sv = 0.0004
      color.addAssign(u.sunColor.mul(0.02).mul(exp(dot(off, off).div(-2 * sv)).div(2 * Math.PI * sv)).div(max(v.y, 0.1).mul(4)).mul(sunShadow(p, UP)).min(200))
    }
    finish(p, n, float(0.05), 0.35)
    return vec4(color, 1)
  })()
  const mesh = new THREE.Mesh(g, m)
  mesh.name = 'still water'
  mesh.matrixAutoUpdate = false
  mesh.renderOrder = ORDER + 2
  g.computeBoundingBox()
  mesh.box = g.boundingBox.clone()
  mesh.far = far
  mesh.sky = sky
  return mesh
}
const pass3 = (c) => vec3(c.r, c.g, c.b)

/** Invisible lid for open boats: keeps the sea out of the hull. Draw with renderOrder LID, after the copy, before the sea. */
export const LID = ORDER + 1
export function lidMaterial(position) {
  const m = new THREE.NodeMaterial()
  m.lights = m.fog = false
  m.transparent = true
  m.blending = THREE.NoBlending
  m.colorWrite = false
  m.side = THREE.DoubleSide
  if (position) m.positionNode = position
  m.colorNode = vec4(0)
  return m
}

/** A made-up coast for trying things out before the geodata exists: ?basin. Land north of z = 0, a beach, a headland, an inlet. */
export function testCoast() {
  const size = 2048, cell = 8, x0 = -8192, z0 = -8192, h = new Float32Array(size * size)
  const shape = (x, z) => {
    const inlet = Math.max(0, 1 - Math.abs(x - 900 - z * 0.3) / 260) * 420 * (z < 0 && z > -2600 ? 1 : 0)
    const d = z + 60 * Math.sin(x / 210) + 130 * Math.sin(x / 730 + 1) - 90 * Math.exp(-(((x + 420) / 130) ** 2)) + inlet
    if (d < 0) return Math.min(46, -d * (0.045 + 0.05 * (0.5 + 0.5 * Math.sin(x / 160)))) + 1.2 * Math.sin(x / 37) * Math.sin(z / 29) * Math.min(1, -d / 60)
    const far = Math.hypot(x - 5200, z - 600)
    return Math.max(-34, -d * 0.032, far < 2600 ? (2600 - far) * 0.09 - 30 : -99)
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) h[j * size + i] = shape(x0 + i * cell, z0 + j * cell)
  const at = (x, z) => {
    const a = Math.min(Math.max((x - x0) / cell, 0), size - 1.001), b = Math.min(Math.max((z - z0) / cell, 0), size - 1.001)
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * size + i
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + size] * (1 - u) + h[k + size + 1] * u) * v
  }
  return { size, cell, x0, z0, h, at }
}
