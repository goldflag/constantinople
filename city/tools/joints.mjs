// node tools/joints.mjs [every nth]
// Looks at every place where the floor of the Mese porticoes changes level, from the street and from the walk on both sides: does a sight
// line meet the back of a surface, that is, does a step or a wall end open or hang in the air? Also: do goods stand where steps are?
import { readFileSync } from 'node:fs'
const root = new URL('../', import.meta.url).pathname
const THREE = await import(root + 'node_modules/three/build/three.module.js'), { MeshBVH } = await import(root + 'node_modules/three-mesh-bvh/src/index.js')
const { D, L } = await import(root + 'monuments/forums/portico.js'), { ground } = await import(root + 'monuments/forums/geo.js')
const { M } = await import(root + 'kit/materials.js'), mats = Object.fromEntries(Object.entries(M).map(([k, v]) => [v, k]))
const nth = Number(process.argv[2] ?? 1), f = readFileSync(root + 'public/models/mese.bin'), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n
const items = [], grid = new Map(), key = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12)
for (const p of h.protos) {
  const level = /^(shop|low|arc|up|st-)/.test(p.name) ? 1 : 0, m = p.lods[Math.min(level, p.lods.length - 1)].mesh, s = new Float32Array(b, base + p.instances, p.count * 13)
  const mesh = { pos: new Float32Array(b, base + m.pos, m.n * 3), idx: m.wide ? new Uint32Array(b, base + m.idx, m.tris * 3) : new Uint16Array(b, base + m.idx, m.tris * 3), mat: new Int8Array(b, base + m.nor, m.n * 4) }
  for (let k = 0; k < p.count; k++) { const X = s.subarray(k * 13, k * 13 + 12), i = { name: p.name, X, mesh }; items.push(i); const g = key(X[3], X[11]); (grid.get(g) ?? grid.set(g, []).get(g)).push(i) }
}
const around = (x, z, r) => { const o = [], c = Math.ceil(r / 12); for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const q of grid.get(key(x + i * 12, z + j * 12)) ?? []) if (Math.hypot(q.X[3] - x, q.X[11] - z) < r) o.push(q); return o }
// joints: bays that meet with different floors
const bays = items.filter((i) => /^(bay-|ruin)/.test(i.name)), joints = []
for (const q of bays) { const ux = q.X[0], uz = q.X[8], ex = q.X[3] + ux * L, ez = q.X[11] + uz * L; for (const o of around(ex, ez, 0.1)) if (o !== q && /^(bay-|ruin)/.test(o.name) && Math.abs(o.X[7] - q.X[7]) > 0.03) joints.push({ x: ex, z: ez, a: q, b: o, low: Math.min(o.X[7], q.X[7]), high: Math.max(o.X[7], q.X[7]) }) }
const ray = new THREE.Ray(), found = {}, where = {}
let rays = 0, goods = 0, blocked = 0
for (const [i, j] of joints.entries()) {
  if (i % nth) continue
  const P = [], I = [], names = [], t = j.b.X, l = Math.hypot(t[0], t[8]), ux = t[0] / l, uz = t[8] / l, at = (u, v, y) => [j.x + u * ux - v * uz, y, j.z + u * uz + v * ux]
  for (const q of around(j.x, j.z, 13)) { const o = P.length / 3, { pos, idx } = q.mesh, X = q.X; for (let k = 0; k < pos.length; k += 3) { const x = pos[k], y = pos[k + 1], z = pos[k + 2]; P.push(X[0] * x + X[1] * y + X[2] * z + X[3], X[4] * x + X[5] * y + X[6] * z + X[7], X[8] * x + X[9] * y + X[10] * z + X[11]) } for (let k = 0; k < idx.length; k += 3) { I.push(o + idx[k], o + idx[k + 1], o + idx[k + 2]); names.push(q.name + ' ' + mats[q.mesh.mat[idx[k] * 4 + 3] & 63]) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1))
  const bvh = new MeshBVH(g, { indirect: true })
  // eyes: in the street beside the joint and in the walk before and behind it
  const road = ground(...[0, 2].map((k) => at(0, 5, 0)[k])), eyes = [at(-4, 4.4, road + 1.7), at(4, 4.4, road + 1.7), at(0.6, 5.5, road + 1.7), at(-3.4, -2.2, j.a.X[7] + 1.7), at(3.4, -2.2, j.b.X[7] + 1.7), at(-3, -0.9, j.a.X[7] + 1.7), at(3, -3.6, j.b.X[7] + 1.7)]
  for (const e of eyes) {
    // an eye that happens to be inside a pier or a cart sees only backs
    let inside = 0
    for (let k = 0; k < 8; k++) { ray.origin.set(...e); ray.direction.set(Math.cos(k * 0.785 + 0.1), 0.02, Math.sin(k * 0.785 + 0.1)); const q = bvh.raycastFirst(ray, THREE.DoubleSide); if (q && q.distance < 1 && q.face.normal.dot(ray.direction) > 0) inside++ }
    if (inside > 1) { blocked++; continue }
    for (let u = -2; u <= 2.01; u += 0.5) for (const [v0, v1, y0, y1] of [[-4.6, 2.6, j.low - 0.6, j.high + 0.3], [-4.6, 0.3, j.low + 5.4, j.high + 6.3]]) for (let a = 0; a < 7; a++) for (let c = 0; c < 4; c++) {
    const p = at(u + 0.07, v0 + ((v1 - v0) * (a + 0.5)) / 7, y0 + ((y1 - y0) * (c + 0.5)) / 4)
    ray.origin.set(...e); ray.direction.set(p[0] - e[0], p[1] - e[1], p[2] - e[2]).normalize(); rays++
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide); if (!hit || hit.distance < 0.05 || hit.distance > 12) continue
    if (ground(hit.point.x, hit.point.z) > hit.point.y) continue
    if (hit.face.normal.dot(ray.direction) > 0.02) { const k = names[hit.faceIndex]; found[k] = (found[k] ?? 0) + 1; (where[k] ??= new Map()).set(i, [...at(0, 0, j.low), hit.point.x, hit.point.y, hit.point.z].map((q) => q.toFixed(1)).join(' ') + ' from ' + e.map((q) => q.toFixed(1)).join(' ')) }
  }
  }
  // steps across the walk and what stands on them
  for (const s of around(j.x, j.z, 3.5).filter((q) => q.name === 'cross-step')) for (const q of around(j.x, j.z, 8)) {
    if (!/^(shop-|bench|jars|baskets|sacks|crates)/.test(q.name)) continue
    const X = q.X, dx = s.X[3] - X[3], dz = s.X[11] - X[11], k = Math.hypot(X[0], X[8]), u = (dx * X[0] + dz * X[8]) / k, v = (dx * X[2] + dz * X[10])
    if (/^shop-/.test(q.name) ? u > 0.1 && u < L * k - 0.1 && Math.abs(v) < 1 && s.X[7] > X[7] - 0.02 : Math.abs(u) < 0.9 && Math.hypot(X[3] - j.x, X[11] - j.z) < 5 && v > -0.4 && v < 4.4) goods++
  }
}
console.log(`${joints.length} changes of level (0.03 to ${Math.max(...joints.map((j) => j.high - j.low)).toFixed(2)} m), ${rays} sight lines, ${blocked} eyes skipped`)
console.log(goods ? `${goods} steps with goods in the way` : 'no goods on or in front of steps')
if (!Object.keys(found).length) console.log('no open sides')
for (const [k, c] of Object.entries(found).sort((a, b) => b[1] - a[1])) console.log(`   back of ${k}: ${c} lines at ${where[k].size} joints, e.g. joint | hit: ${[...where[k].values()].slice(0, 3).join(' | ')}`)
