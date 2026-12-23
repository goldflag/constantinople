// The triple land wall: bays of inner wall, peribolos, outer wall, parateichion, breastwork, moat.
import { M } from '../../kit/materials.js'
import { PI, abs, ceil, clamp, cos, floor, lerp, max, min, random, sin, smooth } from '../../kit/geom.js'
import { BRICKS, STONE, bandRows, plainRows, weather } from './masonry.js'
import { deck, fence, ground, sway, wallFace, wild } from './strips.js'
import { chain } from './single.js'
import { D, berm } from './ground.js'
import { MERLON } from './parts.js'
import { free, noise2, pieces } from './path.js'

export const FAR = 0xefe1d5 // ashlar with its brick bands seen from so far that they merge
export const G = {
  t: D.half, parapet: 0.98, pt: 0.62, kerb: 0.5,
  ot: D.outerHalf, walk2: 2.8, // walk of the outer wall above the peribolos
  breast: 1.0, bt: 0.6, // breastwork on the moat edge
}
export const RANGE = [70, 420, 1500]
const rock = { mat: M.rubble, tint: 0xf0e8da }
const path = [M.dirt, 0xe9e4de], dry = [M.drygrass, 0xdcd9d0], weeds = [M.drygrass, 0xb9bba6], green = [M.grass, 0xc9cf9d], gravel = [M.gravel, 0xd8d0c0], soil = [M.soil, 0xe0cfb8]

/** Repairs after earthquakes and sieges: a list of rectangles for a stretch of wall, always the same for the same place. */
export function repairs(sa, sb, seed, { y0 = -11, y1 = 0.2, every = 26, big = 1 } = {}) {
  const out = []
  for (let k = floor(sa / every) - 1; k <= sb / every + 1; k++) {
    const r = random(k * 7919 + seed * 104729 + 17)
    if (r() < 0.36) continue
    const s = (k + r()) * every, w = r.range(1.6, 7.5) * big, h = r.range(1, 5.4), y = r.chance(0.45) ? y1 - h : r.range(y0, y1 - h)
    const kind = r.pick([{ mat: M.rubble, tint: 0xefe6d8 }, { mat: M.rubble, tint: 0xe2dacb }, { mat: M.brick, tint: 0xeadccd }, { mat: M.ashlar, tint: 0xfffaee }, { mat: M.ashlar, tint: 0xd9d0c2 }])
    out.push({ s0: s, s1: s + w, y0: y, y1: y + h, ...kind, tooth: r.range(0.3, 0.7) })
  }
  return out.filter((p) => p.s1 > sa && p.s0 < sb)
}
const mirror = (list, side) => list.map(({ s0, s1, ...p }) => ({ ...p, x0: side > 0 ? -s1 : s0, x1: side > 0 ? -s0 : s1 }))

