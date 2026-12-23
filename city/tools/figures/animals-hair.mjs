// Long hair, horns and other things that are added to a body as free geometry; the lay of short hair; small helpers for coats.
import { PI, TAU, abs, min, max, sin, cos, hypot, sqrt, clamp, mix, smooth, noise, fbm, rng, resample } from './animals-core.mjs'
import { hex, mix3, scale3 } from './animals-paint.mjs'
import { F } from '../../kit/figures/materials.js'

/** Where the short hair of a quadruped points: back along the trunk, down the legs, from the nose to the poll. haunch, shoulder: f where it turns down. */
export const lay = (Q, { haunch = -0.1, shoulder = 0.3, face = [0.15, -0.6, 0.8], size = 1 } = {}) => (x, f, y, label) => {
  const b = label.replace(/[+-]$/, '')
  if (b === 'ear') return [0.3, -0.12, 1]
  if (b === 'mane') return [0.02, -0.25, 1]
  if (b === 'tail') return [0.02, -0.12, -1]
  const R = Q.regions(x, f, y), l = R.fore + R.hind, t = R.trunk
  return [face[0] * R.head + 0.05 * R.neck + 0.1 * t, face[1] * R.head - 0.65 * R.neck - 0.25 * l - t, face[2] * R.head - 0.75 * R.neck - l - t * (0.3 + 0.8 * smooth(haunch, haunch - 0.35 * size, f) + 0.3 * smooth(shoulder, shoulder + 0.2 * size, f))]
}
/** Curve through points [f, y, x] → t ↦ point. */
export const curve = (pts, n = 24) => { const r = resample(pts.map((p) => [p[0], p[1], p[2] ?? 0]), n); return (t) => { const q = clamp(t) * (n - 1), i = min(Math.floor(q), n - 2), u = q - i; return r[i].map((v, k) => mix(v, r[i + 1][k], u)) } }
/** x of the skin beside a point of the side view, at least x0. */
export function beside(field, f, y, x0 = 0, reach = 0.4) { if (field(x0, f, y) > 0) return x0; let lo = x0, hi = reach; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; field(m, f, y) < 0 ? (lo = m) : (hi = m) } return lo }

/** Upright mane: three rows of short hair along the crest. */
export function brush(g, crest, up, len, { tint, slot = 'coat', nu = 16, tiles = 5, lean = 0.18, half = 0.01, bones, rowsN = 3 }) {
  g.use(F.lock, tint, slot).on(bones)
  for (let k = 0; k < rowsN; k++) {
    const s = rowsN === 1 ? 0 : k - 1
    g.fringe(nu, 1, (t) => { const p = crest(t); return [p[0], p[1], s * half] }, (t, v) => { const u = up(t), l = len(t) * (1 + 0.14 * noise(t * 23, k * 3.1, 1)) * v; return [u[0] * l - 0.1 * l, u[1] * l, s * (lean * l + 0.002) - s * half * 0.55 * v] }, { tiles, shift: k * 0.37, normal: () => [0.15, 0.55, s || 0.3].map((q, i, a) => q / hypot(...a)), v0: 0.35 })
  }
}
/** Tail hair: rings of hair round the dock, one below the other. rings: [[t along, length, radius at the tip], …] */
export function plumeTail(g, line, radius, rings, { tint, slot = 'coat', seg = 7, nv = 4, tiles = 2, bones, sway = 0.02 }) {
  g.use(F.lock, tint, slot).on(bones)
  rings.forEach(([t0, len, end], k) => {
    const p0 = line(t0), r0 = radius(t0)
    g.fringe(seg, nv, () => p0, (t, v) => { const a = t * TAU + k, y0 = -len * v, q = line(min(1, t0 + 0.0001)); const r = mix(r0, end, sin(min(v * 1.35, 1) * PI * 0.5)) * (v > 0.75 ? mix(1, 0.55, (v - 0.75) * 4) : 1); const c = follow(line, t0, len * v); return [c[0] - p0[0] + cos(a) * r, c[1] - p0[1], sin(a) * r + sway * v * v * sin(k * 2.1)] },
      { tiles, shift: k * 0.29, normal: (p, t) => { const a = t * TAU + k; return [cos(a) * 0.95, 0.3, sin(a) * 0.95] } })
  })
}
/** Point `d` metres below line(t0): along the line while it lasts, then straight down. */
export function follow(line, t0, d) { let p = line(t0), t = t0; while (d > 0 && t < 1) { const q = line(min(1, t + 0.02)), l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1e-6; if (l >= d) return [0, 1, 2].map((k) => mix(p[k], q[k], d / l)); d -= l; p = q; t += 0.02 } return [p[0], p[1] - max(0, d), p[2]] }

