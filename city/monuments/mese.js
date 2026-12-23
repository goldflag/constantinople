// The Mese from the Milion to the walls, with the Makros Embolos and the Portico of Maurianos. World coordinates.
// Evidence: total width about 25 m with the porticoes (excavations near the Milion; Mango, Le développement urbain de Constantinople,
// 1985, 27–32; Berger, "Streets and Public Spaces", DOP 54, 2000); two-storey porticoes with walks above and statues (Notitia; Chronicon
// Paschale); shops of c. 1000: bakers, silk and linen dealers, bronze-smiths, grocers (Book of the Eparch). Bay design, colours and goods
// are reconstruction, after the shops at Sardis and the colonnades of Ephesus and Jerash. Condition: maintained as far as the
// Forum Tauri, patchier towards the walls (walled-up bays, timber repairs, gaps): conjecture consistent with the sources.
// Writes monuments/forums/footprint.json: ground taken, side-street gaps and passages, for the layout of the houses.
import { writeFileSync } from 'node:fs'
import { M } from '../kit/materials.js'
import { PI, abs, atan2, ceil, clamp, floor, hypot, lerp, max, min, random, round, sin, cos } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as A from './forums/arch.js'
import * as O from './forums/portico.js'
import * as S from './forums/sculpt.js'
import { beam } from './forums/timber.js'
import { arch, temple } from './forums/monument.js'
import { Line, geo, ground, inside, sites, toLine, toWorld } from './forums/geo.js'
import { statue } from './forums/figures.js'
import { litterProtos, scatter } from './forums/litter.js'
import { tidy } from './walls/parts.js'

const { L, D } = O, KERB = 0.45
/** Condition of a stretch: weights of the bay types, chance of a closed or walled bay, statues, goods. */
const grades = {
  grand: { types: [['marble', 0.62], ['arcade', 0.38]], shut: 0.08, infill: 0, gap: 0, statues: 5, awning: 0.1, clutter: 0.16 },
  good: { types: [['marble', 0.35], ['arcade', 0.65]], shut: 0.14, infill: 0.03, gap: 0, statues: 11, awning: 0.13, clutter: 0.2 },
  mixed: { types: [['arcade', 0.5], ['plain', 0.42], ['marble', 0.08]], shut: 0.24, infill: 0.1, gap: 0.05, statues: 0, awning: 0.12, clutter: 0.2 },
  poor: { types: [['plain', 0.86], ['arcade', 0.14]], shut: 0.36, infill: 0.18, gap: 0.3, statues: 0, awning: 0.07, clutter: 0.14 },
}
const gradeOf = (n) => /Milion|Constantine to Forum/.test(n) ? 'grand' : /Theodosius to Phil|Makros/.test(n) ? 'good' : /Phil|Bovis|Maurianos|Holy Apostles$/.test(n) && !/Gate/.test(n) ? 'mixed' : 'poor'

