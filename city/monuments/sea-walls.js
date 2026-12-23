// The sea walls along the Marmara and the Golden Horn: one line with a tower about every 50 m, rebuilt by Theophilos (829–42)
// after the ice of 764 and the attack of Thomas the Slav. World coordinates.
//
// Sources: A. van Millingen, Byzantine Constantinople (1899) 178–285; C. Foss & D. Winfield, Byzantine Fortifications (1986)
// 70–71; C. Mango & M. Dirimtekin (inscriptions of Theophilos, CIG 8680–8693). Known: course, many gates and their names,
// reused columns laid through the wall, marble bands with the name of Theophilos, blind arches in the parts rebuilt later.
// Conjecture: the place of each tower, the battlements, the stone mole of boulders at the foot, stairs.
import { M } from '../kit/materials.js'
import { abs, hypot, lerp, max, min, random } from '../kit/geom.js'
import { geo, ground, heading, seaRun } from './walls/place.js'
import { level } from './walls/blachernae.js'
import { letters, stairFlight, tidy } from './walls/parts.js'
import { blindArches, gateRoads, inscription, lay, segments, spolia, wallGate } from './walls/single.js'
import { riprap } from './walls/shore.js'
import { register, tower } from './walls/towers.js'

export const H0 = 8.6, T0 = 1.5
/** The palace of Boukoleon stands on the wall here (its own model). */
export const PALACE = [2543, 2654]
const THEO = '+ΠΥΡΓΟC ΘΕΟΦΙΛΟΥ ΕΝ ΧΡΙCΤΩ ΑΥΤΟΚΡΑΤΟΡΟC'

/** Tower with a marble band. */
const band = (text, y = -1.35) => (g, e, i, L) => {
  if (i !== 1 || L > 1) return
  g.use(M.marble, 0xe6dfd2).box(e.len / 2, y, 0.02, e.len - 0.5, 0.52, 0.12, { bevel: L ? 0 : 0.02, skip: 'back' })
  if (!L) g.at(e.len / 2, y + 0.12, 0.085, () => letters(g, text, 0.27, { tint: 0x3a3128 }))
}
export function seaProtos(m) {
  const p = (x0, x1, y0, y1, mat, tint) => ({ x0, x1, y0, y1, mat, tint }), R = 0xe6dccb
  const set = segments(m, 'sw', {
    h: H0, t: T0, deep: 2.4, rows: { courses: 4, stone: 1.7 }, far: [55, 220, 800], looks: [
      {},
      { patches: [p(-4.4, -0.8, -7.4, -4.4, M.rubble, R), p(1.4, 4.2, -3.8, -1.6, M.rubble, R)] },
      { extra: spolia(H0, 3) },
      { patches: [p(-1.2, 4.6, -5.6, -3.2, M.ashlar, 0xd6ccbd)], extra: blindArches(H0) },
      { extra: inscription(H0, THEO), patches: [p(-4.8, -2.6, -8.4, -6, M.rubble, R)] },
      { patches: [p(-3.6, 1.2, -4.4, -0.2, M.brick, 0xd9c9b8)], extra: spolia(H0, 11) },
    ],
  })
  const T = {}, spec = { foot: -13, ground: -H0, t: 1.1, stair: false, masonry: { stone: 1.7, courses: 4 }, win: { w: 0.85, h: 1.2, y: 0.9 } }
  T.a = tower({ ...spec, shape: 'square', w: 8.2, l: 6.4, top: 4.7, seed: 51, slits: [-4.2], ornament: band('+ΘΕΟΦΙΛΟΥ ΒΑCΙΛΕΩC') })
  T.b = tower({ ...spec, shape: 'square', w: 7.4, l: 7.2, top: 5.0, seed: 52, slits: [-4.6], stone: 0xe9dfcd })
  T.c = tower({ ...spec, shape: 'prow', w: 8.4, l: 8.6, top: 4.6, seed: 53, slits: [-4.4] })
  T.d = tower({ ...spec, shape: 'square', w: 10.6, l: 8.4, top: 5.9, seed: 54, slits: [-4.6], ornament: band('+ΠΥΡΓΟC ΘΕΟΦΙΛΟΥ ΕΝ ΧΩ ΑΥΤΟΚΡΑΤΟΡΟC') })
  for (const k in T) register(m, 'st-' + k, T[k], [60, 240, 850])
  const G = {
    main: { name: 'sg-main', G: wallGate(m, 'sg-main', { h: H0, t: T0, w: 3.5, dh: 3.2, road: false }) },
    small: { name: 'sg-small', G: wallGate(m, 'sg-small', { h: H0, t: T0, w: 2.6, dh: 2.8, cross: false, road: false }) },
  }
  return { set, T, G }
}

