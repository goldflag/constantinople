// The capitals of Constantinople. Unit: radius of the capital at the neck = 1; every piece stands on y = 0 with a face towards +z.
import { PI, abs, atan2, clamp, cos, hypot, lerp, max, min, sin, smooth } from '../../kit/geom.js'
import { Relief, bez, lobe } from './relief.mjs'
import { face, lion } from './lion.mjs'
import { Leaf, egg, profile, rod, smin, through } from './solid.mjs'
import { blown, fine, frond, mask, plain, small, spiral } from './acanthus.mjs'

const S2 = Math.SQRT1_2, A8 = PI / 8, A4 = PI / 4
/** Point given by angle from the face (+z towards +x), distance from the axis and height. */
const P = (a, q, y) => [q * sin((a * PI) / 180), y, q * cos((a * PI) / 180)]
/** A leaf of a ring, standing at angle a. */
const stand = (leaf, a) => { const s = sin(a), c = cos(a); return (x, y, z) => leaf.at(x * c - z * s, x * s + z * c, y) }

/** Abacus with hollow sides and cut corners. z0: middle of a side, z1: at the corners, cut: distance of the corner cut along the diagonal. */
const abacus = (y0, y1, { z0 = 1.17, z1 = 1.4, cut = 1.93, lower = 0.42 } = {}) => {
  const off = profile([[y0, 0.13], [lerp(y0, y1, lower * 0.75), 0.035], [lerp(y0, y1, lower * 0.76), 0.02], [lerp(y0, y1, lower), 0.02], [lerp(y0, y1, lower + 0.01), 0.055], [lerp(y0, y1, lower + 0.08), 0.04], [lerp(y0, y1, 0.8), 0], [y1, 0]], false)
  return (x, y, z) => {
    if (y < y0 - 0.1) return y0 - y
    const face = z - (z0 + (z1 - z0) * (min(x, 1.4) / 1.3) ** 2), corner = (x + z) * S2 - cut
    return max(max(face, corner) + off(y), y0 - y, y - y1)
  }
}
/** Volute standing on the diagonal: spirals on both cheeks of a wedge. q: radius, d, y: its centre, t: half thickness at the rim. */
const volute = (S, q, d, y0, t, { bulge = 0.08, hollow = 0.5 } = {}) => {
  const o = [0, 0]
  return (x, y, z) => {
    const a = (x + z) * S2 - d, b = y - y0, c = abs(z - x) * S2
    if (abs(a) > q * 2.7 || abs(b) > q * 1.7) return max(abs(a) - q * 2.6, abs(b) - q * 1.6, 0.03)
    const [m, h] = S.at(a / q, b / q, o), disc = hypot(a, b) - q * 0.86
    return min(max(c - t - bulge * h, -m * q), max(c - t * (1 - hollow * 0.4), disc))
  }
}
/** Flower on the middle of an abacus. */
const fleuron = (() => {
  const R = new Relief(-1.3, -1.3, 1.3, 1.3, 0.02)
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; R.stroke([[0.2 * sin(a), 0.2 * cos(a)], [0.6 * sin(a), 0.6 * cos(a)], [1.05 * sin(a), 1.05 * cos(a)]], [0.16, 0.33, 0.05], { sec: 'ridge', amp: 0.6, base: 0.3 }) }
  R.ball(0, 0, 0.3, 0.3, { base: 0.7, amp: 0.5, cut: 0.05 })
  return (y0, z0, q, depth = 0.12) => { const o = [0, 0]; return (x, y, z) => { if (abs(y - y0) > q * 1.4 || x > q * 1.4) return 0.05; const [m, h] = R.at(x / q, (y - y0) / q, o); return max(z - z0 - depth * h, z0 - 0.2 - z, -m * q) } }
})()

// ------------------------------------------------------------------ Corinthian

const corinthian = ({ lower, upper, fleur = true, helix = true, boss = false, H = 2.75 } = {}) => {
  const bell = profile([[0, 0.95], [0.3, 0.93], [1.4, 0.95], [1.9, 1.0], [2.2, 1.08], [2.36, 1.1]]), ab = abacus(H - 0.42, H)
  // Lower leaves between the axes, upper ones under the middle of each side and under each corner.
  const l = new Leaf(lower, [[1.03, 0], [1.03, 0.4], [1.08, 0.75], [1.2, 0.98], [1.38, 1.06], [1.5, 0.96], [1.52, 0.8]], { lip: 0.6, thick: 0.03, amp: 0.1, round: (y) => 1.05 + y * 0.25, back: 0.16 })
  const u = new Leaf(upper, [[0.98, 0.72], [1.0, 0.95], [1.07, 1.3], [1.2, 1.62], [1.42, 1.77], [1.57, 1.67], [1.6, 1.52]], { lip: 0.6, thick: 0.03, amp: 0.1, round: (y) => 1.05 + y * 0.3, back: 0.16 })
  const c = new Leaf(upper, [[0.98, 0.72], [1.01, 0.95], [1.1, 1.3], [1.27, 1.64], [1.52, 1.83], [1.7, 1.73], [1.74, 1.56]], { lip: 0.6, thick: 0.03, amp: 0.1, round: (y) => 1.05 + y * 0.3, back: 0.16 })
  const L = stand(l, A8), U = stand(u, 0), C = stand(c, A4)
  // Calyx between the upper leaves: two stems open like a V, the outer one runs to the volute under the corner, the inner one curls up beside the flower.
  const outer = rod(through([P(22.5, 0.98, 1.15), P(23, 1.05, 1.45), P(27, 1.13, 1.78), P(34, 1.28, 2.06), P(40, 1.47, 2.26), P(43.2, 1.66, 2.34)], 4), [0.07, 0.085, 0.095, 0.09, 0.08])
  const inner = rod(through([P(22.5, 0.98, 1.15), P(21.5, 1.05, 1.5), P(17, 1.13, 1.82), P(11.5, 1.2, 2.03), P(8, 1.24, 2.16)], 4), [0.06, 0.075, 0.075, 0.06])
  const cup = stand(new Leaf(small(0.2, 0.5), [[1.03, 1.12], [1.08, 1.35], [1.2, 1.56], [1.3, 1.58]], { thick: 0.05, amp: 0.07, round: 1.2, back: 0.12 }), A8)
  const V = volute(spiral(2.1, { start: 1.9, w: 0.15 }), 0.27, 1.68, 2.1, 0.085, { bulge: 0.07 })
  const cr = spiral(1.6, { start: 2.6, w: 0.17, knob: 0.22 }), o = [0, 0]
  const curl = (x, y, z) => { const a = -(x - 0.17) / 0.15, b = (y - 2.05) / 0.15; if (abs(a) > 1.3 || abs(b) > 1.3) return 0.05; const [m, h] = cr.at(a, b, o); return max(z - 1.24 - 0.07 * h, 1.05 - z, -max(m, 0.7 - hypot(a, b)) * 0.15) }
  const F = fleuron(H - 0.24, 1.15, 0.25, 0.14)
  return { H, field: (x, y, z) => {
    let d = max(hypot(x, z) - bell(y), -y, y - (H - 0.1))
    d = min(d, L(x, y, z), U(x, y, z), C(x, y, z))
    d = min(d, ab(x, y, z), V(x, y, z), smin(outer(x, y, z), cup(x, y, z), 0.03))
    if (helix) d = min(d, inner(x, y, z), curl(x, y, z))
    if (fleur) d = min(d, F(x, y, z))
    if (boss) d = min(d, max(egg([0, H - 0.24, 1.16], [0.2, 0.17, 0.13])(x, y, z), z - 1.27))
    return max(d, -y, y - H)
  } }
}