export default function build(m) {
  const rand = random(1000)
  const kinds = O.porticoKit(m, { types: ['marble', 'arcade', 'plain'] }), backRand = random(1453)
  // columns: a run of bays shares one kind of marble, as delivered from the quarries or reused together
  const lower = [['pro', M.proconnesian, 0xf0ebe2, 'corinthian'], ['mar', M.marble, 0xf0e9dd, 'composite'], ['ver', M.verde, 0xffffff, 'corinthian'], ['gra', M.limestone, 0xc8b8a8, 'corinthian']]
  const LOW = { h: 5.0, r: 0.3, last: 330, reach: [12, 38, 130] }, ARC = { h: 4.27, r: 0.29, impost: 0.3, cap: 0.55, last: 330, reach: [12, 38, 130] }
  for (const [n, mat, tint] of lower) A.column(m, 'low-' + n, { ...LOW, shaft: mat, tint, only: 'shaft' })
  for (const kind of ['corinthian', 'fine', 'composite', 'windblown']) A.column(m, 'low-dress-' + kind, { ...LOW, kind, only: 'stone', solid: null })
  for (const kind of ['basket', 'impost']) A.column(m, 'arc-dress-' + kind, { ...ARC, kind, only: 'stone', solid: null })
  for (const [n, mat, tint] of [['pro', M.proconnesian, 0xf0ebe2], ['ver', M.verde, 0xffffff], ['gra', M.limestone, 0xc8b8a8]]) A.column(m, 'arc-' + n, { ...ARC, shaft: mat, tint, only: 'shaft' })
  A.column(m, 'up', { h: 3.45, r: 0.2, shaft: M.marble, tint: 0xf4eee4, kind: 'ionic', cap: 0.3, last: 330, reach: [10, 30, 110], solid: null })
  // terrace statues
  const st = { reach: [12, 34, 95], shadow: 2 }
  statue(m, 'st-toga', 'orator', { ...st, mat: M.marble, tint: 0xf4ecdf })
  statue(m, 'st-lady', 'lady', { ...st, mat: M.marble, tint: 0xf4ecdf })
  statue(m, 'st-general', 'cuirass', { ...st, tint: 0xd0b888 })
  statue(m, 'st-robe', 'sage', { ...st, tint: 0xc4ae84 })
  // pedestal standing on the terrace in the line of the parapet
  m.proto('st-plinth', [0, 1].map((l) => ({ far: [60, 330][l], build: (g) => g.use(M.marble, 0xf0e8d9).box(0, -1.05, 0, 0.94, 1.08, 0.5, { bevel: l ? 0 : 0.02, skip: 'bottom' }).box(0, 0.03, 0, 1.14, 0.13, 0.66, { bevel: l ? 0 : 0.025 }) })), { shadow: 1 })
  props(m)
  litterProtos(m)
  m.proto('court-base', [{ far: 40, build: (g) => S.pedestal(g, 0.9, 1.25, 0.9, { mat: M.marble, tint: 0xeee5d6 }) }, { far: 330, build: (g) => g.use(M.marble, 0xeee5d6).box(0, 0, 0, 0.9, 1.25, 0.9) }], { solid: 'box' })
  const occupied = [], gaps = [], passages = []

  const main = geo.streets.filter((s) => s.porticoed)
  const blocks = sites.filter((s) => s.footprint?.length > 2 && !s.underground && !/cistern/.test(s.id))
  for (const street of main) {
    const grade = grades[gradeOf(street.name)], line = new Line(street.points), W = street.width / 2, C = W - D // column line
    const others = geo.streets.filter((s) => s !== street)
    const short = street.name.replace(/^Mese, /, '').replace(/^Mese \(/, '').replace(/\)$/, '')
    const lie = bed(line, C - KERB + 0.02, (x, z) => blocks.some((b) => inside([x, z], b.footprint)))
    // ---------------------------------------------------------------- roadway
    roadway(m, line, C - KERB + 0.02, lie, short, rand)
    // ---------------------------------------------------------------- porticoes
    for (const side of [-1, 1]) {
      const level = (s) => lie(s, side), H = C - KERB + 0.02, surface = (s, off) => lie(s, (side * off) / H) + BED + crown(off / H)
      const free = (s) => {
        for (const off of [C - 0.6, C + 2, W, W + 2.4, W + 4.6]) {
          const q = line.at(s, side * off), p = [q.x, q.z]
          for (const b of blocks) if (inside(p, b.footprint)) return 1
          for (const t of others) if (toLine(p, t.points) < (t.porticoed ? t.width / 2 - 0.4 : t.width / 2 + 0.6)) return 2
        }
        return 0
      }
      const n = ceil(line.length), flags = Array.from({ length: n + 1 }, (_, i) => free(min(i, line.length)))
      for (const f of fronts) if (f.street.test(street.name) && f.side === side) {
        for (let k = floor(f.s - f.w / 2); k <= ceil(f.s + f.w / 2); k++) { if (flags[k]) throw new Error('No room for ' + f.id); flags[k] = 3 }
        const q = line.at(f.s, side * C)
        f.build(m, { x: q.x, z: q.z, yaw: -atan2(-side * q.tz, -side * q.tx), y: max(...[-0.5, 0, 0.5].map((u) => level(f.s + u * f.w))), low: min(...[-0.5, 0.5].map((u) => level(f.s + u * f.w))) })
      }
      let i = 0
      while (i <= n) {
        if (flags[i]) {
          const a = i, code = flags[a] === 3
          while (i <= n && flags[i] && (flags[i] === 3) === code) i++
          if (code) continue
          const q = line.at((a + i - 1) / 2, side * W)
          gaps.push({ street: street.name, side, x: r1(q.x), z: r1(q.z), width: i - a })
          continue
        }
        const a = i
        while (i <= n && !flags[i]) i++
        let s0 = a, s1 = min(i - 1, line.length)
        if (s1 - s0 < 9) continue
        // long rows are cut by passages to the yards behind
        const len = s1 - s0, parts = max(1, round(len / 74)), gap = 3.4
        for (let k = 0; k < parts; k++) {
          const p0 = s0 + (len * k) / parts + (k ? gap / 2 : 0), p1 = s0 + (len * (k + 1)) / parts - (k < parts - 1 ? gap / 2 : 0)
          if (k) { const q = line.at(p0 - gap / 2, side * (W + O.S)); passages.push({ street: street.name, side, x: r1(q.x), z: r1(q.z), width: gap }) }
          row(m, { line, side, C, W, s0: p0 + 0.6, s1: p1 - 0.6, level, surface, grade, rand, occupied, backs: { rand: backRand, two: kinds.two, plain: kinds.plain, kind: null, left: 0, tint: 0xffffff } })
        }
      }
    }
  }
  writeFileSync(new URL('./forums/footprint.json', import.meta.url), JSON.stringify({ note: 'World [x,z]. occupied: ground under the porticoes and shops of the Mese (portico wall to street edge and 4.6 m behind it). gaps: side streets left open. passages: 3.4 m lanes through the rows; x,z is the point at the back of the shops.', occupied, gaps, passages, landmarks: [...landmarkPlots, ...cisternPlots()] }))
  const start = new Line(main[0].points).at(70)
  m.stop('mese', { title: 'Mese', x: start.x, y: ground(start.x, start.z) + 0.05, z: start.z, yaw: atan2(start.tx, -start.tz), note: 'The main street of the city ran from the Milion to the Golden Gate between two-storey porticoes, about 25 metres wide in all.' })
  const p = new Line(main[1].points).at(150, -(12.5 - 2.4))
  m.stop('mese-portico', { title: 'Mese portico', x: p.x, y: ground(p.x, p.z) + 0.5, z: p.z, yaw: atan2(p.tx, -p.tz), note: 'Bakers, silk dealers, smiths and grocers sold from shops along this covered walk.' })
  const e = new Line(main.find((s) => /Makros/.test(s.name)).points).at(120)
  m.stop('embolos', { title: 'Makros Embolos', x: e.x, y: ground(e.x, e.z) + 0.05, z: e.z, yaw: atan2(e.tx, -e.tz), note: 'This porticoed street led from the Mese down to the harbours on the Golden Horn.' })
  for (const s of main) {
    const l = new Line(s.points), a = [], b = []
    for (let q = 0; q <= l.length; q += 30) { const u = l.at(q, -s.width / 2 - 4.6), v = l.at(q, s.width / 2 + 4.6); a.push([u.x, u.z]); b.push([v.x, v.z]) }
    m.zone(/Makros/.test(s.name) ? 'Makros Embolos' : /Maurian/.test(s.name) ? 'Portico of Maurianos' : 'The Mese', [...a, ...b.reverse()].map(([x, z]) => [r1(x), r1(z)]))
  }
  tidy(m)
}
const r1 = (x) => Math.round(x * 10) / 10
const landmarkPlots = []
// Ground over cistern vaults that lie less than 3 m deep, [id, x0, z0, x1, z1] in the frame of the site: footings of houses would reach through.
const shallow = [['theodosius-cistern', -13, -23, 13, 23], ['philoxenos-cistern', -5, -32.5, 28.7, -17]]
const cisternPlots = () => shallow.map(([id, x0, z0, x1, z1]) => { const s = sites.find((s) => s.id === id); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((p) => toWorld(s, p).map(r1)) })

/** Section of the road: offset from the centre (1 = foot of the steps), height, shade. Camber, wheel ruts, a gutter on each side. */
const SECTION = [[-1, -0.02, 0.82], [-0.955, -0.02, 0.8], [-0.95, -0.065, 0.62], [-0.915, -0.07, 0.6], [-0.91, -0.015, 0.92], [-0.5, 0.03, 1], [-0.31, 0.04, 0.98], [-0.265, 0.012, 0.84], [-0.225, 0.045, 0.98], [-0.07, 0.055, 1.02], [0.055, 0.055, 1.02], [0.095, 0.022, 0.85], [0.135, 0.052, 1], [0.45, 0.034, 1],
  [0.91, -0.015, 0.92], [0.915, -0.07, 0.6], [0.95, -0.065, 0.62], [0.955, -0.02, 0.8], [1, -0.02, 0.82]]
const BED = 0.045
/** Height of the cross-section at u. */
const crown = (u) => { let e = 1; while (e < SECTION.length - 1 && SECTION[e][0] < u) e++; const [a, b] = [SECTION[e - 1], SECTION[e]]; return lerp(a[1], b[1], clamp((u - a[0]) / (b[0] - a[0]), 0, 1)) }
/**
 * Level of the road over the real ground: a line along the middle, tilted across with the slope and lifted wherever the ground would come through.
 * Returns lie(s, u), the level at u (−1…1) across. taken(x, z): ground under another building, which has its own floor.
 */