/** Lowest value of f over a stretch: what lies deeper than that is buried and not built. */
const lowest = (f, sa, sb) => { let v = 1e9; for (let i = 0; i <= 12; i++) v = min(v, f(lerp(sa, sb, i / 12))); return v }
const above = (rows, y) => rows.filter((r) => r.b > y)
/** Inner wall between sa and sb. stairs: openings in the city-side kerb where stairs arrive. */
export function innerWall(m, run, sa, sb, id, { stairs = [], seed = 1 } = {}) {
  // Its ends are remembered for the joints with the gates.
  run.ends ??= []
  if (sb - sa < 4) { run.ends.push(...[sa, sb].map((s) => ({ s, c: run.point(s), n: run.normal(s) }))); return innerPiece(m, run, sa, sb, id, { stairs, seed }) }
  run.ends.push(...chain(m, run, sa, sb, { prefix: 'iw', count: 6, y: run.W, mid: stairs.map(([a, b]) => (a + b) / 2), seed, bend: G.t }))
  wallCollider(m, run, sa, sb, { stairs })
}
function wallCollider(m, run, sa, sb, { stairs = [], W = run.W, t = G.t, foot = -13.6, back = -15.6 }) {
  m.collide((g) => {
    fence(g, run, sa, sb, t, (s) => W(s) + foot, (s) => W(s) + 2)
    fence(g, run, sa, sb, t - G.pt, W, (s) => W(s) + 2)
    fence(g, run, sa, sb, -t, (s) => W(s) + back, (s) => W(s) - 0.02)
    for (const [a, b] of pieces(sb - sa, 1e4, stairs.map(([p, q]) => [p - sa, q - sa]))) fence(g, run, sa + a, sa + b, -t + 0.42, W, (s) => W(s) + 1.15)
    deck(g, run, sa, sb, { d0: -t, d1: t, y0: W, every: 2, alive: false })
  })
}
/** The same as unique geometry, for pieces too short for a segment. */
function innerPiece(m, run, sa, sb, id, { stairs = [], W = run.W, t = G.t, foot = -13.6, back = -15.6, seed = 1, rows = {}, ranges = RANGE, merl = 'merlon', plinth = true, deckMat = M.paving, dirtFoot = -12.2, far: farTint = FAR } = {}) {
  const parapet = (g, L, every) => {
    // Parapet: inner face, top. The outer face is part of the wall's front.
    wallFace(g, run, sa, sb, { side: -1, d: t - G.pt, base: W, rows: [{ a: 0, b: G.parapet, mat: M.rubble, tint: 0xeae1d2, out: 0 }], cols: L ? 60 : 5.5, every, tone: weather({ foot: 0, top: 3, seed: seed + 3, damp: 0.6 }) })
    deck(g, run, sa, sb, { d0: t - G.pt, d1: t, y0: (s) => W(s) + G.parapet, mat: M.limestone, tint: 0xddd4c4, every })
    deck(g, run, sa, sb, { d0: -t, d1: t - G.pt, y0: W, mat: deckMat, tint: 0xddd3c2, every, ao: L ? 1 : 0.95, wear: 0.2 })
    // Kerb on the city side, open at the stairs.
    for (const [a, b] of pieces(sb - sa, 1e4, stairs.map(([p, q]) => [p - sa, q - sa]))) {
      wallFace(g, run, sa + a, sa + b, { side: 1, d: -t + 0.42, base: W, rows: [{ a: 0, b: G.kerb, mat: M.rubble, tint: 0xe6ddcd, out: 0 }], cols: 60, every })
      deck(g, run, sa + a, sa + b, { d0: -t, d1: -t + 0.42, y0: (s) => W(s) + G.kerb, mat: M.limestone, tint: 0xd8cfbe, every })
    }
  }
  const [r0, r1, r2] = ranges
  const outRows = above(bandRows(foot, G.parapet, rows), run.P ? lowest((s) => run.P(s) - W(s), sa, sb) - 0.35 : foot), inRows = above(bandRows(back, 0, rows), run.city ? lowest((s) => run.city(s) - W(s), sa, sb) - 0.6 : back)
  const fix = repairs(sa, sb, seed), fix2 = repairs(sa, sb, seed + 50, { every: 34 })
  const cityTop = (g, L, every) => {
    for (const [a, b] of pieces(sb - sa, 1e4, stairs.map(([p, q]) => [p - sa, q - sa]))) wallFace(g, run, sa + a, sa + b, { side: -1, d: -t, base: W, rows: [{ a: 0, b: G.kerb, mat: M.ashlar, tint: STONE, out: 0 }], cols: 60, every })
  }
  const shell = (g, L) => {
    const every = [1, 2, 4][L], cols = [(r) => (r.b < dirtFoot + 4 ? 2.75 : 8), 11, 22][L]
    wallFace(g, run, sa, sb, { side: 1, d: t, base: W, rows: outRows, patches: mirror(fix, 1), cols, every, ledge: L === 0, tone: L < 2 ? weather({ foot: dirtFoot, top: 0.9, seed }) : null, batter: 0.004 })
    wallFace(g, run, sa, sb, { side: -1, d: -t, base: W, rows: inRows, patches: mirror(fix2, -1), cols, every, ledge: L === 0, tone: L < 2 ? weather({ foot: dirtFoot, top: 0.4, seed: seed + 1, damp: 0.7 }) : null, batter: 0.004 })
    cityTop(g, L, every)
    parapet(g, L, every)
  }
  m.part(id + '-near', { near: 0, far: r0 }, (g) => {
    shell(g, 0)
    // Footing course and a run of scaffolding holes.
    if (plinth) {
      wallFace(g, run, sa, sb, { side: 1, d: t + 0.2, base: (s) => W(s) - D.height, rows: [{ a: -1.2, b: 0.55, mat: M.ashlar, tint: 0xe2d9c9, out: 0, uv: [0, 0.75, 0.3, 0.9] }], cols: 2.75, tone: weather({ foot: 0.1, top: 9, seed: seed + 8 }) })
      deck(g, run, sa, sb, { d0: t, d1: t + 0.2, y0: (s) => W(s) - D.height + 0.62, y1: (s) => W(s) - D.height + 0.55, mat: M.limestone, tint: 0xcfc6b5 })
    }
    holes(g, run, sa, sb, { side: 1, d: t, base: W, rows: outRows, from: dirtFoot + 0.6, seed })
    holes(g, run, sa, sb, { side: -1, d: -t, base: W, rows: inRows, from: dirtFoot + 0.6, seed: seed + 1 })
  })
  m.part(id + '-mid', { near: r0, far: r1 }, (g) => shell(g, 1))
  m.part(id + '-far', { near: r1, far: r2 }, (g) => shell(g, 2))
  m.part(id + '-sky', { near: r2 }, (g) => {
    const one = (a, b) => [{ a, b, mat: M.ashlar, tint: farTint, out: 0 }]
    wallFace(g, run, sa, sb, { side: 1, d: t, base: W, rows: one(foot, G.parapet + 0.55), cols: 99, every: 8, ledge: false })
    wallFace(g, run, sa, sb, { side: -1, d: -t, base: W, rows: one(back, G.kerb), cols: 99, every: 8, ledge: false })
    deck(g, run, sa, sb, { d0: -t, d1: t, y0: (s) => W(s) + G.kerb, y1: (s) => W(s) + G.parapet + 0.55, mat: M.paving, tint: 0xddd3c2, every: 8 })
  })
  battlements(m, run, sa, sb, { name: merl, d: t - MERLON.t / 2, y: (s) => W(s) + G.parapet, seed })
  wallCollider(m, run, sa, sb, { stairs, W, t, foot, back })
}
/** Scaffolding holes along a run. */
function holes(g, run, sa, sb, { side, d, base, rows, from, seed, every = 2.15 }) {
  g.use(M.limestone, 0x0b0a09, 1, 0.05)
  rows.forEach((r, j) => {
    if (r.brick || r.a < from || r.b - r.a < 0.8 || j % 4 > 1) return
    for (let k = floor(sa / every); k * every < sb; k++) {
      const q = random(k * 331 + j * 17 + seed * 7), s = (k + 0.3 + q() * 0.25) * every
      if (s < sa || s > sb - 0.2 || q() < 0.18) continue
      const [nx, nz] = run.normal(s), y = base(s) + r.a + 0.08, e = 0.05 + q() * 0.025, [x, z] = run.point(s, (typeof d === 'function' ? d(s) : d) + side * (0.012 + 0.05))
      const tx = nz * side * e, tz = -nx * side * e
      g.quad([x - tx, y, z - tz], [x + tx, y, z + tz], [x + tx, y + e * 2.3, z + tz], [x - tx, y + e * 2.3, z - tz])
    }
  })
}
/** Merlons at even spacing along the run (cells of the whole run, so neighbouring bays join). */
export function battlements(m, run, sa, sb, { name = 'merlon', d, y, seed = 1, pitch = MERLON.pitch, count = 3, tint = null }) {
  for (let k = ceil(sa / pitch); k * pitch < sb - 0.01; k++) {
    const s = k * pitch, q = random(k * 911 + seed * 13), [x, z] = run.point(s, typeof d === 'function' ? d(s) : d)
    if (s - sa < 0.72 || sb - s < 0.72) continue
    const v = tint ?? [0xffffff, 0xf4eee4, 0xe9e2d6, 0xfff6ea][q.int(4)]
    m.instance(name + q.int(count), x, y(s) - 0.03, z, run.yaw(s) + (q() - 0.5) * 0.02, { scale: [1, 0.95 + q() * 0.1, 1], tint: v, roll: (q() - 0.5) * 0.012 })
  }
}

