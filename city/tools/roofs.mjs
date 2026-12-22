// node tools/roofs.mjs <id> [volume,…]
// From every room, look up: does a ray meet the underside of a roof (tiles, lead) or open sky before a ceiling or vault?
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const root = new URL('../', import.meta.url).pathname, req = createRequire(root + 'package.json')
const THREE = await import(root + 'node_modules/three/build/three.module.js'), { MeshBVH } = await import(root + 'node_modules/three-mesh-bvh/src/index.js'), { M } = await import(root + 'kit/materials.js')
const [id, only] = process.argv.slice(2), f = readFileSync(root + `public/models/${id}.bin`), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length)
const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n
const names = Object.fromEntries(Object.entries(M).map(([k, v]) => [v, k])), vols = h.volumes.filter((_, i) => only === undefined || only.split(',').map(Number).includes(i))
const P = [], T = [], O = [], I = []
const inside = (min, max) => vols.some((v) => max.every((c, k) => c > v.min[k] - 1) && min.every((c, k) => c < v.max[k] + 1))
const add = (m, X, name) => {
  const src = new Float32Array(b, base + m.pos, m.n * 3), idx = m.wide ? new Uint32Array(b, base + m.idx, m.tris * 3) : new Uint16Array(b, base + m.idx, m.tris * 3), o = P.length / 3
  const mat = new Int8Array(b, base + m.nor, m.n * 4)
  for (let i = 0; i < m.n; i++) { const [x, y, z] = src.subarray(i * 3, i * 3 + 3); if (X) P.push(X[0] * x + X[1] * y + X[2] * z + X[3], X[4] * x + X[5] * y + X[6] * z + X[7], X[8] * x + X[9] * y + X[10] * z + X[11]); else P.push(x, y, z) }
  for (let i = 0; i < idx.length; i += 3) { I.push(o + idx[i], o + idx[i + 1], o + idx[i + 2]); T.push(mat[idx[i] * 4 + 3] & 63); O.push(name) }
}
if (process.env.KEYS) { console.log(Object.keys(h.parts[0].mesh), JSON.stringify(h.volumes[0])); process.exit() }
for (const p of h.parts) if (p.near <= 5 && p.far > 5 && inside(p.mesh.min, p.mesh.max)) add(p.mesh, null, p.name)
for (const p of h.protos) { const m = p.lods[Math.min(1, p.lods.length - 1)].mesh, s = new Float32Array(b, base + p.instances, p.count * 13), R = Math.hypot(...m.max.map((c, k) => Math.max(Math.abs(c), Math.abs(m.min[k]))))
  for (let k = 0; k < p.count; k++) { const X = s.subarray(k * 13, k * 13 + 12), q = R * Math.hypot(X[0], X[4], X[8]) * 1.5, c = [X[3], X[7], X[11]]; if (inside(c.map((v) => v - q), c.map((v) => v + q))) add(m, X, p.name) } }
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1))
const bvh = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), out = {}
let total = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const front = (o, d) => { ray.origin.copy(o); ray.direction.set(...d); const q = bvh.raycastFirst(ray, THREE.DoubleSide); return q && q.face.normal.dot(ray.direction) < 0 && !['lead', 'rooftile', 'planks'].includes(d[1] ? names[T[q.faceIndex]] : '') ? 1 : 0 }
const at = new THREE.Vector3()
for (const v of vols) for (let k = 0; k < 9000; k++) {
  ray.origin.set(...[0, 2].reduce((o, i) => (o[i] = v.min[i] + 1.3 + rnd() * Math.max(0, v.max[i] - v.min[i] - 2.6), o), [0, 0, 0])); ray.origin.y = Math.max(0, v.min[1]) + 1.7
  if (k % 6 === 0 || !at.ok) { at.copy(ray.origin); let c = 0; for (let j = 0; j < 8; j++) c += front(at, [Math.cos(j * 0.785 + 0.2), 0, Math.sin(j * 0.785 + 0.2)]); at.ok = c >= 7 && front(at, [0, 1, 0]) }
  if (!at.ok) continue
  ray.origin.copy(at)
  const u = 0.35 + 0.65 * rnd(), a = rnd() * 6.283, q = Math.sqrt(1 - u * u); ray.direction.set(q * Math.cos(a), u, q * Math.sin(a))
  const back = bvh.raycastFirst(ray, THREE.DoubleSide); if (!back) continue // outdoors
  const hit = bvh.raycastFirst(ray, THREE.FrontSide); total++
  const what = !hit ? 'SKY' : names[T[hit.faceIndex]]
  if (what === 'SKY' || what === 'lead' || what === 'rooftile') { const p = hit ? hit.point : back.point, key = `${what} ${O[(hit ?? back).faceIndex]}`; if (process.env.RAY && key.startsWith(process.env.RAY)) console.log('   from', at.toArray().map((c) => c.toFixed(1)).join(','), 'yaw', (Math.atan2(ray.direction.x, -ray.direction.z) * 57.3).toFixed(0), 'pitch', (Math.asin(ray.direction.y) * 57.3).toFixed(0)); (out[key] ??= []).push([p.x, p.y, p.z].map((c) => +c.toFixed(1))) }
}
console.log(`${id}: ${total} rays`); for (const [k, l] of Object.entries(out).sort((a, b) => b[1].length - a[1].length).slice(0, 9)) if (l.length > 1) console.log(`   ${l.length} ${k}  e.g. ${JSON.stringify([l[0], l[l.length >> 1], l[l.length - 1]])}`)