// ------------------------------------------------------------------ Composite: volutes and egg-and-dart over the leaves

/** Ring of a repeating drawing round a body: n repeats. fn(R) draws one in −half..half × y0..y1; the wedge sees it folded. */
const ring = (n, y0, y1, q, fn, { cell = 0.006, amp = 0.08, base = 0 } = {}) => {
  const half = (PI * q) / n, R = new Relief(-half - 0.04, y0 - 0.04, half + 0.04, y1 + 0.04, cell), o = [0, 0]
  fn(R, half)
  return (x, y, z, d0) => { // d0: distance to the body the ring lies on
    if (y < y0 - 0.05 || y > y1 + 0.05) return 0.05
    const a = (atan2(x, z) / (2 * PI)) * n, [m, h] = R.at((a - Math.round(a)) * 2 * half, y, o)
    return max(d0 - base - amp * h, -m)
  }
}
const composite = ({ lower, upper, H = 2.75 } = {}) => {
  const bell = profile([[0, 1.02], [0.25, 1.0], [0.4, 0.95], [1.4, 0.96], [1.72, 1.08], [1.82, 1.2], [2.0, 1.3], [2.2, 1.27], [2.36, 1.2]]), ab = abacus(H - 0.4, H, { z0: 1.24, z1: 1.45, cut: 1.98 })
  const opt = { lip: 0.6, thick: 0.03, amp: 0.1, back: 0.16 }
  const L = stand(new Leaf(lower, [[1.03, 0.22], [1.04, 0.55], [1.08, 0.86], [1.19, 1.05], [1.35, 1.11], [1.46, 1.02], [1.47, 0.88]], { ...opt, round: (y) => 1.05 + y * 0.25 }), A8)
  const U = stand(new Leaf(upper, [[0.99, 0.75], [1.02, 1.0], [1.08, 1.32], [1.2, 1.6], [1.38, 1.72], [1.5, 1.63], [1.51, 1.5]], { ...opt, round: (y) => 1.05 + y * 0.3 }), 0)
  const C = stand(new Leaf(upper, [[0.99, 0.75], [1.03, 1.0], [1.12, 1.32], [1.28, 1.58], [1.48, 1.68], [1.62, 1.6], [1.64, 1.48]], { ...opt, round: (y) => 1.05 + y * 0.3 }), A4)
  const V = volute(spiral(2.4, { start: 2.6, w: 0.115, from: [-2.3, 0.62] }), 0.42, 1.6, 2.0, 0.13, { bulge: 0.09 })
  // wreath at the neck, eggs under the abacus
  const neck = ring(16, 0, 0.3, 1.05, (R, w) => { R.stroke([[0, -0.03], [0, 0.18], [0, 0.29]], [w * 0.8, w * 0.95, 0.01], { sec: 'ridge', amp: 0.6, base: 0.5 }); R.groove([[0, 0], [0, 0.24]], 0.02, 0.5) }, { amp: 0.1 })
  const eggs = ring(16, 1.86, 2.24, 1.28, (R, w) => { R.ball(0, 2.05, w * 0.6, 0.16, { base: 0.4, amp: 0.7 }).stroke(bez([[-w * 0.82, 2.24], [-w * 0.95, 1.98], [0, 1.72], [w * 0.95, 1.98], [w * 0.82, 2.24]], 14), 0.028, { sec: 'round', base: 0.3, amp: 0.4 }).stroke([[w, 1.86], [w, 2.22]], [0.004, 0.035], { sec: 'ridge', base: 0.3, amp: 0.4, mirror: true }) }, { amp: 0.1 })
  const F = fleuron(H - 0.22, 1.24, 0.24, 0.13)
  return { H, field: (x, y, z) => {
    const b = hypot(x, z) - bell(y)
    let d = max(b, -y, y - (H - 0.1))
    d = min(d, neck(x, y, z, b), eggs(x, y, z, b), L(x, y, z), U(x, y, z), C(x, y, z), ab(x, y, z), V(x, y, z), F(x, y, z), max(abs(b) - 0.035, abs(y - 1.8) - 0.035))
    return max(d, -y, y - H)
  } }
}

// ------------------------------------------------------------------ Bodies from round to square, with a carved skin

