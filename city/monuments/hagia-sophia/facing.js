// The marble facing of the outside: sawn slabs of Proconnesian marble hung in front of the brick, as they may have looked about 1000.
//
// Known: slabs of Proconnesian marble hang on the west front to this day, one of them beside a gallery window, reaching from its sill to
// the springing of its arch. They stood 5–10 cm clear of the brick on marble wedges and flat cramps of bronze and iron let into their
// sides; coarser iron cramps across the face hold broken slabs together and are later repairs (Buzlu & Binan, TAED 84, 2022, 90–92).
// The ninth-century "Narratio" says that the walls outside and all round were covered with large and costly stones.
// Likely: more of the outside was faced than the west front (Dark & Kostenec, Hagia Sophia in Context, 2019, 46, from finds of slabs).
// Against it: Salzenberg (1854) and Mango thought that only the west front was faced.
// Of the two views the one with more marble is shown, because the finds do not contradict it.
// Conjecture: the facing of the other sides up to the eaves of the galleries, the courses, frames and dark bands, every single repair.
import { M } from '../../kit/materials.js'
import { abs, ceil, clamp, cos, floor, hypot, lerp, max, min, PI, round, sin, sqrt } from './math.js'
import { mendWindow, putlogs, weed } from './wear.js'
import { ShapeUtils, Vector2 } from 'three'
import { archivolt, bar, grille, panes, patch, plane, reveal, skin, topOf } from './lib.js'

const { exp } = Math
const aged2 = (g, P) => Object.assign(aged(g, P), { flat: P.flat, len: P.len })
/** Distance of the face of the slabs from the brick. */
export const T = 0.06
const GAP = 0.0045 // half an open joint
const CORE = [M.brick, 0x9c8a7c, 1, 0.3] // the wall behind, seen only through the joints
const PRO = 0xf6f0e4, WHITE = 0xf1eadb, DARK = 0xa4abb0, MEAN = 0xe9e2d4
/** Lime plaster of the upper parts, where none of the sources used here attests slabs. */
export const PLASTER = [M.plaster, 0xf2e3cf]

const hash = (i) => { const s = sin(i * 127.1 + 311.7) * 43758.5453; return s - floor(s) }
const noise = (x) => { const i = floor(x), t = x - i; return lerp(hash(i), hash(i + 1), t * t * (3 - 2 * t)) }
const unit = (a) => { const l = hypot(...a) || 1; return a.map((c) => c / l) }
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]

// ---------------------------------------------------------------- repeated pieces

/** The model that is being built: windows of one size are one piece, placed many times. ext() in shell.js sets it. */
export const here = { m: null }
/** Put a piece, drawn once by build(g) round the origin with its front towards +z, on a surface at (u, v). */
export function place(g, P, u, v, name, build, { far = 420, tint = 0xffffff } = {}) {
  const { m } = here
  if (!m.protos.has(name)) m.proto(name, [{ far, build }], { interior: false })
  const o = g.world(P(u, v)), q = g.world(P(u, v, 1))
  m.instance(name, ...o, Math.atan2(q[0] - o[0], q[2] - o[2]), { tint })
}
export const FRONT = plane([0, 0], [1, 0])

// ---------------------------------------------------------------- weather

const hash2 = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s) }
/** Smooth noise 0..1 over a plane, one bump per unit of x and y. */
export const noise2 = (x, y) => {
  const i = floor(x), j = floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b)
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), p), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), p), q)
}
/**
 * Large, soft weather of the whole building at a point in the model: broad patches, lanes washed by the rain, a greyer north side.
 * Returns factors for red, green and blue. All levels of detail use it, so that the wall keeps its look at every distance.
 */
export function broad([x, y, z], north = 0) {
  const q = x * 0.93 + z * 1.07, n = noise2(q * 0.085 + 31, y * 0.07 + x * 0.013), m = noise2(q * 0.42, y * 0.11 + 5), k = 0.79 + 0.2 * n + 0.15 * (m - 0.5), w = noise2(q * 0.06 + 90, y * 0.09)
  return [k * lerp(0.985, 1.02, w) * (1 - 0.05 * north), k * (1 - 0.025 * north), k * lerp(1.03, 0.94, w) * (1 - 0.045 * north)]
}
/** The same surface, but every point that is drawn takes the weather at its place. dark(u, v): further factor. */
export function aged(g, P, dark = null) {
  const base = g.rgb.slice()
  return (u, v, d = 0) => {
    const p = P(u, v, d), w = g.world(p), b = broad(w, g.world(P(u, v, d + 1))[0] < w[0] - 0.5 ? 1 : 0), k = dark ? dark(u, v) : 1
    g.rgb = base.map((c, i) => clamp(c * b[i] * k, 0, 255))
    return p
  }
}
/** The same for tools that change the material while they work: the tint in force is taken up anew whenever it changes. */
export function grimy(g, P, dark) {
  let base = null, mine = null
  const Q = (u, v, d = 0) => {
    if (g.rgb !== mine) base = g.rgb.slice()
    const k = dark(u, v, d)
    g.rgb = mine = base.map((c, i) => clamp(c * (Array.isArray(k) ? k[i] : k), 0, 255))
    return P(u, v, d)
  }
  return Object.assign(Q, { flat: P.flat, len: P.len, angle: P.angle })
}
/** Darker for a metre or two under a ledge, where the rain never washes the soot off. */
const soot = (ledges) => (u, v) => ledges.reduce((k, y) => { const t = y - v; return t > -0.02 && t < 5 ? k * (1 - 0.2 * exp(-max(0, t) / 0.75)) : k }, 1)

/** Stains after four and a half centuries: [crust under ledges and sill ends, splashed earth at the foot], each 0..1. */
const weather = (ledges, sills, seed, foot = -0.1, spouts = []) => (u, v) => {
  let k = 0
  for (const [x, y] of spouts) {
    const t = y - v, q = (u - x) / (0.2 + 0.035 * max(0, t))
    if (t > 0 && abs(q) < 3) k = max(k, 0.9 * exp(-q * q) * exp(-t / 7) * (0.7 + 0.5 * noise(v * 1.3 + x)))
  }
  for (const y of ledges) {
    const t = y - v
    if (t < -0.05 || t > 4) continue
    const run = 0.16 + 1.5 * noise(u * 1.15 + y * 3.1 + seed) ** 3
    k = max(k, (0.3 + 0.7 * noise(u * 3.1 + y * 7.3 + seed)) * exp(-max(0, t) / run))
  }
  for (const s of sills)
    for (const e of [-1, 1]) {
      const t = s.y - v, q = (u - s.x - e * (s.w / 2 + 0.14)) / 0.2
      if (t > 0 && t < 5 && abs(q) < 3) k = max(k, 0.95 * exp(-q * q) * exp(-t / (0.5 + 1.7 * noise(s.x * 3.7 + e + s.y + seed))))
    }
  return [k, exp(-max(0, v - foot) / 0.55)]
}
const stain = (c, k, b, rust = 0, w = null) => [0, 1, 2].map((i) => clamp(c[i] * (w ? w[i] : 1) * lerp(1, [0.6, 0.585, 0.56][i], k * 0.8) * lerp(1, [0.86, 0.8, 0.71][i], b * 0.7) * lerp(1, [0.86, 0.62, 0.42][i], rust), 0, 255))