function bed(line, half, taken) {
  const step = 1.5, n = ceil(line.length / step) + 1, us = [-1, -0.95, -0.9, -0.7, -0.5, -0.25, 0, 0.25, 0.5, 0.7, 0.9, 0.95, 1], S = Array.from({ length: n }, (_, i) => min(line.length, i * step))
  const height = (u) => { let e = 1; while (e < SECTION.length - 1 && SECTION[e][0] < u) e++; const [a, b] = [SECTION[e - 1], SECTION[e]]; return min(a[1], b[1]) }
  const G = S.map((s) => us.map((u) => { const q = line.at(s, u * half); return taken(q.x, q.z) && u ? null : ground(q.x, q.z) })), H = us.map(height), mid = us.indexOf(0)
  const spread = (a, r, f) => a.map((_, i) => f(a.slice(max(0, i - r), i + r + 1))), mean = (l) => l.reduce((t, v) => t + v, 0) / l.length
  const base = spread(G.map((g) => g[mid]), 1, mean)
  const tilt = spread(G.map((g) => { let a = 0, b = 0; for (let k = mid + 1; k < us.length; k++) { const p = g[k], q = g[us.length - 1 - k]; if (p !== null && q !== null) a += us[k] * (p - q), b += 2 * us[k] ** 2 } return b ? clamp(a / b, -0.7, 0.7) : 0 }), 3, mean)
  // the highest need within 4.5 m, then rounded off over the same length: the road never sinks into the ground between two of its cross lines
  const need = G.map((g, i) => clamp(max(...g.map((v, k) => (v === null ? -1 : v + 0.028 - (base[i] + tilt[i] * us[k] + 0.05 + BED + H[k])))), 0, 0.4))
  const lift = spread(spread(need, 3, (l) => max(...l)), 2, mean)
  return (s, u = 0) => { const q = clamp(s / step, 0, n - 1.001), i = floor(q), t = q - i, v = (a) => lerp(a[i], a[i + 1], t); return v(base) + v(lift) + v(tilt) * u + 0.05 }
}
/** Paved roadway with camber, wheel ruts and gutters, in parts of about 90 m. half = distance from the centre to the foot of the steps. */
function roadway(m, line, half, lie, name, rand) {
  const n = max(1, round(line.length / 90)), cross = SECTION
  const at = (s, u, h) => { const q = line.at(s, u * half); return [q.x, lie(s, u) + BED + h, q.z] }
  scatter(m, (s, u) => at(s, u, crown(u)), line.length, rand, half)
  for (let i = 0; i < n; i++) {
    const a = (line.length * i) / n, b = (line.length * (i + 1)) / n
    m.part(`road ${name} ${i}`, { far: 260, shadow: false }, (g) => {
      const q = round((b - a) / 4.5), id = []
      for (let j = 0; j <= q; j++) {
        const s = lerp(a, b, j / q)
        cross.forEach(([u, h, c], e) => {
          const wob = 0.012 * sin(s * 0.41 + e * 1.7) + 0.01 * sin(s * 0.19 + e), edge = abs(u) > 0.9
          g.use(M.paving, 0xe6ddcf, c * (0.97 + 0.05 * sin(s * 0.21 + u * 5)), abs(u) > 0.92 ? 0.7 : 1)
          const dz = (cross[min(e + 1, cross.length - 1)][1] - cross[max(0, e - 1)][1]) / ((cross[min(e + 1, cross.length - 1)][0] - cross[max(0, e - 1)][0]) * half)
          const t = line.at(s), l = hypot(dz, 1)
          id.push(g.vertex(at(s, u + (edge ? 0 : wob * 0.4), h + (edge ? 0 : wob * 0.35)), [(t.tz * dz) / l, 1 / l, (-t.tx * dz) / l], u * half, s))
        })
      }
      g.collider(() => { for (let j = 0; j < q; j++) { const s = lerp(a, b, j / q), t = lerp(a, b, (j + 1) / q); g.quad(at(s, -1, 0), at(s, 1, 0), at(t, 1, 0), at(t, -1, 0)) } })
      const w = cross.length
      for (let j = 0; j < q; j++) for (let e = 0; e < w - 1; e++) { const A = id[j * w + e], B = id[j * w + e + 1], C = id[(j + 1) * w + e + 1], D = id[(j + 1) * w + e]; g.face(A, B, C); g.face(A, C, D) }
    })
    m.part(`road far ${name} ${i}`, { near: 260, shadow: false }, (g) => {
      const q = max(1, round((b - a) / 11))
      g.use(M.paving, 0xe6ddcf)
      for (let j = 0; j < q; j++) {
        const s = lerp(a, b, j / q), t = lerp(a, b, (j + 1) / q)
        for (const [u, v] of [[-1, 0], [0, 1]]) g.quad(at(s, u, 0.14), at(s, v, 0.17), at(t, v, 0.17), at(t, u, 0.14), [[u * half, s], [v * half, s], [v * half, t], [u * half, t]])
      }
    })
  }
}

/** One uninterrupted row of bays between s0 and s1 (along the centre line) on one side of the street. */
function row(m, { line, side, C, W, s0, s1, level, surface, grade, rand, occupied, backs }) {
  // Front line walked with the street on the right-hand side: forwards on the left of the street, backwards on the right.
  const front = []
  let last = null
  const K = 400
  for (let i = 0; i <= K; i++) { const s = side < 0 ? lerp(s0, s1, i / K) : lerp(s1, s0, i / K), q = line.at(s, side * C); front.push([q.x, q.z, s]); last = q }
  const acc = [0]
  for (let i = 1; i <= K; i++) acc.push(acc[i - 1] + hypot(front[i][0] - front[i - 1][0], front[i][1] - front[i - 1][1]))
  const total = acc[K], n = max(2, round(total / L))
  if (total / n > 4.4 || total / n < 3) return
  const pts = []
  for (let i = 0, k = 0; i <= n; i++) { const t = (total * i) / n; while (k < K - 1 && acc[k + 1] < t) k++; const u = (t - acc[k]) / (acc[k + 1] - acc[k] || 1); pts.push([0, 1, 2].map((c) => lerp(front[k][c], front[k + 1][c], u))) }
  // one owner built 5 to 14 bays at a time
  let i = 0
  const pick = () => { let q = rand(), k = 0; while (k < grade.types.length - 1 && q > grade.types[k][1]) q -= grade.types[k++][1]; return grade.types[k][0] }
  let type = pick()
  const road = pts.map((p) => level(p[2]))
  let prev = null
  while (i < n) {
    const stretch = min(n - i, max(4, 5 + rand.int(10))), end = n - i - stretch < 4 ? n : i + stretch
    const style = { low: rand.pick(['low-pro', 'low-pro', 'low-mar', 'low-ver', 'low-gra']), kind: rand.pick(['corinthian', 'fine', 'composite', 'corinthian', 'windblown']), arcKind: rand.pick(['impost', 'basket']), arc: rand.pick(['arc-pro', 'arc-pro', 'arc-ver', 'arc-gra']), tint: rand.pick([0xffffff, 0xffeedd, 0xf4e6d8, 0xf8ecd4, 0xffe2cc]), shop: rand.pick([0xffffff, 0xffeedd, 0xf0dcc8, 0xe8e0d0, 0xffd8c0]) }
    // terraces of equal level: a new one starts before the street has fallen or climbed 0.4 m
    let a = i
    while (a < end) {
      let b = a + 1, lo = min(road[a], road[b]), hi = max(road[a], road[b])
      while (b < end) { const l2 = min(lo, road[b + 1]), h2 = max(hi, road[b + 1]); if (h2 - l2 > 0.42 && (b - a >= 4 || h2 - l2 > 0.95)) break; lo = l2; hi = h2; b++ }
      if (end - b <= 2 && end > b && road.slice(a, end + 1).every((h) => h - lo < 1.1 && hi - h < 1.1)) { b = end; for (let k = a; k <= end; k++) hi = max(hi, road[k]) }
      const y = max(hi + 0.36, above(pts, a, b) + 0.05)
      prev?.finish(y)
      prev = { y, type, finish: terraceRow(m, { pts, a, b, y, type, style, grade, rand, road, prev, first: a === 0, lastBay: b === n, C, backs, surface }) }
      a = b
    }
    i = end
    const t = pick()
    type = t
  }
  prev.finish(prev.y)
  // plot for the layout
  const poly = [], back = []
  for (let k = 0; k <= 8; k++) { const s = lerp(s0 - 0.6, s1 + 0.6, k / 8), p = line.at(s, side * (C - 0.5)), q = line.at(s, side * (W + O.S)); poly.push([r1(p.x), r1(p.z)]); back.push([r1(q.x), r1(q.z)]) }
  occupied.push([...poly, ...back.reverse()])
}

