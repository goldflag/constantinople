// node monuments/forums/walk.mjs [part/parts]
// Walks a person along the whole Mese under the porticoes, both sides and both ways, over every change of level.
// Prints where one gets stuck or stands at the wrong height.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { Physics } from '../../src/engine/physics.js'
import { Player } from '../../src/player/player.js'
import { L } from './portico.js'
import { ground } from './geo.js'
globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const [part, parts] = (process.argv[2] ?? '0/1').split('/').map(Number), file = readFileSync(new URL('../../public/models/mese.bin', import.meta.url)), b = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n, physics = new Physics(ground)
physics.addMesh(new Float32Array(b, base + head.collider.pos, head.collider.n * 3), new Uint32Array(b, base + head.collider.idx, head.collider.tris * 3), new THREE.Matrix4(), 'mese')
const bays = []
for (const p of head.protos) {
  const src = new Float32Array(b, base + p.instances, p.count * 13)
  if (/^(bay-|ruin)/.test(p.name)) for (let k = 0; k < p.count; k++) { const m = src.subarray(k * 13, k * 13 + 12), l = Math.hypot(m[0], m[8]); bays.push({ x: m[3], y: m[7], z: m[11], ux: m[0], uz: m[8], nx: -m[8] / l, nz: m[0] / l }) }
  if (!p.solid || !p.count) continue
  const m = new Float32Array(p.count * 12); for (let k = 0; k < p.count; k++) m.set(src.subarray(k * 13, k * 13 + 12), k * 12)
  const { min, max } = p.lods[0].mesh
  physics.addInstances({ min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } }, m, p.solid, p.solidScale)
}
// rows of adjoining bays
const cell = (x, z) => Math.round(x) + ',' + Math.round(z), starts = new Map(bays.map((q) => [cell(q.x, q.z), q])), after = (q) => { const x = q.x + q.ux * L, z = q.z + q.uz * L; for (const i of [0, -1, 1]) for (const j of [0, -1, 1]) { const o = starts.get(Math.round(x) + i + ',' + (Math.round(z) + j)); if (o && o !== q && Math.hypot(o.x - x, o.z - z) < 0.2) return o } }
const followed = new Set(bays.map(after).filter(Boolean)), rows = bays.filter((q) => !followed.has(q)).map((q) => { const r = [q]; while ((q = after(q))) r.push(q); return r })
const at = (q, u, v) => ({ x: q.x + q.ux * u + q.nx * v, z: q.z + q.uz * u + q.nz * v, y: q.y })
const player = new Player(new THREE.PerspectiveCamera(), {}, physics)
let bad = 0, way = 0, changes = 0
for (const [i, row] of rows.entries()) {
  if (i % parts !== part) continue
  for (let k = 1; k < row.length; k++) if (Math.abs(row[k].y - row[k - 1].y) > 0.03) changes++
  // along the walk and back; a long flight of steps may reach the middle of the lower bay
  const there = row.map((q, k) => { const near = [row[k - 1], q, row[k + 1]].filter(Boolean).map((o) => o.y); return { ...at(q, L / 2, -2.3), lo: q.y, hi: Math.max(...near) } }), list = [...there, ...[...there].reverse().slice(1)]
  player.keys.clear(); player.place(list[0].x, list[0].y + 0.3, list[0].z); player.keys.add('KeyW')
  for (const w of list.slice(1)) {
    const d = Math.hypot(w.x - player.feet.x, w.z - player.feet.z), limit = (d / 2.3) * 1.8 + 3
    let t = 0
    while (Math.hypot(w.x - player.feet.x, w.z - player.feet.z) > 0.3 && t < limit) { player.yaw = Math.atan2(w.x - player.feet.x, -(w.z - player.feet.z)); player.update(1 / 60); t += 1 / 60 }
    way += d
    if (t < limit && player.feet.y > w.lo - 0.12 && player.feet.y < w.hi + 0.12) continue
    if (++bad < 25) console.log(`${t < limit ? 'height' : 'stuck '} row ${i}: wanted ${w.x.toFixed(1)} ${w.y.toFixed(2)} ${w.z.toFixed(1)}, at ${player.feet.x.toFixed(1)} ${player.feet.y.toFixed(2)} ${player.feet.z.toFixed(1)}`)
    player.place(w.x, w.y + 0.3, w.z); player.keys.add('KeyW')
  }
}
console.log(`${rows.length} rows, ${bays.length} bays, part ${part + 1} of ${parts}: ${changes} changes of level both ways, ${(way / 1000).toFixed(1)} km, ${bad} problems`)