// ---------------------------------------------------------------- one slab

/**
 * Face of a slab between lo(u) and hi(u). The slab hangs d in front of the wall, never quite flush with its neighbours.
 * bevel: worn arrises for slabs that people see from near.
 */
function sheet(g, P, a, b, lo, hi, { x0 = a, y0 = 0, w = b - a, off = [0, 0], flip = false, turn = false, zoom = 1, d = T, lean = [0, 0], nu = 1, nv = 1, W = null, bevel = 0, rust = null, dark = null } = {}) {
  const f = typeof lo === 'function' ? lo : () => lo, h = typeof hi === 'function' ? hi : () => hi, base = g.rgb.slice()
  const m = (a + b) / 2, mv = (f(m) + h(m)) / 2, e = 1e-3, B = bevel
  // No slab is quite flat or quite upright: the light glides over each of them in its own way.
  const r = g.rand, swell = [(r() - 0.35) * 0.05, (r() - 0.35) * 0.05], tilt = [(r() - 0.5) * 0.034, (r() - 0.5) * 0.034], hw = max(0.2, (b - a) / 2), hh = max(0.2, (h(m) - f(m)) / 2)
  const uvAt = (u, v) => { const s = flip ? w - (u - x0) : u - x0; return turn ? [(v - y0) * zoom + off[0], s * zoom + off[1]] : [s * zoom + off[0], (v - y0) * zoom + off[1]] }
  const put = (u, v, du = 0, dv = 0) => {
    const O = P(u, v), n = P(u, v, 1).map((c, i) => c - O[i]), q = P(u + e, v), t = unit(q.map((c, i) => c - O[i]))
    const at = g.world(O), wb = broad(at, g.world(P(u, v, 1))[0] < at[0] - 0.5 ? 1 : 0), dk = dark ? dark(u, v) : 1, [k, z] = W ? W(u, v) : [0, 0]
    g.rgb = stain(base, k, z, rust ? rust(u, v) : 0, wb.map((c) => c * dk))
    const edge = du || dv, s = edge ? 0.75 : 0
    const nn = unit([0, 1, 2].map((i) => n[i] * (edge ? 0.66 : 1) + t[i] * (du * s - lean[0] + tilt[0] + (swell[0] * (u - m)) / hw) + (i === 1 ? dv * s - lean[1] + tilt[1] + (swell[1] * (v - mv)) / hh : 0)))
    return g.vertex(P(u + du * B, v + dv * B, d + (u - m) * lean[0] + (v - mv) * lean[1] - (edge ? B * 0.8 : 0)), nn, ...uvAt(u + du * B, v + dv * B))
  }
  const id = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = lerp(a + B, b - B, i / nu)
    id.push(put(u, lerp(f(u) + B, h(u) - B, j / nv)))
  }
  const c = nu + 1
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * c + i
    g.face(id[k], id[k + 1], id[k + 1 + c]), g.face(id[k], id[k + 1 + c], id[k + c])
  }
  if (B) {
    const ring = []
    for (let i = 0; i < nu; i++) ring.push([i, 0, 0, -1])
    for (let j = 0; j < nv; j++) ring.push([nu, j, 1, 0])
    for (let i = nu; i > 0; i--) ring.push([i, nv, 0, 1])
    for (let j = nv; j > 0; j--) ring.push([0, j, -1, 0])
    const out = ring.map(([i, j]) => {
      const u = lerp(a + B, b - B, i / nu)
      return put(u, lerp(f(u) + B, h(u) - B, j / nv), i === 0 ? -1 : i === nu ? 1 : 0, j === 0 ? -1 : j === nv ? 1 : 0)
    })
    ring.forEach(([i, j], k) => {
      const n = (k + 1) % ring.length, p = id[j * c + i], q = id[ring[n][1] * c + ring[n][0]]
      g.face(p, out[k], out[n]), g.face(p, out[n], q)
    })
  }
  g.rgb = base
}
/** What is left of a rectangle round openings (each opening with a frame of width f that covers the cut edge). */
function cut(list, h) {
  const r = h.w / 2 + h.f, a = h.x - r, b = h.x + r, sill = h.y - (h.f > 0 ? h.fs ?? 0.1 : 0), sp = h.y + h.h, R = h.arch ? h.arch * r : h.f
  const over = (u) => sp + (h.arch ? R * sqrt(max(0, 1 - ((u - h.x) / r) ** 2)) : R)
  return list.flatMap((p) => {
    const at = (q, u) => (typeof q === 'function' ? q(u) : q)
    const y0 = at(p.lo, (p.a + p.b) / 2), y1 = at(p.hi, (p.a + p.b) / 2)
    if (b <= p.a || a >= p.b || sill >= y1 || sp + R <= y0) return [p]
    const out = []
    if (a > p.a) out.push({ ...p, b: a })
    if (b < p.b) out.push({ ...p, a: b })
    const l = max(a, p.a), q = min(b, p.b)
    if (sill > y0) out.push({ ...p, a: l, b: q, hi: (u) => min(at(p.hi, u), sill) })
    if (sp + R > y0) {
      // Where the arch rises above the top of this course nothing is left of the slab.
      const lo = (u) => max(at(p.lo, u), over(u)), free = (u) => at(p.hi, u) - lo(u) > 0.012
      const edge = (s, t) => { for (let i = 0; i < 24; i++) { const n = (s + t) / 2; free(n) ? (s = n) : (t = n) } return s }
      const mid = clamp(h.x, l, q)
      if (free(mid)) out.push({ ...p, a: l, b: q, lo, bent: true })
      else {
        if (free(l)) out.push({ ...p, a: l, b: edge(l, mid), lo, bent: true })
        if (free(q)) out.push({ ...p, a: edge(q, mid), b: q, lo, bent: true })
      }
    }
    return out
  }).filter((p) => p.b - p.a > 0.02)
}
const cramp = (g, P, u, v, len, up, d) => { g.use(M.iron, 0x9a6f50); const w = 0.011, l = len / 2; up ? bar(g, P, u - w, u + w, v - l, v + l, d, d + 0.014, { back: false, ends: true }) : bar(g, P, u - l, u + l, v - w, v + w, d, d + 0.014, { back: false, ends: true }) }

// ---------------------------------------------------------------- rows of slabs

/**
 * Hang rows of slabs on a surface from u0 to u1.
 * rows: [{ y0, y1, kind }]; kinds: lie (long slabs lying down), up (upright sheets, sawn from one block and opened like a book),
 * dark (narrow band of blue-grey marble), panel (framed fields), sill (moulding). holes: openings with f = width of their frame.
 * e: how the wall ends: 1 = outer corner, −1 = inner corner, 0 = runs on; the slabs meet there in a mitre.
 */
