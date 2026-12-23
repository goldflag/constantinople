// Reads built models for the checks: finest geometry, in the model's own frame or in world coordinates.
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
export const root = new URL('../', import.meta.url).pathname
export const sites = JSON.parse(readFileSync(root + 'data/sites.json'))
export const ids = () => readdirSync(root + 'public/models').filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)).filter((id) => !/^test-|^houses$|^ships$/.test(id))
const hj = JSON.parse(readFileSync(root + 'public/data/height.json')), hb = readFileSync(root + 'public/data/height.bin'), H = new Float32Array(hb.buffer, hb.byteOffset, hj.size * hj.size)
/** Height of the ground, as the app has it (bilinear). */
export function ground(x, z) {
  const { size: n, cell, x0, z0 } = hj, u = Math.min(n - 1.001, Math.max(0, (x - x0) / cell)), v = Math.min(n - 1.001, Math.max(0, (z - z0) / cell)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i
  return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b
}
export function open(id) {
  const f = readFileSync(root + `public/models/${id}.bin`), buffer = f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength), n = new DataView(buffer).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n
  const mesh = (m) => ({
    n: m.n, tris: m.tris, min: m.min, max: m.max, pos: new Float32Array(buffer, base + m.pos, m.n * 3), nor: new Int8Array(buffer, base + m.nor, m.n * 4), uv: new Float32Array(buffer, base + m.uv, m.n * 2),
    col: new Uint8Array(buffer, base + m.col, m.n * 4), idx: m.wide ? new Uint32Array(buffer, base + m.idx, m.tris * 3) : new Uint16Array(buffer, base + m.idx, m.tris * 3),
  })
  const site = sites.find((s) => s.id === id) ?? { id, x: 0, y: 0, z: 0, yaw: 0 }
  return { id, head, buffer, mesh, site, instances: (p) => new Float32Array(buffer, base + p.instances, p.count * 13), floats: (at, k) => new Float32Array(buffer, base + at, k), ints: (at, k) => new Uint32Array(buffer, base + at, k) }
}
export const toWorld = ({ x, y, z, yaw }) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (p, q, r) => [x + p * c + r * s, y + q, z - p * s + r * c] }
export function layout() {
  const head = JSON.parse(readFileSync(root + 'public/data/layout.json')), b = gunzipSync(readFileSync(root + 'public/data/layout.bin'))
  return { head, data: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
}
/** Connected pieces of a mesh (points closer than 1 mm count as one). Returns piece number per triangle and a box per piece. */
export function pieces({ pos, idx, n }) {
  const up = new Int32Array(n).map((_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a }, seen = new Map()
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos[i * 3] * 1000) + ',' + Math.round(pos[i * 3 + 1] * 1000) + ',' + Math.round(pos[i * 3 + 2] * 1000), j = seen.get(k)
    if (j === undefined) seen.set(k, i)
    else up[find(i)] = find(j)
  }
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]); up[find(idx[t + 1])] = a; up[find(idx[t + 2])] = a }
  const num = new Map(), of = new Int32Array(idx.length / 3), boxes = []
  for (let t = 0; t < of.length; t++) {
    const r = find(idx[t * 3])
    if (!num.has(r)) { num.set(r, boxes.length); boxes.push({ min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], tris: 0 }) }
    const b = boxes[(of[t] = num.get(r))]
    b.tris++
    for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) { const v = pos[idx[t * 3 + c] * 3 + q]; if (v < b.min[q]) b.min[q] = v; if (v > b.max[q]) b.max[q] = v }
  }
  return { of, boxes }
}
export const inside = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c } return c }
/** All models as objects { model, name, k, mesh, m (3×4 world matrix), min, max } in a grid, with search trees built when first needed. */
export async function world(which = ids(), { cell = 16, soil = ground } = {}) {
  const THREE = await import('three'), { MeshBVH } = await import('three-mesh-bvh'), objects = [], grid = new Map(), holes = []
  const put = (model, name, k, mesh, m) => {
    const o = { model, name, k, mesh, m, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
    for (let c = 0; c < 8; c++) { const x = c & 1 ? mesh.min[0] : mesh.max[0], y = c & 2 ? mesh.min[1] : mesh.max[1], z = c & 4 ? mesh.min[2] : mesh.max[2]; for (let q = 0; q < 3; q++) { const v = m[q * 4] * x + m[q * 4 + 1] * y + m[q * 4 + 2] * z + m[q * 4 + 3]; if (v < o.min[q]) o.min[q] = v; if (v > o.max[q]) o.max[q] = v } }
    objects.push(o)
    for (let i = Math.floor(o.min[0] / cell); i <= Math.floor(o.max[0] / cell); i++) for (let j = Math.floor(o.min[2] / cell); j <= Math.floor(o.max[2] / cell); j++) { const key = i * 65536 + j; let l = grid.get(key); if (!l) grid.set(key, (l = [])); l.push(o) }
  }
  for (const id of which) {
    const f = open(id), { x, y, z, yaw } = f.site, c = Math.cos(yaw), s = Math.sin(yaw), W = [c, 0, s, x, 0, 1, 0, y, -s, 0, c, z], at = toWorld(f.site)
    for (const p of f.head.parts) if (p.near === 0 && !p.name.startsWith('water')) put(id, p.name, -1, f.mesh(p.mesh), W)
    for (const p of f.head.protos) {
      const mesh = f.mesh(p.lods[0].mesh), I = f.instances(p)
      for (let k = 0; k < p.count; k++) { const m = I.subarray(k * 13, k * 13 + 12), o = new Float64Array(12); for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) o[a * 4 + b] = W[a * 4] * m[b] + W[a * 4 + 1] * m[4 + b] + W[a * 4 + 2] * m[8 + b] + (b === 3 ? W[a * 4 + 3] : 0); put(id, p.name, k, mesh, o) }
    }
    for (const h of f.head.holes) holes.push(h.map(([a, b]) => { const p = at(a, 0, b); return [p[0], p[2]] }))
  }
  const ready = (mesh) => {
    if (mesh.bvh) return mesh
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3))
    g.setIndex(new THREE.BufferAttribute(mesh.idx, 1))
    mesh.bvh = new MeshBVH(g, { maxLeafSize: 10, indirect: true })
    mesh.pieces ??= pieces(mesh)
    return mesh
  }
  const ray = new THREE.Ray(), M4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), a = new THREE.Vector3()
  /** Highest thing below (x, y, z): { y, object, piece }. skip(object, piece) leaves pieces out. The ground counts where no hole is cut. */
  const below = (x, y, z, skip = () => false, reach = 40) => {
    let best = null
    for (const o of grid.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) ?? []) {
      if (x < o.min[0] || x > o.max[0] || z < o.min[2] || z > o.max[2] || y < o.min[1] || (best && o.max[1] < best.y)) continue
      const mesh = ready(o.mesh)
      if (!o.inv) o.inv = inv.set(...o.m, 0, 0, 0, 1).invert().clone()
      ray.origin.set(x, y, z).applyMatrix4(o.inv)
      ray.direction.set(0, -1, 0).transformDirection(o.inv)
      a.set(x, y - 1, z).applyMatrix4(o.inv)
      const unit = a.distanceTo(ray.origin) // local length of one metre downwards
      for (const h of mesh.bvh.raycast(ray, THREE.DoubleSide, 0, reach * unit)) { const p = mesh.pieces.of[h.faceIndex], v = y - h.distance / unit; if ((!best || v > best.y) && !skip(o, p)) best = { y: v, object: o, piece: p } }
    }
    const t = soil(x, z)
    if (t <= y && (!best || t > best.y) && !holes.some((h) => inside(x, z, h))) best = { y: t, object: null, piece: 0 }
    return best
  }
  /** Is there anything within `reach` of (x, y, z) in the horizontal direction (dx, dz)? */
  const beside = (x, y, z, dx, dz, reach, skip = () => false) => {
    for (const o of grid.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) ?? []) {
      if (x < o.min[0] - reach || x > o.max[0] + reach || z < o.min[2] - reach || z > o.max[2] + reach || y < o.min[1] || y > o.max[1]) continue
      const mesh = ready(o.mesh)
      if (!o.inv) o.inv = inv.set(...o.m, 0, 0, 0, 1).invert().clone()
      ray.origin.set(x, y, z).applyMatrix4(o.inv)
      a.set(x + dx, y, z + dz).applyMatrix4(o.inv)
      const unit = a.distanceTo(ray.origin)
      ray.direction.copy(a).sub(ray.origin).normalize()
      for (const h of mesh.bvh.raycast(ray, THREE.DoubleSide, 0, reach * unit)) if (!skip(o, mesh.pieces.of[h.faceIndex])) return o
    }
    return null
  }
  /** What lies within `d` metres of the point, apart from skipped pieces: { object, piece } */
  const touch = (x, y, z, d, skip = () => false) => {
    const t = new THREE.Vector3()
    for (const o of grid.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) ?? []) {
      if (x < o.min[0] - d || x > o.max[0] + d || y < o.min[1] - d || y > o.max[1] + d || z < o.min[2] - d || z > o.max[2] + d) continue
      const mesh = ready(o.mesh)
      if (!o.inv) o.inv = inv.set(...o.m, 0, 0, 0, 1).invert().clone()
      const unit = 1 / Math.cbrt(Math.abs(M4.set(...o.m, 0, 0, 0, 1).determinant())), r = d * unit, c = new THREE.Vector3(x, y, z).applyMatrix4(o.inv)
      let found = -1
      mesh.bvh.shapecast({ intersectsBounds: (b) => b.distanceToPoint(c) <= r, intersectsTriangle: (tri, i) => { const p = mesh.pieces.of[i]; if (skip(o, p)) return false; tri.closestPointToPoint(c, t); if (t.distanceTo(c) <= r) { found = p; return true } return false } })
      if (found >= 0) return { object: o, piece: found }
    }
    return null
  }
  const inHole = (x, z) => holes.some((h) => inside(x, z, h))
  return { objects, grid, holes, put, below, beside, touch, inHole, ready, soil, THREE }
}