/**
 * Ground of the terraces between sa and sb: peribolos, parateichion and the path beyond the moat, with what grows on it.
 * only: which of the three ('P', 'Q', 'K') to draw.
 */
export function terraces(m, run, sa, sb, id, { ditch = true, only = 'PQK', pad0 = G.t, r0 = RANGE[0] } = {}) {
  const P = run.P, Q = run.Q, K = run.K, ot = G.ot, dO = run.dO, dS = run.dS, dC = run.dC
  // Trodden earth, drier or greener from place to place. The outer edge of the path wanders and dips under the fields.
  const worn = (s, k) => 0.42 * (smooth(0.72, 1, k) + smooth(0.28, 0, k)) + 0.08, bank = (s, k) => 0.45 * smooth(0.4, 0.9, k) + 0.06 + 0.3 * smooth(0.16, 0, k)
  const rim = (s) => dC(s) + D.berm - 1.6 + 2.6 * noise2(s / 7, 0.4, 35) + 1.2 * noise2(s / 2.7, 0.9, 36)
  const strips = [
    ['P', { d0: () => pad0, d1: (s) => dO(s) - ot, y: P, mats: [path, dry, weeds], mix: worn, seed: 31 }],
    ['Q', { d0: (s) => dO(s) + ot, d1: (s) => dS(s) - G.bt, y: Q, mats: [path, dry, weeds], mix: worn, seed: 32 }],
    ['K', ditch ? { d0: (s) => dC(s) + 0.5, d1: rim, y: (s, d, k) => K(s) + berm(k) - 0.12 * smooth(0.86, 1, k), mats: [path, dry, weeds], mix: bank, seed: 33 } : { d0: dS, d1: (s) => dS(s) + 6, y: (s, d, k) => K(s) + berm(k), mats: [path, dry, weeds], mix: bank, seed: 33 }],
  ].filter(([k]) => only.includes(k)).map(([, o]) => o)
  const pads = (g, L) => { for (const o of strips) ground(g, run, sa, sb, { res: [2.4, 8][L], lift: L ? 0.02 : 0.035, edge: o.seed === 33 ? 0 : L ? 0.04 : 0.09, ...o }) }
  m.part(id + '-near', { near: 0, far: r0 * 1.7 }, (g) => pads(g, 0))
  m.part(id + '-far', { near: r0 * 1.7 }, (g) => pads(g, 1))
  for (const o of strips) grow(m, run, sa, sb, o)
  if (!ditch || !only.includes('K')) return
  // Rough grass where the path runs out into the country
  const r = random(Math.round(sa) + 9)
  for (let s = sa + r(); s < sb; s += r.range(0.6, 1.9)) patch(m, run, s, rim(s) - r.range(-0.3, 2.6), (s) => K(s) - 0.05, r, 1.25)
}
/** Peribolos, outer wall, parateichion, breastwork, scarp, moat and counterscarp between sa and sb. */
export function outerWorks(m, run, sa, sb, id, { ditch = true, outer = true, pad0 = G.t, seed = 1, ranges = RANGE } = {}) {
  const { ot, walk2 } = G, [r0] = ranges, P = run.P, Q = run.Q, F = run.F, K = run.K
  const O = (s) => P(s) + walk2, dO = run.dO, dS = run.dS, dC = run.dC
  terraces(m, run, sa, sb, id, { ditch, only: outer ? 'PQK' : 'QK', pad0, r0 })
  if (outer) chain(m, run, sa, sb, { prefix: 'ow', count: 4, d: dO, y: O, seed: seed + 1 })
  chain(m, run, sa, sb, { prefix: 'sc', count: 3, d: dS, y: Q, seed: seed + 2, bend: 0.6 })
  if (ditch) chain(m, run, sa, sb, { prefix: 'cs', count: 2, d: dC, y: K, seed: seed + 3, bend: 0.5 })
  // Casemates
  const n = max(1, Math.round((sb - sa) / 3.7)), w = (sb - sa) / n
  if (outer) for (let i = 0; i < n; i++) {
    const s = sa + (i + 0.5) * w, u = run.point(s - 0.4, dO(s - 0.4)), v = run.point(s + 0.4, dO(s + 0.4)), l = Math.hypot(v[0] - u[0], v[1] - u[1]), [cx, cz] = run.point(s, dO(s)), [ax, az] = run.normal(s)
    let nx = (v[1] - u[1]) / l, nz = -(v[0] - u[0]) / l
    if (nx * ax + nz * az < 0) [nx, nz] = [-nx, -nz]
    const yaw = Math.atan2(nx, nz), k = l / 0.8
    m.instance('casemate', cx - nx * ot, P(s) + 0.04, cz - nz * ot, yaw, { scale: [(w * k) / 3.7, (walk2 + 0.02) / 2.75, 1] })
    m.instance('loophole', cx + nx * (ot + 0.04), P(s) + 0.95, cz + nz * (ot + 0.04), yaw)
  }
  m.collide((g) => {
    if (outer) {
    deck(g, run, sa, sb, { d0: pad0 - 0.2, d1: (s) => dO(s) - ot + 0.1, y0: P, every: 2, alive: false })
    fence(g, run, sa, sb, (s) => dO(s) - ot, (s) => P(s) - 1, O)
    deck(g, run, sa, sb, { d0: (s) => dO(s) - ot, d1: (s) => dO(s) + ot, y0: O, every: 2 })
    fence(g, run, sa, sb, (s) => dO(s) + ot - G.pt, O, (s) => O(s) + 2)
    fence(g, run, sa, sb, (s) => dO(s) + ot, (s) => Q(s) - 1, (s) => O(s) + 2)
    }
    deck(g, run, sa, sb, { d0: (s) => dO(s) + ot, d1: dS, y0: Q, every: 2, alive: false })
    for (const d of [dS, (s) => dS(s) - G.bt]) fence(g, run, sa, sb, d, (s) => (ditch ? F(s) - 1.4 : Q(s) - 3), (s) => Q(s) + 1.6)
    if (ditch) {
      deck(g, run, sa, sb, { d0: dS, d1: dC, y0: F, every: 2, alive: false })
      fence(g, run, sa, sb, dC, (s) => F(s) - 1.4, (s) => K(s) + 1.1)
      deck(g, run, sa, sb, { d0: dC, d1: (s) => dC(s) + D.berm, y0: (s) => K(s) + 0.05, y1: (s) => K(s) - 0.1, every: 2, alive: false })
    }
  })
}
/**
 * Moat compartments between cross walls. Each is dry and planted, or holds water standing behind its lower dam.
 * list: [[sa, sb]…] of ditch without gates. Returns the water surfaces for the notes.
 */
