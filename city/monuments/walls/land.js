// Puts the land wall together from a levelled Run (see ground.js): bays, towers, stairs, gates, planting.
import { M } from '../../kit/materials.js'
import { bandRows, face, weather } from './masonry.js'
import { PI, abs, max, min, random } from '../../kit/geom.js'
import { D } from './ground.js'
import { G, innerRoad, innerWall, moatFloor, outerWorks } from './theodosian.js'
import { GATE, gate, gateLeaves } from './gates.js'
import { GATE_HALF, joint, wallGate } from './single.js'
import { MERLON, casemate, loophole, merlons, plants, postern, stairFlight } from './parts.js'
import { bays } from './bays.js'
import { register, tower } from './towers.js'
import { free, noise2, pieces } from './path.js'

export const inner = (o) => tower({ foot: -15.2, ground: -D.height, ...o })
/** Towers of the inner wall: squares and polygons of slightly different build. */
export const kinds = {
  sq1: { shape: 'square', w: 10.6, l: 10.4, top: 5.3, seed: 1 },
  sq2: { shape: 'square', w: 10.2, l: 10.9, top: 5.75, seed: 5, slits: [-7.0, -3.4] },
  sq3: { shape: 'square', w: 11.0, l: 9.8, top: 5.05, seed: 9, stone: 0xe9dfcf },
  sqo: { shape: 'square', w: 10.6, l: 10.2, top: 5.5, seed: 12, over: true, stair: false },
  oc1: { shape: 'octagon', w: 10.8, l: 10.2, top: 5.6, seed: 2 },
  oc2: { shape: 'octagon', w: 10.4, l: 10.6, top: 5.2, seed: 7, slits: [-6.6], stone: 0xf6efe2 },
  pr1: { shape: 'prow', w: 10.6, l: 11.4, top: 5.4, seed: 3 },
}
export const small = {
  'ot-square': { shape: 'square', w: 4.4, l: 4.7, top: 3.1, seed: 21 },
  'ot-square2': { shape: 'square', w: 4.7, l: 4.4, top: 2.7, seed: 25 },
  'ot-round': { shape: 'round', w: 4.6, l: 4.9, top: 2.9, seed: 23 },
}
/** Small repeated pieces that every stretch of the triple wall needs. */
export function basics(m) {
  bays(m)
  merlons(m)
  casemate(m, 'casemate')
  postern(m, 'postern')
  loophole(m, 'loophole')
  gateLeaves(m)
  plants(m)
}
export function protos(m) {
  basics(m)
  const T = {}
  for (const [k, o] of Object.entries(kinds)) register(m, k, (T[k] = inner(o)))
  for (const [k, o] of Object.entries(small)) register(m, k, (T[k] = tower({ foot: -10.4, ground: -7.3, t: 0.8, chamber: false, stair: false, slits: [-4.6, -1.7, 0.9], masonry: { first: 0.9 }, parapet: { width: 1.05, gap: 0.6, t: 0.5, high: 0.8 }, ...o })), [65, 280, 1000])
  T.up = stairFlight(m, 'stair-a')
  T.down = stairFlight(m, 'stair-b', { mirror: true })
  return T
}
const put = (m, run, T, name, s, d, y, opt = {}, solid = true) => {
  const [x, z] = run.point(s, d), yaw = run.yaw(s) + (opt.turn ?? 0)
  m.instance(name, x, y, z, yaw, opt)
  if (solid && T[name]) m.collide((g) => g.at(x, y, z, yaw, () => T[name].collide(g), { scale: opt.scale ?? 1 }))
}

/** The end of the inner wall towards the sea: a plain face from side to side, with its parapet. */
function cornerEnd(m, run, s) {
  const [x, z] = run.point(s), y = run.W(s), yaw = run.yaw(s) + PI / 2, t = D.half
  for (const L of [0, 1]) m.part('corner-end' + L, L ? { near: 120 } : { far: 120 }, (g) => g.at(x, y, z, yaw, () => {
    face(g, { x0: -t, x1: t, rows: bandRows(-15.6, G.parapet, {}), cols: L ? 40 : 2.4, ledge: !L, tone: weather({ foot: -12.2, top: 1, seed: 8 }) })
    g.use(M.rubble, 0xeae1d2).quad([t, 0, -G.pt], [-t, 0, -G.pt], [-t, G.parapet, -G.pt], [t, G.parapet, -G.pt])
    g.use(M.limestone, 0xddd4c4).quad([-t, G.parapet, 0], [t, G.parapet, 0], [t, G.parapet, -G.pt], [-t, G.parapet, -G.pt])
  }))
  m.collide((g) => g.at(x, y, z, yaw, () => g.quad([-t, -15.6, 0], [t, -15.6, 0], [t, 2, 0], [-t, 2, 0])))
}

