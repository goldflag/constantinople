// Drawings for the carver: a relief is a picture in the plane, in metres or any other unit. Per point it stores M, the distance to the
// nearest edge of what stands (negative over the ground), and H, the height of the carving there (0..1). See solid.mjs for its use.
import { PI, abs, clamp, cos, hypot, lerp, max, min, sin, smooth, sqrt } from '../../kit/geom.js'

/** Smooth curve through control points (Bezier of any degree), n pieces. */
export const bez = (p, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, q = p.map((v) => [...v])
  for (let k = q.length - 1; k > 0; k--) for (let j = 0; j < k; j++) q[j] = q[j].map((c, m) => lerp(c, q[j + 1][m], t))
  return q[0]
})
/** Sections of a stroke: q runs from 0 on the middle line to 1 on the edge. */
const section = {
  round: (q) => sqrt(max(0, 1 - q * q)),
  ridge: (q) => 1 - q, // roof with a sharp back
  soft: (q) => 1 - q * q,
  flat: (q) => min(1, (1 - q) * 4),
  spoon: (q) => 0.62 + 0.38 * q * q, // hollow finger with raised rims
}
export class Relief {
  constructor(x0, y0, x1, y1, cell) {
    this.x0 = x0, this.y0 = y0, this.cell = cell
    this.w = Math.ceil((x1 - x0) / cell) + 1, this.h = Math.ceil((y1 - y0) / cell) + 1
    this.M = new Float32Array(this.w * this.h).fill(-1), this.H = new Float32Array(this.w * this.h)
  }
  /** fn(x, y, i) for all points within r of the box. */
  each(ax, ay, bx, by, r, fn) {
    const { x0, y0, cell, w, h } = this
    const i0 = max(0, Math.floor((min(ax, bx) - r - x0) / cell)), i1 = min(w - 1, Math.ceil((max(ax, bx) + r - x0) / cell))
    const j0 = max(0, Math.floor((min(ay, by) - r - y0) / cell)), j1 = min(h - 1, Math.ceil((max(ay, by) + r - y0) / cell))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(x0 + i * cell, y0 + j * cell, j * w + i)
  }
  /**
   * Curved stroke through points. w: half width, a number or a list spread over the length. sec: section (above), amp and base: height of
   * the middle line above that of the edge. cut > 0 separates it from what lies under it by a groove of that width.
   */
  stroke(points, w, { sec = 'soft', amp = 0.5, base = 0.5, cut = 0, mirror = false } = {}) {
    if (mirror) this.stroke(points.map(([x, y]) => [-x, y]), w, { sec, amp, base, cut })
    const n = points.length, len = [0], S = section[sec]
    for (let i = 1; i < n; i++) len.push(len[i - 1] + hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
    const L = len[n - 1] || 1, W = Array.isArray(w) ? w : [w], wide = max(...W)
    const width = (t) => { const k = clamp(t, 0, 1) * (W.length - 1), i = min(W.length - 2, Math.floor(k)); return W.length < 2 ? W[0] : lerp(W[i], W[i + 1], k - i) }
    // Nearest piece first: distance and place along the stroke for every point near it.
    const D = new Map()
    for (let i = 0; i + 1 < n; i++) {
      const [ax, ay] = points[i], [bx, by] = points[i + 1], ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy || 1e-12
      this.each(ax, ay, bx, by, wide + 0.06 + cut, (x, y, k) => {
        const t = clamp(((x - ax) * ux + (y - ay) * uy) / l2, 0, 1), d = hypot(x - ax - ux * t, y - ay - uy * t), s = (len[i] + t * sqrt(l2)) / L, hw = width(s), m = hw - d, o = D.get(k)
        if (!o || m > o[0]) D.set(k, [m, hw])
      })
    }
    for (const [k, [m, hw]] of D) {
      if (cut && m > -cut && m <= 0) this.H[k] *= lerp(0.25, 1, -m / cut)
      if (m > 0) { const z = base + amp * S(1 - m / hw); this.H[k] = cut ? z : max(this.H[k], z) }
      this.M[k] = max(this.M[k], m)
    }
    return this
  }
  ball(x, y, rx, ry = rx, o = {}) {
    const { base = 0.4, amp = 0.6, cut = 0 } = o, r = min(rx, ry)
    this.each(x, y, x, y, max(rx, ry) + 0.06 + cut, (a, b, k) => {
      const q = hypot((a - x) / rx, (b - y) / ry), m = (1 - q) * r
      if (cut && m > -cut && m <= 0) this.H[k] *= lerp(0.25, 1, -m / cut)
      if (m > 0) { const z = base + amp * sqrt(max(0, 1 - q * q)); this.H[k] = cut ? z : max(this.H[k], z) }
      this.M[k] = max(this.M[k], m)
    })
    return o.mirror && x ? this.ball(-x, y, rx, ry, { ...o, mirror: false }) : this
  }
  ring(x, y, r, w, o = {}) { return this.stroke(Array.from({ length: 41 }, (_, i) => [x + r * cos((i / 40) * 2 * PI), y + r * sin((i / 40) * 2 * PI)]), w, o) }
  /** Everything inside a polygon stands at height z, edges rounded over `soft`. */
  field(poly, z = 0.5, soft = 0.03) {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1])
    this.each(min(...xs), min(...ys), max(...xs), max(...ys), 0.06, (x, y, k) => {
      let d = 1e9, inside = false
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [ax, ay] = poly[j], [bx, by] = poly[i], ux = bx - ax, uy = by - ay, t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1e-12), 0, 1)
        d = min(d, hypot(x - ax - ux * t, y - ay - uy * t))
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
      }
      const m = inside ? d : -d
      this.M[k] = max(this.M[k], m)
      if (m > 0) this.H[k] = max(this.H[k], z * smooth(-soft, soft, m))
    })
    return this
  }
  /** Drill hole or slit right through: a tapered stroke taken away. */
  drill(points, w, { mirror = false } = {}) {
    if (mirror) this.drill(points.map(([x, y]) => [-x, y]), w)
    const r = new Relief(this.x0, this.y0, this.x0 + (this.w - 1) * this.cell, this.y0 + (this.h - 1) * this.cell, this.cell)
    r.stroke(points.length > 1 ? points : [points[0], [points[0][0], points[0][1] + 1e-4]], w)
    for (let k = 0; k < this.M.length; k++) if (r.M[k] > -1) this.M[k] = min(this.M[k], -r.M[k])
    return this
  }
  /** Sharp furrow in what stands. */
  groove(points, w, depth = 0.4, { mirror = false } = {}) {
    if (mirror) this.groove(points.map(([x, y]) => [-x, y]), w, depth)
    const W = Array.isArray(w) ? w : [w], n = points.length
    const D = new Map()
    for (let i = 0; i + 1 < n; i++) {
      const [ax, ay] = points[i], [bx, by] = points[i + 1], ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy || 1e-12
      this.each(ax, ay, bx, by, max(...W), (x, y, k) => {
        const t = clamp(((x - ax) * ux + (y - ay) * uy) / l2, 0, 1), s = ((i + t) / (n - 1)) * (W.length - 1), j = min(W.length - 2, Math.floor(s)), hw = W.length < 2 ? W[0] : lerp(W[j], W[j + 1], s - j)
        const m = 1 - hypot(x - ax - ux * t, y - ay - uy * t) / hw
        if (m > 0) D.set(k, max(D.get(k) ?? 0, m))
      })
    }
    for (const [k, m] of D) this.H[k] -= depth * m
    return this
  }
  /** Swell the height by fn(x, y). */
  shade(fn) {
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const k = j * this.w + i; this.H[k] = fn(this.x0 + i * this.cell, this.y0 + j * this.cell, this.H[k], this.M[k]) }
    return this
  }
  /** Sample: writes M and H at x, y into out. */
  at(x, y, out) {
    const { w, h, M, H } = this, a = (x - this.x0) / this.cell, b = (y - this.y0) / this.cell
    if (!(a >= 0 && b >= 0 && a < w - 1 && b < h - 1)) return (out[0] = -1), (out[1] = 0), out
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w + i, p = (1 - u) * (1 - v), q = u * (1 - v), r = (1 - u) * v, s = u * v
    out[0] = M[k] * p + M[k + 1] * q + M[k + w] * r + M[k + w + 1] * s
    out[1] = H[k] * p + H[k + 1] * q + H[k + w] * r + H[k + w + 1] * s
    return out
  }
  /** Grey picture for checking (rows from the top). */
  picture() {
    const b = Buffer.alloc(this.w * this.h)
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const k = j * this.w + i; b[(this.h - 1 - j) * this.w + i] = this.M[k] > 0 ? clamp(60 + this.H[k] * 180, 0, 255) : 0 }
    return b
  }
}

