// node tools/layout/build.mjs [--map file.png x0 z0 x1 z1 scale]   --draft: only the figures and the map, no files   --out <folder>: write there and not into public/data
// Builds the ordinary city from data/geo.json, data/sites.json, monuments/forums/footprint.json and the height map.
// Deterministic. Writes public/data/{layout,plots}.{json,bin}, ground.bin, ground-city.webp, ground-wide.webp.
import { writeFileSync } from 'node:fs'
import { catalog } from '../../monuments/fabric/catalog.js'
import { open } from '../../monuments/fabric/rooms.js'
import { list as props } from '../../monuments/fabric/props.js'
import { G, MAP } from '../../src/world/ground-kinds.js'
import { BIT, Region, atan2, bounds, clamp, hash2, hypot, inside, lengthOf, max, overlap, round, segment, smooth, target, walkLine } from './lib.mjs'
import { field, lanes, paintStreets } from './lanes.mjs'
import { Builder, backs, houses, infill, openHouses } from './houses.mjs'
import { Dressing } from './yards.mjs'
import { Estates } from './estates.mjs'
import { lived } from './lived.mjs'
import { loadWorld, obstacles } from './world.mjs'
import { cityPlots, fields, plant } from './plots.mjs'
import { alongWalls, base, distances, writeGround } from './ground.mjs'
import { wallRun } from '../../monuments/walls/place.js'
import { writeLayout, writePlots } from './output.mjs'
import { coverage, picture } from './review.mjs'

const t0 = performance.now()
let t1 = t0
const draft = process.argv.includes('--draft')
const say = (what, more = '') => (console.log(what.padEnd(12), String(round(performance.now() - t1)).padStart(6) + ' ms', more), (t1 = performance.now()))
const world = loadWorld(), { geo, height, info } = world
const models = [...catalog(), ...open()], protos = models.map((h) => h.info)
// Where the openings of the simple houses are, for what is put against their walls
const openings = new Map(models.filter((h) => h.spec?.blocks?.length === 1).map((h) => [h.info.name, h.spec.blocks[0].floors.map((f) => f.open)]))
const table = [
  ...protos.map((p) => ({ name: p.name, kind: p.kind, h: p.h, open: p.open, solids: p.open ? [] : p.boxes.map((b) => [b.x, b.z, b.w / 2, b.d / 2, b.h]) })),
  ...props.map((p) => ({ name: p.name, kind: 'prop', h: p.solid?.[2] ?? 0, solids: p.solid ? [[0, p.solid[3], p.solid[0], p.solid[1], p.solid[2]]] : p.name.startsWith('p-wall') ? [[0, 0, p.name.endsWith('-long') ? 4.5 : 1.5, 0.2, 2]] : p.name === 'p-wattle' ? [[0, 0, 1.5, 0.06, 1.1]] : [] })),
]
const surface = (f) => (l) => {
  const mid = l.pts[l.pts.length >> 1], d = f.density(...mid), r = hash2(round(mid[0]), round(mid[1]), 3)
  if (l.kind === 'mese') return G.slabs
  if (l.kind === 'major') return d > 0.35 ? G.slabs : G.lane
  if (l.kind === 'minor') return d > 0.45 ? G.cobble : d > 0.25 && r < 0.4 ? G.cobble : G.lane
  if (l.kind === 'path') return G.lane
  return r < d * 0.75 ? G.cobble : r < d * 0.75 + 0.14 ? G.gravel : G.lane
}
const L = geo.walls.land, outer = [...L.moat], city = [...L.inner, ...L.blachernae.line, [-2800, -3500], [700, -1000], [800, 600], [-2600, 800]]
const walled = (x, z) => inside(city, x, z)
const quays = [...geo.harbours.filter((h) => !/built over/.test(h.state)).map((h) => h.poly), geo.walls.sea.goldenHorn.line]