/** Highest ground under the bays a…b: a floor must not lie lower, or the hillside comes through it. */
const above = (pts, a, b) => {
  let h = -1e9
  for (let i = a; i < b; i++) { const p = pts[i], q = pts[i + 1], l = hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l; for (const u of [0, 0.5, 1]) for (const v of [0.4, -1.5, -3, -4.6, -6.5, -9.2]) h = max(h, ground(lerp(p[0], q[0], u) - tz * v, lerp(p[1], q[1], u) + tx * v)) }
  return h
}
const goodsByGrade = ['bread', 'cloth', 'pottery', 'wine', 'grocer', 'metal']
/** Steps across the walk for a difference of level d: number and height of the risers. */
const risers = (d) => { const n = max(1, round(abs(d) / 0.175)); return [n, abs(d) / n] }
const TREAD = 0.3
/** How far such a flight reaches into the lower bay; wall = half the thickness of a cross wall at the joint. */
const reachOf = (d, wall = 0.05) => (abs(d) < 0.03 ? 0 : wall + TREAD * (risers(d)[0] - 1))

/** Places the bays a…b, all with the floor at y. Returns a function that completes the last bay once the level of the next terrace is known. */
function terraceRow(m, { pts, a, b, y, type, style, grade, rand, road, prev, first, lastBay, C, backs, surface }) {
  const plain = type === 'plain'
  const yawOf = (i) => -atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])
  let finish = () => {}
  for (let i = a; i < b; i++) {
    const p = pts[i], q = pts[i + 1], len = hypot(q[0] - p[0], q[1] - p[1]), yaw = yawOf(i), k = len / L
    const put = (name, x, dy, z, o = {}) => m.instance(name, p[0] + x * cos(yaw) + z * sin(yaw), y + dy, p[1] - x * sin(yaw) + z * cos(yaw), yaw + (o.yaw ?? 0), { scale: o.scale ?? [k, 1, 1], tint: o.tint ?? 0xffffff, pitch: o.pitch ?? 0 })
    const gap = grade.gap && i > a && i < b - 1 && b - a > 3 && plain && rand.chance(grade.gap)
    if (!gap) put('bay-' + type, 0, 0, 0, { tint: style.tint })
    else put('ruin', 0, 0, 0)
    // shop or closed front
    const infill = !gap && rand.chance(grade.infill)
    let shop = rand.chance(grade.shut) ? 'shut' : rand.pick(goodsByGrade)
    if (rand.chance(0.05)) shop = null
    // Steps that cross the walk take part of the first or the last bay of the lower terrace.
    const left = i === a && prev && prev.y > y + 0.03 ? reachOf(prev.y - y, prev.type !== type && (plain || prev.type === 'plain') ? 0.35 : 0.05) : 0
    if (!gap) {
      if (infill) put(rand.chance(0.6) ? 'infill-brick' : 'infill-wood', 0, plain ? -0.35 : 0, 0)
      rear(m, { p, y, yaw, k, put, plain, backs, edge: (i === 0 && first) || (i === b - 1 && lastBay), fresh: i === a, shop })
    } else { backs.left = 0; put('party', 0, 0, 0, { scale: 1 }) }
    // steps down to the street
    const low = min(road[i], road[i + 1]), mid = (road[i] + road[i + 1]) / 2, down = y - low, steps = clamp(ceil((down - 0.04) / 0.18) - 1, 1, O.MAXSTEPS)
    put('steps-' + steps, 0, 0, KERB)
    if (i % 9 === 4) { const z = KERB + 0.3 * steps + 0.34, e = (j) => surface(pts[j][2], C - z), h = (e(i) + e(i + 1)) / 2; put('street-drain', len / 2, h - y, z, { scale: 1, yaw: PI / 2, pitch: -atan2(e(i + 1) - e(i), len) }) }
    // columns at the start of every bay
    const post = (j, w) => {
      const P0 = pts[j], c = (n, dy) => m.instance(n, P0[0], y + dy, P0[1], w, { tint: 0xffffff })
      if (plain) c('pier-plain', 0)
      else if (type === 'marble') { c(style.low, 0); c('low-dress-' + style.kind, 0); c('up', O.H1) }
      else { c(style.arc, 0); c('arc-dress-' + style.arcKind, 0) }
    }
    if (i > a || (!prev && first)) post(i, yaw)
    if (i === b - 1 && lastBay) post(b, yaw)
    if (i === a && prev) joint(m, { p, yaw, y, prev, type, plain })
    if (i === a && !prev && first) m.instance(plain ? 'end-plain' : 'end', p[0] - 0.05 * cos(yaw), y, p[1] + 0.05 * sin(yaw), yaw)
    if (i === b - 1 && lastBay) { const o = plain ? 0.4 : 0.58; m.instance(plain ? 'end-plain' : 'end', q[0] + o * cos(yaw), y, q[1] - o * sin(yaw), yaw) }
    // statues on the terrace, above the columns
    if (grade.statues && type === 'marble' && i % grade.statues === 2) m.instance(rand.pick(['st-toga', 'st-lady', 'st-general', 'st-robe']), p[0] + 0.2 * sin(yaw), y + O.TOP + 0.16, p[1] + 0.2 * cos(yaw), yaw, { scale: 1.12 }).instance('st-plinth', p[0] + 0.2 * sin(yaw), y + O.TOP, p[1] + 0.2 * cos(yaw), yaw)
    if (gap) { m.collide((g) => g.at(p[0], y, p[1], yaw, () => g.quad([0, 0, 0.45], [len, 0, 0.45], [len, 0, -D - O.S], [0, 0, -D - O.S]))); continue }
    // awnings, benches and goods in the walk; nothing stands on or in front of steps
    if (rand.chance(grade.awning)) put('awning-' + rand.int(3), 0, plain ? -0.55 : 0, 0)
    const thing = rand.chance(grade.clutter) ? { name: rand.pick(['bench', 'jars', 'baskets', 'sacks', 'crates']), x: L * rand.range(0.25, 0.75), z: rand.chance(0.6) ? -0.75 : -D + 0.9, yaw: rand.range(-0.15, 0.15) } : null
    if (!thing && rand.chance(grade.clutter * 0.25) && C > 6) put('cart', L * 0.5, -(y - mid) + 0.04, 2.6, { scale: 1, yaw: rand.range(-0.2, 0.2) + (rand.chance(0.5) ? PI : 0) })
    const face = (right) => {
      // steps in front of a shop: the door to the upper floor instead, away from the steps
      const crossed = max(left, right) > 0.1
      let front = shop
      if (crossed && shop) front = min(left, right) > 0.1 ? null : left > right ? 'stair-a' : 'stair-b'
      put(!front ? 'blank' : front.startsWith('stair') ? front : 'shop-' + front, 0, 0, 0, { tint: style.shop })
      if (!crossed && thing) put(thing.name, thing.x, 0, thing.z, { scale: 1, yaw: thing.yaw })
      if (!plain && i % 3 === 1 && !left) put('lamp', 0.02, 2.75, -D + 0.02, { scale: 1 })
      // in the poorer stretches the shops are looked into, not entered
      m.collide((g) => g.at(p[0], y, p[1], yaw, () => O.bayCollider(g, len, { shop: grade.statues && front && !front.startsWith('stair') ? front : null })))
    }
    if (i < b - 1) face(0)
    else finish = (next) => face(next > y + 0.03 ? reachOf(next - y) : 0)
    // colliders
    m.collide((g) => g.at(p[0], y, p[1], yaw, () => {
      if (infill) g.quad([0, 0, 0], [len, 0, 0], [len, 2.6, 0], [0, 2.6, 0])
      const run = KERB + 0.3 * steps, foot = -0.18 * steps - 0.1
      g.quad([0, foot, run + 0.05], [len, foot, run + 0.05], [len, 0, KERB - 0.02], [0, 0, KERB - 0.02])
      // closed ends of a flight that stops at a change of level, and the rear wall towards the yards
      if (i === a && prev) g.tri([0, foot, KERB], [0, foot, run], [0, 0, KERB])
      if (i === b - 1) g.tri([len, foot, run], [len, foot, KERB], [len, 0, KERB])
      g.quad([len, -3.2, -D - O.S], [0, -3.2, -D - O.S], [0, 4, -D - O.S], [len, 4, -D - O.S])
    }))
  }
  return (next) => finish(next)
}