/**
 * One lobe of acanthus: a broad leaf of pointed teeth that fan out from (x, y) towards angle a (0 = up, growing to +x). len: length of the middle
 * tooth, notch: how far the cuts between the teeth reach (share of the length), web: height of the blade under the ridges of the teeth.
 */
export function lobe(R, x, y, a, len, { teeth = 4, spread = 1.5, w = len * 0.17, bend = 0.35, sec = 'ridge', amp = 0.45, base = 0.45, back = 0.12, lean = 0, mirror = true, root = 0.35, cut = 0, notch = 0.6, web = 0.36 } = {}) {
  const tip = (t, k = 1) => { const b = a + spread * t + lean, l = len * k * (1 - 0.42 * abs(t * 2) ** 1.7 + (t < 0 ? 0.06 : -0.04)), s = bend * len * k * 0.3 * Math.sign(t || 1) * -abs(t); return [x + l * sin(b) + s * cos(b), y + l * cos(b) - s * sin(b)] }
  const poly = [[x - w * 0.8 * cos(a) - back * len * sin(a), y + w * 0.8 * sin(a) - back * len * cos(a)]]
  for (let i = 0; i < teeth; i++) {
    const t = teeth > 1 ? i / (teeth - 1) - 0.5 : 0
    poly.push(tip(t, 0.93))
    if (i + 1 < teeth) poly.push(tip(t + 0.5 / (teeth - 1), notch))
  }
  poly.push([x + w * 0.8 * cos(a) - back * len * sin(a), y - w * 0.8 * sin(a) - back * len * cos(a)])
  for (const s of mirror ? [1, -1] : [1]) R.field(poly.map(([u, v]) => [u * s, v]), web, w * 0.3)
  for (let i = 0; i < teeth; i++) {
    const t = teeth > 1 ? i / (teeth - 1) - 0.5 : 0
    const o = [x - back * len * sin(a), y - back * len * cos(a)], m = [x + 0.42 * len * sin(a + spread * t * 0.45), y + 0.42 * len * cos(a + spread * t * 0.45)]
    R.stroke(bez([o, m, tip(t)], 10), [w * root, w * 0.7, w * 0.85, w * 0.6, 0.004], { sec, amp, base, mirror, cut })
  }
  return R
}