function quarter(region, { convents = 0, seed = 5, hamlets = true, map = false, streets = null }) {
  obstacles(region, world)
  const geo = streets ? { ...world.geo, streets } : world.geo
  const f = field(region, geo, height), plain = f.density
  // Villages along the roads outside the walls
  if (hamlets) {
    const spots = []
    for (const s of geo.streets) for (const p of walkLine(s.points, 40)) {
      if (plain(p.x, p.z) > 0.06 || walled(p.x, p.z) || region.at(p.x, p.z) < 0 || height(p.x, p.z) < 3) continue
      if (spots.every((q) => hypot(q.x - p.x, q.z - p.z) > 760) && L.moat.every((q) => hypot(q[0] - p.x, q[1] - p.z) > 230)) spots.push({ x: p.x, z: p.z, r: 85 + 60 * hash2(round(p.x), round(p.z), 6) })
    }
    f.density = (x, z) => spots.reduce((d, q) => max(d, 0.44 * smooth(q.r * 1.5, q.r * 0.6, hypot(q.x - x, q.z - z))), plain(x, z))
    f.hamlets = spots
  }
  const b = new Builder(region, height, protos, seed + 1), d = new Dressing(b, f)
  const estates = new Estates(d, geo, walled, world.core)
  if (map) estates.reserve(46, 12), say('estates', estates.list.length + ' places kept free')
  const net = lanes(region, geo, height, f, map ? world.passages : [], seed)
  for (const q of net.squares) q.surface = hash2(round(q.x), round(q.z), 4) < 0.6 ? G.square : G.cobble
  paintStreets(region, net.lanes, net.squares, surface(f), world.paved)
  // Nothing in front of the viewpoints of the monuments: visitors arrive there
  if (map) for (const { x, z, yaw } of world.built.stops) region.box(x - 9, z - 9, x + 9, z + 9, (k, X, Z) => {
    const s = -(X - x) * Math.sin(yaw) - (Z - z) * Math.cos(yaw), t = Math.abs((X - x) * Math.cos(yaw) - (Z - z) * Math.sin(yaw))
    if (s > -1.6 && s < 7 && t < 1.6 + Math.max(0, s) * 0.2 && !(region.mask[k] & BIT.street)) region.mask[k] |= BIT.site
  })
  if (map) say('lanes', `${net.lanes.length} lanes, ${round(net.lanes.reduce((s, l) => s + lengthOf(l.pts), 0) / 1000)} km, ${net.squares.length} squares, ${f.hamlets?.length ?? 0} hamlets`)
  const rich = estates.build()
  const churches = d.churches(net.lanes, net.squares), monks = convents ? d.monasteries(walled, convents) : 0
  if (map) say('churches', churches + ' churches, ' + monks + ' monasteries, ' + rich.convent + ' convents in the city, ' + rich.oikos + ' great houses')
  const doors = map ? openHouses(b, net.lanes, f, { 'tavern-01': 14, 'bakery-01': 10, 'painter-01': 6, 'glass-01': 5, 'yard-01': 10 }) : []
  if (map) say('open', doors.length + ' houses to enter')
  const rims = net.squares.flatMap((q, i) => q.ring.map((p, k) => {
    const o = q.ring[(k + 1) % 4], dx = o[0] - p[0], dz = o[1] - p[1], side = -dz * ((p[0] + o[0]) / 2 - q.x) + dx * ((p[1] + o[1]) / 2 - q.z) > 0 ? 1 : -1
    return { id: 80000 + i * 4 + k, pts: [p, o], w: 0, kind: 'square', edge: side }
  }))
  houses(b, [...net.lanes, ...rims], f, { harbours: quays })
  if (map && world.core) f.core = world.core
  const second = backs(b, f, { harbours: quays }), more = infill(b, f)
  if (map) say('backs', second + ' houses round courts behind the lanes, ' + more + ' wings, workshops and sheds')
  const count = {}
  for (const h of b.houses) count[h.p.kind] = (count[h.p.kind] ?? 0) + 1
  if (map) say('houses', b.houses.length + ' ' + JSON.stringify(count))
  const back = d.backDoors()
  d.frontages(net.lanes)
  d.yards()
  d.gardens()
  d.streetLife(net.lanes, net.squares, geo.harbours.map((h) => h.poly))
  d.steps(net.lanes)
  if (map) {
    if (world.paved.length) say('crossing', d.flights(world.paved, world.built.flights) + ' step blocks'), d.market(world.crossing)
    // Graveyards by the roads outside the gates
    const graves = L.gates.map((g) => g.at ?? g).filter((g) => Array.isArray(g) || g.x !== undefined).map((g) => (Array.isArray(g) ? g : [g.x, g.z]))
    const spots = []
    for (const [x, z] of graves) for (const s of geo.streets) for (const p of walkLine(s.points, 30)) {
      const e = Math.min(...L.moat.map((q, i) => (i ? segment(p.x, p.z, L.moat[i - 1], q) : 1e9)))
      if (hypot(p.x - x, p.z - z) < 260 && !walled(p.x, p.z) && e > 45 && e < 160 && spots.every((q) => hypot(q[0] - p.x, q[1] - p.z) > 70)) spots.push([p.x - p.dz * 26 * (spots.length % 2 ? 1 : -1), p.z + p.dx * 26 * (spots.length % 2 ? 1 : -1)])
    }
    d.graves(spots)
    say('dressing', `${b.items.length} instances, ${back} back doors, ${d.trees.length} trees, ${spots.length} graveyards`)
  }
  const plots = [...fields(region, f, height, walled, geo.streets), ...cityPlots(d)]
  plant(d, plots)
  estates.release() // first, or their trees would count as standing on blocked ground
  const tidied = d.tidy()
  if (map) say('plots', plots.length + ' plots, ' + d.trees.length + ' trees, ' + tidied)
  const things = lived(d, openings, { quays, seed })
  if (map) say('lived in', things)
  return { b, d, f, net, plots, doors, estates: estates.list }
}