/** Nodes of one stretch: towers at their stations, gates between two flanking towers, bends of the line. */
export function plan(run, w, { H, first = true, last = true, gaps = [], bare = [], T, G, seed = 1 }) {
  const rnd = random(seed * 97), gates = w.gates.map((g) => ({ ...g, s: run.project([g.x, g.z]).s })).filter((g) => !gaps.some(([a, b]) => g.s > a - 12 && g.s < b + 12)).map((g) => { const s = min(max(g.s, 7.4), run.length - 7.4); return { ...g, s, reach: min(13, s - 0.4, run.length - 0.4 - s) } })
  let ts = w.towers.map((t) => ({ s: run.project([t.x, t.z]).s, kind: t.kind })).filter((t) => !bare.some((s) => abs(s - t.s) < 14) && !gates.some((g) => abs(g.s - t.s) < 27) && !gaps.some(([a, b]) => t.s > a - 14 && t.s < b + 14))
  for (const g of gates) for (const e of [-g.reach, g.reach]) ts.push({ s: g.s + e, kind: 'gate' })
  for (const [a, b] of gaps) ts.push({ s: a, kind: 'gate', gap: true }, { s: b, kind: 'gate' })
  ts.sort((a, b) => a.s - b.s)
  ts = ts.filter((t, i) => !i || t.s - ts[i - 1].s > 6)
  const node = (s, kind) => {
    const [x, z] = run.point(s), name = kind === 'gate' ? 'd' : kind === 'polygonal' ? 'c' : rnd.pick(['a', 'b'])
    const inner = level(H, x, z, 5), outer = H(...run.point(s, 5.5))
    return { x, z, s, y: max(min(inner, outer + 1.8), inner - 6) + H0, tower: kind && { name: 'st-' + name, T: T[name], scale: [0.95 + 0.1 * rnd(), 1, 1], tint: rnd.pick([0xffffff, 0xf4ede0, 0xeae2d4]) } }
  }
  const nodes = ts.map((t) => ({ ...node(t.s, t.kind), gap: t.gap }))
  if (nodes[0].s > 5) nodes.unshift(node(0.4, first && 'gate'))
  else if (!first) nodes[0].tower = null
  if (nodes.at(-1).s < run.length - 5) nodes.push(node(run.length - 0.4, last && 'gate'))
  else if (!last) nodes.at(-1).tower = null
  for (const g of gates) { const i = nodes.findIndex((n, i) => n.s <= g.s && nodes[i + 1]?.s > g.s); nodes[i].gate = g.kind === 'postern' ? G.small : G.main; nodes[i].gateName = g.name
    // The threshold lies on the highest ground under the passage; its flanking towers follow.
    const top = max(...[-2, 0, 2].map((d) => H(...run.point(g.s, d)))) + 0.04
    nodes[i].y = nodes[i + 1].y = top + H0
  }
  // Bends of more than 14 degrees between two towers get a corner of their own.
  const out = []
  nodes.forEach((n, i) => {
    out.push(n)
    const b = nodes[i + 1]
    if (!b || n.gate || n.gap) return
    let worst = 0, at = 0
    for (let s = n.s + 7; s < b.s - 7; s += 2) { const [x, z] = run.point(s), k = (s - n.s) / (b.s - n.s), d = hypot(x - lerp(n.x, b.x, k), z - lerp(n.z, b.z, k)); if (d > worst) [worst, at] = [d, s] }
    if (worst > 1.6) out.push(node(at, null))
  })
  return out
}