function hang(g, P, u0, u1, rows, holes, { e = [0, 0], loss = 0.01, crack = 0.035, mend = 0.04, near = 4.5, tone = PRO, accents = null, foot, spouts = [], smoke = [] } = {}) {
  const r = g.rand, seed = r() * 90, big = holes.filter((h) => h.w > 1.2)
  const ledges = rows.filter((q) => q.kind === 'sill' || q.ledge).map((q) => q.y0)
  const W = weather(ledges, holes.filter((h) => h.f > 0 && !h.door), seed, foot, spouts), shade0 = soot(ledges)
  // Lamps and candles beside the doors have blackened the stone over them.
  const dark = (u, v) => smoke.reduce((k, [x, y, s]) => k * (1 - 0.5 * exp(-(((u - x) / (0.35 + 0.16 * max(0, v - y))) ** 2)) * (v < y ? exp(-(((y - v) / 0.25) ** 2)) : exp(-(v - y) / s))), shade0(u, v))
  const A = u0 - e[0] * T, B = u1 + e[1] * T
  rows.forEach((row, ri) => {
    const { y0, y1, kind } = row, H = y1 - y0
    if (kind === 'sill') return moulding(g, P, u0, u1, y0, row.sec ?? SILL, { e, holes, W })
    if (kind === 'gap') return
    // Joints follow the openings: beside a window they start at its frame, over it they are centred on its axis.
    const hit = big.filter((h) => h.y - 0.1 < y1 - 0.05 && topOf(h) + h.f > y0 + 0.05), beside = hit.filter((h) => h.y - 0.12 <= y0 + 0.05 && h.y + h.h >= y1 - 0.05)
    const knots = [A, ...(beside.length ? beside.flatMap((h) => [h.x - h.w / 2 - h.f, h.x + h.w / 2 + h.f]) : big.map((h) => h.x)).filter((x) => x > A + 0.05 && x < B - 0.05), B].sort((p, q) => p - q)
    const want = row.len ?? { lie: 2.35, up: 1.12, dark: 2.0, panel: 2.3 }[kind], cells = []
    for (let i = 0; i + 1 < knots.length; i++) {
      const a = knots[i], b = knots[i + 1], len = b - a, c = (a + b) / 2
      if (len < 0.02 || beside.some((h) => abs(c - h.x) < h.w / 2 + h.f)) continue
      let n = max(1, round(len / want))
      if (kind === 'up' && n > 1 && n % 2) n = len / (n + 1) > 0.72 ? n + 1 : n - 1
      const shift = kind === 'lie' && n > 1 && ri % 2 && !hit.length ? 0.5 : 0, at = [a]
      for (let k = 1 - shift; k < n; k++) at.push(a + (len * (k + (kind === 'lie' ? (r() - 0.5) * 0.12 : 0))) / n)
      at.push(b)
      at.forEach((x, k) => k && cells.push([at[k - 1], x, k % 2 === 0]))
    }
    let off = [0, 0], shade = 1, warm = 0, zoom = 1, pale = false
    for (const [x0, x1, second] of cells) {
      if (!second || kind !== 'up') { off = [r() * 37, r() * 41]; shade = 0.93 + 0.1 * r(); warm = r(); zoom = 0.5 + 0.35 * r(); pale = r() < 0.2 }
      if (kind === 'panel' && panel(g, P, x0, x1, y0, y1, holes, W, accents, cells.length)) continue
      const whole = !hit.some((h) => h.x - h.w / 2 - h.f < x1 && h.x + h.w / 2 + h.f > x0) && !holes.some((h) => h.w <= 1.2 && h.x - h.w / 2 - h.f < x1 && h.x + h.w / 2 + h.f > x0 && h.y - 0.1 < y1 && topOf(h) + h.f > y0)
      const luck = r(), age = whole && kind !== 'dark' && x1 - x0 > 0.6 ? luck : 1
      let mat = pale && kind !== 'dark' ? M.marble : M.proconnesian, tint = kind === 'dark' ? DARK : warm > 0.75 ? 0xf8eedc : warm < 0.3 ? 0xf6f8f6 : tone
      const o = { off, w: x1 - x0, x0, y0, flip: kind === 'up' && second, turn: row.turn ?? false, zoom, W, dark }
      const hang1 = (p, q = {}) => {
        const lean = [(r() - 0.5) * 0.007, (r() - 0.5) * 0.006], near1 = y0 < near && !p.bent
        const [k0] = W((p.a + p.b) / 2, typeof p.hi === 'function' ? p.hi((p.a + p.b) / 2) - 0.1 : p.hi - 0.1), rich = k0 > 0.13 || y0 < 1 || smoke.some(([x, y]) => abs(x - p.a) < 2.5 && y1 > y - 0.5 && y0 < y + 2.5) || spouts.some(([x]) => x > p.a - 0.5 && x < p.b + 0.5)
        sheet(g, P, p.a + GAP, p.b - GAP, typeof p.lo === 'function' ? (u) => p.lo(u) + GAP : p.lo + GAP, typeof p.hi === 'function' ? (u) => p.hi(u) - GAP : p.hi - GAP, {
          ...o, d: T + (r() - 0.5) * 0.009, lean, nu: p.bent ? max(2, ceil((p.b - p.a) / 0.28)) : rich ? max(1, ceil((p.b - p.a) / 0.5)) : P.flat ? 1 : ceil((p.b - p.a) / 0.7), nv: p.bent ? 1 : rich ? (H > 1.2 ? 3 : 2) : 1, bevel: near1 ? 0.007 : 0, ...q,
        })
      }
      if (age < loss) { lost(g, P, x0, y0, x1, y1, o, W); continue }
      if (age < loss + crack) {
        // Cracked across, held by iron cramps that bleed rust.
        g.use(mat, tint, shade)
        const n = 8, s = 0.25 + 0.5 * r(), slope = (r() - 0.5) * 0.5, j = Array.from({ length: n + 1 }, () => (r() - 0.5) * 0.09 * min(1, H)), c = (u) => { const t = clamp((u - x0) / (x1 - x0), 0, 1) * n, i = min(n - 1, floor(t)); return y0 + H * clamp(s + slope * (t / n - 0.5), 0.12, 0.88) + lerp(j[i], j[i + 1], t - i) }
        const at = [0.2 + 0.1 * r(), 0.72 + 0.1 * r()].map((t) => lerp(x0, x1, t)), rust = (u, v) => max(...at.map((x) => { const t = c(x) - v; return t < -0.1 ? 0 : 0.75 * exp(-(((u - x) / 0.11) ** 2)) * exp(-max(0, t) / 0.55) }))
        hang1({ a: x0, b: x1, lo: y0, hi: c }, { nu: n, nv: 4, bevel: 0, rust })
        hang1({ a: x0, b: x1, lo: c, hi: y1 }, { nu: n, nv: 2, bevel: 0, rust })
        for (const x of at) cramp(g, P, x, c(x), 0.17, true, T - 0.004)
        continue
      }
      if (age < loss + crack + mend) {
        // Made good with pieces of another stone.
        const s = 0.35 + 0.3 * r(), t = y0 + H * (0.35 + 0.3 * r()), q = lerp(x0, x1, s)
        for (const [a, b, l, h] of [[x0, q, y0, t], [q, x1, y0, t], [x0, x1, t, y1]]) {
          const k = r()
          k < 0.34 ? g.use(M.limestone, 0xf6e9d2, 0.95 + 0.1 * r()) : k < 0.55 ? g.use(M.marble, 0xf2e6d2, 0.96) : g.use(mat, tint, shade * (0.9 + 0.2 * r()))
          hang1({ a, b, lo: l, hi: h }, { x0: a, y0: l, off: [r() * 37, r() * 41], flip: false, turn: r() < 0.3 })
        }
        continue
      }
      g.use(mat, tint, shade)
      let list = [{ a: x0, b: x1, lo: y0, hi: y1 }]
      if (!whole) for (const h of holes) list = cut(list, h)
      for (const p of list) hang1(p)
    }
  })
}
/** A place where the slab has fallen: brick, lumps of the mortar bed, stumps of cramps, and often a broken piece still hanging. */
function lost(g, P, x0, y0, x1, y1, o, W) {
  const r = g.rand, w = x1 - x0, H = y1 - y0, keep = r() < 0.75 ? 0.25 + 0.35 * r() : 0, n = 9
  g.use(M.brick, 0xf0dccb, 1, 0.85)
  patch(g, P, x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 1, 1, { d: 0.012 })
  g.use(M.proconnesian, 0xd8d2c6, 0.8)
  for (const [f, s] of [[(t, q) => P(x0, lerp(y0, y1, t), lerp(T, 0.012, q)), false], [(t, q) => P(x1, lerp(y0, y1, t), lerp(T, 0.012, q)), true]]) g.surf(1, 1, f, { flip: s })
  g.surf(1, 1, (t, q) => P(lerp(x0, x1, t), y1, lerp(T, 0.012, q)))
  for (let i = 0; i < 5; i++) {
    const a = w * (0.06 + 0.07 * r()), b = a * (0.8 + r()), x = lerp(x0 + a, x1 - a, r()), y = lerp(y0 + b, y1 - b, r())
    g.use(M.plaster, 0xcdbfa9, 0.9 + 0.15 * r())
    g.shape(Array.from({ length: 9 }, (_, k) => { const q = (0.7 + 0.45 * r()), t = (k / 9) * 2 * PI; return [x + a * q * cos(t), y + b * q * sin(t)] }), [], (u, v) => P(u, v, 0.026 + 0.004 * i))
  }
  for (const y of [0.2, 0.55, 0.85]) for (const x of [x0 + 0.05, x1 - 0.05]) if (r() < 0.7) cramp(g, P, x, y0 + H * y, 0.05, false, 0.03)
  if (!keep) return
  // Marble breaks in two or three long, slightly hollow edges, not in teeth.
  const at = [0.3 + 0.15 * r(), 0.62 + 0.15 * r()], lv = Array.from({ length: 4 }, () => keep * H * (0.5 + r())), slope = (r() - 0.5) * 0.5
  const j = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = t < at[0] ? 0 : t < at[1] ? 1 : 2, a = [0, ...at, 1][k], b = [0, ...at, 1][k + 1], q = (t - a) / (b - a); return lerp(lv[k], lv[k + 1], q) - 0.12 * keep * H * sin(PI * q) + (r() - 0.5) * 0.035 * H })
  const top = (u) => { const t = clamp((u - x0) / w, 0, 1) * n, i = min(n - 1, floor(t)); return min(y1 - 0.1, max(y0 + 0.08, y0 + lerp(j[i], j[i + 1], t - i) + slope * (t / n - 0.5) * H)) }
  g.use(M.proconnesian, PRO, 0.95)
  sheet(g, P, x0 + GAP, x1 - GAP, y0 + GAP, top, { ...o, nu: n, nv: 2, W })
  g.use(M.marble, 0xf6f2e8)
  g.surf(n, 1, (s, t) => { const u = lerp(x0 + GAP, x1 - GAP, s); return P(u, top(u), lerp(T, 0.02, t)) })
}
/** Framed field: pale border, raised moulding, a pair of darker sheets inside. Returns false where an opening is in the way. */
function panel(g, P, x0, x1, y0, y1, holes, W, accents, count) {
  if (x1 - x0 < 1 || holes.some((h) => h.x - h.w / 2 - h.f < x1 - 0.1 && h.x + h.w / 2 + h.f > x0 + 0.1 && h.y - 0.1 < y1 && topOf(h) + h.f > y0)) return false
  const r = g.rand, m = 0.15, n = P.flat ? 1 : ceil((x1 - x0) / 0.7), a = x0 + m, b = x1 - m, c = y0 + m, d = y1 - m, k = 0.1
  g.use(M.marble, WHITE, 0.93 + 0.09 * r())
  // Border of four strips, so that no face lies hidden behind the field.
  const off = () => ({ off: [r() * 37, r() * 41], W })
  sheet(g, P, x0 + GAP, x1 - GAP, y0 + GAP, c + 0.02, { ...off(), nu: n, nv: 1 })
  sheet(g, P, x0 + GAP, x1 - GAP, d - 0.02, y1 - GAP, { ...off(), nu: n * 3, nv: 1 })
  sheet(g, P, x0 + GAP, a + 0.02, c + 0.02, d - 0.02, { ...off(), nv: 1 })
  sheet(g, P, b - 0.02, x1 - GAP, c + 0.02, d - 0.02, { ...off(), nv: 1 })
  g.use(M.marble, WHITE, 1.0)
  for (const [q0, d0, q1, d1] of [[0, T - 0.005, 0.03, T + 0.042], [0.03, T + 0.042, k, T - 0.012]]) {
    const s4 = (f, nn = 1) => g.surf(nn, 1, f)
    s4((s, t) => { const q = lerp(q0, q1, t); return P(lerp(a + q, b - q, s), c + q, lerp(d0, d1, t)) }, n)
    s4((s, t) => { const q = lerp(q0, q1, t); return P(lerp(b - q, a + q, s), d - q, lerp(d0, d1, t)) }, n)
    s4((s, t) => { const q = lerp(q0, q1, t); return P(a + q, lerp(d - q, c + q, s), lerp(d0, d1, t)) })
    s4((s, t) => { const q = lerp(q0, q1, t); return P(b - q, lerp(c + q, d - q, s), lerp(d0, d1, t)) })
  }
  const i = floor(r() * 97), o = [r() * 37, r() * 41], mid = (x0 + x1) / 2, f = k - 0.012, col = accents ? accents[(accents.i = (accents.i ?? -1) + 1) % accents.length] : [M.proconnesian, i % 3 ? 0xc3c8ca : 0xe9e4da]
  const W2 = (u, v) => { const [p, q] = W(u, v); return [p * 0.7, q] }
  g.use(...col, 0.92 + 0.1 * r())
  sheet(g, P, a + f, mid - 0.003, c + f, d - f, { off: o, x0: a, w: mid - a, y0: c, zoom: 0.7, nu: P.flat ? 2 : 3, nv: 2, d: T - 0.006, W: W2, turn: true })
  sheet(g, P, mid + 0.003, b - f, c + f, d - f, { off: o, x0: mid, w: mid - a, y0: c, zoom: 0.7, flip: true, nu: P.flat ? 2 : 3, nv: 2, d: T - 0.006, W: W2, turn: true })
  void count
  return true
}