export function moatFloor(m, run, spans, { seed = 1, every = 118, wetness = 0.6 } = {}) {
  const { dS, dC, F, Q, K } = run, pools = []
  const batter = (d) => 0.05 * d
  spans.forEach(([a, b], j) => {
    const n = max(1, Math.round((b - a) / every)), w = (b - a) / n
    for (let i = 0; i < n; i++) {
      const s0 = a + i * w, s1 = s0 + w, r = random(seed * 131 + j * 17 + i * 5 + 3), rim = min(lowest(Q, s0, s1), lowest(K, s0, s1)) - 1.5, hi = max(...[0, 0.25, 0.5, 0.75, 1].map((t) => F(lerp(s0, s1, t))))
      const level = min(lowest(F, s0, s1) + r.range(1.7, 2.6), rim), wet = r() < wetness && level > hi + 0.25
      const d0 = (s) => dS(s) + batter(Q(s) - F(s)) - 0.15, d1 = (s) => dC(s) - batter(K(s) - F(s)) + 0.15
      const id = `moat-${j}-${i}`, garden = !wet
      m.part(id, { near: 0, far: 300 }, (g) => ground(g, run, s0, s1, { d0, d1, y: F, mats: garden ? [soil, green] : [[M.dirt, 0xb8ab92], [M.grass, 0xb9c08c]], mix: (s, k) => (garden ? 0.5 * (smooth(0.86, 1, k) + smooth(0.14, 0, k)) - 0.08 : 0), res: garden ? 2.6 : 4, seed: 41 + i, lift: 0.1, edge: 0.35 }))
      m.part(id + '-far', { near: 300 }, (g) => deck(g, run, s0, s1, { d0, d1, y0: F, mat: garden ? M.soil : M.grass, tint: 0xc9bfa0, every: 4 }))
      if (wet) {
        // Dark water bed; the moving surface itself is drawn by src/world/water.js from public/data/moat-water.json.
        m.part(id + '-water', { shadow: false }, (g) => deck(g, run, s0, s1, { d0, d1, y0: (s) => max(F(s) + 0.05, level - 0.7), mat: M.soil, tint: 0x4e4d38, alive: false, wear: 0.1, every: 2 }))
        const rim2 = (d) => Array.from({ length: 11 }, (_, k) => run.point(lerp(s0, s1, k / 10), d(lerp(s0, s1, k / 10))))
        pools.push({ y: +level.toFixed(2), poly: [...rim2(d0), ...rim2(d1).reverse()].map((p) => p.map((v) => +v.toFixed(2))) })
      } else beds(m, run, s0 + 3, s1 - 3, d0, d1, r)
      if (i) dam(m, run, s0, id)
    }
    // The ends are closed by thicker walls.
    dam(m, run, a + 1.2, `moat-${j}-a`, 2.4)
    dam(m, run, b - 1.2, `moat-${j}-b`, 2.4)
  })
  return pools
}
/** Vegetable rows in a dry stretch of moat. */
function beds(m, run, s0, s1, d0, d1, r) {
  const kind = r.pick(['shrub', 'shrub', 'tuft-green'])
  for (let s = s0; s < s1; s += 2.4) {
    if (noise2(s / 13, 0.2, 77) < 0.36) continue
    for (let d = d0(s) + 2.2; d < d1(s) - 2; d += 0.95) {
      if (r() < 0.16) continue
      const [x, z] = run.point(s + (r() - 0.5) * 0.3, d + (r() - 0.5) * 0.2), k = kind === 'shrub' ? r.range(0.4, 0.75) : r.range(0.9, 1.4)
      m.instance(kind, x, run.F(s) + 0.02, z, r() * 6.28, { scale: [k, k * 0.8, k], tint: r.pick([0xffffff, 0xe8f0d0, 0xd8e8c0]) })
    }
  }
}
/** Cross wall in the moat: a dam whose top tapers to a ridge, so that nobody could use it as a bridge. */
export function dam(m, run, s, id, thick = 2) {
  const a = run.dS(s) - 0.2, b = run.dC(s) + 0.2, q = run.Q(s) - 0.25, k = run.K(s) - 0.35, f = run.F(s) - 1.5, [x, z] = run.point(s), yaw = run.yaw(s)
  const build = (L) => (g) => g.at(x, 0, z, yaw, () => {
    const n = L ? 1 : 8, h = thick / 2
    for (const e of [-1, 1])
      for (let i = 0; i < n; i++) {
        const [u, v] = [i / n, (i + 1) / n].map((t) => lerp(a, b, t)), [y0, y1] = [i / n, (i + 1) / n].map((t) => lerp(q, k, t) - 1.3)
        const w = (y) => h + 0.05 * (lerp(q, k, 0.5) - y) * 0.6
        g.use(M.rubble, 0xeae1d2)
        const side = [[e * w(f), f, u], [e * w(f), f, v], [e * h, y1, v], [e * h, y0, u]]
        g.quad(...(e < 0 ? side : side.reverse()))
        g.use(M.ashlar, 0xe6ddcd)
        const roof = [[e * h, y0, u], [e * h, y1, v], [e * 0.09, y1 + 1.3, v], [e * 0.09, y0 + 1.3, u]]
        g.quad(...(e < 0 ? roof : roof.reverse()))
      }
    g.quad([-0.09, q, a], [-0.09, k, b], [0.09, k, b], [0.09, q, a])
  })
  m.part(id + '-dam', { far: 90 }, build(0))
  m.part(id + '-dam-far', { near: 90 }, build(1))
  m.collide((g) => g.at(x, 0, z, yaw, () => {
    for (const e of [-1, 1]) g.quad([(e * thick) / 2, f, a], [(e * thick) / 2, f, b], [e * 0.1, k + 1, b], [e * 0.1, q + 1, a])
  }))
}
export { cos, clamp, free, plainRows, BRICKS }