/** Body whose plan goes from the circle to the square. w: half width by height, e: exponent by height. Returns [distance, u along the face, y]. */
const block = (w, e) => (x, y, z, out) => {
  const p = e(y), q = w(y)
  out[0] = (p > 30 ? max(x, z) : (x ** p + z ** p) ** (1 / p)) - q
  out[1] = p > 30 ? min(x, q + 0.1) : (x / max(x, z, 1e-6)) * q
  return out
}
/** Skin: drawing R on a body at distance d. The ground lies on the body, the drawing stands `amp` high. */
const skin = (R, amp, low = 0.45) => { const o = [0, 0]; return (d, u, v) => { if (d > amp + 0.05) return d - amp; const [m, h] = R.at(u, v, o); return min(d, max(d - amp * (low + (1 - low) * h), -m)) } }
/** Mouldings: square plan, half width by height. */
const slab = (p) => { const w = profile(p, false), y0 = p[0][0], y1 = p[p.length - 1][0]; return (x, y, z) => max(max(x, z) - w(clamp(y, y0, y1)), y0 - y, y - y1) }
/** Row of small upright leaves, alternately with a bud, along a band. */
const leaves = (R, W, y0, y1, period = 0.24) => {
  const n = Math.round(W / period), p = W / n, h = y1 - y0
  for (let i = 0; i <= n; i++) {
    const x = i * p, o = { sec: 'ridge', amp: 0.5, base: 0.45 }
    for (const s of x ? [1, -1] : [1]) {
      const X = x * s
      for (const [a, l] of [[0, 1], [0.34, 0.9], [-0.34, 0.9]]) R.stroke(bez([[X, y0], [X + a * p * 0.5, y0 + h * 0.5], [X + a * p * 1.15, y0 + h * l]], 8), [p * 0.07, p * 0.11, 0.004], o)
      if (i < n) { const m = X + (p / 2) * s; R.stroke(bez([[m - p * 0.2, y0], [m - p * 0.26, y1 - h * 0.1], [m + p * 0.26, y1 - h * 0.1], [m + p * 0.2, y0]], 12), p * 0.06, { sec: 'round', amp: 0.4, base: 0.4 }).ball(m, y0 + h * 0.28, p * 0.07, h * 0.18) }
    }
  }
  return R
}
/** Plait of short slanting leaves, a laid wreath. */
const plait = (R, W, y, h, step = 0.09) => { for (let i = 0; i * step < W; i++) for (const s of [1, -1]) R.stroke([[s * (i + 0.1) * step, y - h * 0.45], [s * (i + 0.8) * step, y + h * 0.05], [s * (i + 1.35) * step, y + h * 0.48]], [0.01, h * 0.22, 0.004], { sec: 'ridge', amp: 0.6, base: 0.35 }); return R }
/** Cross with flaring arms; the lower arm is longer. */
const cross = (R, x, y, s, long = 1.25) => {
  for (const [a, l] of [[0, 1], [PI / 2, 0.85], [-PI / 2, 0.85], [PI, long]]) R.field([[-0.1, 0], [0.1, 0], [0.13, l * 0.6], [0.27, l], [-0.27, l], [-0.13, l * 0.6]].map(([u, v]) => [x + s * (v * sin(a) + u * cos(a)), y + s * (v * cos(a) - u * sin(a))]), 0.95, 0.018)
  return R.ball(x, y, s * 0.12, s * 0.12, { base: 0.9, amp: 0.3 })
}
/** Ring with a cross-shaped monogram, as Justinian and Theodora had them carved. */
const monogram = (R, x, y, r) => {
  R.drill([[x, y]], r * 1.12).ring(x, y, r, r * 0.13, { sec: 'round', base: 0.6, amp: 0.4 })
  const o = { sec: 'flat', base: 0.5, amp: 0.4 }, S = (l, w = 0.085) => R.stroke(l.map(([a, b]) => [x + a * r, y + b * r]), r * w, o)
  S([[0, -0.9], [0, 0.9]]), S([[-0.9, 0], [0.9, 0]])
  for (const s of [1, -1]) S(bez([[s * 0.42, 0.44], [s * 0.86, 0.62], [s * 0.8, -0.12], [s * 0.42, 0]], 8)), S([[s * 0.42, 0.44], [s * 0.42, -0.46]]), S(bez([[s * 0.06, 0.86], [s * 0.36, 0.95], [s * 0.36, 0.5], [s * 0.05, 0.5]], 8))
  return R
}

/** Basket of the sixth century: a bowl under a net of openwork, wreaths above and below, plain square abacus with a leaf band. */
const basket = () => {
  const H = 2.6, w = profile([[0, 1.0], [0.2, 1.0], [0.5, 1.06], [1.1, 1.18], [1.7, 1.32], [2.1, 1.36]]), e = profile([[0, 2], [0.4, 2.1], [1.2, 3.2], [1.9, 7], [2.2, 14]]), B = block(w, e), W = 1.5, R = new Relief(-W, -0.02, W, 2.2, 0.006)
  const at = (s, y) => [s * w(y) * 1.0, y] // s: share of the half face
  // Net of double bands: two families of curves that cross; a leaf in every mesh.
  const N = 3, y0 = 0.34, y1 = 1.86, T = 3, line = (s0, k) => Array.from({ length: 17 }, (_, i) => { const t = i / 16; return at(s0 + (k * t * T) / N, lerp(y0, y1, t)) })
  for (let i = -N * 2; i <= N * 2; i++) for (const k of [1, -1]) R.stroke(line(i / N, k), [0.042], { sec: 'spoon', amp: 0.45, base: 0.5, cut: 0.012 })
  for (let r = 0; r < T * 2 + 1; r++) for (let i = -N; i <= N; i++) {
    const s = (i + (r % 2 ? 0 : 0.5)) / N, y = lerp(y0, y1, (r + 0) / (T * 2)), [x, v] = at(s, y), q = 0.125 * w(y)
    if (y < y0 + 0.05 || y > y1 - 0.05) continue
    lobe(R, x, v - q * 0.7, 0, q * 1.75, { teeth: 5, spread: 2.5, w: q * 0.27, back: 0.05, mirror: false, sec: 'ridge', amp: 0.5, base: 0.3 })
  }
  for (const y of [y0 - 0.02, y1 + 0.02]) R.stroke([at(-1.1, y), at(1.1, y)], 0.045, { sec: 'round', amp: 0.4, base: 0.6, cut: 0.012 })
  for (let i = -8; i <= 8; i++) R.stroke([at(i / 8, 0.0), at(i / 8, 0.14), at(i / 8, 0.29)], [0.05, 0.062, 0.006], { sec: 'ridge', amp: 0.6, base: 0.4 })
  plait(R, 1.45, 1.98, 0.13)
  const S = skin(R, 0.14, 0.4), band = new Relief(-1.55, 2.1, 1.55, 2.6, 0.006), a = slab([[2.06, 1.36], [2.14, 1.38], [2.18, 1.33], [2.42, 1.39], [2.44, 1.46], [H, 1.47]]), o = [0, 0, 0]
  leaves(band, 1.46, 2.17, 2.42, 0.29)
  const K = skin(band, 0.07)
  return { H, half: [1.62, 1.62], field: (x, y, z) => { B(x, y, z, o); return max(min(y < 2.12 ? S(o[0], o[1], y) : 9, K(a(x, y, z), x, y)), -y, y - H) } }
}

