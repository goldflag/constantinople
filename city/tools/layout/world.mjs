// Loads the geodata and marks everything that lanes and houses have to keep clear of.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { BIT, Region, hypot, inside, json, max, min, path, segment } from './lib.mjs'
import { SHOPS } from './lanes.mjs'

export function loadWorld() {
  const geo = json('data/geo.json'), sites = json('data/sites.json'), info = json('public/data/height.json')
  const raw = readFileSync(path('public/data/height.bin')), h = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  const { size, cell, x0, z0 } = info
  const height = (x, z) => {
    const a = min(max((x - x0) / cell, 0), size - 1.001), b = min(max((z - z0) / cell, 0), size - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * size + i
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + size] * (1 - u) + h[k + size + 1] * u) * v
  }
  const core = centre(geo, sites)
  for (const [name, points] of links) geo.streets.push({ name, width: 4.6, kind: 'minor', porticoed: false, points })
  // Written by monuments/mese.js: ground under the porticoes and their shops, and the passages between them
  const forums = json('monuments/forums/footprint.json', null)
  // Written by monuments/palace-grounds.js: galleries, courts, gardens and the wall of 969 outside the site pads
  const palace = json('monuments/palace/footprint.json', null)?.occupied ?? []
  for (const s of geo.streets) if (!s.porticoed) s.points = around(s.points, s.width / 2 + 1.2, palace)
  const passages = (forums?.passages ?? []).map((p) => {
    const street = geo.streets.find((s) => s.name === p.street)
    let best = { d: 1e9 }
    for (let i = 1; i < street.points.length; i++) {
      const a = street.points[i - 1], b = street.points[i], d = segment(p.x, p.z, a, b)
      if (d < best.d) best = { d, a, b }
    }
    const { a, b } = best, l = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], s = Math.sign((p.x - a[0]) * n[0] + (p.z - a[1]) * n[1])
    return { x: p.x, z: p.z, dx: n[0] * s, dz: n[1] * s, width: p.width }
  })
  return { geo, sites, height, info, h, forums, passages, built: built(sites, height), paved: paved(sites), palace, crossing: frame(sites, 'milion'), core }
}

/**
 * The quarter round the north end and the west side of the Hippodrome (palaces of Antiochos and Lausos, the houses behind
 * them, the workshops behind the Mese). data/geo.json has no district of its own for it; it was as dense as the city centre.
 * Its streets are conjecture: from the Milion to the starting gates, along the gates, along the baths, under the west wall.
 */
function centre(geo, sites) {
  const h = frame(sites, 'hippodrome'), m = frame(sites, 'milion')
  if (!h || !m) return null
  geo.districts.unshift({ name: 'Round the Hippodrome', kind: 'dense', density: 1, poly: [m(16, 14), [-330, 26], [-480, 13], [-600, 6], [-625, 180], [-655, 400], [-690, 540], h(-40, 235), h(-40, -190), h(75, -190), h(95, -215), m(78, -52), m(18, -46)] })
  const street = (name, width, kind, points) => geo.streets.push({ name, width, kind, porticoed: false, points })
  street('Way to the starting gates', 8, 'major', [m(17, -12), m(40, 4), h(6, -262), h(0, -224)])
  street('Street of the starting gates', 9, 'major', [h(78, -226), h(40, -224), h(0, -224), h(-40, -224), h(-74, -224), [-366, 98]])
  // Between the round hall of Lausos and Saint Euphemia
  street('Lane behind the palace of Lausos', 4.6, 'minor', [[-366, 98], [-392, 94.5], [-419, 93.5], [-438, 88], [-468, 70], [-497, 58]])
  street('Lane by the baths', 5, 'minor', [m(20, -43), m(48, -43), m(80, -43), h(78, -226)])
  street('Lane under the Hippodrome', 5, 'minor', [h(-74, -224), h(-74, -150), h(-72, -60), h(-72, 40), h(-73, 130), h(-78, 175), [-649, 449]])
  return geo.districts[0].poly
}

/**
 * Side streets in built-up quarters that no main street of data/geo.json reaches. Lanes grow from streets, so without them
 * these quarters stayed empty. All of them are conjecture.
 */
