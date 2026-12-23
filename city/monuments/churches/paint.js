// Wall painting and mosaic drawn as thin tinted shapes. All images are original drawings in the manner of the 10th century.
//
// A Painter works in a flat picture plane (metres, x right, y up) and lays every shape a hair above the last one.
// map(x, y) → [X, Y, Z] in the current frame bends the picture onto vaults; without it the picture is the local XY plane facing +Z.
import { ShapeUtils, Vector2 } from 'three'
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, hypot, lerp, max, min, sin } from '../../kit/geom.js'

const norm = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const shade = (c, k) => [16, 8, 0].reduce((s, b) => s | (Math.max(0, Math.min(255, Math.round(((c >> b) & 255) * k))) << b), 0)
export const blend = (a, b, t) => [16, 8, 0].reduce((s, q) => s | (Math.round(lerp((a >> q) & 255, (b >> q) & 255, t)) << q), 0)

/** Rounded closed outline through the points (Catmull–Rom). A point [x, y, 1] stays a sharp corner. */
export function round(pts, k = 4) {
  const n = pts.length, out = []
  for (let i = 0; i < n; i++) {
    const p1 = pts[i], p2 = pts[(i + 1) % n]
    const p0 = p1[2] ? p1 : pts[(i + n - 1) % n], p3 = p2[2] ? p2 : pts[(i + 2) % n]
    for (let j = 0; j < k; j++) out.push(cr(p0, p1, p2, p3, j / k))
  }
  return out
}
const cr = (a, b, c, d, t) => [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))
export function curve(pts, k = 4) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < k; j++) out.push(cr(pts[max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)], j / k))
  out.push(pts[pts.length - 1].slice(0, 2))
  return out
}