// ---------------------------------------------------------------- mouldings, plinth, frames

/** Sections [[height above the wall, y]…] from bottom to top. */
const SILL = [[T - 0.01, 0], [0.1, 0.015], [0.115, 0.05], [0.15, 0.13], [0.165, 0.15], [0.165, 0.215], [T - 0.01, 0.24]]
const STRING = [[T - 0.01, 0], [0.13, 0.0], [0.14, 0.05], [0.24, 0.2], [0.27, 0.22], [0.32, 0.23], [0.32, 0.33], [T - 0.01, 0.37]]
export const CROWN = [[T - 0.01, 0], [0.1, 0.01], [0.1, 0.09], [0.12, 0.11], [0.17, 0.34, 'carved'], [0.21, 0.36], [0.33, 0.49], [0.35, 0.5], [0.35, 0.625], [0, 0.64]]
const FOOT = [[0.17, 0], [0.17, 0.02], [0.155, 0.06], [0.1, 0.12], [T - 0.01, 0.14]]
/** Moulding cut from blocks about 2.4 m long. Each block has its own veins; they meet in mitres at the corners. */
export function moulding(g, P, u0, u1, y, sec, { e = [0, 0], holes = [], W = null, len = 2.45, tint = WHITE } = {}) {
  let runs = [[u0, u1, e[0], e[1]]]
  const y1 = y + sec[sec.length - 1][1], r = g.rand
  for (const h of holes) {
    const a = h.x - h.w / 2 - max(0, h.f - 0.02), b = h.x + h.w / 2 + max(0, h.f - 0.02)
    if (h.y >= y1 - 0.03 || topOf(h) + h.f <= y + 0.03) continue
    runs = runs.flatMap((q) => (b <= q[0] || a >= q[1] ? [q] : [[q[0], a, q[2], 0], [b, q[1], 0, q[3]]].filter((s) => s[1] - s[0] > 0.03)))
  }
  const low = { x: 0 }
  for (const [a, b, ea, eb] of runs) {
    const n = max(1, round((b - a) / len))
    for (let i = 0; i < n; i++) {
      const shade = 0.93 + 0.1 * r(), off = [r() * 37, r() * 41], p = lerp(a, b, i / n) + (i ? 0.003 : 0), q = lerp(a, b, (i + 1) / n) - (i < n - 1 ? 0.003 : 0), k0 = i ? 0 : ea, k1 = i < n - 1 ? 0 : eb, m = P.flat ? 1 : max(1, ceil((q - p) / 0.7))
      let v = 0
      for (let j = 0; j + 1 < sec.length; j++) {
        const [d0, h0] = sec[j], [d1, h1, carved] = sec[j + 1], l = hypot(d1 - d0, h1 - h0), v0 = v
        g.use(carved ? M.carved : M.marble, tint, shade * (j < 3 && sec.length > 5 ? 0.93 : 1))
        // Rain collects on the drip and the top.
        if (W && j > sec.length - 4) g.rgb = stain(g.rgb, 0.25 + 0.4 * noise(p * 1.7 + y), 0)
        g.surf(m, 1, (s, t) => { const d = lerp(d0, d1, t); return P(lerp(p - k0 * d, q + k1 * d, s), y + lerp(h0, h1, t), d) }, { uv: (s, t) => [off[0] + lerp(p, q, s), carved ? lerp(0.15, 0.45, t) : off[1] + v0 + t * l] })
        v += l
      }
    }
  }
  void low
}
/** Plan path seen from outside, left to right: its walls and how each of them ends (tangent of half the angle, + for an outer corner). */
export function walls(path) {
  const seg = path.slice(1).map((b, i) => plane(path[i], b)), dir = (P) => [cos(P.angle), -sin(P.angle)]
  const turn = seg.slice(1).map((Q, i) => { const a = dir(seg[i]), b = dir(Q), c = a[0] * b[1] - a[1] * b[0], d = a[0] * b[0] + a[1] * b[1]; return -c / (1 + d) })
  return seg.map((P, i) => ({ P, e: [i ? turn[i - 1] : 0, i < turn.length ? turn[i] : 0] }))
}
/** Gutter of hollowed limestone along the foot of the walls, which takes the water of the spouts; a flat slab covers it at the doors. */
function channel(g, path, holes, ends) {
  const D = [0.24, 0.33, 0.4, 0.6, 0.68, 0.78, 0.8], Y = [-0.045, -0.05, -0.098, -0.1, -0.055, -0.05, -0.75], K = [0.72, 0.85, 0.56, 0.54, 0.86, 0.95, 0.7]
  walls(path).forEach(({ P, e }, i, all) => {
    const E = [i ? e[0] : ends[0], i < all.length - 1 ? e[1] : ends[1]], r = g.rand
    if (P.len < 1) return
    let a = 0
    const n = max(1, round(P.len / 1.5))
    for (let k = 0; k < n; k++) {
      const b = k === n - 1 ? P.len : (P.len * (k + 1 + (r() - 0.5) * 0.3)) / n, lift = (r() - 0.5) * 0.012, tip = (r() - 0.5) * 0.014, flat = holes.some((h) => h.x + h.w / 2 > a && h.x - h.w / 2 < b)
      const s0 = a, s1 = b, base = [M.limestone, [0xcfc8b8, 0xc2bcae, 0xd6cfc0, 0xbab6ab][floor(r() * 4)], 0.86 + 0.14 * r()]
      g.use(...base)
      const c = g.rgb.slice()
      g.surf(1, 6, (s, t) => {
        const q = t * 6, j = min(5, floor(q)), w = q - j, d = lerp(D[j], D[j + 1], w), y = flat ? (j > 4 ? lerp(-0.04, -0.75, w) : -0.04) : lerp(Y[j], Y[j + 1], w), f = flat ? 0.94 : lerp(K[j], K[j + 1], w)
        g.rgb = c.map((v, x) => v * f * (x === 0 ? 0.985 : 1))
        return P(lerp(s0 + (k ? 0.006 : -E[0] * d), s1 - (k === n - 1 ? -E[1] * d : 0.006), s), y + lift + (s - 0.5) * tip, d)
      }, { flip: true, uv: (s, t) => [lerp(s0, s1, s), t * 0.7] })
      // The channel is closed where a wall begins or ends.
      if (!flat) for (const [s, on, e] of [[a, !k && !i && !ends[0], 1], [b, k === n - 1 && i === all.length - 1 && !ends[1], 0]]) if (on) {
        const poly = [0, 1, 2, 3, 4, 5].map((j) => P(s + (e ? -E[0] : E[1]) * D[j], (j > 1 && j < 4 ? -0.05 : Y[j]) + lift, D[j])), low = [P(s + (e ? -E[0] : E[1]) * D[5], -0.75, D[5]), P(s + (e ? -E[0] : E[1]) * D[0], -0.75, D[0])], q = [...poly, ...low]
        g.use(...base).poly(e ? q.reverse() : q)
      }
      if (!flat && r() < 0.5) weed(g, ...P(lerp(s0, s1, r()), -0.08, r() < 0.6 ? 0.26 : 0.83), 0.8)
      a = b
    }
  })
}
/** Foot of the walls: rough limestone below the pavement, a course of large marble blocks and its moulded top above. */
export function plinth(g, L, path, y0, { top = 0.78, holes = [], ends = [0, 0], from = -0.02, gutter = from > -0.05 } = {}) {
  if (gutter && !L) channel(g, path, holes, ends)
  walls(path).forEach(({ P, e }, i, all) => {
    const E = [i ? e[0] : ends[0], i < all.length - 1 ? e[1] : ends[1]], r = g.rand, D = 0.17, u = (s) => (s ? P.len + E[1] * D : -E[0] * D)
    if (L) {
      g.use(M.marble, 0xcfc6b5)
      if (L < 2) patch(g, P, u(0), u(1), y0, top - 0.06, 1, 1, { d: D })
      return
    }
    g.use(M.ashlar, 0xe9dfcd)
    patch(g, P, -E[0] * 0.24, P.len + E[1] * 0.24, y0, from - 0.01, 1, 1, { d: 0.24 })
    g.surf(1, 1, (s, t) => P(lerp(-E[0], E[1], s) * lerp(0.24, 0.1, t) + (s ? P.len : 0), lerp(from - 0.01, from + 0.02, t), lerp(0.24, 0.1, t)))
    // Ends that stop at a door show their thickness.
    for (const [s, first] of [[0, !i], [1, i === all.length - 1]]) if (first && !ends[s]) for (const [v0, v1, d] of [[y0, from - 0.01, 0.24], [from - 0.01, top - 0.14, 0.17]]) g.surf(1, 1, (q, t) => P(s * P.len, lerp(v0, v1, t), s ? lerp(d, 0, q) : lerp(0, d, q)))
    const W = weather([top], [], r() * 50)
    let runs = [[u(0), u(1)]]
    for (const h of holes) runs = runs.flatMap(([a, b]) => { const l = h.x - h.w / 2 - h.f, q = h.x + h.w / 2 + h.f; return q <= a || l >= b ? [[a, b]] : [[a, l], [q, b]].filter(([s, t]) => t - s > 0.04) })
    for (const [a, b] of runs) {
      const n = max(1, round((b - a) / 1.75))
      let x = a
      for (let k = 0; k < n; k++) {
        const q = k === n - 1 ? b : a + ((b - a) * (k + 1 + (r() - 0.5) * 0.25)) / n
        g.use(M.proconnesian, r() < 0.2 ? 0xe6dcc6 : 0xe9e3d6, 0.88 + 0.12 * r())
        sheet(g, P, x + GAP, q - GAP, from, top - 0.14 - GAP, { off: [r() * 37, r() * 41], d: D + (r() - 0.5) * 0.008, bevel: 0.012, nu: max(1, ceil((q - x) / 0.6)), nv: 2, W })
        x = q
      }
    }
    moulding(g, P, 0, P.len, top - 0.14, FOOT, { e: E, holes, tint: 0xeae2d2 })
  })
}
/** Marble frame of an opening with its jambs, window and sill. */
function casing(g, P, h, depth, { posts = 0, transom = false, step = 0.32 } = {}) {
  const f = h.f, n = posts || (h.w > 4 ? 2 : h.w > 2.6 ? 1 : 0), name = ['w', h.w, h.h, h.arch, f, depth, n, +transom, step, h.buried ? 'b' : ''].join('_')
  const c = [0xffffff, 0xf4efe6, 0xfaf5ea, 0xeeebe4][floor(g.rand() * 4)]
  place(g, P, h.x, h.y, name, (g) => {
    const lip = T + 0.055, seg = h.w > 1.2 ? 16 : 10, k = { ...h, x: 0, y: 0 }, Q = FRONT
    g.use(M.marble, 0xf3ecdf)
    reveal(g, Q, k, -depth, { d0: h.buried ? 0 : lip, seg })
    if (!h.buried) {
      const s = f > 0.2 ? [[0, lip], [0.07, lip + 0.02], [0.085, lip - 0.012], [f - 0.07, lip - 0.004], [f - 0.05, lip + 0.018], [f, T - 0.014]] : [[0, lip], [f * 0.6, lip], [f, T - 0.014]]
      archivolt(g, Q, 0, k.h, h.w / 2, s, { seg, rise: h.arch || 1, legs: k.h })
      g.use(M.marble, 0xe9e1d1)
      bar(g, Q, -h.w / 2 - f - 0.04, h.w / 2 + f + 0.04, -0.17, 0.004, 0.0, 0.2, { back: false })
    }
    panes(g, Q, k, -depth, { seg: h.w > 1.2 ? 12 : 8 })
    if (step) grille(g, Q, k, -depth, { posts: n, transom: transom && n ? k.h : 0, step, w: h.w > 4 ? 0.34 : 0.24, t: 0.3 })
  }, { tint: c })
}
/** A window or door from far away: the lattice and the glass behind it run together to one grey. */
export function farHole(g, P, h, d) {
  h.door ? g.use(M.planks, 0x6a5442) : g.use(M.marble, FAR_LATTICE, 1, 0.85)
  const a = h.w / 2, top = h.arch ? (u) => h.y + h.h + h.arch * sqrt(max(0, a * a - (u - h.x) ** 2)) : h.y + h.h
  patch(g, P, h.x - a, h.x + a, h.y, top, h.arch ? (a > 1 ? 6 : 4) : 1, 1, { d, cosu: !!h.arch })
  // Its light frame, seen as a ring round the darker lattice.
  if (h.door || h.w < 1.5 || !h.f) return
  const b = a + min(0.4, h.f)
  g.use(M.marble, 0xe6dfd0)
  patch(g, P, h.x - b, h.x + b, h.y - 0.2, h.arch ? (u) => h.y + h.h + h.arch * sqrt(max(0, b * b - (u - h.x) ** 2)) : h.y + h.h + b - a, h.arch ? 6 : 1, 1, { d: d - 0.03, cosu: !!h.arch })
}
const FAR_LATTICE = 0xb3b1aa
/** Plain window in a plastered wall: jambs, panes, grille and a marble sill. */
export function plainWindow(g, P, h, depth, { mat, n = 0, transom = false, step = 0.32, frame = true } = {}) {
  place(g, P, h.x, h.y, ['v', h.w, h.h, h.arch, depth, n, +transom, step, +frame, mat[0]].join('_'), (g) => {
    const k = { ...h, x: 0, y: 0 }
    g.use(...mat)
    reveal(g, FRONT, k, -depth, { seg: 14 })
    panes(g, FRONT, k, -depth)
    grille(g, FRONT, k, -depth, { posts: n, transom: transom && n ? k.h : 0, step, w: h.w > 4 ? 0.34 : 0.24, t: 0.3 })
    if (frame) g.use(M.marble, 0xe9e2d4), bar(g, FRONT, -h.w / 2 - 0.2, h.w / 2 + 0.2, -0.16, 0, -0.1, 0.1, { back: false })
  })
}
/** A wall with its marble facing. Beyond 300 m it is a plain wall in the mean colour of the slabs. */
export function clad(g, L, P, u0, u1, y0, y1, rows, holes = [], { depth = 0.55, posts = 0, transom = false, step = 0.32, posts2 = [], hidden = null, core = true, ...o } = {}) {
  const hs = holes.map((h) => ({ f: h.door ? 0.4 : h.w > 1.2 ? 0.27 : 0.13, fs: 0.12, ...h })), use = rows.filter((q) => (q.kind === 'gap' ? q.y0 > y0 && q.y0 <= y1 : q.y1 > y0 + 0.03 && q.y0 < y1 - 0.03))
  if (L) {
    const e = o.e ?? [0, 0]
    // The courses keep their tones, so that the wall does not change its look at 300 m.
    const mean = { lie: MEAN, up: MEAN, dark: 0xa9adae, panel: 0xd5d0c5, sill: 0xddd5c6 }
    const dark = soot(use.filter((q) => q.kind === 'sill' || q.ledge).map((q) => q.y0))
    if (L === 2) g.use(M.proconnesian, 0xd8d1c3), skin(g, aged2(g, P), u0 - e[0] * T, u1 + e[1] * T, y0, y1, [], { d: T, du: P.flat ? 12 : 3, dv: 12 })
    else {
      let y = y0
      const cutY = [...new Set([y0, ...use.flatMap((q) => [q.y0, q.y1]), y1])].filter((v) => v >= y0 && v <= y1).sort((a, b) => a - b)
      for (const v of cutY.slice(1)) {
        const row = use.find((q) => q.y0 <= (y + v) / 2 && q.y1 >= (y + v) / 2)
        g.use(row?.kind === 'sill' ? M.marble : M.proconnesian, mean[row?.kind] ?? MEAN)
        patch(g, aged(g, P, dark), u0 - e[0] * T, u1 + e[1] * T, y, v, ceil((u1 - u0) / (P.flat ? 4 : 2)), 1, { d: T })
        y = v
      }
      for (const h of hs) if (!h.blank) farHole(g, P, h, T + 0.05)
    }
    return
  }
  if (core) g.use(...CORE), skin(g, P, u0, u1, y0, y1, hs.filter((h) => !h.blank), { seg: 14, du: P.flat ? undefined : 1, dv: P.flat ? undefined : 4 })
  const clip = (lo) => use.map((q) => ({ ...q, y0: max(q.y0, lo), y1: min(q.y1, y1) })).filter((q) => q.kind === 'gap' || q.y1 - q.y0 > 0.1), all = [...hs.filter((h) => !h.buried), ...posts2.map((q) => ({ x: q.x, w: q.w, y: -99, h: 999, f: -0.02, door: true }))]
  // hidden: [u, y]: up to u another building stands against the wall as high as y.
  if (hidden) hang(g, P, u0, hidden[0], clip(hidden[1]), all, { ...o, e: [o.e?.[0] ?? 0, 0] }), hang(g, P, hidden[0], u1, clip(y0), all, { ...o, e: [0, o.e?.[1] ?? 0] })
  else hang(g, P, u0, u1, clip(y0), all, o)
  for (const h of hs) if (!h.door && !h.blank) casing(g, P, h, depth, { posts, transom, step }), step && h.w > 1.2 && mendWindow(g, P, h, depth, step)
}