/** Everything that closes the joint between two terraces: pier, sill and steps, walls between the ceilings and between the roofs. */
function joint(m, { p, yaw, y, prev, type, plain }) {
  const low = min(y, prev.y), high = max(y, prev.y), d = prev.y - y, h = abs(d), dir = d > 0 ? 1 : -1, both = plain && prev.type === 'plain', mixed = plain !== (prev.type === 'plain')
  const at = (name, x, h, z = 0, o = {}) => m.instance(name, p[0] + x * cos(yaw) + z * sin(yaw), h, p[1] - x * sin(yaw) + z * cos(yaw), yaw, o)
  // a pier carries both levels where the row steps
  if (both) at('pier-plain', 0, low, 0, { scale: [1.15, 1 + h / 3.9, 1.15] })
  else at('pier-tall', 0, low, 0, { scale: [1, 1 + h / 11.5, 1] })
  if (mixed) at('end', 0.3, plain ? prev.y : y)
  if (h > 0.03) {
    at('pier-foot', 0, low - 0.6, 0, { scale: [both ? 0.94 : 1, h + 0.9, both ? 0.94 : 1] })
    const [n, rise] = risers(d), wall = mixed ? (dir > 0 ? 0.35 : 0.3) : 0.05
    // an end wall with an arch stands on the joint between low and high porticoes: the sill lies under it
    if (mixed) at('sill', 0.025, high + 0.004, 0, { scale: [2.03, 1, 1] })
    else at('sill', -0.11 * dir, high + 0.004)
    for (let s = 1; s < n; s++) at('cross-step', dir * (wall + TREAD * (s - 0.5)), high - rise * s)
    const run = wall + TREAD * (n - 1), x0 = dir > 0 ? wall - 0.15 : -run - 0.15, x1 = dir > 0 ? run + 0.15 : 0.15 - wall
    m.collide((g) => g.at(p[0], 0, p[1], yaw, () => {
      const l = dir > 0 ? high : low, r = dir > 0 ? low : high, z = -0.44
      g.quad([x0, l, z], [x1, r, z], [x1, r, -D], [x0, l, -D])
      if (mixed) { const e = dir > 0 ? x0 : x1; g.quad([min(0, e), high, z], [max(0, e), high, z], [max(0, e), high, -D], [min(0, e), high, -D]) }
      dir > 0 ? g.tri([x0, low - 0.5, z], [x1, low, z], [x0, high, z]) : g.tri([x0, low, z], [x1, low - 0.5, z], [x1, high, z])
      g.quad([0, low - 0.5, 0.45], [0, low - 0.5, -D], [0, high - 0.02, -D], [0, high - 0.02, 0.45])
    }))
    at('party', 0, high)
  }
  if (both) { if (h > 0.03) at('barge', 0, high + 4.37, 0.67, { scale: [1, h + 0.4, 1], pitch: atan2(1.34, 5.38) }) }
  else if (!mixed) {
    const arcade = type === 'arcade' ? y : 1e9, before = prev.type === 'arcade' ? prev.y : 1e9, lower = (d > 0 ? type : prev.type) === 'arcade'
    if (h > 0.03 || type !== prev.type) {
      const from = low + O.H1 - (lower ? 0.15 : 0.36)
      if (min(arcade, before) < 1e8) at('rib', 0, min(arcade, before))
      at('lintel-wall', 0, from, 0, { scale: [1, high + O.H1 + 0.03 - from, 1] })
    }
    if (h > 0.03) at('lintel-wall', 0, low + O.H2 - 0.42, 0, { scale: [1, h + 0.46, 1] })
    if (type !== prev.type) at('gallery-wall', 0, high + O.H1 + 0.03)
  }
}

// Base of a chimney over the floor for each kind of roof; out: how far an upper floor overhangs the rear wall.
const flues = { 'rear-flat': O.H2 - 1.3, 'rear-shed': 8.4, 'rear-brick': O.H2 - 1.3, 'rear-jetty': 9.0, 'rear-step': 5.9, 'rear-ridge': 9.9, 'back-gable': 7.5, 'back-tall': 7.4, 'back-shed': 6.3, 'back-jetty': 7.5 }
/** Rear wall and roof of a bay, with what is built against it. A house takes two to five bays; edge: the bay adjoins the end wall of the row. */
function rear(m, { p, y, yaw, k, put, plain, backs, edge, fresh, shop }) {
  const r = backs.rand, list = plain ? backs.plain : backs.two
  if (edge) { backs.kind = list[0]; backs.left = 0; if (fresh) backs.tint = r.pick(ownerTints) }
  else if (fresh || backs.left <= 0) { const old = backs.kind; do backs.kind = r.pick(list); while (backs.kind === old); backs.left = 2 + r.int(4); backs.tint = r.pick(ownerTints); }
  backs.left--
  put(backs.kind, 0, 0, 0, { tint: backs.tint })
  const z = -D - O.S, kind = backs.kind
  // height of the real ground at the foot of the wall, above the floor
  const foot = (() => { const x = (L / 2) * k, zz = z - 0.4; return ground(p[0] + x * cos(yaw) + zz * sin(yaw), p[1] - x * sin(yaw) + zz * cos(yaw)) - y })()
  const add = (name, x, h, o = {}) => put(name, x * L * k, h, z, { scale: 1, ...o, yaw: PI })
  const q = r()
  if (q < 0.13 && foot > -1.3 && foot < 0.02) add('rear-door', 0.5, 0)
  else if (q < 0.24 && foot > -2.6 && foot < 0.1) add('rear-leanto', 0.5, foot - 0.02)
  else if (q < 0.33 && kind !== 'rear-brick') add('rear-buttress', r.pick([0, 0.5]), foot + r.range(2.6, plain ? 3.8 : 5), { scale: [r.range(0.85, 1.15), 1, 1] })
  else if (q < 0.4 && (kind === 'rear-flat' || kind === 'rear-shed' || kind === 'back-shed')) add('rear-closet', kind === 'back-shed' ? 0.62 : 0.35, 3.95)
  if ((shop === 'bread' || shop === 'metal') && r.chance(0.6)) put('rear-chimney', L * r.range(0.3, 0.7), flues[kind], z + O.S * 0.42, { scale: 1 })
}
const ownerTints = [0xffffff, 0xfff0dc, 0xf2e2d2, 0xe6dccf, 0xffe4cc, 0xf0dcc0, 0xffd9c2]