/** Counts what must never happen: houses standing in streets, monuments, walls, water or in each other. */
function check({ b, net }) {
  const depth = (p, q) => { let lo = 0, hi = 6; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; overlap(p, q, m) ? (lo = m) : (hi = m) } return lo }
  const again = new Region(b.region.x0, b.region.z0, b.region.size), deep = [], bad = { street: 0, blocked: 0, house: 0 }
  obstacles(again, world)
  for (const h of b.houses) {
    const o = h.box, a = h.p.w * h.sx / 2
    let s = 0, m = 0
    for (let u = -1; u <= 1; u += 0.125) for (let v = -1; v <= 1; v += 0.125) {
      const x = o.x + o.dx * u * a - o.dz * v * (h.p.d / 2), z = o.z + o.dz * u * a + o.dx * v * (h.p.d / 2)
      s = max(s, b.region.street(x, z))
      if (Math.abs(u) < 0.9 && Math.abs(v) < 0.9) m |= again.bits(x, z)
    }
    if (s > 0.35) bad.street++, console.log(`  ${h.p.name} at ${h.x.toFixed(1)}, ${h.z.toFixed(1)} stands ${s.toFixed(2)} m in a street`)
    if (m & 39) bad.blocked++, console.log(`  ${h.p.name} at ${h.x.toFixed(1)}, ${h.z.toFixed(1)} stands on blocked ground (${m & 39})`)
    for (const q of b.hash.near(o.x, o.z, 26)) if (q !== h && q.x < h.x) { const e = depth({ ...o, a, b: h.p.d / 2 }, { ...q.box, a: (q.p.w * q.sx) / 2, b: q.p.d / 2 }); if (e > 0.15) deep.push(e); if (e > 1.15) bad.house++ }
  }
  deep.sort((p, q) => p - q)
  return `in a street ${bad.street}, on blocked ground ${bad.blocked}, in another house ${bad.house}; ${deep.length} party walls overlap at the back by ${(deep[deep.length >> 1] ?? 0).toFixed(2)} m (median)`
}