// ---------------------------------------------------------------- the rows of each wall

const lie = (y0, y1, o) => ({ y0, y1, kind: 'lie', ...o }), up = (y0, y1, o) => ({ y0, y1, kind: 'up', ...o }), dark = (y0, y1) => ({ y0, y1, kind: 'dark' }), field = (y0, y1, o) => ({ y0, y1, kind: 'panel', ...o }), sill = (y0) => ({ y0, y1: y0 + 0.24, kind: 'sill' })
const under = (y) => ({ y0: y, y1: y, kind: 'gap', ledge: true }) // a cornice drawn elsewhere, for the streaks below it
const HIGH = [lie(13.36, 14.3), lie(14.3, 15.28), sill(15.28), up(15.52, 17.9), lie(17.9, 19.36), lie(19.36, 20.84), field(20.84, 22.14), under(22.13)]
export const ROWS = {
  main: [lie(0.76, 2.42), sill(2.42), up(2.66, 4.9), dark(4.9, 5.16), up(5.16, 7.4), lie(7.4, 8.9), lie(8.9, 10.42), field(10.42, 13.0), under(13.0), ...HIGH],
  apse: [lie(0.76, 2.42), sill(2.42), lie(2.66, 4.04, { len: 2.2 }), up(4.04, 6.5), dark(6.5, 6.76), up(6.76, 9.1), lie(9.1, 10.6), field(10.6, 13.0), under(13.0), lie(13.36, 14.58), up(14.58, 16.8), up(16.8, 18.9), lie(18.9, 20.44), lie(20.44, 22.14), under(22.13)],
  west: [lie(8.5, 9.35), lie(9.35, 11.56, { len: 1.7 }), lie(11.56, 12.7), field(12.7, 14.6), under(14.6), lie(14.96, 15.36), sill(15.36), up(15.6, 17.95), lie(17.95, 19.2), lie(19.2, 20.4), field(20.4, 22.14), under(22.13)],
  front: [lie(0.48, 1.3, { len: 1.9 }), sill(1.26), up(1.5, 4.45), lie(4.45, 6.16), dark(6.16, 6.36), field(6.36, 7.52, { len: 2.25 }), under(7.5)],
  tower: (top) => [lie(0.76, 2.5), up(2.5, 4.84), dark(4.84, 5.1), up(5.1, 7.5), under(7.5), lie(7.86, 9.3), up(9.3, 11.7), lie(11.7, 13.2), up(13.2, 15.5), lie(15.5, top - 0.5), under(top - 0.5)],
  low: (top) => [lie(0.76, 2.42), up(2.42, 4.72), dark(4.72, 4.98), lie(4.98, 6.2), lie(6.2, top - 0.5), under(top - 0.5)],
}