/** Street furniture and repairs that belong to the porticoes. */
function props(m) {
  const far = 150
  A.bracketLamp(m, 'lamp')
  const infill = (name, f) => m.proto(name, [{ far: 40, build: f(0) }, { far: 330, build: f(1) }], { shadow: 1 })
  infill('infill-brick', (level) => (g) => {
    const o = [{ x: L * 0.5, y: 0, w: 1.0, h: 2.05 }, { x: L * 0.82, y: 1.7, w: 0.5, h: 0.6 }]
    g.use(M.rubble, 0xe6d8c4).at(0, 0, 0.12, 0, () => g.wall(L, 0, 4.15, 0.26, o, { caps: false }))
    g.use(M.planks, 0x86684c, 0.9).box(L * 0.5, 0, -0.02, 1.0, 2.05, 0.05, { bevel: level ? 0 : 0.01 })
    beam(g.use(M.timber, 0x9f8468, 0.9), [L * 0.5 - 0.7, 2.05, 0.06], [L * 0.5 + 0.7, 2.05, 0.06], 0.2, 0.16)
    g.use(M.plaster, 0x3a3028, 1, 0.2).quad([L * 0.82 - 0.25, 1.7, -0.05], [L * 0.82 + 0.25, 1.7, -0.05], [L * 0.82 + 0.25, 2.3, -0.05], [L * 0.82 - 0.25, 2.3, -0.05])
  })
  infill('infill-wood', (level) => (g) => {
    const r = random(12), n = level ? 4 : 13
    for (let i = 0; i < n; i++) { const w = (L - 0.5) / n; g.use(M.planks, 0xb89a78, r.range(0.7, 0.95)).box(0.25 + (i + 0.5) * w, 0, 0.02 + r.range(-0.012, 0.012), w - 0.008, 2.5 + r.range(-0.08, 0.1), 0.04) }
    for (const y of [0.5, 1.9]) beam(g.use(M.timber, 0x9c8064, 0.9), [0.2, y, -0.04], [L - 0.2, y, -0.04], 0.07, 0.12)
  })
  for (const [i, c] of [[0, 0xb8452f], [1, 0xe6d3a8], [2, 0x3f5a78]].entries()) {
    const f = (level) => (g) => {
      const e = (o) => (u, v) => [0.2 + u * (L - 0.4), 3.55 - v * 1.0 - 0.1 * sin(PI * u) * sin(PI * v) + o, 0.35 + v * 2.1], uv = (u, v) => [u * (L - 0.4), v * 2.3]
      const stripe = (u) => (floor(u * 9) % 2 ? c[1] : 0xe8dcc0)
      if (level > 1) return g.use(M.cloth, c[1], 1).surf(1, 1, e(0.01), { flip: true }).surf(1, 1, e(-0.01))
      const n = 9
      for (let k = 0; k < n; k++) for (const [o, flip] of [[0.012, true], [-0.012, false]]) g.use(M.cloth, stripe((k + 0.5) / n), flip ? 1 : 0.8).surf(level ? 1 : 2, level ? 2 : 6, (u, v) => e(o)((k + u) / n, v), { flip, uv: (u, v) => uv((k + u) / n, v) })
      for (const x of [0.25, L - 0.25]) g.use(M.timber, 0xa88a68).tube([[x, -2.2, 2.42], [x, 2.6, 2.42]], 0.035, { seg: level ? 4 : 7 })
      g.tube([[0.15, 2.56, 2.44], [L - 0.15, 2.56, 2.44]], 0.03, { seg: level ? 4 : 7 })
      g.tube([[0.15, 3.56, 0.34], [L - 0.15, 3.56, 0.34]], 0.03, { seg: level ? 4 : 7 })
    }
    m.proto('awning-' + i, [{ far: 30, build: f(0) }, { far: 110, build: f(1) }, { far: 330, build: f(2) }], { shadow: 1 })
  }
  const small = (name, f, solid = 'box') => m.proto(name, [{ far: 14, build: f(0) }, { far: 60, build: f(1) }], { shadow: 1, solid, solidScale: 0.9 })
  small('bench', (level) => (g) => { g.use(M.marble, 0xe4d8c4).box(0, 0.36, 0, 1.7, 0.12, 0.42, { bevel: level ? 0 : 0.02 }); for (const s of [-0.62, 0.62]) g.box(s, 0, 0, 0.2, 0.36, 0.36, { bevel: level ? 0 : 0.02 }) })
  small('jars', (level) => (g) => { const r = random(3); for (const [x, z, s, l] of [[-0.5, 0, 1.5, 0], [0, 0.12, 1.35, 0], [0.45, -0.08, 1.55, 0], [0.2, 0.55, 1.2, 1.45]]) O.amphora(g, x, l ? 0.2 : 0, z, s, level, { yaw: r() * 6, roll: l, tint: r.pick([0xe8c4a0, 0xdcae84, 0xf0d2ac]) }) })
  small('baskets', (level) => (g) => { O.basket(g, -0.4, 0, 0, 0.3, 0.32, level, [M.terracotta, 0xe86038, 0.045]); O.basket(g, 0.3, 0, 0.05, 0.28, 0.28, level, [M.terracotta, 0xb8c860, 0.04]); O.basket(g, 0.0, 0, 0.5, 0.22, 0.24, level, [M.terracotta, 0xd8a050, 0.04]) })
  small('sacks', (level) => (g) => { for (const [x, z, s, a] of [[-0.35, 0, 1, 0], [0.25, 0.05, 1.1, 1], [0, 0.45, 0.9, 2]]) g.use(M.cloth, 0xcdb892, 0.9).at(x, 0, z, a, () => g.surf(level ? 8 : 18, level ? 5 : 10, (u, v) => { const t = u * 2 * PI, q = [0.24, 0.29, 0.29, 0.26, 0.17, 0.07][min(5, floor(v * 5))], w = [0.24, 0.29, 0.29, 0.26, 0.17, 0.07][min(5, floor(v * 5) + 1)], R = lerp(q, w, (v * 5) % 1) * (1 + 0.05 * sin(t * 5 + v * 6)); return [R * sin(t), 0.68 * v, R * cos(t)] }), { scale: s }) })
  small('crates', (level) => (g) => { for (const [x, y, z, a, s] of [[0, 0, 0, 0.1, 1], [0.72, 0, 0.05, -0.12, 0.85], [0.1, 0.5, 0, 0.35, 0.8]]) g.at(x - 0.3, y, z, a, () => { if (level) return g.use(M.planks, 0xb49470, 0.85).box(0, 0, 0, 0.62, 0.5, 0.5); for (let i = 0; i < 4; i++) for (const f of [-1, 1]) { g.use(M.planks, 0xb49470, 0.8 + 0.05 * i).box(0, 0.01 + i * 0.123, f * 0.24, 0.62, 0.115, 0.022).box(f * 0.3, 0.01 + i * 0.123, 0, 0.022, 0.115, 0.46) } g.use(M.timber, 0xa08464, 0.85); for (const p of [-1, 1]) for (const q of [-1, 1]) g.box(p * 0.275, 0, q * 0.21, 0.04, 0.5, 0.04); g.use(M.reed, 0xd0b080, 0.8).box(0, 0.05, 0, 0.58, 0.36, 0.44, { skip: 'bottom' }) }, { scale: s }) })
  small('cart', (level) => (g) => {
    g.use(M.planks, 0xb08e68, 0.85).at(0, 0.82, 0, PI / 2, () => g.box(0, 0, 0, 1.15, 0.05, 2.2, { bevel: 0.01 }))
    for (const s of [-1, 1]) {
      g.use(M.planks, 0xa8865f, 0.85).box(0, 0.87, s * 0.56, 2.2, 0.3, 0.035)
      g.use(M.timber, 0x9c7c5a).at(0, 0.62, s * 0.7, 0, () => {
        g.lathe([[0.53, -0.035], [0.62, -0.035], [0.62, 0.035], [0.53, 0.035], [0.53, -0.035]], { seg: level ? 12 : 28, crease: 0.4 })
        for (let i = 0; i < 8; i++) g.at(0, 0, 0, (i * PI) / 4, () => g.box(0.3, -0.02, 0, 0.5, 0.04, 0.05))
        g.cyl(0, -0.1, 0, 0.09, 0.2, { seg: 10 })
      }, { pitch: PI / 2 })
      g.use(M.timber, 0xa08058).at(1.0, 0.85, s * 0.4, 0, () => g.box(0.85, -0.05, 0, 1.9, 0.08, 0.07), { roll: -0.36 })
    }
    g.use(M.timber, 0x9c7c5a).at(0, 0.62, 0, 0, () => g.box(0, -0.05, 0, 0.09, 0.09, 1.45))
    O.basket(g, -0.6, 0.87, 0.1, 0.27, 0.3, level, [M.terracotta, 0xc8d070, 0.04])
    O.basket(g, 0.05, 0.87, -0.15, 0.27, 0.3, level, [M.terracotta, 0x7a2a3a, 0.03])
    g.use(M.cloth, 0xc8b48c, 0.9).box(0.65, 0.87, 0.08, 0.5, 0.28, 0.7, { bevel: 0.09 })
  })
  // a bay that has fallen: floor, broken wall, one column drum
  m.proto('ruin', [
    { far: 60, build: (g) => { g.use(M.dirt, 0xe0d0b4).quad([0, 0.01, 0.45], [L, 0.01, 0.45], [L, 0.01, -D - O.S], [0, 0.01, -D - O.S]); g.use(M.rubble, 0xe6d8c4).at(0, 0, -D, 0, () => g.wall(L, 0, 2.4, 0.4, [], { topline: [[0, 2.9], [0.7, 2.2], [1.4, 1.5], [2.2, 1.7], [3, 0.9], [L, 1.6]] })); g.use(M.marble, 0xdcd0bc).at(1.6, 0.27, -1.6, 0.7, () => g.lathe([[0, -0.6], [0.28, -0.6], [0.27, 0.6], [0, 0.6]], { seg: 16 }), { pitch: PI / 2 }); const r = random(2); for (let i = 0; i < 12; i++) g.use(M.limestone, 0xdccfb8).at(r.range(0.3, L - 0.3), 0, r.range(-4.4, -2.6), r() * 3, () => g.box(0, 0, 0, r.range(0.15, 0.5), r.range(0.1, 0.3), r.range(0.15, 0.4), { bevel: 0.03 })); g.use(M.ashlar, 0xd6c8b2).quad([0, -3.2, 0.45], [L, -3.2, 0.45], [L, 0.01, 0.45], [0, 0.01, 0.45]) } },
    { far: 1e9, build: (g) => g.use(M.dirt, 0xe0d0b4).box(L / 2, -3.2, 0.45 - (D + O.S + 0.45) / 2, L, 3.21, D + O.S + 0.45, { skip: 'bottom' }) },
  ], { shadow: 1 })
}