export class Painter {
  /** gold: material of gold grounds and haloes, or a colour (above 999) for fresco. */
  constructor(g, { mat = M.mosaic, gold = M.goldmosaic, map = null, lift = map ? 0.03 : 0.008, step = 0.0011, edge = map ? 0.3 : 1e9, tone = 1, q = 1 } = {}) {
    Object.assign(this, { g, mat, gold, map, step, edge, tone, q, z: lift, tf: [1, 0, 0, 1, 0, 0] })
  }
  /** Nested picture: moved to x,y, scaled by s (sx may be negative to mirror), turned by a. */
  at(x, y, s, fn, a = 0, flip = 1) {
    const o = this.tf, c = cos(a) * s, d = sin(a) * s, m = [c * flip, d * flip, -d, c, x, y]
    this.tf = [
      o[0] * m[0] + o[2] * m[1], o[1] * m[0] + o[3] * m[1], o[0] * m[2] + o[2] * m[3], o[1] * m[2] + o[3] * m[3],
      o[0] * m[4] + o[2] * m[5] + o[4], o[1] * m[4] + o[3] * m[5] + o[5],
    ]
    fn(this)
    this.tf = o
    return this
  }
  pt([x, y]) { const t = this.tf; return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]] }
  tint(c) { if (c === 'gold' && this.gold > 999) c = this.gold; this.g.use(c === 'gold' ? this.gold : this.mat, c === 'gold' ? 0xffffff : shade(c, this.tone)) }
  put(pts, tris) {
    const { g, map } = this, z = (this.z += this.step)
    const P = pts.slice(), list = []
    if (map) {
      const mids = new Map(), long = (i, j) => hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) > this.edge
      const mid = (i, j) => { const k = i < j ? i + '_' + j : j + '_' + i; if (!mids.has(k)) { mids.set(k, P.length); P.push([(P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2]) } return mids.get(k) }
      const work = tris.slice()
      while (work.length) {
        const [a, b, c] = work.pop(), x = long(a, b), y = long(b, c), w = long(c, a)
        if (!x && !y && !w) { list.push([a, b, c]); continue }
        if (x && y && w) { const p = mid(a, b), q = mid(b, c), r = mid(c, a); work.push([a, p, r], [p, b, q], [r, q, c], [p, q, r]) }
        else if (x && y) { const p = mid(a, b), q = mid(b, c); work.push([p, b, q], [a, p, q], [a, q, c]) }
        else if (y && w) { const q = mid(b, c), r = mid(c, a); work.push([q, c, r], [b, q, r], [a, b, r]) }
        else if (x && w) { const p = mid(a, b), r = mid(c, a); work.push([a, p, r], [p, b, c], [p, c, r]) }
        else if (x) { const p = mid(a, b); work.push([a, p, c], [p, b, c]) }
        else if (y) { const q = mid(b, c); work.push([a, b, q], [a, q, c]) }
        else { const r = mid(c, a); work.push([a, b, r], [r, b, c]) }
      }
    } else list.push(...tris)
    const id = P.map((p) => {
      if (!map) return g.vertex([p[0], p[1], z], [0, 0, 1], p[0], p[1])
      const e = 1e-3, q = map(p[0], p[1]), n = norm(cross(sub(map(p[0] + e, p[1]), q), sub(map(p[0], p[1] + e), q)))
      return g.vertex([q[0] + n[0] * z, q[1] + n[1] * z, q[2] + n[2] * z], n, p[0], p[1])
    })
    for (const [a, b, c] of list) g.face(id[a], id[b], id[c])
  }
  /** Filled outline. */
  poly(pts, c, { smooth = 0, holes = [] } = {}) {
    let o = (smooth ? round(pts, max(1, Math.round(smooth * this.q))) : pts).map((p) => this.pt(p)).map(([x, y]) => new Vector2(x, y))
    if (abs(ShapeUtils.area(o)) < 1e-7) return this
    if (ShapeUtils.area(o) < 0) o.reverse()
    const hs = holes.map((h) => { const v = h.map((p) => this.pt(p)).map(([x, y]) => new Vector2(x, y)); return ShapeUtils.area(v) > 0 ? v.reverse() : v })
    const t = ShapeUtils.triangulateShape(o, hs)
    this.tint(c)
    this.put([...o, ...hs.flat()].map((v) => [v.x, v.y]), t)
    return this
  }
  /** Brush line of width w. taper thins both ends. */
  line(pts, w, c, { smooth = 0, taper = 0, closed = false } = {}) {
    const sm = max(1, Math.round(smooth * this.q)), l = (smooth ? (closed ? round(pts, sm) : curve(pts, sm)) : pts), n = l.length, V = [], T = []
    for (let i = 0; i < n; i++) {
      const a = l[closed ? (i + n - 1) % n : max(0, i - 1)], b = l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = hypot(b[0] - a[0], b[1] - a[1]) || 1
      const u = i / (n - 1), k = (w / 2) * (taper ? lerp(1, Math.min(1, sin(PI * lerp(0.08, 0.92, u)) * 1.1), taper) : 1)
      const q = [(-(b[1] - a[1]) / d) * k, ((b[0] - a[0]) / d) * k]
      V.push(this.pt([l[i][0] + q[0], l[i][1] + q[1]]), this.pt([l[i][0] - q[0], l[i][1] - q[1]]))
    }
    const flip = this.tf[0] * this.tf[3] - this.tf[1] * this.tf[2] < 0
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = i * 2, b = ((i + 1) % n) * 2
      T.push(...(flip ? [[a, b, a + 1], [b, b + 1, a + 1]] : [[a, a + 1, b], [b, a + 1, b + 1]]))
    }
    this.tint(c)
    this.put(V, T)
    return this
  }
  oval(x, y, rx, ry, c, { n = 20, a = 0 } = {}) {
    n = max(6, Math.round(n * min(1, this.q * 1.2)))
    return this.poly(Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, p = rx * cos(t), q = ry * sin(t); return [x + p * cos(a) - q * sin(a), y + p * sin(a) + q * cos(a)] }), c)
  }
  ring(x, y, r, w, c, { n = 28 } = {}) {
    return this.line(Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * TAU), y + r * sin((i / n) * TAU)]), w, c, { closed: true })
  }
  rect(x, y, w, h, c) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c) }
  /** Greek capitals (C is the lunate sigma) of height h. align: 0 left, 0.5 centre. down: one letter under the other. */
  text(s, x, y, h, c, { align = 0.5, down = false, w = h * 0.13 } = {}) {
    const adv = h * 0.78, z = this.z
    ;[...s].forEach((ch, i) => {
      const L = glyphs[ch]
      this.z = z // letters lie side by side, so they share a layer
      if (!L) return
      const ox = down ? x : x + (i - (s.length - 1) * align) * adv, oy = down ? y - i * h * 1.32 : y
      for (const l of L) this.line(l.map(([a, b]) => [ox + (a - 0.5) * h * 0.62, oy + b * h]), w, c)
    })
    return this
  }
}
const O = Array.from({ length: 13 }, (_, i) => [0.5 + 0.5 * sin((i / 12) * TAU), 0.5 + 0.5 * cos((i / 12) * TAU)])
const glyphs = {
  Α: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.36], [0.8, 0.36]]], Β: [[[0, 0], [0, 1], [0.7, 0.95], [0.75, 0.62], [0, 0.52], [0.85, 0.42], [0.85, 0.08], [0, 0]]],
  Γ: [[[0, 0], [0, 1], [0.8, 1]]], Δ: [[[0, 0], [0.5, 1], [1, 0], [0, 0]]], Ε: [[[0.9, 0.95], [0.4, 1], [0.05, 0.7], [0.05, 0.3], [0.4, 0], [0.9, 0.05]], [[0.05, 0.5], [0.75, 0.5]]],
  Ζ: [[[0, 1], [1, 1], [0, 0], [1, 0]]], Η: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]], Θ: [O, [[0.1, 0.5], [0.9, 0.5]]], Ι: [[[0.5, 0], [0.5, 1]]],
  Κ: [[[0, 0], [0, 1]], [[0.9, 1], [0.05, 0.5], [1, 0]]], Λ: [[[0, 0], [0.5, 1], [1, 0]]], Μ: [[[0, 0], [0.1, 1], [0.5, 0.35], [0.9, 1], [1, 0]]], Ν: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  Ξ: [[[0, 1], [1, 1]], [[0.15, 0.5], [0.85, 0.5]], [[0, 0], [1, 0]]], Ο: [O], Π: [[[0, 0], [0, 1], [1, 1], [1, 0]]], Ρ: [[[0, 0], [0, 1], [0.75, 0.95], [0.8, 0.6], [0, 0.48]]],
  C: [[[0.95, 0.9], [0.5, 1], [0.05, 0.7], [0.05, 0.3], [0.5, 0], [0.95, 0.1]]], Τ: [[[0, 1], [1, 1]], [[0.5, 0], [0.5, 1]]], Υ: [[[0, 1], [0.5, 0.45], [1, 1]], [[0.5, 0.45], [0.5, 0]]],
  Φ: [O.map(([a, b]) => [a, 0.22 + b * 0.56]), [[0.5, -0.1], [0.5, 1.1]]], Χ: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]], Ψ: [[[0, 1], [0.1, 0.5], [0.5, 0.35], [0.9, 0.5], [1, 1]], [[0.5, 0], [0.5, 1]]],
  Ω: [[[0, 0.9], [0, 0.2], [0.25, 0], [0.5, 0.25], [0.5, 0.7]], [[0.5, 0.25], [0.75, 0], [1, 0.2], [1, 0.9]]], '·': [[[0.4, 0.5], [0.6, 0.5]]],
}

// ------------------------------------------------------------------ people. Unit height: feet at y = 0, crown at y = 0.96.