/**
 * opts: from/to (stations covered), towers: [{ s, kind }], details: per gate name { lines, innerLines… }, hole: stretches left to other models,
 * outworks: [a, b] range with outer wall. Returns { gates }.
 */
export function landWall(m, run, T, { from = 0, to = run.length, details = () => ({}), bay = 60, seed = 3, climb = () => true, extraGaps = [], spacing = 56, bare = false, corner = false } = {}) {
  const gates = run.gates.filter((g) => !g.golden && g.kind !== 'postern' && g.s > from && g.s < to), golden = run.gates.filter((g) => g.golden)
  const G1 = [...gates.map((g) => [g.s - GATE.half, g.s + GATE.half]), ...extraGaps], G2 = [...gates.map((g) => [g.s - GATE.block, g.s + GATE.block]), ...extraGaps]
  // Posterns that streets lead to: a plain doorway in the inner wall, on the level of the terrace.
  const doors = run.gates.filter((g) => g.kind === 'postern' && /first/.test(g.name) && g.s > from && g.s < to), G0 = [...G1, ...doors.map((g) => [g.s - GATE_HALF, g.s + GATE_HALF])]
  const near = (s, r) => gates.some((g) => abs(g.s - s) < r) || extraGaps.some(([a, b]) => s > a - r + 14 && s < b + r - 14)
  const rnd = random(seed * 977)

  // Towers: as mapped where possible, otherwise at the usual spacing; two flank every gate.
  let list = run.towers.map((t) => ({ s: t.s, poly: /poly|oct|hex|pent|hept|round/.test(t.kind ?? '') })).filter((t) => t.s > from + 6 && t.s < to - 6 && !near(t.s, 37)).sort((a, b) => a.s - b.s)
  list = list.filter((t, i) => !i || t.s - list[i - 1].s > 24)
  for (const g of gates) list.push({ s: g.s - GATE.half - 5.3, gate: true }, { s: g.s + GATE.half + 5.3, gate: true })
  if (corner) list.push({ s: from + 5.6 })
  list.sort((a, b) => a.s - b.s)
  // Long stretches where no tower is mapped (demolished for modern roads) get towers at the usual interval.
  const stops = [from, ...list.map((t) => t.s), to], extra = []
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i], n = Math.round((b - a) / spacing)
    for (let k = 1; k < n; k++) {
      const s = a + ((b - a) * k) / n
      if (spacing && !near(s, 37)) extra.push({ s, poly: k % 2 === 1 })
    }
  }
  list = [...list, ...extra].sort((a, b) => a.s - b.s)
  // Next to the stair of every gate the wall walk leads through a tower that spans it.
  for (const g of gates) {
    const t = [...list].reverse().find((t) => !t.gate && t.s < g.s - 36)
    if (t && g.s - t.s < 130) t.over = true
  }
  let turn = 0
  list.forEach((t, i) => {
    const name = t.gate ? 'sq1' : t.over ? 'sqo' : t.poly ? ['oc1', 'oc2', 'pr1'][turn++ % 3] : ['sq2', 'sq1', 'sq3'][turn++ % 3]
    t.name = name
    const k = t.gate ? 1 : 0.95 + rnd() * 0.1
    put(m, run, T, name, t.s, D.half, run.W(t.s), { scale: t.gate ? [1, 1.02, 1] : [k, 0.96 + rnd() * 0.1, 1.98 - k], tint: [0xffffff, 0xf4ede0, 0xece4d6, 0xfff8ec][i % 4] })
    if (!t.gate) put(m, run, T, 'postern', t.s, -D.half - 0.012, run.city(t.s) + 0.12, { turn: Math.PI }, false)
  })
  // Small towers of the outer wall stand between the big ones.
  const range = [max(from, run.triple[0]), min(to, run.triple[1])]
  list.forEach((t, i) => {
    const n = list[i + 1], s = n && (t.s + n.s) / 2
    if (bare || !n || n.s - t.s < 30 || s < range[0] + 4 || s > range[1] - 4 || !free(s, G2, 5)) return
    const name = ['ot-square', 'ot-round', 'ot-square2', 'ot-round'][i % 4]
    put(m, run, T, name, s, run.dO(s) + G.ot, run.P(s) + G.walk2, { scale: [0.95 + rnd() * 0.12, 1, 1], tint: [0xffffff, 0xf0e8da, 0xfaf2e4][i % 3] })
  })
  // Stairs: next to every gate, and at intervals between.
  const stairs = []
  const addStair = (s, up) => {
    // `up` climbs towards falling s; its landing covers s − 3.2 … s.
    const a = up ? s - 3.2 : s, b = up ? s : s + 3.2, t = up ? T.up : T.down, [x, z] = run.point(s, -D.half), y = run.W(s), yaw = run.yaw(s)
    m.instance(up ? 'stair-a' : 'stair-b', x, y, z, yaw)
    m.collide((g) => g.at(x, y, z, yaw, () => t.collide(g)))
    stairs.push([a + 0.15, b - 0.15])
    return s
  }
  const heads = new Map()
  for (const g of gates) heads.set(g, addStair(g.s - 29, true))
  for (let s = from + 40; s < to - 60; s += 165) {
    if (near(s, 62)) continue
    const t = list.filter((q) => q.s > from + 18).reduce((a, b) => (abs(b.s - s) < abs(a.s - s) ? b : a)) // its foot lies 14 m further back
    addStair(t.s + 9, false)
  }
  // Bays
  let pools = []
  for (const g of doors) {
    const h = run.W(g.s) - run.city(g.s), D0 = wallGate(m, 'iw-door', { h, t: D.half, w: 2.2, dh: 2.6 }), [x, z] = run.point(g.s), y = run.W(g.s), yaw = run.yaw(g.s)
    m.instance('iw-door', x, y, z, yaw)
    m.collide((c) => c.at(x, y, z, yaw, () => D0.collide(c)))
  }
  pieces(to - from, bay, G0.map(([a, b]) => [a - from, b - from])).forEach(([a, b], i) => innerWall(m, run, from + a, from + b, 'inner' + i, { stairs, seed: seed + i }))
  if (corner) cornerEnd(m, run, from)
  pieces(to - from, 120, [...(corner ? [[0, 3.4]] : []), ...G1.map(([a, b]) => [a - from - 1, b - from + 1])]).forEach(([a, b], i) => innerRoad(m, run, from + a, from + b, 'road' + i))
  if (!bare) {
    pieces(range[1] - range[0], bay, G2.map(([a, b]) => [a - range[0], b - range[0]])).forEach(([a, b], i) => {
      const s0 = range[0] + a, s1 = range[0] + b, m0 = (s0 + s1) / 2
      outerWorks(m, run, s0, s1, 'outer' + i, { seed: seed + i, ditch: m0 > run.ditch[0] && m0 < run.ditch[1] })
    })
    const w = [max(range[0], run.ditch[0]), min(range[1], run.ditch[1])]
    const spans = []
    let at = w[0]
    const dry = [...gates.filter((g) => g.bridge !== false).map((g) => [g.s - GATE.block, g.s + GATE.block]), ...extraGaps]
    for (const [a, b] of dry.sort((p, q) => p[0] - q[0])) {
      if (a > at + 8 && a < w[1]) spans.push([at, a])
      if (b > at) at = b
    }
    if (w[1] > at + 8) spans.push([at, w[1]])
    pools = moatFloor(m, run, spans, { seed })
  }
  const made = gates.map((g, i) => ({ g, stair: heads.get(g), ...gate(m, run, g, 'gate' + i, { seed: seed + 60 + i, ditch: g.s > run.ditch[0] && g.s < run.ditch[1], bridge: g.bridge !== false, ...details(g) }) }))
  // Joints between the straight gates and the curved wall
  const join = (id, g, half, yaw, y, foot) => {
    const [x, z] = run.point(g.s), n = [Math.sin(yaw), Math.cos(yaw)]
    m.part(id, { far: 1500 }, (b) => {
      for (const side of [-1, 1]) {
        const e = run.ends.find((e) => abs(e.s - g.s - side * half) < 0.02)
        if (e) joint(b, { c: [x - side * half * n[1], z + side * half * n[0]], n, y }, { ...e, y: run.W(e.s) }, side, { t: D.half, pt: G.pt, par: G.parapet, kerb: G.kerb, rows: bandRows(foot, G.parapet), back: bandRows(foot, 0) })
      }
    })
  }
  gates.forEach((g, i) => join('gate-joint' + i, g, GATE.half, details(g)?.axis ?? run.yaw(g.s), run.P(g.s) + D.height, -D.height - 1.6))
  doors.forEach((g, i) => join('door-joint' + i, g, GATE_HALF, run.yaw(g.s), run.W(g.s), run.city(g.s) - run.W(g.s) - 2.4))
  if (!bare) {
    planting(m, run, range, G2, rnd)
    for (const g of gates) for (const s of [-1, 1]) planting(m, run, [min(g.s + s * 4.4, g.s + s * (GATE.block + 1)) - 1, max(g.s + s * 4.4, g.s + s * (GATE.block + 1)) + 1], [[g.s - 4.3, g.s + 4.3]], rnd)
    for (const [s, f] of [[range[0], 1], [range[1], -1]]) closing(m, run, s, f)
  }
  return { pools, gates: made, towers: list, stairs, golden }
}
/** Cross walls where the outworks begin and end: the terraces were never open at the side. f = 1 at the start of the run, −1 at its end. */
function closing(m, run, s, f) {
  const [x, z] = run.point(s), yaw = run.yaw(s), P = run.P(s), Q = run.Q(s), K = run.K(s), dO = run.dO(s), dS = run.dS(s), dC = run.dC(s), a = D.half - 0.3, b = dO + G.ot, th = 1.2
  const place = (g, fn) => g.at(x, 0, z, yaw, fn)
  // Local +X runs towards smaller stations, so the outer face of the start looks to +X.
  const X = f * (th / 2)
  const build = (L) => (g) => place(g, () => {
    const top = P + G.walk2 + G.parapet, wallAt = (z0, z1, y0, y1, rows) => {
      for (const e of [-1, 1]) g.at(-X + (e * th) / 2, 0, e > 0 ? z1 : z0, (e * PI) / 2, () => face(g, { x0: 0, x1: z1 - z0, rows, cols: L ? 40 : 2.75, ledge: !L, tone: L < 2 ? weather({ foot: Q, top: y1, seed: 5 }) : null }))
      g.use(M.limestone, 0xddd4c4).box(-X, y1 - 0.02, (z0 + z1) / 2, th + 0.12, 0.2, z1 - z0, { bevel: L ? 0 : 0.03 })
      g.use(M.ashlar, 0xf2ecdf).quad([-X - th / 2, y0, z1], [-X + th / 2, y0, z1], [-X + th / 2, y1, z1], [-X - th / 2, y1, z1])
    }
    wallAt(a, b, Q - 2, top, bandRows(Q - 2, top, { top, first: 0.9 }))
    wallAt(b - 0.1, dS, Q - 2, Q + 1.8, bandRows(Q - 2, Q + 1.8, { top: Q + 1.8, first: 0.9 }))
    for (let k = a + 1; k < b - 0.8; k += 2.16) g.use(M.ashlar, 0xf2ecdf).box(-X, top + 0.15, k, 0.62, 0.95, 1.4, { bevel: L ? 0 : 0.03, skip: 'bottom' })
  })
  m.part('closing' + (f > 0 ? 'S' : 'N'), { far: 90 }, build(0))
  m.part('closing' + (f > 0 ? 'S' : 'N') + '-far', { near: 90 }, build(2))
  m.collide((g) => place(g, () => { g.box(-X, Q - 2, (a + b) / 2, th, P - Q + 6, b - a).box(-X, Q - 2, (b + dS) / 2, th, 4.6, dS - b); g.box(-X, min(K, Q) - 4, (dS + dC) / 2, th, 6, dC - dS) }))
}
/** Weeds along the feet of the walls, on ledges and in the terraces; ivy on a few neglected stretches of the scarp and outer wall. */
export function planting(m, run, [a, b], gaps, rnd, outer = true) {
  const lines = [
    [(s) => D.half + 0.5, run.P, 1.7], [(s) => run.dO(s) - G.ot - 0.4, run.P, 2.4], [(s) => run.dO(s) + G.ot + 0.35, run.Q, 1.6], [(s) => run.dS(s) - G.bt - 0.35, run.Q, 1.9],
    [(s) => run.dC(s) + 0.9, run.K, 1.8], [(s) => D.half - G.pt - 0.18, run.W, 7],
  ].filter((_, i) => outer || (i > 1 && i < 5))
  for (const [d, y, step] of lines)
    for (let s = a + 1; s < b - 1; s += step * (0.4 + rnd() * 1.2)) {
      if (!free(s, gaps, 1) || noise2(s / 9, step, 5) < 0.36) continue
      const [x, z] = run.point(s, d(s) + (rnd() - 0.4) * 0.5), k = rnd.range(0.55, 1.25)
      m.instance(rnd.chance(0.6) ? 'tuft-dry' : 'tuft-green', x, y(s) + 0.02, z, rnd() * 6.28, { scale: [k, k * rnd.range(0.7, 1.2), k], tint: rnd.pick([0xffffff, 0xf0e6cc, 0xe0dcc0]) })
    }
  // Chips of stone and brick below the walls and on the path beyond the moat
  for (const [d, y, step] of [[(s) => D.half + 1, run.P, 8], [(s) => run.dO(s) + G.ot + 0.8, run.Q, 7], [(s) => run.dC(s) + 2 + 5 * noise2(s / 5, 3.3, 9), (s) => run.K(s) + 0.03, 9]].slice(outer ? 0 : 1))
    for (let s = a + rnd() * step; s < b; s += step * (0.4 + rnd() * 1.2)) {
      if (!free(s, gaps, 1.4)) continue
      const [x, z] = run.point(s, d(s)), k = rnd.range(0.7, 1.4)
      m.instance('bits', x, y(s) + 0.03, z, run.yaw(s) + rnd.range(-0.4, 0.4), { scale: k, tint: rnd.pick([0xffffff, 0xeee4d4, 0xdcd4c8]) })
    }
  // Scattered over the terraces
  for (let s = a; s < b; s += 1.15) {
    if (!free(s, gaps, 1)) continue
    const f = outer ? rnd() : rnd.range(0.4, 1), [d, y] = f < 0.4 ? [rnd.range(3.5, run.dO(s) - 2.2), run.P(s)] : f < 0.75 ? [rnd.range(run.dO(s) + 2.4, run.dS(s) - 1.4), run.Q(s)] : [rnd.range(run.dC(s) + 3, run.dC(s) + 7), run.K(s) - 0.04]
    const [x, z] = run.point(s, d), k = rnd.range(0.5, 1.1)
    m.instance(rnd.chance(0.75) ? 'tuft-dry' : 'tuft-green', x, y + 0.01, z, rnd() * 6.28, { scale: k })
  }
  for (let s = a + 5; s < b - 5; s += 3.1) {
    if (!free(s, gaps, 3)) continue
    const n = noise2(s / 41, 8.1, 3)
    if (n > 0.66 && rnd.chance(0.7)) {
      const [x, z] = run.point(s, run.dS(s) + 0.02)
      m.instance('ivy', x, run.Q(s) - 2.7 + rnd() * 1.4, z, run.yaw(s), { scale: rnd.range(0.8, 1.5), pitch: -0.05 })
    } else if (n < 0.27 && rnd.chance(0.6)) {
      const [x, z] = run.point(s, run.dO(s) + G.ot + 0.06)
      m.instance('ivy', x, run.Q(s) - 0.05, z, run.yaw(s), { scale: rnd.range(0.8, 1.7) })
    }
    if (n > 0.55 && n < 0.6) {
      const [x, z] = run.point(s, run.dC(s) - 1.3)
      m.instance('shrub', x, run.F(s) + 0.2, z, rnd() * 6, { scale: rnd.range(1.2, 2.6) })
    }
  }
}
export { MERLON, M }
