// Walks a person through several built models at their places in the city, on the real terrain, and reports where they get stuck.
// node monuments/palace/walk.mjs great-palace,chalke "chalke:0,20,0.4" "chalke:0,0,0" "great-palace:-300,-23"…
// Waypoints are in the frame of the model named before the colon: x, z and, if given, the expected floor (checked within 0.45 m).
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { Physics } from '../../src/engine/physics.js'
import { Player } from '../../src/player/player.js'
import { height } from './ground.js'
globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const root = new URL('../../', import.meta.url), sites = Object.fromEntries(JSON.parse(readFileSync(new URL('data/sites.json', root))).map((s) => [s.id, s]))
const [ids, ...points] = process.argv.slice(2)
const physics = new Physics(height), at = (id) => { const s = sites[id] ?? { x: 0, y: 0, z: 0, yaw: 0 }; return new THREE.Matrix4().makeRotationY(s.yaw).setPosition(s.x, s.y ?? 0, s.z) }
for (const id of ids.split(',')) {
  const file = readFileSync(new URL('public/models/' + id + '.bin', root)), buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n, world = at(id)
  physics.holes.push(...(head.holes ?? []).map((h) => h.map(([x, z]) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(world); return [v.x, v.z] })))
  if (head.collider) physics.addMesh(new Float32Array(buffer, base + head.collider.pos, head.collider.n * 3), new Uint32Array(buffer, base + head.collider.idx, head.collider.tris * 3), world, id)
  for (const p of head.protos) {
    if (!p.solid || !p.count) continue
    const src = new Float32Array(buffer, base + p.instances, p.count * 13), m = new Float32Array(p.count * 12), t = new THREE.Matrix4()
    for (let k = 0; k < p.count; k++) {
      const q = src.subarray(k * 13, k * 13 + 12)
      t.set(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10], q[11], 0, 0, 0, 1).premultiply(world)
      const e = t.elements
      m.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], k * 12)
    }
    const { min, max } = p.lods[0].mesh
    physics.addInstances({ min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } }, m, p.solid, p.solidScale)
  }
}
const list = points.map((p) => { const [id, rest] = p.split(':'), [x, z, y] = rest.split(',').map(Number), m = at(id), v = new THREE.Vector3(x, y ?? 0, z).applyMatrix4(m); return { p, id, m, x: v.x, z: v.z, y: y === undefined ? undefined : v.y } })
const player = new Player(new THREE.PerspectiveCamera(), {}, physics)
player.place(list[0].x, (list[0].y ?? height(list[0].x, list[0].z)) + 0.3, list[0].z)
player.keys.add('KeyW')
let bad = 0
for (const w of list.slice(1)) {
  const limit = (Math.hypot(w.x - player.feet.x, w.z - player.feet.z) / 2.3) * 1.8 + 3
  let t = 0
  while (Math.hypot(w.x - player.feet.x, w.z - player.feet.z) > 0.3 && t < limit) { player.yaw = Math.atan2(w.x - player.feet.x, -(w.z - player.feet.z)); player.update(1 / 60); t += 1 / 60 }
  const l = player.feet.clone().applyMatrix4(w.m.clone().invert()), ok = t < limit && (w.y === undefined || Math.abs(player.feet.y - w.y) < 0.45)
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'STUCK'} ${w.p}: at ${l.x.toFixed(2)},${l.z.toFixed(2)} floor ${l.y.toFixed(2)} after ${t.toFixed(0)} s`)
  if (!ok) { player.place(w.x, (w.y ?? height(w.x, w.z)) + 0.4, w.z); player.keys.add('KeyW') }
}
process.exit(bad ? 1 : 0)