const FLESH = 0xe3b68c, OLIVE = 0x9c7a52, INK = 0x3a2418, RED = 0x9a3626
/** Head centred on 0,0; face about 0.05 wide, 0.075 high. look −1…1 shifts the glance. */
export function head(c, { hair = 0x5a3a22, beard = 'none', age = 0, hood = null, look = 0.35, halo = 'gold', rim = RED, cross = false, tonsure = false, fine = true, r = 0.086 } = {}) {
  if (halo) {
    c.oval(0, 0.004, r, r, rim, { n: 30 }).oval(0, 0.004, r * 0.93, r * 0.93, halo, { n: 30 })
    if (cross) for (const a of [PI / 2, 0, PI]) c.at(0, 0.004, 1, () => { c.poly([[0.03, -0.012], [r * 0.92, -0.02], [r * 0.92, 0.02], [0.03, 0.012]], RED); if (fine) c.poly([[0.03, -0.008], [r * 0.88, -0.014], [r * 0.88, 0.014], [0.03, 0.008]], 0xf4ead0) }, a)
  }
  const grey = blend(hair, 0xd9d6cc, age), dark = shade(grey, 0.62)
  c.poly([[-0.016, -0.075], [0.017, -0.075], [0.015, -0.03], [-0.014, -0.03]], shade(OLIVE, 1.05))
  if (hood) c.poly([[0, 0.058], [0.036, 0.04], [0.045, 0], [0.043, -0.035], [0.06, -0.07], [-0.06, -0.07], [-0.043, -0.035], [-0.045, 0], [-0.036, 0.04]], hood, { smooth: 4 })
  else c.poly([[0, 0.052], [0.026, 0.044], [0.036, 0.018], [0.034, -0.008], [0.028, -0.022], [-0.028, -0.022], [-0.034, -0.008], [-0.036, 0.018], [-0.026, 0.044]], grey, { smooth: 4 })
  c.poly([[0, 0.036], [0.018, 0.031], [0.026, 0.012], [0.0255, -0.008], [0.018, -0.03], [0.006, -0.042], [-0.006, -0.042], [-0.018, -0.03], [-0.0255, -0.008], [-0.026, 0.012], [-0.018, 0.031]], OLIVE, { smooth: 3 })
  c.poly([[0.002, 0.033], [0.017, 0.028], [0.0225, 0.01], [0.021, -0.01], [0.013, -0.03], [0.002, -0.037], [-0.011, -0.028], [-0.019, -0.008], [-0.0205, 0.012], [-0.013, 0.029]], FLESH, { smooth: 3 })
  const b = { long: [[0.026, 0.0], [0.028, -0.026], [0.018, -0.056], [0.004, -0.076], [-0.006, -0.074], [-0.019, -0.054], [-0.028, -0.026], [-0.026, 0.0], [-0.019, -0.014], [-0.01, -0.0165], [0, -0.0145], [0.01, -0.0165], [0.019, -0.014]], round: [[0.026, 0.0], [0.027, -0.024], [0.017, -0.044], [0, -0.052], [-0.017, -0.044], [-0.027, -0.024], [-0.026, 0.0], [-0.02, -0.014], [-0.01, -0.0165], [0, -0.0145], [0.01, -0.0165], [0.02, -0.014]], short: [[0.0255, -0.002], [0.0235, -0.024], [0.011, -0.041], [-0.011, -0.041], [-0.0235, -0.024], [-0.0255, -0.002], [-0.02, -0.018], [-0.009, -0.0185], [0, -0.0165], [0.009, -0.0185], [0.02, -0.018]] }[beard]
  if (b) c.poly(b, grey, { smooth: 2 })
  if (!hood) {
    const line = tonsure ? 0.028 : 0.02
    c.poly([[0, 0.05], [0.024, 0.042], [0.033, 0.014], [0.026, -0.004], [0.0235, 0.012], [0.014, line + 0.006], [0, line + (tonsure ? 0.012 : 0.004)], [-0.014, line + 0.006], [-0.0235, 0.012], [-0.026, -0.004], [-0.033, 0.014], [-0.024, 0.042]], grey, { smooth: 3 })
  } else c.line([[-0.026, -0.03], [-0.0285, 0.004], [-0.019, 0.032], [0, 0.041], [0.019, 0.032], [0.0285, 0.004], [0.026, -0.03]], 0.0045, 'gold', { smooth: 3 })
  if (!fine) return c
  // Features: brow into nose in one stroke, heavy lids, wide pupils.
  const s = look * 0.0022
  for (const k of [-1, 1]) {
    c.line([[k * 0.0205, 0.0085], [k * 0.012, 0.0125], [k * 0.0045, 0.0095]], 0.0028, INK, { smooth: 2, taper: 0.7 })
    c.poly([[k * 0.0175, 0.003], [k * 0.011, 0.0066], [k * 0.0048, 0.0028], [k * 0.011, -0.0004]], 0xf3e7d2, { smooth: 2 })
    c.oval(k * 0.011 + s, 0.0034, 0.0027, 0.0031, INK, { n: 8 })
    c.line([[k * 0.0185, 0.0028], [k * 0.011, 0.0073], [k * 0.0042, 0.0032]], 0.0016, INK, { smooth: 2 })
    c.line([[k * 0.0175, -0.0035], [k * 0.011, -0.0055], [k * 0.006, -0.0035]], 0.0014, OLIVE, { smooth: 2 })
    c.oval(k * 0.0125, -0.0115, 0.0038, 0.0028, 0xcf8a66, { n: 8 })
  }
  c.line([[-0.0045, 0.0095], [-0.0026, 0], [-0.0046, -0.0098], [0.001, -0.0118], [0.0048, -0.0095]], 0.0018, 0x7d5230, { smooth: 2 })
  c.line([[0.0012, 0.01], [0.0014, -0.0085]], 0.0026, 0xf5d7b0)
  c.line([[-0.0065, -0.0198], [0, -0.0186], [0.0065, -0.0198]], 0.0028, 0xa8452f, { smooth: 2, taper: 0.6 })
  if (b) for (const x of [-0.013, -0.004, 0.005, 0.014]) c.line([[x * 1.1, -0.026], [x * 0.8, beard === 'long' ? -0.058 : -0.04]], 0.0017, dark, { taper: 0.8 })
  if (b) c.line([[-0.013, -0.018], [-0.005, -0.0152], [0, -0.0162], [0.005, -0.0152], [0.013, -0.018]], 0.0032, grey, { smooth: 2, taper: 0.5 })
  if (!hood) for (const k of [-1, 1]) c.line([[k * 0.003, 0.046], [k * 0.018, 0.038], [k * 0.028, 0.016]], 0.002, dark, { smooth: 3, taper: 0.5 })
  return c
}
/** Soft cloth: base shape, then dark folds and light ridges following it. */
function cloth(c, pts, colour, folds = [], lights = [], w = 0.006, sm = 3) {
  c.poly(pts, colour, { smooth: sm })
  for (const f of folds) c.line(f, w, shade(colour, 0.58), { smooth: 3, taper: 0.8 })
  for (const f of lights) c.line(f, w * 1.15, blend(colour, 0xfff6e2, 0.55), { smooth: 3, taper: 0.8 })
}
const hand = (c, x, y, a = 0, bless = false, flip = 1) => c.at(x, y, 1, () => {
  c.poly([[-0.011, -0.014], [0.01, -0.014], [0.014, 0.006], [0.008, 0.017], [-0.008, 0.017], [-0.015, 0.003]], shade(FLESH, 0.94), { smooth: 2 })
  const n = bless ? [[-0.008, 0.034], [0.0, 0.038], [0.011, 0.018]] : [[-0.009, 0.03], [-0.002, 0.034], [0.005, 0.031], [0.0105, 0.024]]
  for (const [p, q] of n) c.line([[p * 0.8, 0.012], [p, q]], 0.0056, FLESH)
}, a, flip)
const feet = (c, colour = 0x6b4226) => { for (const k of [-1, 1]) c.poly([[k * 0.018, 0.045], [k * 0.05, 0.045], [k * 0.062, 0.012], [k * 0.05, 0.0], [k * 0.026, 0.006]], colour, { smooth: 2 }) }