/** Fold capital of Sts Sergius and Bacchus: eight swelling folds under a net of fine drill work. */
const folded = () => {
  const H = 2.5, q = profile([[0, 0.98], [0.25, 1.0], [0.7, 1.1], [1.3, 1.26], [1.9, 1.42], [2.3, 1.5]]), deep = profile([[0, 0], [0.2, 0.05], [0.6, 0.22], [1.3, 0.38], [2.0, 0.42], [2.3, 0.36]]), out = profile([[0, 0], [0.5, 0.0], [1.4, 0.12], [2.3, 0.3]])
  const W = 0.62, R = new Relief(-W, -0.02, W, 2.3, 0.0055), o = [0, 0]
  // One fold: a stem with leaves on both sides, framed by bands that follow the valleys, and a fan at the top.
  const edge = (y) => 0.385 * (q(y) - deep(y) * 0.3) * (1 + out(y) * 0.4)
  R.stroke(Array.from({ length: 14 }, (_, i) => { const y = lerp(0.2, 2.25, i / 13); return [edge(y) * 0.93, y] }), 0.035, { sec: 'round', amp: 0.4, base: 0.6, mirror: true })
  for (let i = 0; i < 11; i++) for (let k = -2; k <= 2; k++) {
    const y = 0.22 + i * 0.185, e = edge(y + 0.1), x = ((k + (i % 2 ? 0.5 : 0)) / 2) * e * 0.8
    if (abs(x) < e * 0.92) lobe(R, x, y, (x / e) * 0.5, 0.27, { teeth: 5, spread: 2.2, w: 0.04, back: 0.05, notch: 0.62, mirror: false, sec: 'ridge', amp: 0.55, base: 0.35, web: 0.3 })
  }
  R.field([[-W, -0.02], [W, -0.02], [W, 0.11], [-W, 0.11]], 0.7, 0.02)
  for (let i = -5; i <= 5; i++) R.stroke([[i * 0.095, 0.1], [i * 0.095, 0.26]], [0.04, 0.006], { sec: 'ridge', amp: 0.5, base: 0.5 })
  const S = skin(R, 0.085, 0.35), top = slab([[2.2, 1.5], [2.26, 1.56], [2.36, 1.56], [2.4, 1.6], [H, 1.6]]), boss = egg([0, 1.98, 1.62], [0.17, 0.2, 0.12])
  return { H, half: [1.95, 1.95], field: (x, y, z) => {
    const a = atan2(x, z), r = hypot(x, z), f = a / A4, c = abs(cos(4 * a)) ** 0.75, k = 1 + out(y) * smooth(0.4, 1, f) * 0.62, w = (q(y) - deep(y) * (1 - c)) * k, d = (r - w) * 0.86
    const off = a < A8 ? a : a - A4 // from the axis of the nearest fold
    let v = S(d, off * w, y)
    v = min(v, top(x, y, z), boss(x, y, z))
    return max(v, -y, y - H)
  } }
}

/** St Polyeuktos: a truncated pyramid, on every side a vase on a basket from which a palmette and hanging leaves grow. */
const polyeuktos = () => {
  const H = 2.45, w = profile([[0, 1.0], [0.12, 1.02], [1.1, 1.22], [2.0, 1.46], [2.45, 1.52]], false), e = profile([[0, 2.2], [0.1, 3], [0.35, 12], [0.6, 40]]), B = block(w, e), R = new Relief(-1.6, -0.02, 1.6, 2.5, 0.006), o = [0, 0, 0], O = { sec: 'round', amp: 0.45, base: 0.5 }
  R.field([[-1.6, -0.02], [1.6, -0.02], [1.6, 0.1], [-1.6, 0.1]], 0.75, 0.02)
  // basket
  for (let i = -9; i <= 9; i++) for (const k of [1, -1]) {
    const l = []
    for (let t = 0; t <= 12; t++) { const y = lerp(0.14, 0.62, t / 12), x = i * 0.14 + k * (y - 0.14) * 1.05; if (abs(x) < 0.74 - (y - 0.14) * 0.85) l.push([x, y]) }
    if (l.length > 1) R.stroke(l, 0.026, { ...O, cut: 0.006 })
  }
  R.stroke([[-0.76, 0.13], [-0.35, 0.63]], 0.03, { ...O, mirror: true }).stroke([[-0.38, 0.65], [0.38, 0.65]], 0.035, O)
  // vase
  R.field([[-0.17, 0.68], [0.17, 0.68], [0.12, 1.02], [-0.12, 1.02]], 0.75, 0.03).field([[-0.2, 1.02], [0.2, 1.02], [0.24, 1.16], [-0.24, 1.16]], 0.9, 0.02)
  R.stroke(bez([[0.2, 1.14], [0.36, 1.24], [0.3, 1.02]], 6), [0.035, 0.03, 0.006], { ...O, mirror: true })
  // palmette and its two great side leaves with hanging tips
  for (const [a, l, b] of [[0, 0.78, 0.095], [19, 0.72, 0.085], [38, 0.6, 0.07]]) { const s = sin((a * PI) / 180), c = cos((a * PI) / 180); R.stroke([[0.02 * s, 1.18], [l * 0.6 * s, 1.18 + l * 0.6 * c], [l * s, 1.18 + l * c]], [0.018, b * 0.8, b], { sec: 'spoon', amp: 0.4, base: 0.5, cut: 0.02, mirror: true }) }
  const side = bez([[0.03, 1.16], [0.24, 1.6], [0.62, 1.62], [1.02, 1.98]], 22)
  frond(R, side, { n: 3, from: 0.42, to: 0.97, size: [0.46, 0.36], side: 1, angle: 52, teeth: 3, w: 0.09, spread: 1.2, mirror: true })
  frond(R, side, { n: 3, from: 0.5, to: 0.97, size: [0.28, 0.32], side: -1, angle: 36, teeth: 3, w: 0.08, spread: 1.1, mirror: true, stem: [0.05, 0.075, 0.03] })
  const hang = bez([[0.36, 1.5], [0.78, 1.52], [0.78, 1.2], [0.66, 1.0]], 14)
  R.stroke(hang, [0.06, 0.09, 0.06], { sec: 'spoon', amp: 0.4, base: 0.5, mirror: true }).field([[0.58, 0.86], [0.76, 0.86], [0.77, 1.04], [0.57, 1.04]], 0.85, 0.02).field([[-0.76, 0.86], [-0.58, 0.86], [-0.57, 1.04], [-0.77, 1.04]], 0.85, 0.02)
  R.stroke(bez([[0.66, 0.88], [0.68, 0.56], [0.48, 0.6]], 8), [0.045, 0.04, 0.006], { ...O, mirror: true })
  // raised frame, small lozenges under the edge
  R.stroke([[1.0, 0.12], [1.22, 1.1], [1.42, 2.02]], 0.035, { ...O, mirror: true })
  for (let i = 0; i < 11; i++) R.stroke([[i * 0.135 - 0.05, 2.12], [i * 0.135, 2.17], [i * 0.135 + 0.05, 2.12]], [0.012, 0.03, 0.012], { ...O, mirror: i > 0 })
  R.field([[-1.6, 2.2], [1.6, 2.2], [1.6, 2.5], [-1.6, 2.5]], 0.8, 0.02)
  const S = skin(R, 0.075, 0.4)
  return { H, half: [1.66, 1.66], field: (x, y, z) => { B(x, y, z, o); return max(S(o[0] * 0.95, o[1], y), -y, y - H) } }
}