export const links = [
  ['Street between the harbours', [[-937, 438], [-944, 460], [-950, 500], [-940, 560], [-925, 585], [-1013, 578], [-1107, 550], [-1160, 530], [-1190, 487], [-1193, 447]]],
  ['Street behind the sea wall', [[-2140, 340], [-2040, 345], [-1915, 358], [-1800, 395], [-1698, 435], [-1600, 470]]],
  ['Lane by the old wall', [[-3217, -496], [-3290, -400], [-3345, -279], [-3362, -190], [-3341, 0], [-3270, 95]]],
  ['Lane across the Xerolophos', [[-3345, -279], [-3190, -262], [-3031, -240], [-2900, -225], [-2770, -205]]],
  ['Lane above the Lycus', [[-3170, -520], [-3062, -585], [-2920, -520], [-2810, -400]]],
  ['Lane on the fourth hill', [[-2473, -1565], [-2360, -1640], [-2256, -1689], [-2101, -1751], [-1977, -1813]]],
  ['Lane of the Plateia', [[-1869, -991], [-1780, -1050], [-1698, -1084], [-1590, -1065], [-1481, -1038]]],
  ['Lane in Blachernae', [[-3186, -2990], [-3110, -3012], [-3031, -3021], [-2960, -2990], [-2905, -2962]]],
  ['Upper lane in Blachernae', [[-3062, -3190], [-3055, -3020], [-3062, -2835], [-3030, -2740], [-2969, -2640], [-2900, -2500], [-2845, -2401]]],
  ['Lane by the Neorion', [[-273, -728], [-180, -758], [-87, -770], [68, -728]]],
]

/** A street that clips one of the polygons is led round it, r metres off. Streets that touch none come back unchanged. */
function around(points, r, polys) {
  const push = ([x, z]) => {
    for (const poly of polys) {
      let d = 1e9, at
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length], q = segment(x, z, a, b)
        if (q >= d) return
        const t = min(1, max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)))
        d = q, at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      })
      const within = inside(poly, x, z)
      if (!within && d >= r) continue
      const k = ((within ? -1 : 1) * r) / max(d, 0.01)
      return [at[0] + (x - at[0]) * k, at[1] + (z - at[1]) * k]
    }
    return null
  }
  let hit = false
  const out = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / 2)
    for (let k = 1; k <= n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], q = push(p)
      if (q) hit = true, out.push(q)
      else if (k === n) out.push(p)
    }
  }
  return hit ? out : points
}

const frame = (sites, id) => {
  const m = sites.find((s) => s.id === id), c = Math.cos(m?.yaw), q = Math.sin(m?.yaw)
  return m && ((x, z) => [m.x + x * c + z * q, m.z - x * q + z * c])
}

/**
 * The great crossing: paved ground between the end of the Mese, the Milion, the west gate of the Augustaion, the door of the
 * Zeuxippos baths, the Chalke and the west front of the atrium of Hagia Sophia. Corners in the Milion's own frame
 * (+Z towards the Mese, −X towards Hagia Sophia), read off the footprints in data/sites.json.
 */
export function paved(sites) {
  const at = frame(sites, 'milion'), h = frame(sites, 'hippodrome')
  if (!at || !h) return []
  const rings = [[
    // A little under the walls on every side: Mese, baths, Chalke, Augustaion, baptistery
    [13, 21], [18, 6], [21, -20], [22, -50], [24, -56], [24, -112], [-24, -112], [-24, -61], [-104, -61], [-110, -54], [-110, -18],
    // Atrium front, street of the Acropolis, Stoa Basilike
    [-174, -18], [-174, 26], [-152, 24], [-128, 11], [-102, 3], [-74, 1], [-8, 18], [-13, 21],
  ], [
    // The court between the north portico of the Augustaion and the south side of Hagia Sophia
    [-70, -60], [-104, -60], [-104, -136.7], [-70, -136.7],
  ]].map((ring) => ring.map((p) => at(...p))).concat([
    // Up to the foot of the starting gates
    [h(-66, -222), h(68, -222), h(68, -211), h(-66, -211)],
    // Round Hagia Sophia: north side, east side, the end of the patriarchate, the west front and the street side of the hospital, the lane to Hagia Irene
    [[69.8, -11.5], [63.2, -1.4], [-20.3, -56.5], [-12, -69], [19.5, -45.9], [40.3, -30.3]],
    [[76.5, -7], [15.4, 85.6], [-1.3, 74.6], [59.8, -18.1]],
    [[-1.4, 45.8], [-16.3, 68.3], [-1.3, 78.2], [13.6, 55.7]],
    [[43.5, -134.2], [-0.5, -67.4], [-5.5, -70.7], [38.5, -137.5]],
    [[26.6, -62.2], [19.7, -51.7], [-1.6, -65.7], [5.3, -76.3]],
    [[97, -110.9], [90.1, -100.5], [37.1, -135.4], [44, -145.8]],
    // The way up to the Strategion
    [[-334.3, -539.9], [-356.1, -603.3], [-343.3, -607.7], [-321.5, -544.3]],
  ], [
    // The strip under the wharf along the Golden Horn (monuments/wharf.js)
    [[-1575, -1520], [-1524, -1450], [-1461, -1390], [-1394, -1335], [-1323, -1284], [-1245, -1245], [-1169, -1203], [-1096, -1156], [-1015, -1124], [-934, -1093], [-853, -1061],
      [-773, -1027], [-693, -992], [-617, -950], [-543, -904], [-465, -865], [-443, -845], [-424, -855], [-451, -887], [-530, -926], [-604, -972], [-682, -1014], [-762, -1051],
      [-843, -1085], [-925, -1117], [-1006, -1150], [-1083, -1180], [-1156, -1223], [-1234, -1268], [-1310, -1306], [-1379, -1354], [-1444, -1410], [-1504, -1468], [-1551, -1535]],
  ])
  rings.at(-1).covered = true // a deck lies over it: no steps
  return rings
}

