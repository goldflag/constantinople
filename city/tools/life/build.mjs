// Lays out the life of the city: who stands, sits and sells where, and the routes of all who walk. node tools/life/build.mjs [number of threads]
// Writes public/data/life.json and life.bin (read by src/world/crowd-sim.js). Run it again when houses, lanes or monuments have moved; takes about two minutes.
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { WALK, POINT, SPOT, walk } from '../../src/world/crowd-kinds.js'
import { Nav } from './nav.mjs'
import { loadCity, path, surfaces } from './world.mjs'
const { round, floor, max, min, hypot, abs } = Math

if (!isMainThread) {
  const city = loadCity(), nav = new Nav(city, surfaces(city))
  for (const b of workerData) nav.block(b)
  parentPort.on('message', (g) => {
    let way = null
    for (const guide of [g.guide, ...(g.alt ?? [])]) {
      const y = g.y ?? city.height(guide[0][0], guide[0][1]) + 0.3, line = nav.follow(guide, y, g)
      if (line) { way = nav.finish(line, { r: g.r, wide: g.r > 0.5 ? 0.8 : 1.8 }); break }
    }
    if (nav.cells.size > 2.5e6) nav.cells.clear()
    parentPort.postMessage({ id: g.id, way })
  })
} else {
  const { places } = await import('./places.mjs'), { guides } = await import('./guides.mjs'), { network } = await import('./network.mjs')
  const t0 = performance.now(), said = (t) => console.log(((performance.now() - t0) / 1000).toFixed(1) + ' s  ' + t)
  const city = loadCity(), surface = surfaces(city), nav = new Nav(city, surface), net = await network(city), blocks = [], block = nav.block.bind(nav)
  nav.block = (o) => (blocks.push({ ...o }), block(o))
  const spots = places(city, nav, surface, net).list, list = guides(city, net)
  said(`${spots.length} stay in place, ${list.length} routes to find`)
  const ways = await new Promise((ok) => {
    const out = [], queue = list.map((g, id) => ({ ...g, id })).sort((a, b) => b.guide.length - a.guide.length), n = +(process.argv[2] ?? 6)
    let open = list.length, next = 0
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL(import.meta.url), { workerData: blocks }), give = () => { if (next < queue.length) w.postMessage(queue[next++]); else if (!open) w.terminate() }
      w.on('message', ({ id, way }) => { out[id] = way; if (--open % 200 === 0) said(open + ' left'); give(); if (!open) ok(out) })
      w.on('error', (e) => { console.error(e); process.exit(1) })
      for (let k = 0; k < 3; k++) give()
    }
  })
  // ---------------------------------------------------------------- pack
  const routes = [], bytes = [], lost = {}, count = {}
  let points = 0, metres = 0
  ways.forEach((way, id) => {
    const g = list[id]
    if (!way) return void (lost[g.kind] = (lost[g.kind] ?? 0) + 1)
    let L = 0
    way.forEach((p, i) => { const q = way[(i + 1) % way.length]; L += hypot(q.x - p.x, q.z - p.z) })
    if (L < 14) return void (lost[g.kind] = (lost[g.kind] ?? 0) + 1)
    // Points further apart than the numbers can hold do not occur: the way is kept every 3.6 m at the latest
    const start = [round(way[0].x * 100), round(way[0].y * 1000), round(way[0].z * 100)], b = new DataView(new ArrayBuffer(way.length * POINT)), at = [...start]
    way.forEach((p, i) => {
      const q = [round(p.x * 100), round(p.y * 1000), round(p.z * 100)], o = i * POINT
      for (let k = 0; k < 3; k++) { const d = q[k] - at[k]; if (abs(d) > 32767) throw new Error('Step too long on route ' + id); b.setInt16(o + k * 2, d, true); at[k] = q[k] }
      b.setUint8(o + 6, min(255, round(-p.lo * 100))), b.setUint8(o + 7, min(255, round(p.hi * 100)))
      b.setInt8(o + 8, max(-127, min(127, round(p.sl * 200)))), b.setInt8(o + 9, max(-127, min(127, round(p.sr * 200))))
    })
    bytes.push(new Uint8Array(b.buffer))
    routes.push([walk(g.kind), max(1, min(g.n, floor(L / 1.6))), way.length, ...start, round(L * 10) / 10])
    count[g.kind] = (count[g.kind] ?? 0) + routes.at(-1)[1]
    points += way.length
    metres += L
  })
  const S = new Float32Array(spots.length * SPOT)
  spots.forEach((o, i) => S.set([o.x, o.y, o.z, o.yaw, o.kind, o.h, o.group, 0], i * SPOT))
  const birds = await import('./pigeons.mjs'), flocks = birds.default(city, nav), smoke = birds.smoke(city)
  const all = Buffer.concat([Buffer.from(S.buffer), ...bytes.map((b) => Buffer.from(b.buffer))]), z = gzipSync(all, { level: 9 })
  writeFileSync(path('public/data/life.bin'), z)
  writeFileSync(path('public/data/life.json'), JSON.stringify({ format: 1, spots: spots.length, routes, flocks, smoke, bells: ['p-semantron', 'sc-semantron'].flatMap((n) => (city.places.get(n) ?? []).map((o) => [round(o.x), round(o.z)])), kinds: WALK.map((w) => w.name) }))
  said(`${routes.length} routes, ${(metres / 1000).toFixed(0)} km, ${points} points, ${(z.length / 1e6).toFixed(2)} MB`)
  console.log('units on the move', count, Object.values(count).reduce((a, b) => a + b, 0), '\nnot found', lost)
  process.exit(0)
}