/** Impost capital of the sixth century: cross between vines, acanthus on the edges, heavy plain abacus. */
const impost = () => {
  const H = 2.2, w = profile([[0, 1.0], [0.1, 1.0], [0.9, 1.2], [1.7, 1.42], [1.75, 1.43]], false), e = profile([[0, 2.1], [0.15, 2.6], [0.6, 6], [1.0, 16], [1.3, 40]]), B = block(w, e), R = new Relief(-1.6, -0.02, 1.6, 1.8, 0.006), o = [0, 0, 0]
  // vine: rises from the foot of the cross, a large leaf in every bend
  const vine = through([[0.05, 0.22], [0.4, 0.2], [0.62, 0.42], [0.52, 0.72], [0.3, 0.86], [0.56, 1.06], [0.84, 1.0], [0.98, 1.26], [0.78, 1.5], [0.4, 1.46], [0.24, 1.6]], 6)
  for (const [x, y, a, l] of [[0.3, 0.3, 5, 0.36], [0.78, 0.36, 55, 0.24], [0.66, 0.6, 60, 0.32], [0.36, 1.02, 8, 0.36], [0.68, 0.94, 80, 0.3], [0.62, 1.22, 20, 0.28], [0.9, 1.42, 40, 0.3], [0.56, 1.5, 20, 0.24], [0.14, 0.44, 0, 0.26]]) lobe(R, x, y, (a * PI) / 180, l, { teeth: 5, spread: 2.5, w: l * 0.16, back: 0.2, sec: 'ridge', amp: 0.5, base: 0.38 })
  R.stroke(vine, [0.034, 0.03, 0.022], { sec: 'round', amp: 0.4, base: 0.6, mirror: true, cut: 0.012 })
  cross(R, 0, 0.98, 0.54, 1.25)
  const edge = Array.from({ length: 12 }, (_, i) => { const y = lerp(0.12, 1.72, i / 11); return [w(y) * 0.985, y] })
  frond(R, edge, { n: 6, from: 0.02, to: 0.9, size: [0.3, 0.36], side: -1, angle: 34, teeth: 4, w: 0.05, mirror: true, stem: [0.045, 0.045] })
  R.field([[-1.6, -0.02], [1.6, -0.02], [1.6, 0.07], [-1.6, 0.07]], 0.8, 0.02)
  const S = skin(R, 0.085, 0.4), top = slab([[1.7, 1.43], [1.74, 1.5], [1.8, 1.5], [1.84, 1.46], [H, 1.5]])
  return { H, half: [1.62, 1.62], field: (x, y, z) => { B(x, y, z, o); return max(min(y < 1.8 ? S(o[0] * 0.95, o[1], y) : 9, top(x, y, z)), -y, y - H) } }
}