/** Horn: tube along points with rings and a dark tip. */
export function horn(g, pts, r, { tint = [214, 200, 172], tip = [58, 48, 42], seg = 9, n = 14, both = true, flat = 1, bones = 'head', rings = 0 }) {
  const c = curve(pts, 40)
  for (const s of both ? [1, -1] : [1]) {
    g.use(F.horn, tint).on(bones)
    g.tube(Array.from({ length: n }, (_, i) => { const p = c(i / (n - 1)); return [p[0], p[1], p[2] * s] }), (t) => r * (1 - 0.92 * t ** 1.4) * (1 + rings * sin(t * 60)), { seg, size: 1, flat, up: [1, 0, 0], tint: (t) => { const k = smooth(0.45, 0.95, t); return tint.map((q, i) => Math.round(mix(q, tip[i], k))) } })
  }
}
/** A flap of hair hanging from the underside or edge of a body. */
export function skirt(g, line, len, { tint, slot = 'coat', nu = 10, nv = 2, tiles = 3, bones, out = () => [0, 0, 0], normal, shift = 0 }) {
  g.use(F.lock, tint, slot).on(bones)
  g.fringe(nu, nv, line, (t, v) => { const l = len(t) * v, o = out(t, v); return [o[0], o[1] - l, o[2]] }, { tiles, shift, normal })
}
/** Hoof colour with growth rings; returns the mixed colour record. top: height of the coronet. */
export function hoofed(q, x, f, y, top, base, light) {
  if (y > top + 0.005) return q
  const k = smooth(top + 0.004, top - 0.003, y), c = scale3(mix3(base, light, 0.4 + 0.5 * noise(f * 60, y * 9, x * 60)), 1 + 0.08 * sin(y * 700))
  return { ...q, c: mix3(q.c, c, k), amp: q.amp * (1 - k), rough: mix(q.rough, 0.55, k), hair: mix(q.hair, 0.3, k), h: q.h - 0.0015 * k + 0.0002 * k * sin(y * 700) }
}
/** Ribs under a thin coat, as relief in metres: they lean back towards the belly. a, b: first and last f; low, high: where they fade out; step: from rib to rib. */
export const ribs = (f, y, { a, b, low, high, step = 0.058, deep = 0.0007 }) => deep * (sin(((f + (y - low) * 0.32) / step) * TAU) + 0.4 * noise(f * 14, y * 6, 3)) * smooth(a, a + 0.12, f) * smooth(b, b - 0.12, f) * smooth(low, low + 0.12, y) * smooth(high, high - 0.12, y)
export const tones = (x, f, y, k = 1) => [fbm(x * 5 * k, f * 5 * k, y * 5 * k, 3), fbm(x * 21 * k + 7, f * 21 * k, y * 21 * k, 2), noise(x * 90 * k, f * 60 * k, y * 90 * k)]
/** Multiplies the lengths of a spec: rows (first six numbers), joints, ends, feet, head and ear. */
export function scaled(o, k) {
  const pt = (p) => p.map((v) => v * k), row = (r) => r.map((v, i) => (i < 6 && v !== undefined ? v * k : v)), map = (q, fn) => Object.fromEntries(Object.entries(q).map(([a, b]) => [a, fn(b)]))
  return { ...o, size: (o.size ?? 1) * k, joints: map(o.joints, pt), ends: map(o.ends, pt), feet: map(o.feet, (e) => ({ ...e, toe: e.toe * k, heel: e.heel * k })), spine: { at: pt(o.spine.at), width: pt(o.spine.width) }, k: o.k && map(o.k, (v) => v * k),
    trunk: o.trunk.map(row), neck: o.neck.map(row), fore: o.fore.map(row), hind: o.hind.map(row), tail: o.tail.map(row), ear: { ...o.ear, at: pt(o.ear.at), length: o.ear.length * k, width: pt(o.ear.width), thick: (o.ear.thick ?? 0.005) * k } }
}