/** Marble string course along a plan path. */
export function string(g, path, y, sec = STRING, ends = [0, 0]) {
  walls(path).forEach(({ P, e }, i, all) => moulding(g, P, 0, P.len, y, sec, { e: [i ? e[0] : ends[0], i < all.length - 1 ? e[1] : ends[1]], W: true }))
}
/** Pilaster strip of three blocks with base and capital, d in front of the wall. */
export function pilaster(g, P, u, w, y0, y1, d) {
  const r = g.rand, n = max(2, round((y1 - y0 - 0.8) / 2.3)), a = u - w / 2, b = u + w / 2, W = weather([y1 - 0.42], [], r() * 60)
  for (let i = 0; i < n; i++) {
    const v0 = lerp(y0 + 0.3, y1 - 0.42, i / n) + 0.003, v1 = lerp(y0 + 0.3, y1 - 0.42, (i + 1) / n) - 0.003
    g.use(M.proconnesian, 0xf4eee2, 0.92 + 0.1 * r())
    const off = [r() * 37, r() * 41]
    sheet(g, P, a, b, v0, v1, { off, d, turn: true, nu: 2, nv: i === n - 1 ? 4 : 1, W })
    for (const s of [a, b]) g.surf(1, 1, (p, t) => P(s, lerp(v0, v1, t), s === a ? lerp(0, d, p) : lerp(d, 0, p)))
  }
  g.use(M.marble, WHITE)
  bar(g, P, a - 0.05, b + 0.05, y0, y0 + 0.3, 0, d + 0.05, { back: false, ends: true })
  for (const [k, v0, v1] of [[0.03, -0.42, -0.34], [0.05, -0.34, -0.1], [0.1, -0.1, 0]]) bar(g, P, a - k, b + k, y1 + v0, y1 + v1, 0, d + k, { back: false, ends: true })
}