/** Middle Byzantine impost capital: shallow, crowded, edges rounded; feathered half palmettes, interlace with a small cross, leaf band above. */
const middle = () => {
  const H = 1.9, w = profile([[0, 1.0], [0.1, 1.02], [0.7, 1.24], [1.42, 1.46], [1.5, 1.47]], false), e = profile([[0, 2.1], [0.15, 2.8], [0.5, 7], [0.9, 18], [1.2, 40]]), B = block(w, e), R = new Relief(-1.65, -0.02, 1.65, 1.5, 0.006), o = [0, 0, 0], O = { sec: 'round', amp: 0.4, base: 0.55 }
  // wing-like leaves from the middle of the foot
  for (let i = 0; i < 11; i++) { const t = i / 10, a = lerp(0.12, 1.04, t), y = 0.2 + 0.42 * t * t; R.stroke(bez([[a, y], [a + 0.08, y + 0.18], [a + 0.12 + 0.05 * t, y + 0.38]], 7), [0.02, 0.042, 0.016], { sec: 'ridge', amp: 0.5, base: 0.4, mirror: true }) }
  R.stroke(bez([[0.05, 0.26], [0.3, 0.06], [0.95, 0.2], [1.2, 0.7]], 16), 0.034, { ...O, mirror: true })
  // interlace: two loops tied round a cross
  R.stroke(bez([[0, 0.3], [0.5, 0.42], [0.62, 1.32], [0, 1.28]], 18), 0.034, { ...O, mirror: true, cut: 0.012 }).stroke(bez([[0.3, 1.2], [0.6, 1.5], [0.98, 1.2], [0.62, 0.86]], 14), 0.03, { ...O, mirror: true, cut: 0.01 }).ring(0.6, 1.06, 0.1, 0.026, { ...O, mirror: true })
  cross(R, 0, 0.82, 0.28, 1.1)
  for (const [x, y, a, l] of [[0.94, 1.02, 35, 0.4], [0.6, 1.02, 10, 0.14], [0.3, 0.44, -40, 0.26], [0.16, 1.02, 40, 0.26], [0.32, 0.72, 100, 0.0], [1.14, 0.74, 25, 0.34], [0.2, 0.5, 60, 0.24], [0.3, 1.3, 0, 0.14]]) if (l) lobe(R, x, y, (a * PI) / 180, l, { teeth: 4, spread: 2, w: l * 0.14, back: 0.25 })
  R.stroke(bez([[1.0, 0.2], [1.3, 0.35], [1.28, 0.75]], 8), [0.03, 0.05, 0.01], { sec: 'ridge', mirror: true })
  R.stroke(Array.from({ length: 8 }, (_, i) => { const y = lerp(0.1, 1.42, i / 7); return [w(y) * 0.99, y] }), 0.03, { ...O, mirror: true }).field([[-1.6, 1.4], [1.6, 1.4], [1.6, 1.5], [-1.6, 1.5]], 0.8, 0.01)
  const S = skin(R, 0.055, 0.35), band = new Relief(-1.7, 1.48, 1.7, 1.92, 0.006), a = slab([[1.46, 1.5], [1.52, 1.52], [1.54, 1.48], [1.84, 1.52], [1.85, 1.56], [H, 1.57]]), K = skin(band, 0.045)
  leaves(band, 1.54, 1.54, 1.84, 0.22)
  return { H, half: [1.68, 1.68], warp: 0.022, wear: 0.006, field: (x, y, z) => { B(x, y, z, o); return max(min(y < 1.54 ? S(o[0] * 0.95, o[1], y) : 9, K(a(x, y, z), x, y)), -y, y - H) } }
}

/** Where outlines must stay round: volutes [x, y, radius] on the fronts, rings [y, radius] in the middle of a face. */
const round = (volutes, rings = []) => (x, y, z) => {
  for (const [cx, cy, q] of volutes) if (z > 0.8 && hypot(x - cx, y - cy) < q * 1.12) return 1
  for (const [cy, q] of rings) { const r = hypot(min(x, z), y - cy); if (r < q * 1.2 && r > q * 0.75) return 1 }
  return 0
}
/** The same for the volutes on the diagonals of composite capitals. */
const corner = (x, y, z) => +(abs(x - z) < 0.45 && hypot((x + z) * Math.SQRT1_2 - 1.6, y - 2.0) < 0.48)
/** Block between capital and arch: from 1.25 below to 1.75 above, a ring with a cross on every side. */
const imposed = () => {
  const H = 1.4, w = profile([[0, 1.25], [0.1, 1.25], [1.22, 1.68], [1.23, 1.75], [1.4, 1.75]], false), R = new Relief(-1.85, -0.02, 1.85, 1.42, 0.007)
  R.ring(0, 0.66, 0.34, 0.042, { sec: 'round', base: 0.6, amp: 0.4 })
  cross(R, 0, 0.66, 0.25, 1)
  const spray = through([[0.36, 0.34], [0.66, 0.26], [0.94, 0.42], [1.14, 0.7], [1.36, 1.02]], 8)
  frond(R, spray, { n: 5, from: 0.12, to: 0.98, size: [0.26, 0.3], angle: 48, teeth: 4, w: 0.048, mirror: true, stem: [0.036, 0.022] })
  const S = skin(R, 0.05, 0.45)
  return { H, half: [1.82, 1.82], field: (x, y, z) => { const m = max(x, z), q = w(y); return max(S((m - q) * 0.9, min(x, q), y), -y, y - H) } }
}

// ------------------------------------------------------------------ Two fronts, two sides (volutes with bolsters between them)