/**
 * Standing saint. kind: apostle, bishop, monk, warrior, emperor, angel, virgin (orant), mother (with the Child).
 * fine: false leaves out the thin lines for distant views.
 */
export function saint(c, { kind = 'apostle', tunic = 0xa9b7c4, mantle = 0xd8cdb4, hair = 0x5a3a22, beard = 'round', age = 0, book = true, name = '', fine = true, halo = 'gold', ground = 0x5f7a3c, ink = INK, tonsure = false } = {}) {
  const F = (l) => (fine ? l : [])
  if (ground) c.poly([[-0.2, -0.012], [0.2, -0.012], [0.19, 0.03], [-0.19, 0.03]], ground)
  if (kind === 'angel') {
    for (const k of [-1, 1]) c.at(0, 0, 1, () => {
      cloth(c, [[0.05, 0.8], [0.12, 0.9], [0.2, 0.93], [0.255, 0.86], [0.262, 0.6], [0.235, 0.32], [0.2, 0.12], [0.165, 0.34], [0.12, 0.56]], 0x8c5a36)
      cloth(c, [[0.07, 0.8], [0.13, 0.87], [0.19, 0.89], [0.215, 0.8], [0.2, 0.62], [0.15, 0.6]], 0xc79a4e)
      if (fine) for (let i = 0; i < 7; i++) c.line([[0.14 + i * 0.016, 0.62 - i * 0.012], [0.158 + i * 0.014, 0.4 - i * 0.02], [0.196 + i * 0.006, 0.2 + i * 0.03]], 0.0045, i % 2 ? 0x4e2f22 : 0xe9cf94, { smooth: 3, taper: 0.5 })
    }, 0, k)
  }
  feet(c, kind === 'virgin' || kind === 'mother' || kind === 'emperor' ? 0x9c2a22 : kind === 'warrior' ? 0x4a3020 : 0xb98a62)
  const robe = [[-0.028, 0.838], [-0.09, 0.822], [-0.122, 0.77], [-0.118, 0.6], [-0.104, 0.42], [-0.112, 0.2], [-0.106, 0.045], [-0.06, 0.03], [-0.015, 0.045], [0.03, 0.03], [0.07, 0.043], [0.106, 0.035], [0.112, 0.2], [0.104, 0.42], [0.118, 0.6], [0.122, 0.77], [0.09, 0.822], [0.028, 0.838]]
  const down = F([[-0.07, 0.5], [-0.035, 0.42], [0.005, 0.46], [0.045, 0.42], [0.08, 0.48]].map(([x, y], i) => [[x, y], [x * 1.05 + 0.004 * (i % 2), 0.25], [x * 1.12, 0.055]]))
  const up = F([[-0.055, 0.45], [-0.015, 0.4], [0.025, 0.4], [0.065, 0.45]].map(([x, y]) => [[x, y], [x * 1.06, 0.24], [x * 1.1, 0.07]]))
  if (kind === 'bishop') {
    cloth(c, robe, 0xe6dfcd, down, [])
    // Phelonion over the arms, then the omophorion with its crosses and a gospel book.
    cloth(c, [[-0.03, 0.838], [-0.1, 0.815], [-0.142, 0.7], [-0.148, 0.55], [-0.12, 0.42], [-0.06, 0.32], [0, 0.29], [0.06, 0.32], [0.12, 0.42], [0.148, 0.55], [0.142, 0.7], [0.1, 0.815], [0.03, 0.838]], mantle,
      F([[[-0.1, 0.76], [-0.09, 0.58], [-0.04, 0.4]], [[-0.13, 0.64], [-0.11, 0.5], [-0.07, 0.38]], [[0.1, 0.76], [0.1, 0.58], [0.06, 0.4]], [[0.13, 0.66], [0.125, 0.52], [0.09, 0.4]]]), F([[[-0.115, 0.7], [-0.1, 0.54], [-0.055, 0.38]], [[0.118, 0.7], [0.112, 0.55], [0.075, 0.39]]]))
    c.poly([[-0.05, 0.83], [-0.085, 0.8], [-0.02, 0.73], [-0.021, 0.2], [0.021, 0.2], [0.02, 0.73], [0.085, 0.8], [0.05, 0.83], [0, 0.785]], 0xf4eee0)
    for (const [x, y, s] of [[0, 0.26, 1], [0, 0.4, 1], [0, 0.71, 0.9], [-0.052, 0.8, 0.7], [0.052, 0.8, 0.7]]) c.at(x, y, s, () => c.rect(-0.0045, -0.018, 0.009, 0.036, ink).rect(-0.015, -0.0035, 0.03, 0.009, ink))
    gospel(c, 0.055, 0.585, fine)
    hand(c, 0.03, 0.53, -0.6)
    hand(c, -0.05, 0.6, 0.15, true)
  } else if (kind === 'monk') {
    cloth(c, robe, 0x8a7a5c, down, up)
    cloth(c, [[-0.03, 0.838], [-0.1, 0.815], [-0.135, 0.7], [-0.13, 0.4], [-0.122, 0.09], [-0.085, 0.08], [-0.06, 0.4], [-0.02, 0.78], [0.02, 0.78], [0.06, 0.4], [0.085, 0.08], [0.122, 0.09], [0.13, 0.4], [0.135, 0.7], [0.1, 0.815], [0.03, 0.838]], 0x4b3627, F([[[-0.1, 0.75], [-0.105, 0.4], [-0.105, 0.11]], [[0.1, 0.75], [0.105, 0.4], [0.105, 0.11]]]), F([[[-0.085, 0.7], [-0.09, 0.4], [-0.093, 0.12]], [[0.085, 0.7], [0.09, 0.4], [0.093, 0.12]]]))
    c.rect(-0.018, 0.12, 0.036, 0.64, 0x2d211a)
    if (fine) for (const y of [0.24, 0.44, 0.66]) c.rect(-0.003, y - 0.02, 0.006, 0.04, 0xa23b2a).rect(-0.011, y + 0.002, 0.022, 0.006, 0xa23b2a)
    hand(c, -0.055, 0.62, 0.2)
    hand(c, 0.055, 0.62, 0.1, false, -1)
    c.rect(-0.058, 0.6, 0.007, 0.13, 0xf0e2bd).rect(-0.075, 0.685, 0.04, 0.007, 0xf0e2bd)
  } else if (kind === 'warrior') {
    cloth(c, [[-0.1, 0.815], [-0.125, 0.66], [-0.12, 0.5], [-0.1, 0.34], [-0.05, 0.32], [0, 0.335], [0.05, 0.32], [0.1, 0.34], [0.12, 0.5], [0.125, 0.66], [0.1, 0.815], [0, 0.84]], tunic, F([[[-0.05, 0.48], [-0.055, 0.35]], [[0, 0.48], [0, 0.35]], [[0.05, 0.48], [0.055, 0.35]]]))
    for (const k of [-1, 1]) cloth(c, [[k * 0.02, 0.34], [k * 0.08, 0.34], [k * 0.066, 0.18], [k * 0.056, 0.04], [k * 0.026, 0.04], [k * 0.022, 0.18]], 0x8a3a2c)
    c.poly([[-0.085, 0.8], [-0.095, 0.62], [-0.078, 0.47], [0.078, 0.47], [0.095, 0.62], [0.085, 0.8], [0, 0.82]], 0xb98d46, { smooth: 3 })
    if (fine) for (let i = 0; i < 6; i++) c.line([[-0.085, 0.5 + i * 0.05], [0, 0.488 + i * 0.05], [0.085, 0.5 + i * 0.05]], 0.004, 0x6b4a22, { smooth: 3 })
    cloth(c, [[-0.02, 0.83], [0.1, 0.82], [0.14, 0.7], [0.155, 0.35], [0.14, 0.13], [0.085, 0.16], [0.09, 0.45], [0.07, 0.68], [-0.06, 0.77]], mantle, F([[[0.1, 0.75], [0.12, 0.45], [0.12, 0.18]]]), F([[[0.12, 0.7], [0.137, 0.42], [0.133, 0.2]]]))
    c.rect(-0.148, 0.0, 0.009, 0.97, 0x6e4a2a).poly([[-0.156, 0.96], [-0.143, 1.03], [-0.131, 0.96]], 0xb9bcc0)
    hand(c, -0.14, 0.62, 0.5)
    c.oval(0.135, 0.3, 0.062, 0.1, 0x7a2b25).oval(0.135, 0.3, 0.05, 0.086, 0xc08b3c).rect(0.129, 0.225, 0.012, 0.15, 0x7a2b25).rect(0.095, 0.305, 0.08, 0.012, 0x7a2b25)
  } else if (kind === 'emperor' || kind === 'archon') {
    cloth(c, robe, 0x5f2338, down, up)
    c.poly([[-0.05, 0.82], [0.05, 0.82], [0.035, 0.5], [0.04, 0.08], [-0.04, 0.08], [-0.035, 0.5]], 0xc4933e)
    c.poly([[-0.112, 0.52], [0.112, 0.58], [0.112, 0.5], [-0.112, 0.44]], 0xc4933e)
    if (fine) for (let i = 0; i < 9; i++) c.rect(-0.014, 0.12 + i * 0.078, 0.028, 0.03, i % 2 ? 0x2f6b58 : 0x8e2630).oval(-0.028, 0.105 + i * 0.078, 0.005, 0.005, 0xf4ecdc, { n: 6 }).oval(0.028, 0.105 + i * 0.078, 0.005, 0.005, 0xf4ecdc, { n: 6 })
    hand(c, -0.1, 0.62, 0.3)
    c.oval(-0.105, 0.67, 0.028, 0.028, 0x3d5f8f).line([[-0.105, 0.7], [-0.105, 0.745]], 0.007, 0xd9a94a).line([[-0.12, 0.727], [-0.09, 0.727]], 0.007, 0xd9a94a)
    hand(c, 0.07, 0.63, -0.1, false, -1)
  } else if (kind === 'virgin' || kind === 'mother') {
    cloth(c, robe, 0x3d5478, down, up)
    cloth(c, [[-0.03, 0.87], [-0.09, 0.82], [-0.14, 0.7], [-0.138, 0.52], [-0.12, 0.34], [-0.075, 0.22], [-0.035, 0.4], [0, 0.46], [0.035, 0.4], [0.075, 0.22], [0.12, 0.34], [0.138, 0.52], [0.14, 0.7], [0.09, 0.82], [0.03, 0.87]], mantle,
      F([[[-0.1, 0.75], [-0.1, 0.5], [-0.075, 0.28]], [[-0.05, 0.78], [-0.06, 0.6], [-0.03, 0.44]], [[0.1, 0.75], [0.1, 0.5], [0.075, 0.28]], [[0.05, 0.78], [0.06, 0.6], [0.03, 0.44]]]), F([[[-0.12, 0.68], [-0.11, 0.45], [-0.085, 0.3]], [[0.12, 0.68], [0.11, 0.45], [0.085, 0.3]]]))
    c.line([[-0.135, 0.52], [-0.12, 0.34], [-0.075, 0.225], [-0.035, 0.4], [0, 0.46], [0.035, 0.4], [0.075, 0.225], [0.12, 0.34], [0.135, 0.52]], 0.007, 'gold', { smooth: 3 })
    for (const k of [-1, 1]) c.at(k * 0.085, 0.77, 1, () => c.poly([[0, 0.013], [0.004, 0.004], [0.013, 0], [0.004, -0.004], [0, -0.013], [-0.004, -0.004], [-0.013, 0], [-0.004, 0.004]], 'gold'))
    if (kind === 'virgin') {
      for (const k of [-1, 1]) {
        cloth(c, [[k * 0.09, 0.72], [k * 0.15, 0.7], [k * 0.172, 0.78], [k * 0.145, 0.8], [k * 0.12, 0.76]], 0x3d5478)
        hand(c, k * 0.16, 0.805, 0, false, k)
      }
    } else {
      c.at(0.052, 0.5, 0.36, () => {
        cloth(c, [[-0.09, 0.8], [-0.15, 0.55], [-0.12, 0.2], [-0.2, 0.05], [0.05, -0.02], [0.18, 0.1], [0.14, 0.5], [0.1, 0.8]], 0xc58f3d, F([[[-0.06, 0.7], [-0.08, 0.4], [-0.1, 0.12]], [[0.04, 0.7], [0.02, 0.4], [0.06, 0.1]]]), F([[[-0.02, 0.7], [-0.03, 0.4], [-0.02, 0.1]]]), 0.02)
        hand(c, -0.14, 0.62, 0.5, true)
        c.at(0, 0.93, 1.25, () => head(c, { hair: 0x7a4a26, cross: true, fine, look: -0.2 }))
      })
      hand(c, -0.045, 0.6, -0.5)
      hand(c, 0.075, 0.5, 1.2, false, -1)
    }
  } else {
    // Tunic with stripes, mantle thrown over the left arm, right hand raised before the chest.
    cloth(c, robe, tunic, down, up)
    c.line([[-0.052, 0.81], [-0.056, 0.5], [-0.066, 0.05]], 0.011, kind === 'angel' ? 0xc4933e : 0x5b2b33, { smooth: 2 })
    cloth(c, [[0.018, 0.84], [0.092, 0.824], [0.13, 0.765], [0.142, 0.62], [0.13, 0.52], [0.142, 0.3], [0.128, 0.13], [0.075, 0.2], [0.03, 0.17], [-0.04, 0.235], [-0.102, 0.3], [-0.122, 0.44], [-0.112, 0.53], [-0.03, 0.575], [0.018, 0.66], [0.012, 0.76]], mantle,
      F([[[0.05, 0.79], [0.06, 0.66], [0.02, 0.56], [-0.08, 0.5]], [[0.09, 0.78], [0.1, 0.62], [0.05, 0.48], [-0.09, 0.42]], [[0.1, 0.55], [0.03, 0.4], [-0.08, 0.34]], [[0.11, 0.46], [0.08, 0.3], [0, 0.25]], [[0.125, 0.5], [0.118, 0.3], [0.11, 0.17]]]),
      F([[[0.07, 0.79], [0.08, 0.64], [0.035, 0.52], [-0.09, 0.46]], [[0.11, 0.72], [0.11, 0.58], [0.05, 0.43], [-0.07, 0.38]], [[0.115, 0.4], [0.07, 0.26], [0.02, 0.21]]]))
    cloth(c, [[-0.092, 0.815], [-0.128, 0.77], [-0.146, 0.64], [-0.118, 0.585], [-0.03, 0.645], [-0.036, 0.68], [-0.098, 0.665], [-0.088, 0.75]], tunic, F([[[-0.11, 0.76], [-0.122, 0.65]], [[-0.1, 0.625], [-0.05, 0.655]]]))
    hand(c, -0.022, 0.682, -0.25, true)
    if (book) gospel(c, 0.082, 0.6, fine)
    else c.line([[0.05, 0.545], [0.088, 0.66]], 0.024, 0xf1e6cb).line([[0.05, 0.545], [0.088, 0.66]], 0.004, 0xb8a681)
    hand(c, 0.066, 0.545, -0.3)
    if (kind === 'angel') c.rect(-0.128, 0.03, 0.007, 0.95, 0xb8863a).oval(-0.1245, 0.98, 0.012, 0.012, 0xe3b65a, { n: 10 })
  }
  c.at(0, 0.912, 1, () => head(c, { hair, beard: ['virgin', 'mother', 'angel'].includes(kind) ? 'none' : beard, age, hood: kind === 'virgin' || kind === 'mother' ? mantle : null, halo, fine, tonsure }))
  if (kind === 'emperor') { c.poly([[-0.036, 0.94], [0.036, 0.94], [0.04, 0.968], [0, 0.99], [-0.04, 0.968]], 0xd6a244); if (fine) for (const x of [-0.02, 0, 0.02]) c.oval(x, 0.957, 0.005, 0.005, x ? 0x8e2630 : 0x2f6b58, { n: 6 }) }
  if (kind === 'angel' && fine) c.line([[-0.034, 0.926], [0, 0.942], [0.034, 0.926]], 0.004, 0xf4ecdc, { smooth: 2 })
  if (name && fine) { const w = name.split(' '); c.text('ΟΑΓΙΟC', -0.17, 0.9, 0.032, ink, { down: true }); c.text(w[0], 0.17, 0.9, 0.032, ink, { down: true }) }
  return c
}
function gospel(c, x, y, fine = true) {
  c.at(x, y, 1, () => {
    c.poly([[-0.036, -0.047], [0.036, -0.047], [0.036, 0.047], [-0.036, 0.047]], 0xa9312a).rect(-0.031, -0.042, 0.062, 0.084, 0xd6a244)
    if (fine) { c.rect(-0.004, -0.03, 0.008, 0.06, 0x8e2630).rect(-0.018, 0.004, 0.036, 0.008, 0x8e2630); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.oval(a * 0.022, b * 0.032, 0.006, 0.006, 0x2f6b58, { n: 7 }) }
  }, 0.12)
}
/** Christ as ruler of all, half figure in a roundel of radius 1 (scale with Painter.at). */
export function pantokrator(c, { field = 'gold', fine = true } = {}) {
  c.oval(0, 0, 1, 1, 0x7a2f28, { n: 72 }).oval(0, 0, 0.965, 0.965, 0xf0e4c4, { n: 72 }).oval(0, 0, 0.935, 0.935, 0x35557f, { n: 72 }).oval(0, 0, 0.9, 0.9, 0xb9cbd8, { n: 72 }).oval(0, 0, 0.87, 0.87, field, { n: 72 })
  const clip = (l) => l.map(([x, y, s]) => { const r = hypot(x, y); return r > 0.865 ? [(x * 0.865) / r, (y * 0.865) / r, s] : [x, y, s] })
  const rim = []
  for (let i = 0; i <= 22; i++) { const a = PI + 0.12 + (i / 22) * (PI - 0.24); rim.push([0.865 * cos(a), 0.865 * sin(a), 1]) }
  c.poly([...rim, [0.62, -0.05], [0.42, 0.08, 1], [0.16, 0.17, 1], [-0.16, 0.17, 1], [-0.42, 0.08, 1], [-0.62, -0.05]], 0x6b2c3c, { smooth: 2 })
  for (const x of [-0.3, 0.27]) c.line([[x, 0.1], [x * 1.1, -0.3], [x * 1.05, -0.78]], 0.055, 0xd6a244, { smooth: 3 })
  const right = []
  for (let i = 0; i <= 14; i++) { const a = -PI / 2 + 0.1 + (i / 14) * (PI / 2 - 0.2); right.push([0.866 * cos(a), 0.866 * sin(a), 1]) }
  c.poly([...right, [0.6, -0.02], [0.4, 0.1, 1], [0.2, 0.165, 1], [0.22, -0.1], [0.1, -0.42], [0.02, -0.7]], 0x35557f, { smooth: 2 })
  if (fine) for (const [k, l] of [[0.6, [[0.32, 0.06], [0.36, -0.25], [0.22, -0.7]]], [0.6, [[0.47, 0.02], [0.56, -0.25], [0.48, -0.62]]], [1.6, [[0.39, 0.05], [0.46, -0.25], [0.34, -0.7]]], [1.6, [[0.55, 0], [0.66, -0.2], [0.62, -0.5]]]]) c.line(l, 0.022, k < 1 ? 0x1e3552 : 0x8fb0cd, { smooth: 4, taper: 0.8 })
  c.poly(clip([[-0.42, 0.08], [-0.66, -0.12], [-0.8, -0.3], [-0.62, -0.58], [-0.34, -0.42], [-0.18, -0.34], [-0.2, -0.24], [-0.42, -0.3], [-0.5, -0.24], [-0.36, -0.02]]), 0x5a2534, { smooth: 3 })
  if (fine) c.line([[-0.55, -0.1], [-0.64, -0.3], [-0.55, -0.46]], 0.02, 0x3d1722, { smooth: 4, taper: 0.8 }).line([[-0.22, -0.23], [-0.2, -0.35]], 0.03, 0xd6a244)
  c.at(-0.17, -0.2, 6.2, () => hand(c, 0, 0, 0.12, true))
  c.at(0.38, -0.36, 6.6, () => gospel(c, 0, 0, fine))
  c.at(0.36, -0.66, 5.6, () => hand(c, 0, 0, -0.3))
  c.at(0, 0.42, 5.1, () => {
    c.poly([[0, 0.054], [0.03, 0.045], [0.041, 0.016], [0.042, -0.02], [0.05, -0.052], [0.03, -0.062], [-0.034, -0.062], [-0.052, -0.05], [-0.042, -0.02], [-0.041, 0.016], [-0.03, 0.045]], 0x4a2d1a, { smooth: 4 })
    head(c, { hair: 0x4a2d1a, beard: 'round', cross: true, halo: 'gold', look: 0.6, fine })
    c.poly([[-0.03, 0.02], [-0.036, -0.02], [-0.046, -0.05], [-0.034, -0.054], [-0.028, -0.024], [-0.0245, 0.004]], 0x4a2d1a, { smooth: 3 }).poly([[0.03, 0.02], [0.036, -0.02], [0.044, -0.05], [0.032, -0.054], [0.028, -0.024], [0.0245, 0.004]], 0x4a2d1a, { smooth: 3 })
  })
  if (fine) c.text('ΙC', -0.63, 0.36, 0.15, 0x7a2f28).text('ΧC', 0.63, 0.36, 0.15, 0x7a2f28)
  return c
}
/** Head and shoulders in a roundel of radius 1. */
export function medallion(c, o = {}) {
  const { field = 0x3d5f8f, rim = 0xa9312a } = o
  c.oval(0, 0, 1, 1, rim, { n: 32 }).oval(0, 0, 0.9, 0.9, 0xf0e4c4, { n: 32 }).oval(0, 0, 0.84, 0.84, field, { n: 32 })
  const low = [], t = o.mantle ?? 0xb98f5a
  for (let i = 0; i <= 14; i++) { const a = PI + 0.42 + (i / 14) * (PI - 0.84); low.push([0.835 * cos(a), 0.835 * sin(a)]) }
  c.poly([...low, [0.52, -0.2], [0.18, -0.06], [-0.18, -0.06], [-0.52, -0.2]], o.tunic ?? 0xc9c2b0)
  c.poly([...low.slice(6), [0.52, -0.2], [0.12, -0.06], [0.2, -0.45]], t).line([[0.4, -0.2], [0.42, -0.5], [0.3, -0.75]], 0.03, shade(t, 0.6), { smooth: 3, taper: 0.7 })
  return c.at(0, 0.26, 6.6, () => head(c, { ...o, halo: 'gold' }))
}
/** Six-winged seraph, about 1 across. */
export function seraph(c, { fine = true } = {}) {
  const wing = (a, L, w, col, k = 1) => c.at(0, 0, 1, () => {
    c.poly([[0, 0], [w * 0.7, L * 0.3], [w, L * 0.62], [w * 0.55, L * 0.95], [w * 0.1, L], [-w * 0.35, L * 0.7], [-w * 0.3, L * 0.3]], col, { smooth: 4 })
    if (fine) for (let i = 0; i < 5; i++) { const t = -0.2 + i * 0.24; c.line([[t * w * 0.3, L * 0.22], [t * w * 0.8, L * 0.55], [t * w * 0.72 + w * 0.1, L * 0.92]], 0.011, i % 2 ? shade(col, 0.6) : blend(col, 0xf5e2b0, 0.6), { smooth: 3, taper: 0.6 }) }
  }, a, k)
  for (const k of [-1, 1]) wing(k * -1.5, 0.56, 0.17, 0x7f5a3a, k)
  for (const k of [-1, 1]) wing(k * -0.42, 0.6, 0.16, 0x4c6d7c, k)
  for (const k of [-1, 1]) wing(PI + k * 0.34, 0.62, 0.17, 0x9b6a40, -k)
  c.at(0, 0.02, 2.4, () => head(c, { hair: 0x7a4a26, halo: null, fine }))
}
/** Cross with drop-ended arms on three steps, height 1. outline: null or a colour. */
export function steppedCross(c, { fill = 'gold', outline = 0x1d1916, w = 0.014, steps = true } = {}) {
  const arm = (L, a) => { const o = [[-0.028, 0.02], [-0.052, L], [0.052, L], [0.028, 0.02]].map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a) + 0.62]); return o }
  const A = [arm(0.36, 0), arm(0.3, -PI / 2), arm(0.47, PI), arm(0.3, PI / 2)]
  const k = 0.028, ring = [[-k, 0.62 + k], A[0][1], A[0][2], [k, 0.62 + k], A[1][1], A[1][2], [k, 0.62 - k], A[2][1], A[2][2], [-k, 0.62 - k], A[3][1], A[3][2]]
  c.poly(ring, fill)
  if (outline !== null) {
    c.line(ring, w, outline, { closed: true })
    for (const [L, a] of [[0.36, 0], [0.3, -PI / 2], [0.47, PI], [0.3, PI / 2]]) for (const s of [-1, 1]) { const x = s * 0.052, y = L + 0.012; c.oval(x * cos(a) - y * sin(a), x * sin(a) + y * cos(a) + 0.62, 0.014, 0.014, outline, { n: 10 }) }
    if (steps) for (let i = 0; i < 3; i++) { const h = 0.045, W = 0.12 + (2 - i) * 0.09; c.line([[-W, i * h], [-W, i * h + h], [W, i * h + h], [W, i * h]], w, outline) }
  }
  return c
}
/** Jewelled gold cross, height 1, foot at the origin. */
export function jewelCross(c, { fine = true } = {}) {
  steppedCross(c, { fill: 0x8e2630, outline: null })
  c.at(0, 0.06, 0.9, () => steppedCross(c, { fill: 0xe0ae52, outline: null }))
  if (fine) for (const [dx, dy, n] of [[0, 1, 3], [1, 0, 3], [-1, 0, 3], [0, -1, 5]]) for (let i = 0; i < n; i++) { const t = 0.08 + i * 0.085; c.oval(dx * t, 0.62 + dy * t, 0.014, 0.014, [0x2f6b58, 0x35557f, 0x8e2630][i % 3], { n: 8 }) }
  return c.oval(0, 0.62, 0.032, 0.032, 0x35557f, { n: 12 })
}
/** Ornament strip from x = 0 to L, height h, starting at y. styles: rosette, scroll, wave, rainbow, jewels. */
export function border(c, L, y, h, style = 'rosette', { a = 0x35557f, b = 0xf0e4c4, d = 0xa9312a } = {}) {
  c.rect(0, y, L, h, b).rect(0, y + h * 0.09, L, h * 0.82, d)
  const n = max(1, Math.round(L / (h * 0.95))), w = L / n
  if (style === 'rainbow') { [a, 0x4c7f6e, b, 0xd6a244].forEach((q, i) => c.rect(0, y + h * (0.12 + i * 0.19), L, h * 0.17, q)); return c }
  c.rect(0, y + h * 0.15, L, h * 0.7, a)
  const z = c.z
  for (let i = 0; i < n; i++) {
    c.z = z
    const x = (i + 0.5) * w, m = y + h / 2
    if (style === 'rosette') { for (let k = 0; k < 4; k++) c.oval(x + cos((k * PI) / 2) * h * 0.15, m + sin((k * PI) / 2) * h * 0.15, h * 0.13, h * 0.09, 0xe7c67a, { n: 8, a: (k * PI) / 2 }); c.oval(x, m, h * 0.07, h * 0.07, d, { n: 7 }) }
    else if (style === 'jewels') i % 2 ? c.oval(x, m, h * 0.2, h * 0.24, 0x4c7f6e, { n: 10 }) : c.poly([[x - w * 0.3, m], [x, m + h * 0.28], [x + w * 0.3, m], [x, m - h * 0.28]], 0xd6a244)
    else { // vine: a stem in long waves, in every bend a curled leaf and a berry
      const s = i % 2 ? 1 : -1, wave = []
      for (let k = 0; k <= 6; k++) wave.push([x - w / 2 + (k * w) / 6, m + s * h * 0.2 * sin((k * PI) / 6)])
      c.line(wave, h * 0.07, 0xe7c67a)
      c.poly([[x - w * 0.16, m + s * h * 0.17], [x - w * 0.26, m - s * h * 0.02], [x - w * 0.08, m - s * h * 0.2], [x + w * 0.16, m - s * h * 0.17], [x + w * 0.04, m - s * h * 0.05]], 0x4c7f6e, { smooth: 2 })
      c.oval(x + w * 0.2, m - s * h * 0.02, h * 0.055, h * 0.055, d, { n: 6 })
    }
  }
  return c
}
/** Registers a flat painted panel as a prototype: draw(painter, fine) in metres, origin where you like. */
export function picture(m, name, draw, { mat = M.mosaic, far = 30, tone = 1, step = 0.0011 } = {}) {
  const make = (fine) => (g) => draw(new Painter(g, { mat, gold: mat === M.fresco ? M.fresco : M.goldmosaic, tone, step, lift: 0.004 }), fine)
  return m.proto(name, [{ far, build: make(true) }, { build: make(false) }], { shadow: false, interior: true })
}