// ---------------------------------------------------------------- plaster

/**
 * Flat plastered wall inside an outline, with places where the plaster has come off and the brick shows, 3 cm deeper.
 * spots: how many there are; they keep clear of the edge and of the holes.
 */
export function rendered(g, outline, holes, P, { spots = 0, size = 1, tint = PLASTER, edge = 2.6, ledge = null, holed = null } = {}) {
  const r = g.rand, xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]), lo = [min(...xs), min(...ys)], hi = [max(...xs), max(...ys)], blobs = []
  const inside = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
  for (let k = 0; k < spots * 12 && blobs.length < spots; k++) {
    // Ragged islands: a circle pushed in and out, wider than high, because plaster breaks off along the courses.
    const a = size * (0.35 + 1.25 * r() ** 2), b = a * (0.35 + 0.45 * r()), c = [lerp(lo[0], hi[0], r()), lerp(lo[1], hi[1], r())], n = round(17 + 11 * a), f = [r() * 6, r() * 6, r() * 6]
    const at = (s, rag) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * PI, w = rag ? 0.8 + 0.12 * sin(2 * t + f[0]) + 0.11 * sin(3 * t + f[1]) + 0.08 * sin(5 * t + f[2]) + 0.24 * (r() - 0.5) : 1; return [c[0] + a * s * w * cos(t), c[1] + b * s * w * sin(t)] })
    if (!at(1.4).every((p) => inside(outline, p)) || holes.some((h) => at(1.35).some((p) => inside(h, p)) || h.some((p) => inside(at(1.35), p))) || blobs.some((q) => hypot(q.c[0] - c[0], q.c[1] - c[1]) < q.a * 1.4 + a * 1.4)) continue
    blobs.push({ c, a, ring: at(1, true) })
  }
  g.use(...tint)
  weathered(g, outline, [...holes, ...blobs.map((q) => q.ring)], P, { edge, ledge })
  if (holed) putlogs(g, P, lo[0] + 0.5, hi[0], lo[1] + 0.8, hi[1] - 0.4, (u, v) => holed(u, v) && inside(outline, [u, v]) && !holes.some((h) => inside(h, [u, v])) && !blobs.some((q) => hypot(q.c[0] - u, q.c[1] - v) < q.a * 1.2))
  for (const { ring } of blobs) {
    g.use(M.plaster, 0xc9b49c)
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; g.surf(1, 1, (s, t) => P(lerp(q[0], p[0], s), lerp(q[1], p[1], s), lerp(0, -0.03, 1 - t))) })
    g.use(M.brick, 0xf2dac8, 1, 0.9).shape(ring, [], (u, v) => P(u, v, -0.03))
  }
}