/** Bolster along z: q ends, waist in the middle; cx, cy: axis, zf: half length. Spirals on both ends, leaves along its back. */
const bolster = ({ cx, cy, zf, q, waist, turns = 2.6, start = PI / 2, leaf = true, eye = 0.18, w = 0.125 }) => {
  const S = spiral(turns, { start, w, knob: eye }), L = leaf && new Relief(-0.05, -1.4, zf + 0.05, 1.4, 0.008), o = [0, 0]
  if (L) {
    for (let i = -2; i <= 2; i++) { const y = i * q * 0.95; frond(L, bez([[0.1, y], [zf * 0.5, y + 0.03], [zf * 0.97, y]], 10), { n: 5, from: 0.08, to: 0.85, size: [q * 1.05, q * 1.05], angle: 30, teeth: 3, w: 0.055, spread: 1.1, stem: [0.028, 0.02] }) }
    L.stroke([[0, -1.4], [0, 1.4]], 0.09, { sec: 'round', amp: 0.4, base: 0.6 })
  }
  return (x, y, z) => {
    const a = x - cx, b = y - cy, r = hypot(a, b)
    if (r > q * 1.6 || z > zf + 0.2) return max(r - q * 1.4, z - zf - 0.1, 0.05)
    const t = z / zf, rim = q + (waist - q) * (1 - smooth(0.25, 1, t)), d = r - rim
    let v = d
    if (L) { const [m, h] = L.at(z, atan2(a, b) * rim, o); v = min(d + 0.05, max(d - 0.03 * h, -m)) }
    const [m, h] = S.at(a / q, b / q, o), end = zf + (m > 0 ? 0.05 * h + 0.02 : -0.05)
    return max(v, z - end)
  }
}
/** Nave of Hagia Sophia: bowl under a deeply undercut net of spiny acanthus, monogram on the front, small volutes with leaf-covered bolsters. */
const nave = () => {
  const H = 2.4, w = profile([[0, 0.98], [0.18, 1.0], [0.5, 1.2], [1.0, 1.42], [1.6, 1.5], [2.06, 1.52]]), e = profile([[0, 2], [0.4, 2.1], [1.0, 2.6], [1.6, 4.5], [2.06, 9]]), Rf = new Relief(-1.7, -0.02, 1.7, 2.1, 0.0065), Rs = new Relief(-1.7, -0.02, 1.7, 2.1, 0.0065)
  // front: two trees whose branches close over the ring
  const tree = through([[0.13, 0.2], [0.24, 0.5], [0.4, 0.85], [0.56, 1.25], [0.55, 1.62], [0.34, 1.9]], 8), branch = through([[0.3, 0.62], [0.72, 0.78], [1.06, 1.12], [1.26, 1.62]], 8), low = through([[0.22, 0.28], [0.6, 0.36], [0.98, 0.62], [1.34, 1.1]], 8)
  frond(Rf, low, { n: 5, from: 0.12, to: 0.97, size: [0.3, 0.34], angle: 48, teeth: 4, w: 0.052, mirror: true, stem: [0.036, 0.02] })
  frond(Rf, branch, { n: 5, from: 0.12, to: 0.98, size: [0.34, 0.44], angle: 46, teeth: 4, w: 0.058, mirror: true, stem: [0.04, 0.022] })
  frond(Rf, tree, { n: 5, from: 0.5, to: 0.97, size: [0.44, 0.34], side: 1, angle: 46, teeth: 5, w: 0.06, mirror: true, spread: 1.5 })
  frond(Rf, tree, { n: 4, from: 0.08, to: 0.56, size: [0.3, 0.42], side: -1, angle: 36, teeth: 4, w: 0.056, mirror: true })
  frond(Rf, tree, { n: 2, from: 0.86, to: 0.98, size: [0.26, 0.24], side: -1, angle: 40, teeth: 3, w: 0.05, mirror: true, stem: [0.055, 0.05, 0.03] })
  monogram(Rf, 0, 1.42, 0.3)
  // sides: rows of long leaves blown away from the middle
  for (let i = 0; i < 4; i++) { const y = 0.44 + i * 0.36; frond(Rs, through([[0.03, y + 0.03], [0.5, y - 0.03], [1.0, y + 0.05], [1.46, y + 0.26]], 8), { n: 6, from: 0.02, to: 0.92, size: [0.44, 0.44], angle: 26, teeth: 3, w: 0.062, spread: 1.1, mirror: true, stem: [0.035, 0.02] }) }
  for (const R of [Rf, Rs]) { for (let i = -10; i <= 10; i++) lobe(R, i * 0.155, 0.03, 0, 0.2, { teeth: 3, spread: 1.1, w: 0.036, back: 0.1, mirror: false }); R.field([[-1.7, -0.02], [1.7, -0.02], [1.7, 0.045], [-1.7, 0.045]], 0.7, 0.01) }
  const F = skin(Rf, 0.17, 0.35), S = skin(Rs, 0.15, 0.35), B = block(w, e), o = [0, 0, 0], V = bolster({ cx: 1.38, cy: 1.72, zf: 1.56, q: 0.33, waist: 0.24 })
  const band = new Relief(-1.85, 1.98, 1.85, 2.42, 0.0065), K = skin(band, 0.085, 0.3), ab = slab([[2.0, 1.56], [2.03, 1.62], [2.1, 1.62], [2.12, 1.55], [2.33, 1.66], [2.34, 1.75], [H, 1.76]])
  plait(band, 1.64, 2.065, 0.075, 0.075), leaves(band, 1.72, 2.12, 2.33, 0.25)
  return { H, half: [1.86, 1.86], field: (x, y, z) => {
    const front = z >= x
    front ? B(x, y, z, o) : B(z, y, x, o)
    let d = y < 2.08 ? (front ? F : S)(o[0], o[1], y) : 9
    if (y > 1.2) d = min(d, V(x, y, z))
    if (y > 1.9) d = min(d, K(ab(x, y, z), min(x, z), y))
    return max(d, -y, y - H)
  } }
}
/** Ionic impost capital: low ionic cushion and, in one piece with it, a tall impost with spreading acanthus round a cross. */
const gallery = () => {
  const H = 2.4, w = profile([[0.74, 1.18], [0.82, 1.18], [1.9, 1.62], [2.06, 1.66]], false), R = new Relief(-1.8, 0.6, 1.8, 2.2, 0.0065), Rs = new Relief(-1.8, 0.6, 1.8, 2.2, 0.0065)
  const cushion = profile([[0, 0.98], [0.2, 1.02], [0.45, 1.16], [0.7, 1.2]]), V = bolster({ cx: 1.16, cy: 0.42, zf: 1.2, q: 0.36, waist: 0.26, w: 0.11 }), eggs = new Relief(-1.0, 0.1, 1.0, 0.8, 0.007), G = skin(eggs, 0.08), o = [0, 0, 0]
  for (const x of [0, 0.36]) { eggs.ball(x, 0.42, 0.115, 0.17, { base: 0.4, amp: 0.6, mirror: true }).stroke(bez([[x - 0.16, 0.6], [x - 0.18, 0.3], [x, 0.14], [x + 0.18, 0.3], [x + 0.16, 0.6]], 12), 0.024, { sec: 'round', mirror: true }) }
  eggs.stroke([[-0.8, 0.66], [0.8, 0.66]], 0.04, { sec: 'round' })
  R.ring(0, 1.46, 0.27, 0.034, { sec: 'round', base: 0.6, amp: 0.4 }), cross(R, 0, 1.46, 0.2, 1)
  const bough = through([[0.08, 0.86], [0.42, 0.98], [0.78, 1.28], [1.06, 1.6], [1.42, 1.9]], 8)
  frond(R, bough, { n: 5, from: 0.08, to: 0.96, size: [0.26, 0.42], side: 1, angle: 44, teeth: 4, w: 0.058, mirror: true }), frond(R, bough, { n: 5, from: 0.12, to: 0.96, size: [0.24, 0.5], side: -1, angle: 42, teeth: 5, w: 0.06, mirror: true, stem: [0.045, 0.03] })
  lobe(R, 0.42, 1.72, 0.25, 0.3, { teeth: 4, spread: 1.8, w: 0.05 })
  lobe(R, 0, 0.86, 0, 0.3, { teeth: 5, spread: 2, w: 0.045, mirror: false })
  for (let i = -2; i <= 2; i++) frond(Rs, bez([[i * 0.5, 0.86], [i * 0.57, 1.3], [i * 0.66, 1.92]], 10), { n: 4, from: 0.06, to: 0.9, size: [0.36, 0.38], angle: 38, teeth: 4, w: 0.056, stem: [0.04, 0.025] })
  const F = skin(R, 0.1, 0.4), S = skin(Rs, 0.09, 0.4), ab = slab([[2.0, 1.66], [2.04, 1.72], [2.1, 1.72], [2.12, 1.67], [2.3, 1.72], [2.31, 1.76], [H, 1.76]]), rim = slab([[0.72, 1.2], [0.74, 1.26], [0.82, 1.26], [0.84, 1.2]])
  return { H, half: [1.86, 1.86], field: (x, y, z) => {
    let d = 9
    if (y < 0.95) d = min(max(G(hypot(x, z) - cushion(y), x, y), y - 0.76), V(x, y, z), rim(x, y, z))
    if (y > 0.6) { const front = z >= x, q = w(y), m = max(x, z); d = min(d, max((front ? F : S)((m - q) * 0.93, min(x, z), y), 0.74 - y, y - 2.06), ab(x, y, z)) }
    return max(d, -y, y - H)
  } }
}
/** Ionic cushion alone, as at Hagia Irene: spirals, between them a sprig with buds, thin abacus. Height 1. */
const ionic = () => {
  const H = 1, cushion = profile([[0, 0.97], [0.2, 1.0], [0.5, 1.14], [0.8, 1.2]]), V = bolster({ cx: 1.16, cy: 0.44, zf: 1.2, q: 0.38, waist: 0.26, turns: 3, w: 0.1, leaf: true }), R = new Relief(-1.0, -0.02, 1.0, 0.9, 0.007), G = skin(R, 0.07), ab = slab([[0.8, 1.22], [0.84, 1.3], [0.94, 1.3], [0.95, 1.34], [H, 1.34]])
  R.stroke(bez([[0, 0.34], [0.24, 0.5], [0.46, 0.5]], 10), 0.026, { sec: 'round', mirror: true }).stroke([[0, 0.3], [0, 0.44], [0, 0.6]], [0.02, 0.06, 0.004], { sec: 'ridge' })
  for (const [x, y] of [[0.5, 0.62], [0.6, 0.5], [0.5, 0.38]]) R.ring(x, y, 0.06, 0.024, { sec: 'round' }).ring(-x, y, 0.06, 0.024, { sec: 'round' })
  lobe(R, 0, 0.26, 1.2, 0.17, { teeth: 2, spread: 0.7, w: 0.035 }), R.stroke([[-0.85, 0.75], [0.85, 0.75]], 0.04, { sec: 'round' })
  return { H, half: [1.62, 1.62], field: (x, y, z) => max(min(max(G(hypot(x, z) - cushion(y), x, y), y - 0.84), V(x, y, z), ab(x, y, z)), -y, y - H) }
}

