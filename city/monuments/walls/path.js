// Polylines in plan, [x, z] in metres. "Out" is the left-hand side when walking along the line,
// so a wall drawn with the enemy on its left has its battlements on the outside.
import { abs, ceil, clamp, floor, hypot, lerp, max, min, smooth } from '../../kit/geom.js'

export const dist = (a, b) => hypot(b[0] - a[0], b[1] - a[1])
export const lengths = (line) => {
  const s = [0]
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + dist(line[i - 1], line[i]))
  return s
}
/** Point and direction at arc length s. */
export function along(line, S, s) {
  let i = 1, j = line.length - 1
  while (i < j) {
    const k = (i + j) >> 1
    if (S[k] < s) i = k + 1
    else j = k
  }
  const a = line[i - 1], b = line[i], l = S[i] - S[i - 1] || 1e-9, t = (s - S[i - 1]) / l
  return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
}
/** Nearest place on a polyline: { s, d, r } with d > 0 on the out side. */
export function project(line, S, p) {
  let best = null
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = S[i] - S[i - 1] || 1e-9
    const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l
    const k = clamp((p[0] - a[0]) * tx + (p[1] - a[1]) * tz, 0, l)
    const qx = p[0] - a[0] - tx * k, qz = p[1] - a[1] - tz * k, d = hypot(qx, qz)
    if (!best || d < best.r) best = { r: d, s: S[i - 1] + k, d: (qx * tz - qz * tx >= 0 ? 1 : -1) * d }
  }
  return best
}
export function resample(line, step) {
  const S = lengths(line), L = S[S.length - 1], n = max(1, ceil(L / step - 1e-6)), out = []
  for (let i = 0; i <= n; i++) out.push(along(line, S, (L * i) / n).p)
  return out
}
/** Moving average of a sampled function with held ends. */
export function blur(v, r, passes = 2) {
  let a = v.slice()
  const n = a.length
  if (r < 1) return a
  for (let k = 0; k < passes; k++) {
    const b = new Array(n)
    for (let i = 0; i < n; i++) {
      let s = 0
      for (let j = -r; j <= r; j++) s += a[clamp(i + j, 0, n - 1)]
      b[i] = s / (2 * r + 1)
    }
    a = b
  }
  return a
}
/** Piecewise-linear lookup of values sampled every h metres. */
export const sampled = (v, h) => (s) => {
  const t = clamp(s / h, 0, v.length - 1.0001), i = floor(t)
  return lerp(v[i], v[i + 1] ?? v[i], t - i)
}
const hash = (i, j, k) => {
  let t = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0
  t = Math.imul(t ^ (t >>> 13), 1274126177)
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296
}
/** Smooth value noise, 0..1. */
export function noise2(x, y, seed = 0) {
  const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return lerp(lerp(hash(i, j, seed), hash(i + 1, j, seed), a), lerp(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), a), b)
}
export const inside = (x, z, poly) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [p, q] = poly[j]
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c
  }
  return c
}
/**
 * A wall line prepared for building: stations every few metres with outward normals and height curves.
 * straight: [{ s, r }] stretches forced straight (gates). Normals are blurred over `soft` metres so that
 * terraces far in front of the wall never fold over themselves.
 */