/**
 * What the finished monuments really cover: every collider triangle between knee and roof height, and their openings in
 * the ground. Footprints in the geodata leave out stairs, porches and forecourts. Walls and porticoes have their own rules.
 */
function built(sites, height) {
  const out = Object.assign([], { stops: [], flights: [] }), dir = path('public/models')
  if (!existsSync(dir)) return out
  for (const f of readdirSync(dir)) {
    const s = sites.find((q) => q.id + '.bin' === f)
    if (!s || /land-walls|golden-gate/.test(s.id)) continue
    const file = readFileSync(path('public/models/' + f)), buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
    const n = new DataView(buffer).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), c = Math.cos(s.yaw), q = Math.sin(s.yaw)
    const world = (x, z) => [s.x + x * c + z * q, s.z - x * q + z * c]
    for (const h of m.holes ?? []) out.push({ poly: h.map(([x, z]) => world(x, z)), grow: 4 })
    for (const p of m.extra?.flights ?? []) out.flights.push(p.map(([x, z]) => world(x, z)))
    for (const t of m.stops ?? []) out.stops.push({ x: world(t.x, t.z)[0], z: world(t.x, t.z)[1], yaw: s.yaw + t.yaw })
    if (!m.collider) continue
    const pos = new Float32Array(buffer, 4 + n + m.collider.pos, m.collider.n * 3), idx = new Uint32Array(buffer, 4 + n + m.collider.idx, m.collider.tris * 3)
    for (let i = 0; i < idx.length; i += 3) {
      let lo = 1e9, hi = -1e9
      const poly = [0, 1, 2].map((k) => {
        const v = idx[i + k] * 3, w = world(pos[v], pos[v + 2]), y = s.y + pos[v + 1] - height(...w)
        lo = min(lo, y), hi = max(hi, y)
        return w
      })
      if (hi > 0.5 && lo < 5) out.push({ poly, grow: 1.6 })
    }
  }
  return out
}

export function obstacles(region, { geo, sites, height, forums, built = [], paved = [], palace = [] }) {
  const { x0, z0, size } = region
  // Sea and beach
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (height(x0 + i + 0.5, z0 + j + 0.5) < 0.75) region.mask[j * size + i] |= BIT.water
  for (const h of geo.harbours) if (h.state !== 'silted, built over') region.polygon(h.poly, BIT.water, 5)
  for (const r of geo.rivers) region.line(r.points, r.width / 2 + 3, BIT.water)
  for (const s of sites) if (s.footprint.length > 2 && !s.underground && !/basilica-cistern|philoxenos|theodosius-cistern/.test(s.id)) region.polygon(s.pad?.poly ?? s.footprint, BIT.site, s.pad ? 2.5 : 5), region.polygon(s.footprint, BIT.site, 2)
  for (const b of built) region.polygon(b.poly, BIT.site, b.grow)
  for (const p of paved) region.polygon(p, BIT.site)
  for (const p of palace) region.polygon(p, BIT.site, 1)
  for (const c of geo.cisterns) if (c.open) region.polygon(c.poly, BIT.site, 6)
  for (const f of geo.forums) region.polygon(f.poly, BIT.site, 2)
  const w = geo.walls
  region.line(w.land.inner, 13, BIT.wall)
  region.line(w.land.outer, 11, BIT.wall)
  region.line(w.land.moat, 13, BIT.wall)
  region.line(w.land.blachernae.line, 12, BIT.wall)
  region.line(w.land.blachernae.leo, 9, BIT.wall)
  for (const s of Object.values(w.sea)) region.line(s.line, 9, BIT.wall)
  region.line(w.constantinian, 5, BIT.wall)
  region.line(geo.aqueduct, 6, BIT.wall)
  // Porticoes and their shops
  for (const p of forums?.occupied ?? []) region.polygon(p, BIT.forum, 0.3)
  for (const p of forums?.landmarks ?? []) region.polygon(p, BIT.forum, 1)
  if (!forums) for (const s of geo.streets) if (s.porticoed) region.line(s.points, s.width / 2 + SHOPS, BIT.forum)
  // Streets of the geodata always get through
  for (const s of geo.streets) if (!s.porticoed) for (let i = 1; i < s.points.length; i++) {
    const a = s.points[i - 1], b = s.points[i], r = s.width / 2 + 0.5
    region.box(min(a[0], b[0]) - r, min(a[1], b[1]) - r, max(a[0], b[0]) + r, max(a[1], b[1]) + r, (k, x, z) => {
      if (segment(x, z, a, b) < r) region.mask[k] &= ~(BIT.wall | BIT.water)
    })
  }
}