/**
 * Public buildings that interrupt the porticoes. s = distance along the street, side 1 = right-hand side walking out of the city (north).
 * Praetorium: seat and prison of the city prefect, somewhere on the north side before the Forum. Gate: way to the palace of Lausos and to the
 * hexagonal hall of Antiochos (Saint Euphemia) behind it. Both fronts are conjecture.
 */
const fronts = [
  { id: 'praetorium', street: /Milion to Forum/, side: 1, s: 399, w: 27, build: (m, { x, y, z, yaw, low }) => {
    A.column(m, 'prae-col', { h: 9.2, r: 0.54, shaft: M.verde, tint: 0xf0f4ec, last: 1200, reach: [18, 60, 220] })
    temple(m, 'praetorium', x, y - 0.3, z - 0.9 * cos(yaw), yaw, { w: 25, h: 9.2, column: 'prae-col', windows: 'bars', depth: 8.4, pilaster: [M.porphyry, 0xd8bcb8], jamb: [M.verde, 0xe8ece4] })
    m.part('praetorium-base', { far: 900 }, (g) => g.at(x, y - 0.3, z - 0.9 * cos(yaw), yaw, () => {
      g.use(M.marble, 0xe0d6c4)
      g.collidable(() => { for (let i = 1; i <= ceil((y - low) / 0.172); i++) g.box(0, -0.172 * i, -2.1 + (4 + i) * 0.17, 25 + (4 + i) * 0.68 - 0.02 * i, 0.172, 5.6 + (4 + i) * 0.34) })
      // tribunal beside the door, from which sentences were read, and the measures of corn and wine cut into a table
      g.collidable(() => g.use(M.marble, 0xf0e8da).box(-4.4, 0.86, -3.1, 1.9, 0.5, 1.9, { bevel: 0.03 }).use(M.marble, 0xe8dcc8).box(4.6, 0.86, -3.4, 2.4, 0.86, 1.0, { bevel: 0.03 }))
      for (const q of [3.9, 4.6, 5.2]) g.use(M.plaster, 0x3c362e, 1, 0.3).lathe([[0.17, 0], [0, 0.001]], { x: q, y: 1.725, z: -3.4, seg: 18 })
    }))
    const p = [x + 5 * sin(yaw), z + 7 * cos(yaw)]
    m.stop('praetorium', { title: 'Praetorium', x: p[0] + 8, y: ground(p[0] + 8, p[1]) + 0.1, z: p[1], yaw: -0.75, pitch: 0.16, note: 'The city prefect judged here and kept his prisoners in the cells below; the building stood on this street, its exact place is unknown.' })
  } },
  { id: 'lausos-gate', street: /Milion to Forum/, side: -1, s: 224, w: 13, build: (m, { x, y, z, yaw, low }) => {
    A.column(m, 'gate-col', { h: 8.2, r: 0.42, shaft: M.rosso, tint: 0xecdcd4, pedestal: 1.4, last: 900, reach: [18, 55, 200], solid: 'box' })
    const c = cos(yaw), s = sin(yaw), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], [gx, gz] = at(0, -3.7)
    m.part('lausos-floor', { far: 700, solid: true }, (g) => g.at(x, y, z, yaw, () => {
      g.use(M.marble, 0xe8decd).box(0, -0.9, -4.6, 12.6, 0.9, 10.4, { bevel: 0.03 })
      for (let i = 1; i <= ceil((y - low + 0.1) / 0.17); i++) g.box(0, -0.17 * i - 0.17, 0.6 + 0.16 + 0.32 * (i - 1), 12.6, 0.17, 0.33 + 0.02, { bevel: 0.012 })
      for (let i = 1; i <= 5; i++) g.box(0, -0.17 * i - 0.17, -9.8 - 0.16 - 0.32 * (i - 1), 6, 0.17, 0.35, { bevel: 0.012 })
      for (const q of [-1, 1]) g.use(M.bands, 0xeadfcd).box(q * 6.1, -1.5, -7.4, 0.5, 6.5, 4.6)
    }))
    arch(m, 'lausos-gate', gx, y, gz, yaw, { bays: [{ x: 0, w: 4.4, h: 4.6 }], W: 11.4, T: 4.8, h: 8.2, ent: 1.4, attic: 2.2, columns: [-4.1, 4.1], column: 'gate-col', stand: 0.95 })
    // rotunda of the Lausos palace, 20.75 m wide inside, excavated here, and its forecourt
    const rx = -404, rz = 74, ry = ground(rx, 58) + 0.1, zA = 37.5, zB = 57
    m.part('lausos', { solid: true, far: 700 }, (g) => rotunda(g, rx, ry, rz, 0)).part('lausos-far', { near: 700 }, (g) => rotunda(g, rx, ry, rz, 2))
    m.part('lausos-court', { far: 500, shadow: false }, (g) => {
      g.solid = true
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const a = -412 + i * 2.3, b = a + 2.3, e = lerp(zA, zB, j / 4), f = lerp(zA, zB, (j + 1) / 4), p = (u, v) => [u, ground(u, v) + 0.07, v]; g.use(M.marblefloor, i === 3 ? 0xf0e8dc : 0xe0d4c0).quad(p(a, f), p(b, f), p(b, e), p(a, e)) }
    })
    for (const [i, u] of [-1, 1].entries()) for (const [j, v] of [42, 47, 52].entries()) m.instance('court-base', rx + u * 6.4, ground(rx + u * 6.4, v) + 0.05, v, -u * PI / 2).instance(['st-toga', 'st-lady', 'st-general', 'st-robe'][(i * 3 + j) % 4], rx + u * 6.4, ground(rx + u * 6.4, v) + 1.3, v, -u * PI / 2, { scale: 1.15 })
    m.stop('lausos', { title: 'Gate of the Lausos palace', x: rx + 5, y: ground(rx + 5, 20) + 0.1, z: 20, yaw: PI + 0.35, pitch: 0.12, note: 'A chamberlain named Lausos collected famous Greek statues here; they burned in 475, and the domed hall stayed in use.' })
    landmarkPlots.push([[-418, 34], [-390, 34], [-388, 58], [-388, 90], [-418, 90]])
  } },
]
function rotunda(g, x, y, z, level) {
  g.at(x, y, z, 0, () => {
    const R = 11.9, h = 9.5, o = []
    const len = 2 * PI * R
    for (let i = 0; i < 8; i++) o.push({ x: (len * (i + 0.5)) / 8, y: 5.2, w: 1.9, h: 2.1, arch: 1 })
    g.use(M.bands, 0xf0e2d0)
    if (level) { g.lathe([[R, -4], [R, h], [R + 0.5, h + 0.4]], { seg: 20 }); return g.use(M.lead).dome(0, h + 0.3, 0, R + 0.2, { seg: 20, rows: 5, rise: 0.55, outside: true }) }
    g.curvedWall(R, 0, 2 * PI, -4, h + 4, 1.1, [...o, { x: len / 2, y: 0, w: 3.2, h: 3.6, arch: 1 }])
    for (const q of o) g.at(0, 0, 0, q.x / R, () => g.at(0, 0, R - 0.5, 0, () => P.glazing(g, { ...q, x: 0 }, 0, { bars: 1 })))
    g.use(M.marble, 0xece2d0).lathe([[R, 0], [R + 0.3, 0.05], [R + 0.45, 0.25], [R + 0.45, 0.4], [R + 0.7, 0.55], [R + 0.7, 0.75], [R, 0.8]], { y: h - 0.4, seg: 64 })
    g.lathe([[R, 0], [R + 0.15, 0], [R + 0.15, 0.2], [R, 0.25]], { y: 4.4, seg: 64 })
    g.use(M.lead).dome(0, h + 0.35, 0, R + 0.4, { seg: 48, rows: 12, rise: 0.55, outside: true })
    // porch of four columns in front of the door
    g.at(0, 0, 0, PI, () => {
      g.use(M.marble, 0xe8decd).box(0, -0.6, R + 2.2, 9.5, 0.75, 4.6, { bevel: 0.03 }).box(0, -0.6, R + 4.8, 10.2, 0.5, 0.8, { bevel: 0.03 })
      for (const s of [-3.6, -1.35, 1.35, 3.6]) g.use(M.rosso, 0xe0d0c8).at(s, 0.15, R + 3.7, 0, () => { g.cyl(0, 0.4, 0, 0.34, 4.6, { seg: 24, top: 0.29 }); g.use(M.marble).box(0, 0, 0, 0.95, 0.18, 0.95, { bevel: 0.02 }).lathe([[0.44, 0.18], [0.46, 0.28], [0.36, 0.4]], { seg: 24 }); g.at(0, 5.0, 0, 0, () => P.capital(g, 0.29, 0.72, 'corinthian', M.marble, 1)) })
      g.use(M.marble, 0xece2d0).box(0, 5.87, R + 3.7, 8.4, 0.75, 0.75, { bevel: 0.02 })
      g.sweep(P.prof('cornice', 0.42, 0.4), [[-4.2, R + 0.4], [-4.2, R + 4.05], [4.2, R + 4.05], [4.2, R + 0.4]], { y: 6.6, flip: true })
      g.prismY([[-4.5, 7.05], [4.5, 7.05], [0, 8.7]], 0.5)
      g.frame([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, R + 3.9], () => g.prismY([[-4.6, 7.05], [4.6, 7.05], [0, 8.8]], 0.35))
      A.tiled(A.tiled(g.use(M.rooftile), [-4.9, 6.98, R + 0.2], [-4.9, 6.98, R + 4.4], [0, 8.85, R + 4.4], [0, 8.85, R + 0.2], { relief: 1 }), [4.9, 6.98, R + 4.4], [4.9, 6.98, R + 0.2], [0, 8.85, R + 0.2], [0, 8.85, R + 4.4], { relief: 1 })
      g.at(0, 0.15, R - 0.4, 0, () => P.doors(g, 3.1, 4.6, { open: 0, tint: 0xb08a5c }))
    })
  })
}