export class Run {
  constructor(line, { step = 5.5, soft = 0, straight = [], reverse = false } = {}) {
    let l = reverse ? [...line].reverse() : line
    l = l.filter((p, i) => !i || dist(p, l[i - 1]) > 0.05)
    const S0 = lengths(l), L0 = S0[S0.length - 1]
    const zones = straight.map(({ s, r }) => [max(0, s - r), min(L0, s + r)])
    const inZone = (s) => zones.some(([a, b]) => s > a + 1e-3 && s < b - 1e-3)
    const marks = [...S0.filter((s) => !inZone(s)), ...zones.flat().filter((s) => !inZone(s))].sort((a, b) => a - b)
    const keep = []
    // Stretches with a given yaw turn about their middle; the line eases back to its course on both sides.
    const turned = straight.filter((q) => q.yaw !== undefined).map(({ s, r, yaw, ease = 80, shift = 0 }) => {
      const q0 = along(l, S0, s).p, dir = [-Math.cos(yaw), Math.sin(yaw)], p = [q0[0] + Math.sin(yaw) * shift, q0[1] + Math.cos(yaw) * shift]
      const off = (e) => { const q = along(l, S0, s + e * r).p; return [p[0] + dir[0] * e * r - q[0], p[1] + dir[1] * e * r - q[1]] }
      return { s, r, ease, a: off(-1), b: off(1) }
    })
    const at0 = (s) => {
      const p = [...along(l, S0, s).p]
      for (const t of turned) {
        const e = s < t.s ? t.a : t.b, k = 1 - smooth(0, t.ease, abs(s - t.s) - t.r)
        p[0] += e[0] * k
        p[1] += e[1] * k
      }
      return p
    }
    if (turned.length) for (const t of turned) for (let d = 10; d < t.ease; d += 10) for (const s of [t.s - t.r - d, t.s + t.r + d]) if (s > 0 && s < L0 && !inZone(s)) marks.push(s)
    marks.sort((a, b) => a - b)
    marks.forEach((s, i) => {
      if (!i || s - marks[i - 1] > 0.05) keep.push(at0(s))
    })
    this.line = keep
    this.S = lengths(keep)
    this.length = this.S[this.S.length - 1]
    this.n = max(1, ceil(this.length / step))
    this.step = this.length / this.n
    const at = Array.from({ length: this.n + 1 }, (_, i) => along(keep, this.S, i * this.step))
    const r = Math.round(soft / this.step)
    const nx = blur(at.map((a) => a.t[1]), r), nz = blur(at.map((a) => -a.t[0]), r)
    this.nx = nx.map((v, i) => v / (hypot(v, nz[i]) || 1))
    this.nz = nz.map((v, i) => v / (hypot(nx[i], v) || 1))
    this.curves = {}
  }
  /** Named curve: fn(s, point, normal) sampled at the stations and blurred over r metres; then run[name](s). */
  curve(name, fn, r = 0, passes = 2) {
    const v = Array.from({ length: this.n + 1 }, (_, i) => fn(i * this.step, this.point(i * this.step), this.normal(i * this.step), i))
    return this.set(name, blur(v, Math.round(r / this.step), passes))
  }
  set(name, values) {
    this.curves[name] = values
    this[name] = sampled(values, this.step)
    return this
  }
  point(s, d = 0) {
    const { p } = along(this.line, this.S, s)
    if (!d) return p
    const [a, b] = this.normal(s)
    return [p[0] + a * d, p[1] + b * d]
  }
  normal(s) {
    const t = clamp(s / this.step, 0, this.n - 1e-4), i = floor(t), f = t - i
    const a = lerp(this.nx[i], this.nx[i + 1], f), b = lerp(this.nz[i], this.nz[i + 1], f), l = hypot(a, b) || 1
    return [a / l, b / l]
  }
  /** Yaw that turns local +Z to the outward normal; local +X then points back along the line. */
  yaw(s) {
    const [a, b] = this.normal(s)
    return Math.atan2(a, b)
  }
  project(p) {
    return project(this.line, this.S, p)
  }
}
/** Cuts [0, L] into pieces of about `size` metres that avoid the gaps [[a, b]…]. */
export function pieces(L, size, gaps = []) {
  const g = gaps.map(([a, b]) => [max(0, a), min(L, b)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])
  const out = []
  let at = 0
  const fill = (a, b) => {
    if (b - a < 0.05) return
    const n = max(1, Math.round((b - a) / size))
    for (let i = 0; i < n; i++) out.push([lerp(a, b, i / n), lerp(a, b, (i + 1) / n)])
  }
  for (const [a, b] of g) {
    fill(at, a)
    at = max(at, b)
  }
  fill(at, L)
  return out
}
export const free = (s, gaps, margin = 0) => !gaps.some(([a, b]) => s > a - margin && s < b + margin)
