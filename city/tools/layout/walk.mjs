// Sends a walker along random lanes of the finished layout and reports where he gets stuck.
// node tools/layout/walk.mjs [number of lanes] [seed]
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { Physics } from '../../src/engine/physics.js'
import { Player } from '../../src/player/player.js'
import { json, lengthOf, path, random, walkLine } from './lib.mjs'
import { loadWorld } from './world.mjs'
globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const [want = 150, seed = 3] = process.argv.slice(2).map(Number)
const { height, sites } = loadWorld(), physics = new Physics(height), head = json('public/data/layout.json')
const b = gunzipSync(readFileSync(path('public/data/layout.bin'))), data = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
for (const p of head.protos) for (let k = 0; k < p.count; k++) {
  const o = (p.first + k) * 9, x = data[o], y = data[o + 1], z = data[o + 2], sx = data[o + 4], sy = data[o + 5], sz = data[o + 6], c = Math.cos(data[o + 3]), s = Math.sin(data[o + 3])
  for (const [u, v, a, d, h] of p.solids) physics.addSolid({ x: x + u * sx * c + v * sz * s, z: z - u * sx * s + v * sz * c, y0: y - 3, y1: y + h * sy, a: a * sx, b: d * sz, c, s, name: p.name })
}
// Houses with open doors
{
  const file = readFileSync(path('public/models/houses.bin')), buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
  const n = new DataView(buffer).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n
  for (const p of head.protos.filter((p) => p.open)) {
    const w = m.protos.find((q) => q.name === p.name + '#walls').lods[0].mesh
    const pos = new Float32Array(buffer, base + w.pos, w.n * 3), idx = Uint32Array.from(w.wide ? new Uint32Array(buffer, base + w.idx, w.tris * 3) : new Uint16Array(buffer, base + w.idx, w.tris * 3))
    for (let k = 0; k < p.count; k++) { const o = (p.first + k) * 9; physics.addMesh(pos, idx, new THREE.Matrix4().makeRotationY(data[o + 3]).setPosition(data[o], data[o + 1], data[o + 2]), p.name) }
  }
}
// The monuments, as the browser loads them
for (const f of readdirSync(path('public/models')).filter((f) => f.endsWith('.bin') && !/^(test-|houses)/.test(f))) {
  const file = readFileSync(path('public/models/' + f)), buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
  const n = new DataView(buffer).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n
  const s = sites.find((q) => q.id === m.id) ?? { x: 0, y: 0, z: 0, yaw: 0 }, world = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(s.x, s.y, s.z), w = world.elements
  for (const h of m.holes ?? []) physics.holes.push(h.map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(world)).map((v) => [v.x, v.z]))
  if (m.collider) physics.addMesh(new Float32Array(buffer, base + m.collider.pos, m.collider.n * 3), new Uint32Array(buffer, base + m.collider.idx, m.collider.tris * 3), world, m.id)
  for (const p of m.protos) {
    if (!p.solid || !p.count) continue
    const src = new Float32Array(buffer, base + p.instances, p.count * 13), out = new Float32Array(p.count * 12)
    for (let k = 0; k < p.count; k++) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) out[k * 12 + i * 4 + j] = w[i] * src[k * 13 + j] + w[4 + i] * src[k * 13 + 4 + j] + w[8 + i] * src[k * 13 + 8 + j] + (j === 3 ? w[12 + i] : 0)
    const { min, max } = p.lods[0].mesh
    physics.addInstances({ min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } }, out, p.solid, p.solidScale)
  }
}
const lanes = head.lanes.map(([w, ...f]) => ({ w, pts: Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2], f[i * 2 + 1]]) }))
const rnd = random(seed), player = new Player(new THREE.PerspectiveCamera(), {}, physics), bad = []
let metres = 0, walked = 0
player.keys.add('KeyW')
const t0 = performance.now()
for (let n = 0; n < want && performance.now() - t0 < 50000; n++) {
  const l = lanes[Math.floor(rnd() * lanes.length)], line = walkLine(l.pts, 3)
  walked++
  const start = line[1]
  player.place(start.x, height(start.x, start.z) + 0.3, start.z)
  for (const q of line.slice(2)) {
    let t = 0
    // A person steers around a barrel: aim a little to one side when progress stops
    while (Math.hypot(q.x - player.feet.x, q.z - player.feet.z) > 0.9 && t < 9) {
      const e = t > 6 ? -0.9 : t > 3 ? 0.9 : 0
      player.yaw = Math.atan2(q.x - player.feet.x, -(q.z - player.feet.z)) + e
      player.update(1 / 30)
      t += 1 / 30
    }
    if (t >= 9) {
      const f = player.feet, around = [...new Set(physics.near(f.x, f.z).filter((o) => Math.hypot(o.x - f.x, o.z - f.z) < (o.r ?? Math.hypot(o.a, o.b)) + 0.5).map((o) => o.name ?? 'monument'))]
      // Which monument mesh is within arm's reach?
      for (const m of physics.meshes) {
        const v = new THREE.Vector3(f.x, f.y + 1, f.z).applyMatrix4(m.inverse), hit = m.box.distanceToPoint(v) < 1.2 && m.bvh.closestPointToPoint(v, {}, 0, 1.2)
        if (hit) around.push(m.id + '!')
      }
      const s = sites.map((s) => [Math.hypot(s.x - f.x, s.z - f.z), s.id]).sort((a, b) => a[0] - b[0])[0]
      bad.push(`(${f.x.toFixed(1)}, ${f.y.toFixed(1)}, ${f.z.toFixed(1)}) to (${q.x.toFixed(1)}, ${q.z.toFixed(1)}) ground ${height(f.x, f.z).toFixed(1)} w ${l.w} near ${around.join(' ')} | ${s[1]} ${s[0].toFixed(0)} m`)
      player.place(q.x, height(q.x, q.z) + 0.5, q.z)
    }
  }
  metres += lengthOf(l.pts)
}
let inside = 0
for (const d of head.open) {
  const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw)
  player.place(d.x + fx * 1.4, height(d.x + fx * 1.4, d.z + fz * 1.4) + 0.3, d.z + fz * 1.4)
  player.yaw = Math.atan2(-fx, fz)
  for (let t = 0; t < 2.6; t += 1 / 60) player.update(1 / 60)
  const deep = -((player.feet.x - d.x) * fx + (player.feet.z - d.z) * fz)
  if (deep > 1.4 && Math.abs(player.feet.y - d.y) < 0.12) inside++
  else console.log(`cannot enter ${d.name} at ${d.x}, ${d.z}: ${deep.toFixed(1)} m in, floor ${player.feet.y.toFixed(2)} instead of ${d.y}`)
}
console.log(`${inside} of ${head.open.length} open houses entered`)
console.log(`${walked} lanes, ${(metres / 1000).toFixed(1)} km, stuck ${bad.length} times, ${((performance.now() - t0) / 1000).toFixed(0)} s`)
for (const x of bad.slice(0, 40)) console.log(x)
