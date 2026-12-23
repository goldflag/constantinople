// Checks the life of the city against its colliders, in about a minute: node tools/life/check.mjs [seconds per place]
// 1 routes: do they lead through walls, is there a floor, on every line a walker may take. 2 people who stand or sit: inside something, above or below the
// floor, too close together. 3 the running simulation, with a visitor at busy places: the same questions, and whether feet slide sideways.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { unpack } from '../../kit/figure.js'
import { Cast } from '../../src/world/crowd-cast.js'
import { Crowd, decode } from '../../src/world/crowd-sim.js'
import { STAND, WALK } from '../../src/world/crowd-kinds.js'
import { json, loadCity, path, perched, surfaces, waters } from './world.mjs'

const { hypot, abs, floor, atan2, PI, sin } = Math, t0 = performance.now(), seconds = +(process.argv[2] ?? 14)
const read = (p) => { const b = readFileSync(path(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }

/** The figures as src/world/crowd-draw.js sees them, without geometry. */
export function figures() {
  const dir = 'public/models/figures/', rigs = new Map(), meshes = [], lists = ['people', 'animals'].map((n) => dir + `index-${n}.json`).filter((f) => existsSync(path(f))).map((f) => json(f))
  for (const list of lists) for (const name of list.rigs) {
    if (!existsSync(path(dir + `${list.prefix ?? ''}rig-${name}.bin`))) continue
    const { head, array } = unpack(read(dir + `${list.prefix ?? ''}rig-${name}.bin`)), B = head.bones.length, hip = Math.max(0, head.bones.findIndex((b) => /^(pelvis|hips|root)$/i.test(b.name))), h = head.bones[hip].head
    let first = 0
    rigs.set(name, { id: rigs.size, name, B, bones: head.bones, clips: new Map(head.clips.map((c) => { const m = array(Float32Array, c.at, B * 12).subarray(hip * 12, hip * 12 + 12), o = { ...c, first, hips: [0, 1, 2].map((k) => m[k * 4] * h[0] + m[k * 4 + 1] * h[1] + m[k * 4 + 2] * h[2] + m[k * 4 + 3]) }; first += c.frames + 1; return [c.name, o] })) })
  }
  for (const list of lists) for (const m of list.meshes) if (rigs.has(m.rig) && existsSync(path(dir + (list.prefix ?? '') + m.id + '.bin'))) meshes.push({ index: meshes.length, id: m.id, head: m, rig: rigs.get(m.rig) })
  return meshes
}

const city = loadCity(), { physics } = city, surface = surfaces(city), { wet } = waters(city), head = json('public/data/life.json'), b = gunzipSync(readFileSync(path('public/data/life.bin'))), life = decode(head, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), p = new THREE.Vector3()
const push = (x, y, z) => { p.set(x, y, z); physics.resolve(p); return hypot(p.x - x, p.z - z) }
/** Height of the visible floor under somebody who should stand at y; NaN where there is none within half a metre. */
const ground = (x, z, y) => { const f = physics.floor(x, z, y + 0.3); return abs(f - y) < 0.6 ? surface(x, z, f) : NaN }
const bad = {}, note = (what, where) => ((bad[what] ??= []).push(where))
const say = (title, total, ...kinds) => { console.log(title); for (const [k, limit] of kinds) { const l = bad[k] ?? []; console.log(`  ${l.length > limit ? 'BAD ' : 'ok  '} ${k}: ${l.length} of ${total}${l.length ? '   e.g. ' + l.slice(0, 3).join('  |  ') : ''}`); if (l.length > limit) process.exitCode = 1 } }

// ---------------------------------------------------------------- 1 routes
{
  const { P, routes } = life, F = 10
  let points = 0, metres = 0
  routes.forEach((r, ri) => {
    const wall = [], off = [], water = [], a = r.first
    metres += r.length
    for (let i = 0; i < r.points; i++) {
      const q = (a + i) * F, w = (a + ((i + 1) % r.points)) * F, l = hypot(P[w] - P[q], P[w + 2] - P[q + 2])
      if (l > 5) wall.push([P[q], P[q + 2]])
      for (let s = 0.25; s < l; s += 1.1) {
        const t = s / l, m = (k) => P[q + k] + (P[w + k] - P[q + k]) * t
        points++
        for (const u of [m(3), 0, m(4)]) {
          const h = (o) => P[o + 1] + (u < 0 ? -u * P[o + 5] : u * P[o + 6]), x = m(0) + m(8) * u, z = m(2) + m(9) * u, y = h(q) + (h(w) - h(q)) * t
          if (wet(x, z, y)) water.push([x, z])
          if (push(x, y, z) > 0.1) wall.push([x, z, ri])
          else if (!u) { const g = ground(x, z, y); if (!(abs(g - y) < 0.09)) off.push([x, z, (g - y).toFixed(2)]) }
          if (abs(u) < 0.05) break
        }
      }
    }
    const at = (l) => `${WALK[r.kind].name} ${ri} at ${l[0].map((v) => (+v).toFixed(1)).join(', ')} (${l.length}x)`
    if (water.length) note('routes through water or over the rim of a basin', at(water))
    if (wall.length > 2) note('routes that touch walls or furniture', at(wall))
    if (off.length > r.points * 0.06 + 2) note('routes with feet more than 9 cm off the floor', at(off))
  })
  console.log(`${routes.length} routes, ${(metres / 1000).toFixed(0)} km, ${points} places tested, ${((performance.now() - t0) / 1000).toFixed(0)} s`)
  say('Routes', routes.length, ['routes that touch walls or furniture', routes.length * 0.01], ['routes with feet more than 9 cm off the floor', routes.length * 0.02], ['routes through water or over the rim of a basin', 0])
}

// ---------------------------------------------------------------- 2 people who stay
/** Is the clip one that the mesh was made for? */
const knows = (o) => !o.knows || o.beast || o.tow || o.knows.includes(o.clip.name)
const cast = new Cast(figures()), crowd = new Crowd(life, cast), standing = [...crowd.cells.values()].flatMap((c) => c.list)
{
  const near = new Map(), K = (x, z) => floor(x / 3) * 65536 + floor(z / 3)
  for (const o of standing) {
    const at = `${o.kind} ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`
    { const w = wet(o.x, o.z, o.y); if (w) note('in water or on the rim of a basin', at + ' ' + w) }
    if (!knows(o)) note('doing what the figure cannot do', at + ' ' + o.clip.name)
    if (!o.seat) { if (push(o.x, o.y, o.z) > 0.1) note('standing inside something', at); const g = ground(o.x, o.z, o.y); if (!(abs(g - o.y) < 0.06)) note('standing above or below the floor', at + ' ' + (g - o.y).toFixed(2)); if (!o.beast && perched(physics, o.x, o.y, o.z)) note('standing on furniture', at + ' y ' + o.y.toFixed(1)) }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of near.get(K(o.x + i * 3, o.z + j * 3)) ?? []) if (hypot(q.x - o.x, q.z - o.z) < (o.radius + q.radius) * 0.75 && abs(q.y - o.y) < 1) note('standing in each other', at)
    const k = K(o.x, o.z)
    near.has(k) ? near.get(k).push(o) : near.set(k, [o])
  }
  say('Those who stand, sit or sell', standing.length, ['standing inside something', standing.length * 0.005], ['standing above or below the floor', standing.length * 0.005], ['standing on furniture', standing.length * 0.001], ['standing in each other', standing.length * 0.003], ['in water or on the rim of a basin', 0], ['doing what the figure cannot do', 0])
}

// ---------------------------------------------------------------- 3 the simulation
{
  const places = [['Mese', -300, 31], ['Mese west', -1050, -48], ['Forum of Constantine', -720, 20], ['Forum of Theodosius', -1400, -110], ['Forum Bovis', -2420, 0], ['Strategion', -365, -560], ['wharf', -1098, -1160], ['Augustaion', -80, 66], ['atrium', -66, -40], ['nave', -3, -4, 33], ['Makros Embolos', -1050, -300], ['lane', -1300, 60], ['Philadelphion', -1905, -160], ['gate of Pege', -4893, 275], ['Holy Apostles', -2590, -1296]]
  let looked = 0, slowest = 0, spent = 0, steps = 0, ghosts = 0
  const dt = 1 / 30
  for (const [name, x, z, y0] of places) {
    const y = physics.floor(x, z, y0 ? y0 + 1 : city.height(x, z) + 1.6)
    for (let k = 0; k * dt < seconds; k++) {
      // The visitor walks slowly to and fro
      const vx = x + 5 * sin(k * dt * 0.25), t = performance.now()
      crowd.step(dt, vx, y, z)
      const ms = performance.now() - t
      if (k > 20) { spent += ms; steps++; slowest = Math.max(slowest, ms) }
      if (k < 90 || k % 15) continue
      const list = crowd.live.filter((o) => o.away < 42)
      for (const o of list) {
        looked++
        const at = `${name}: ${o.role} ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`
        if (o.ghost > 0) ghosts++
        if (push(o.x, o.y, o.z) > 0.1) note('walking inside something', at)
        if (wet(o.x, o.z, o.y)) note('walking in water or on the rim of a basin', at)
        if (!knows(o)) note('moving as the figure cannot move', at + ' ' + o.clip.name)
        const g = ground(o.x, o.z, o.y)
        if (!(abs(g - o.y) < 0.09)) note('walking above or below the floor', at + ' ' + (g - o.y).toFixed(2))
        if (o.v > 0.5) { const a = atan2(o.vx, -o.vz) - o.yaw; if (abs(a - 2 * PI * Math.round(a / (2 * PI))) > 0.9) note('feet that slide sideways', at) }
        for (const q of list) if (q.id < o.id && q.unit !== o.unit && abs(q.x - o.x) < 1.5) { const need = (o.radius + q.radius) * 0.72; if (hypot(q.x - o.x, q.z - o.z) < need && abs(q.y - o.y) < 1) note('walking through each other', at + ' / ' + q.role) }
        crowd.around(o.x, o.z, 0.8, (q) => { if (hypot(q.x - o.x, q.z - o.z) < (o.radius + q.radius) * 0.7 && abs(q.y - o.y) < 1) note('walking through people who stand', at + ' / ' + q.kind) })
      }
    }
  }
  say(`Simulation at ${places.length} places, ${seconds} s each`, looked, ['walking inside something', looked * 0.005], ['walking in water or on the rim of a basin', 0], ['moving as the figure cannot move', 0], ['walking above or below the floor', looked * 0.01], ['walking through each other', looked * 0.01], ['walking through people who stand', looked * 0.01], ['feet that slide sideways', looked * 0.01])
  console.log(`  passing through others after a long wait: ${ghosts}. One step takes ${(spent / steps).toFixed(2)} ms on average, ${slowest.toFixed(1)} ms at most.`)
}
const people = crowd.all.filter((o) => !o.beast && !o.tow), beasts = crowd.all.filter((o) => o.beast)
console.log(`${people.length} people (${people.filter((o) => o.still).length} in one place), ${beasts.length} animals, ${cast.byRole.size} roles with meshes, kinds: ${STAND.length} + ${WALK.length}`)
{
  // Floors and walls move with every build of a monument
  const age = (f) => statSync(path(f)).mtimeMs, newer = readdirSync(path('public/models')).filter((f) => f.endsWith('.bin') && age('public/models/' + f) > age('public/data/life.bin'))
  if (newer.length) console.log(`Newer than the life data: ${newer.join(', ')}. If something is wrong above, run node tools/life/build.mjs first.`)
}
console.log(process.exitCode ? 'There are problems.' : 'All well.', `${((performance.now() - t0) / 1000).toFixed(0)} s`)