/** A flat outline with holes, split so finely that the large weather shows on it. ledge(u): height of the cornice or eave above. */
export function weathered(g, outline, holes, P, { edge = 2.6, ledge = null } = {}) {
  const to = (l) => l.map(([x, y]) => new Vector2(x, y)), ccw = (l, s) => (ShapeUtils.area(l) * s < 0 ? l.reverse() : l)
  const o = ccw(to(outline), 1), hs = holes.map((h) => ccw(to(h), -1)), pts = [...o, ...hs.flat()].map((p) => [p.x, p.y])
  let tris = ShapeUtils.triangulateShape(o, hs)
  const mids = new Map(), mid = (a, b) => {
    const k = a < b ? a + ',' + b : b + ',' + a
    if (!mids.has(k)) mids.set(k, pts.push([(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2]) - 1)
    return mids.get(k)
  }
  const long = (a, b) => hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1])
  for (let turn = 0; turn < 7; turn++) {
    let more = false
    tris = tris.flatMap(([a, b, c]) => {
      // Always the longest edge, and always in the middle: neighbours split the same edge at the same point.
      const l = [long(a, b), long(b, c), long(c, a)], cut = l.map((q) => q > edge), n = cut.filter(Boolean).length
      if (!n) return [[a, b, c]]
      more = true
      if (n === 3) { const p = mid(a, b), q = mid(b, c), s = mid(c, a); return [[a, p, s], [p, b, q], [s, q, c], [p, q, s]] }
      const t = cut[0] && (n === 1 || !cut[2]) ? [a, b, c, cut[1]] : cut[1] && (n === 1 || !cut[0]) ? [b, c, a, cut[2]] : [c, a, b, cut[0]]
      const p = mid(t[0], t[1])
      if (n === 1) return [[t[0], p, t[2]], [p, t[1], t[2]]]
      const q = mid(t[1], t[2])
      return [[t[0], p, t[2]], [p, t[1], q], [p, q, t[2]]]
    })
    if (!more) break
  }
  const n = unit([0, 1, 2].map((i) => P(outline[0][0], outline[0][1], 1)[i] - P(outline[0][0], outline[0][1], 0)[i])), at = aged(g, P, ledge ? (u, v) => 1 - 0.24 * exp(-max(0, ledge(u) - v) / 1.1) : null), base = g.rgb.slice()
  const id = pts.map(([u, v]) => { const p = at(u, v), [x, y] = g.planar(p, n); return g.vertex(p, n, x, y) })
  g.rgb = base
  const [a, b, c] = tris[0].map((i) => pts[i]), turned = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0
  for (const [i, j, k] of tris) turned ? g.face(id[i], id[k], id[j]) : g.face(id[i], id[j], id[k])
}