const region = new Region(MAP.x0, MAP.z0, MAP.size), main = quarter(region, { convents: 38, map: true })
// Chrysopolis and Chalcedon on the Asian shore
const asia = ['Chrysopolis', 'Chalcedon'].map((name, i) => {
  const p = geo.districts.find((q) => q.name === name).poly, [x0, z0, x1, z1] = bounds(p), size = 256 * Math.ceil((max(x1 - x0, z1 - z0) + 300) / 256)
  // Their streets are not known: one along the shore side, two up the hill
  const c = [(x0 + x1) / 2, (z0 + z1) / 2], dry = (q) => inside(p, ...q) && height(...q) > 3, streets = []
  const cross = (t, o, name) => {
    const d = [Math.cos(t), Math.sin(t)], pts = []
    for (let s = -size / 2; s <= size / 2; s += 30) {
      const q = [c[0] + d[0] * s - d[1] * (o + 22 * Math.sin(s / 130)), c[1] + d[1] * s + d[0] * (o + 22 * Math.sin(s / 130))]
      if (dry(q)) pts.push(q)
      else if (pts.length > 4) break
      else pts.length = 0
    }
    if (pts.length > 4) streets.push({ name: name, width: 5.5, kind: 'minor', porticoed: false, points: pts })
  }
  for (const [t, o] of [[0.3, 0], [0.3, 170], [0.3, -170], [0.3 + Math.PI / 2, 0], [0.3 + Math.PI / 2, 210], [0.3 + Math.PI / 2, -210]]) cross(t, o, name)
  return quarter(new Region(round((x0 + x1 - size) / 2), round((z0 + z1 - size) / 2), size), { seed: 31 + i, hamlets: false, streets })
})
say('asia', asia.map((a) => a.b.houses.length).join(' + ') + ' houses')
const all = [main, ...asia], items = all.flatMap((a) => a.b.items)
say('check', check(main))
base(region, main.f, height)
alongWalls(region, wallRun())
say('base')
coverage(region, main.f, geo.districts).forEach((l) => console.log('  ' + l))
say('coverage')
if (!draft) {
  const { head, bytes } = writeLayout(items, table)
  head.houses = all.reduce((s, a) => s + a.b.houses.length, 0)
  // Lanes as [width, x, z, x, z…], for checks and for anybody who wants to walk about
  head.lanes = all.flatMap((a) => a.net.lanes.concat(a.d.extra).map((l) => [round(l.w * 10) / 10, ...l.pts.flatMap((p) => p.map((v) => round(v * 10) / 10))]))
  // Doors that stand open: yaw = the model's; the player's yaw for the way in is -yaw
  head.open = main.doors.map((o) => ({ name: o.name, room: o.room, x: round(o.x * 100) / 100, y: round(o.y * 100) / 100, z: round(o.z * 100) / 100, yaw: round(o.yaw * 1000) / 1000 }))
  head.squares = main.net.squares.map((q) => [round(q.x), round(q.z), round(q.r)])
  writeFileSync(target('layout.json'), JSON.stringify(head))
  const p2 = writePlots({ trees: all.flatMap((a) => a.d.trees), areas: all.flatMap((a) => a.d.areas), hedges: all.flatMap((a) => a.d.hedges) })
  say('files', `${items.length} instances, layout ${(bytes / 1e6).toFixed(2)} MB, plots ${(p2 / 1e6).toFixed(2)} MB`)
  distances(region)
  const gb = await writeGround(region, main.f, height, info)
  say('ground', (gb / 1e6).toFixed(1) + ' MB')
}
const m = process.argv.indexOf('--map')
if (m > 0) {
  const [file, x0, z0, x1, z1, s] = process.argv.slice(m + 1)
  await picture(region, file, [x0, z0, x1, z1].map(Number), Number(s), { trees: main.d.trees, props: items.filter((i) => i.name.startsWith('p-') && !/wall|gate|wattle|step/.test(i.name)) })
  say('map')
}
console.log('total', ((performance.now() - t0) / 1000).toFixed(1) + ' s')