// ------------------------------------------------------------------ what grows there

/** Low cushions of grass and weeds with ragged edges, for places nobody walks on. */
function cushions(m) {
  const tones = [[M.drygrass, [0xfff6dc, 0xfbeecb, 0xece6b8]], [M.drygrass, [0xf2efc2, 0xdfe0a4, 0xfff3cf]], [M.drygrass, [0xd0dca6, 0xc0d092, 0xe6e6b4]]]
  tones.forEach(([mat, tints], v) => {
    // n: corners of the matted middle; the ragged outline is all blades
    const build = (n, blades, wide, seed) => (g) => {
      const r = random(seed), R = (a) => 0.52 + 0.14 * sin(a * 2 + v) + 0.1 * sin(a * 3 + 1.7 * v) + 0.07 * sin(a * 7), at = (a, q) => [cos(a) * R(a) * q, 0.03 - 0.16 * q * q, sin(a) * R(a) * q]
      if (n) {
        g.use(mat, tints[0], 0.9, 0.9)
        const id = Array.from({ length: n }, (_, i) => { const a = (i * 2 * PI) / n, p = at(a, 0.5 + 0.12 * r()); return g.vertex(p, [cos(a) * 0.12, 1, sin(a) * 0.12], p[0], -p[2]) }), c = g.vertex([0, 0.03, 0], [0, 1, 0], 0, 0)
        for (let i = 0; i < n; i++) g.face(id[i], c, id[(i + 1) % n])
      }
      for (let i = 0; i < blades; i++) {
        const a = r() * 6.283, q = 1.05 * r() ** 0.62, x = cos(a) * R(a) * q, z = sin(a) * R(a) * q, h = r.range(0.07, 0.24) * (v === 1 ? 1.3 : 1) * (1.15 - 0.5 * q), l = r.range(0.25, 1) * h, b = r() * 6.283, w = r.range(0.004, 0.009) * wide, dx = cos(b) * w, dz = sin(b) * w, e = b + r.range(-1, 1)
        g.use(mat, r.pick(tints), r.range(0.95, 1.3), 0.9)
        const tip = [x + sin(e) * l, h, z + cos(e) * l], up = [sin(e) * 0.3, 1, cos(e) * 0.3], p = [g.vertex([x - dx, -0.03, z - dz], up, 0, 0), g.vertex([x + dx, -0.03, z + dz], up, 0.02, 0), g.vertex(tip, up, 0.01, h)]
        g.face(p[0], p[1], p[2]), g.face(p[1], p[0], p[2])
      }
    }
    m.proto('cushion-' + v, [{ far: 22, build: build(9, 250, 1, 11 + v) }, { far: 60, build: build(7, 84, 2.2, 21 + v) }, { far: 150, build: build(5, 22, 5, 31 + v) }], { shadow: false })
  })
}
const patch = (m, run, s, d, y, r, size = 1) => {
  if (!m.protos.has('cushion-0')) cushions(m)
  const [x, z] = run.point(s, d), k = size * r.range(0.6, 1.35)
  m.instance('cushion-' + (r() < 0.45 ? 0 : r() < 0.62 ? 1 : 2), x, y(s), z, r() * 6.283, { scale: [k, k * r.range(0.75, 1.15), k * r.range(0.7, 1.2)], tint: r.pick([0xffffff, 0xf4eedd, 0xeae6d0, 0xf6efe0]) })
}
/** Cushions where the ground of a strip is overgrown. */
function grow(m, run, sa, sb, { d0, d1, y, mix, seed }) {
  const r = random(Math.round(sa * 3) + seed)
  for (let s = sa + 1; s < sb - 1; s += 1.5) for (let q = 0; q < 2; q++) {
    const a = d0(s) + 0.5, b = d1(s) - 0.5, d = lerp(a, b, r()), k = (d - d0(s)) / (d1(s) - d0(s)), [x, z] = run.point(s, d)
    if (wild(x, z, seed) + mix(s, k, d) > 0.02 + 0.26 * r()) patch(m, run, s, d, (s) => y(s, d, k), r)
  }
}
/**
 * The inner foot of the wall. The ground itself is the terrain, levelled right up to the wall (BACK in ground.js), and the road along
 * it belongs to the streets: centre line 5.5 m inside the axis of the wall, 6.2 m wide. Only the growth in the corner is drawn here.
 */
export function innerRoad(m, run, sa, sb) {
  const r = random(Math.round(sa * 7) + 5), y = (s) => run.city(s) - 0.055
  for (let s = sa + 0.6; s < sb - 0.6; s += r.range(0.7, 2.8)) if (noise2(s / 12, 4.4, 37) > 0.32) patch(m, run, s, -G.t - r.range(0.1, 0.55), y, r, 0.7)
}