export default function build(m) {
  const H = ground(), sea = geo().walls.sea, { set, T, G } = seaProtos(m)
  riprap(m)
  const up = stairFlight(m, 'sea-stair', { drop: H0 + 1.2, w: 2.2 }), names = Object.keys(sea), done = {}
  names.forEach((k, j) => {
    const w = sea[k], run = seaRun(w.line), horn = k === 'goldenHorn'
    const nodes = plan(run, w, { H, T, G, seed: j + 3, first: k !== 'goldenHorn' && k !== 'marmaraWest', last: k !== 'marmaraWest' && k !== 'goldenHorn', gaps: k === 'marmaraEast' ? [PALACE] : [], bare: k === 'marmaraWest' ? [2776] : [] }) // the Marble Tower stands at 2773
    // The Marmara wall runs on into the back of the land wall.
    if (k === 'marmaraWest') { const [p, q] = nodes.slice(-2), l = hypot(q.x - p.x, q.z - p.z); for (const v of ['x', 'z']) q[v] += ((q[v] - p[v]) / l) * 5.2 }
    // Stairs up to the walk behind a few gates.
    const stairs = []
    nodes.forEach((n, i) => { if (/John Studios|Hodegetria|Eugen|Plateia|Phanar/i.test(n.gateName ?? '') && nodes[i + 1] && !nodes[i + 1].gate) stairs.push({ i: i + 1, at: 8, flight: { ...up, name: 'sea-stair' } }) })
    const gapAt = nodes.findIndex((n) => n.gap)
    const wall = lay(m, set, nodes, {
      stairs, seed: j + 21, skip: (i) => i === gapAt,
      pick: (i, q, rnd) => { const u = rnd(); return nodes[i].gate ? (u < 0.6 ? 0 : 1) : horn ? (u < 0.4 ? 0 : u < 0.62 ? 1 : u < 0.78 ? 3 : u < 0.9 ? 5 : u < 0.96 ? 2 : 4) : u < 0.24 ? 0 : u < 0.4 ? 1 : u < 0.62 ? 2 : u < 0.76 ? 3 : u < 0.88 ? 4 : 5 },
    })
    done[k] = { run, nodes, wall }
    for (const g of wall.gates) { const c = Math.cos(g.yaw), n = Math.sin(g.yaw); m.zone(g.span.a.gateName.replace(/ \(.*/, ''), [[-9, -10], [9, -10], [9, 12], [-9, 12]].map(([x, z]) => [g.x + x * c + z * n, g.z - x * n + z * c])) }
    gateRoads(m, 'gate-roads-' + k, wall.gates, H, { t: T0, out: horn ? 12 : 9 })
    if (horn) return
    // Boulders along the Marmara shore, except inside the harbours and at the gates.
    const quiet = geo().harbours.map((h) => h.poly), inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
    const rnd = random(j + 77)
    for (let s = 3; s < run.length - 3; s += 5.6) {
      let d = 2.5
      while (d < 26 && H(...run.point(s, d)) > 0.25) d += 0.5
      if (d >= 26 || d < 3) continue
      const p = run.point(s, d), a = run.point(s, d - 2.5), b = run.point(s, d + 2.5), q = run.point(s, d + 9)
      if (quiet.some((h) => inside(...q, h) || inside(...p, h))) continue
      if (wall.gates.some((g) => hypot(g.x - p[0], g.z - p[1]) < d + 3.5)) continue
      const [nx, nz] = run.normal(s), slope = (H(...b) - H(...a)) / 5
      m.protos.get('riprap' + rnd.int(3)).instances.push({ m: [-nz * -1, 0, nx, p[0], 0, 1, max(-0.55, slope), max(0.1, H(...p)) + 0.12, -nx, 0, nz, p[1]], tint: rnd.pick([0xffffff, 0xf0eadf, 0xe4dccf]) })
    }
  })
  // Joins the wall of Blachernae: a short piece with the same walk level is part of that tower.
  notes(m, done, H)
  tidy(m)
}
function notes(m, done, H) {
  const at = (k, re, d, t = 0) => {
    const { wall } = done[k], g = wall.gates.find((q) => re.test(done[k].nodes[q.span.i].gateName ?? '')), { nor, dir } = g.span
    return { eye: [g.x + nor[0] * d + dir[0] * t, g.z + nor[1] * d + dir[1] * t], g }
  }
  const stop = (id, k, re, d, t, title, note, pitch = 0.12) => {
    // On dry ground: from the water's edge back towards the wall
    let { eye, g } = at(k, re, d, t)
    while (!/plateia/.test(id) && H(...eye) < 0.25 && d > 7) ({ eye, g } = at(k, re, --d, t))
    m.stop(id, { title, x: eye[0], y: max(0.3, H(...eye), /plateia/.test(id) ? 1.6 : 0) + 0.03, z: eye[1], yaw: heading(eye, [g.x, g.z]), pitch, note })
  }
  stop('sea-wall-studios', 'marmaraWest', /John Studios|Psamath/i, 11, 4.5, 'Sea wall on the Marmara', 'Waves reach the foot of this wall in winter. Column shafts from older buildings were laid through it as headers. Emperor Theophilos rebuilt long stretches before 842 and had his name set into the masonry.')
  stop('sea-wall-hodegetria', 'marmaraEast', /Hodegetria/i, 11, -4.5, 'Gate of the Hodegetria', 'A small sea gate below the monastery that kept the icon of the Virgin attributed to St Luke.')
  stop('sea-wall-plateia', 'goldenHorn', /Plateia/i, 17, 5.4, 'Plateia Gate on the Golden Horn', 'On this side the wall stands back from the water. The strip of shore between served as a landing place and market.')
  stop('sea-wall-eugenius', 'goldenHorn', /Eugen/i, 17, 4, 'Gate of Eugenius', 'The city end of the great chain was fastened at the tower next to this gate. Raised between here and Galata, it closed the Golden Horn to enemy fleets.')
}