/** Where each lies: [sheet, x, y, w, h] in texels of 2048. */
export const place = {
  corinthian: [0, 0, 0, 1024, 512], fine: [0, 1024, 0, 1024, 512], composite: [0, 0, 512, 1024, 512], blown: [0, 1024, 512, 1024, 512], basket: [0, 0, 1024, 1024, 512], fold: [0, 1024, 1024, 1024, 512],
  polyeuktos: [0, 0, 1536, 512, 512], impost: [0, 512, 1536, 512, 512], middle: [0, 1024, 1536, 512, 512], cistern: [0, 1536, 1536, 512, 512],
  nave: [1, 0, 0, 1024, 1024], gallery: [1, 1024, 0, 1024, 1024], ionic: [1, 0, 1024, 1024, 512], block: [1, 1024, 1024, 512, 512], lion: [1, 0, 1536, 2048, 512],
}
const upper = { arms: [0.48], neck: 0.62, tip: 0.36, trunk: 0.17 }, half = [1.5, 1.85]
export const list = {
  corinthian: () => ({ ...corinthian({ lower: mask(0.41, 1.5), upper: mask(0.44, 1.42, upper) }), half }),
  fine: () => ({ ...corinthian({ lower: fine(0.41, 1.5), upper: fine(0.44, 1.42) }), half }),
  composite: () => ({ ...composite({ lower: fine(0.41, 1.32), upper: fine(0.44, 1.34) }), half: [1.6, 1.95], keep: corner }),
  blown: () => ({ ...composite({ lower: blown(0.42, 1.32), upper: blown(0.42, 1.34) }), half: [1.6, 1.95], keep: corner }),
  cistern: () => ({ ...corinthian({ lower: plain(0.38, 1.5), upper: plain(0.36, 1.42), fleur: false, helix: false, boss: true }), half, wear: 0.007 }),
  basket: () => ({ ...basket(), counts: [4800, 860] }), fold: () => ({ ...folded(), counts: [4800, 860] }), polyeuktos: () => ({ ...polyeuktos(), counts: [3600, 640] }), impost: () => ({ ...impost(), counts: [3800, 640] }), middle: () => ({ ...middle(), counts: [3200, 560] }), block: () => ({ ...imposed(), counts: [2000, 280], keep: round([], [[0.66, 0.34]]) }),
  lion: () => ({ mesh: lion, melt: () => lion(true), H: 1, sym: 'one', warp: 0, counts: [10000, 2400], far: 640, keep: face, file: 'monuments/imperial/sculpture/' }),
  nave: () => ({ ...nave(), sym: 'd2', counts: [11800, 1500], keep: round([[1.38, 1.72, 0.33]], [[1.42, 0.3]]) }), gallery: () => ({ ...gallery(), sym: 'd2', counts: [5900, 1100], keep: round([[1.16, 0.42, 0.36]], [[1.46, 0.27]]) }), ionic: () => ({ ...ionic(), sym: 'd2', counts: [3800, 720], keep: round([[1.16, 0.44, 0.38]]) }),
}
