// Walks a person through a built model without a browser and reports where they get stuck.
// node tools/walk.mjs <id> "x,z[,y]" "x,z[,y]" …   model-local waypoints. The first may give the starting floor height y;
// on later ones y is the expected floor height, checked within 0.4 m.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics.js'
import { Player } from '../src/player/player.js'
globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const [id, ...points] = process.argv.slice(2)
const file = readFileSync(new URL('../public/models/' + id + '.bin', import.meta.url))
const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n
const physics = new Physics(() => -0.02)
physics.holes = head.holes
if (head.collider) physics.addMesh(new Float32Array(buffer, base + head.collider.pos, head.collider.n * 3), new Uint32Array(buffer, base + head.collider.idx, head.collider.tris * 3), new THREE.Matrix4(), id)
for (const p of head.protos) {
  if (!p.solid || !p.count) continue
  const src = new Float32Array(buffer, base + p.instances, p.count * 13), m = new Float32Array(p.count * 12)
  for (let k = 0; k < p.count; k++) m.set(src.subarray(k * 13, k * 13 + 12), k * 12)
  const { min, max } = p.lods[0].mesh
  physics.addInstances({ min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } }, m, p.solid, p.solidScale)
}
const player = new Player(new THREE.PerspectiveCamera(), {}, physics)
const list = points.map((p) => p.split(',').map(Number))
player.place(list[0][0], list[0][2] ?? 0.5, list[0][1])
let bad = 0
const say = () => `(${player.feet.x.toFixed(2)}, ${player.feet.z.toFixed(2)}) floor ${player.feet.y.toFixed(2)}`
console.log(`start ${say()}`)
player.keys.add('KeyW')
for (const [x, z, y] of list.slice(1)) {
  const limit = (Math.hypot(x - player.feet.x, z - player.feet.z) / 2.3) * 1.8 + 3
  let t = 0
  while (Math.hypot(x - player.feet.x, z - player.feet.z) > 0.25 && t < limit) {
    player.yaw = Math.atan2(x - player.feet.x, -(z - player.feet.z))
    player.update(1 / 60)
    t += 1 / 60
  }
  const ok = t < limit && (y === undefined || Math.abs(player.feet.y - y) < 0.4)
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'STUCK'} to ${x},${z}${y === undefined ? '' : ' y ' + y}: ${say()} after ${t.toFixed(1)} s`)
}
process.exit(bad ? 1 : 0)
