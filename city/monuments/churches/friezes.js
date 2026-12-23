// Carved friezes as repeated short pieces set along a path: a vine with grapes (gallery cornice of Sts Sergius and Bacchus), a running scroll of
// acanthus (entablatures of St John Stoudios), dentils and leaf brackets. Drawn after what still stands in both churches; repeats are regular.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, cos, hypot, lerp, max, min, random, round, sin } from '../../kit/geom.js'
import * as L from './lib.js'

/** Points at even distances along a path [[x, z]…]. fn(x, z, yaw, i): +X of a piece runs along the path, +Z to its right-hand side. */
export function along(path, step, fn, { out = 0, from = 0, to = 0, closed = false } = {}) {
  const P = closed ? [...path, path[0]] : path, seg = []
  let total = 0
  for (let i = 0; i < P.length - 1; i++) { const l = hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (l < 1e-6) continue; seg.push([total, l, P[i], (P[i + 1][0] - P[i][0]) / l, (P[i + 1][1] - P[i][1]) / l]); total += l }
  const n = max(1, round((total - from - to) / step)), w = (total - from - to) / n
  for (let i = 0, k = 0; i < n; i++) {
    const s = from + (i + 0.5) * w
    while (k < seg.length - 1 && s > seg[k][0] + seg[k][1]) k++
    const [a, , p, dx, dz] = seg[k], u = s - a
    fn(p[0] + dx * u - dz * out, p[1] + dz * u + dx * out, atan2(-dz, dx), i, w / step)
  }
}
/** Sets a piece along the path at height y; every second one turned upside down for a running scroll. */
export const run = (m, g, name, path, y, step, { turn = false, ...o } = {}) => { if (!g.level) along(path, step, (x, z, yaw, i, k) => L.put(m, g, name, x, y, z, yaw, { scale: [k, 1, 1], ...(turn && i % 2 ? { roll: PI } : {}) }), o) }

/** Pointed leaf lobe from (x, y) in direction a, standing z off the ground, its tip bent forward. */
const lobe = (g, x, y, a, l, w, z, fine) => g.surf(2, fine ? 3 : 1, (u, v) => { const e = (0.5 - u) * w * sin(PI * min(1, 0.18 + v * 0.82)) * 1.1, q = v * l; return [x + cos(a) * q - sin(a) * e, y + sin(a) * q + cos(a) * e, z(x, y) + (u > 0.3 && u < 0.7 ? 0.012 : 0.001) + 0.35 * l * v * v * (1 - 0.45 * v)] })
const flower = (g, x, y, r, z, n = 6) => { for (let k = 0; k < n; k++) lobe(g, x, y, (k / n) * TAU + 0.3, r, r * 0.95, z, false); g.ball(x, y, z(x, y) + 0.012, r * 0.27, { seg: 6 }) }

/** Vine: wavy stem, five-lobed leaves above and below, a bunch of grapes. w × h, bulging by b. Foot of the band at y = 0. */
export const vine = (m, { w = 0.56, h = 0.25, b = 0.08, tint = 0xfaf3e4, seed = 3 } = {}) => L.piece(m, `frieze-vine-${w}-${h}`, { interior: true, far: 15, plain: 60, solid: false, shadow: false }, (g) => {
  const fine = !g.level, r = random(seed), z = (x, y) => b * sin(PI * max(0, min(1, y / h))) + 0.004, S = (x) => h * (0.5 + 0.2 * sin((x / w) * TAU))
  g.use(M.marble, L.shadeOf(tint, 0.92)).tube(Array.from({ length: fine ? 13 : 7 }, (_, i, n = fine ? 12 : 6) => { const x = -w / 2 + (w * i) / n; return [x, S(x), z(x, S(x)) + 0.018] }), 0.011, { seg: fine ? 5 : 3, caps: false })
  const leaf = (x, y, a0, f) => g.use(M.marble, tint).surf(fine ? 20 : 6, fine ? 3 : 1, (u, v) => { const t = a0 + u * TAU, c5 = cos(5 * (t - a0)), l = f * (1 - v) * (0.68 + 0.32 * c5), X = x + cos(t) * l, Y = y + sin(t) * l; return [X, Y, z(X, Y) + 0.012 + 0.028 * sin(PI * min(1, 0.1 + v * 0.9)) * (0.75 + 0.25 * c5)] })
  leaf(-w * 0.27, h * 0.3, 1.9, h * 0.31); leaf(w * 0.25, h * 0.68, -1.3, h * 0.31); leaf(-w * 0.02, h * 0.8, -0.6, h * 0.2)
  g.use(M.marble, L.shadeOf(tint, 0.97))
  for (const [i, j] of fine ? [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2], [0, -0.9], [2, -0.9], [1, -0.9]] : [[1, 0.2]]) { const q = fine ? 0.0165 : 0.05, X = w * 0.09 + i * 0.027, Y = h * 0.4 - j * 0.026; g.ball(X, Y, z(X, Y) + 0.016, q * (0.95 + 0.1 * r()), { seg: fine ? 6 : 5 }) }
  if (fine) g.tube([[w * 0.02, S(w * 0.02), z(0, S(0)) + 0.02], [w * 0.1, h * 0.52, z(0, h * 0.5) + 0.028], [w * 0.13, h * 0.44, z(0, h * 0.44) + 0.02]], 0.006, { seg: 4, caps: false })
})
/** Half a wave of a running scroll, centred on y = 0: thick stem, a branch curling to a flower, acanthus lobes on both. Turn every second piece round. */
export const scroll = (m, { w = 0.42, h = 0.34, tint = 0xf6efe0, z0 = 0.004, interior = true } = {}) => L.piece(m, `frieze-scroll-${w}-${h}${interior ? '' : '-out'}`, { interior, far: 16, plain: 60, coarse: false, solid: false, shadow: false }, (g) => {
  const fine = !g.level, A = h * 0.4, z = () => z0, wave = (x) => A * cos((PI * x) / w), n = fine ? 12 : 6
  g.use(M.marble, L.shadeOf(tint, 0.95))
  g.tube(Array.from({ length: n + 1 }, (_, i) => { const x = -w / 2 + (w * i) / n; return [x, wave(x), z0 + 0.016] }), 0.014, { seg: fine ? 6 : 4, caps: false })
  // The branch leaves the stem near its right end and curls against the clock into the flower.
  const R0 = min(w * 0.36, h * 0.36), cx = -w * 0.015, cy = -h * 0.07, turns = 1.12, sp = Array.from({ length: fine ? 22 : 9 }, (_, i, N = fine ? 21 : 8) => { const t = i / N, a = -0.5 + t * TAU * turns, q = R0 * (1.06 - 0.5 * t); return [cx + q * cos(a), cy + q * sin(a) * 0.92, a, t] })
  g.tube([[w * 0.47, wave(w * 0.47) - 0.004, z0 + 0.012], ...sp.map(([x, y]) => [x, y, z0 + 0.014])], 0.012, { seg: fine ? 5 : 3, end: 0.006, caps: false })
  g.use(M.marble, tint)
  for (let i = fine ? 1 : 1; i < sp.length - 1; i += 2) { const [x, y, a, t] = sp[i], l = h * 0.15 * (1 - 0.4 * t); if (t > 0.78) continue; lobe(g, x, y, a + 0.75, l * 1.15, l * 0.95, z, fine); if (fine) lobe(g, x, y, a + PI - 0.7, l * 0.75, l * 0.7, z, fine) }
  if (fine) for (const [x, s] of [[-w * 0.36, 1], [-w * 0.18, 1], [w * 0.02, 1], [w * 0.22, 1], [w * 0.4, 1]]) lobe(g, x, wave(x), PI / 2 + 0.9 - x * 1.5, h * 0.13 * s, h * 0.1, z, true)
  flower(g, cx, cy, R0 * 0.4, z, fine ? 6 : 4)
})
/** Row of plain teeth: a piece with n of them, foot at y = 0, in front of z = 0. */
export const dentils = (m, { n = 4, w = 0.075, gap = 0.055, h = 0.085, d = 0.08, tint = 0xfbf5e8, interior = true } = {}) => L.piece(m, `frieze-dentils-${n}-${w}-${h}${interior ? '' : '-out'}`, { interior, far: 30, plain: 90, coarse: false, solid: false, shadow: false }, (g) => {
  g.use(M.marble, tint)
  for (let i = 0; i < n; i++) g.box((i - (n - 1) / 2) * (w + gap), 0, d / 2, w, h, d, { bevel: g.level ? 0 : 0.006, skip: 'back top' })
})
/** Bracket under a cornice: S-shaped block with an acanthus leaf along its underside. Top at y = 0, from the wall z = 0 to z = d. */
export const bracket = (m, { w = 0.12, h = 0.13, d = 0.26, tint = 0xf6efe0, interior = true } = {}) => L.piece(m, `frieze-bracket-${w}-${d}${interior ? '' : '-out'}`, { interior, far: 24, plain: 80, coarse: false, solid: false, shadow: false }, (g) => {
  const n = g.level ? 4 : 9, low = (t) => -h * (0.95 - 0.5 * t + 0.16 * sin(t * TAU))
  g.use(M.marble, tint).surf(n, 2, (u, v) => [(0.5 - v) * w, low(u) - 0.008 * sin(PI * v), u * d])
  for (const s of [-1, 1]) g.surf(n, 1, (u, v) => [(s * w) / 2, s > 0 ? lerp(low(u), 0, v) : lerp(0, low(u), v), u * d], { flip: true })
  g.quad([-w / 2, low(1), d], [w / 2, low(1), d], [w / 2, 0, d], [-w / 2, 0, d])
  if (g.level) return
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const t = 0.16 + k * 0.2; g.at(0, low(t) - 0.012, t * d, 0, () => lobe(g, 0, 0, PI / 2 + s * -0.85, w * 0.62, 0.05, () => 0.002, false), { pitch: PI / 2 }) }
})
/** Tapering run of matt yellow glass on any surface: map(u, v) in metres, u0…u1 × v0…v1, in rows of the height row. Brightens gold that has nothing to mirror. */
export function mattRuns(g, map, u0, u1, v0, v1, { row = 0.12, share = 0.7, cover = 0.75, tint = 0xc49850, seed = 5, len = 2.4, flip = false, step = 0.8 } = {}) {
  const q = random(seed), n = max(1, round((v1 - v0) / row)), h = (v1 - v0) / n
  for (let i = 0; i < n; i++) for (let x = u0 - q() * len; x < u1;) {
    const l = 0.35 + q() * q() * len, a = max(u0, x), b = min(u1, x + l), k = h * share * (0.7 + 0.6 * q()), y = v0 + i * h
    x += l / cover
    if (b - a < 0.05) continue
    g.use(M.mosaic, L.shadeOf(tint, 0.82 + 0.3 * q())).surf(max(1, round((b - a) / step)), 1, (u, v) => map(lerp(a, b, u), y + k * v), { flip, uv: (u, v) => [lerp(a, b, u), y + k * v] })
  }
}
/**
 * One face of a carved marble entablature, 0.97 high, from x0 to x1 in the plane z = 0 facing +Z, foot at y: architrave in three steps, running scroll of
 * acanthus on a shaded ground, dentils, leaf brackets, crown. Forms after the narthex of St John Stoudios.
 */
export function entablature(m, g, x0, x1, y, { interior = true, tint = 0xf2ebdd, scale = 1 } = {}) {
  const path = [[x0, 0], [x1, 0]], s = scale, sw = (sec, dy, mat = M.marble, t = tint) => g.use(mat, t).sweep(sec.map(([a, b]) => [a * s, b * s]), path, { y: y + dy * s, caps: false })
  sw([[0, 0], [0.036, 0], [0.036, 0.095], [0.058, 0.1], [0.058, 0.2], [0.082, 0.205], [0.082, 0.3], [0.1, 0.312], [0.125, 0.342], [0.125, 0.36], [0.02, 0.362]], 0)
  sw([[0.02, 0], [0.034, 0.03], [0.034, 0.27], [0.02, 0.3]], 0.36, M.marble, L.shadeOf(tint, 0.76))
  sw([[0.02, 0], [0.066, 0.004], [0.066, 0.028], [0.044, 0.034], [0.044, 0.112], [0.105, 0.116], [0.105, 0.165], [0.275, 0.17], [0.275, 0.2], [0.29, 0.205]], 0.66)
  sw([[0.29, 0], [0.31, 0.045], [0.35, 0.085]], 0.865, M.carved)
  sw([[0.35, 0], [0.36, 0.006], [0.36, 0.03], [0, 0.034]], 0.95)
  if (g.level) return
  const o = { from: 0.02, to: 0.02 }
  run(m, g, scroll(m, { w: 0.42 * s, h: 0.32 * s, interior }), path, y + 0.51 * s, 0.42 * s, { ...o, out: 0.034 * s, turn: true })
  run(m, g, dentils(m, { n: 4, w: 0.055 * s, gap: 0.04 * s, h: 0.07 * s, d: 0.05 * s, interior }), path, y + 0.696 * s, 0.38 * s, { ...o, out: 0.044 * s })
  run(m, g, bracket(m, { w: 0.11 * s, h: 0.075 * s, d: 0.155 * s, interior }), path, y + 0.831 * s, 0.42 * s, { ...o, out: 0.105 * s })
}
/** Palmette between two curled stems, w wide, h high, foot at y = 0: seven lobes in a fan (cornices of the church of Lips, 907). */
export const palmette = (m, { w = 0.3, h = 0.22, tint = 0xf6efe0, interior = true, far = 14 } = {}) => L.piece(m, `frieze-palmette-${w}-${h}${interior ? '' : '-out'}`, { interior, far, plain: 45, coarse: false, solid: false, shadow: false }, (g) => {
  const fine = !g.level, z = () => 0.004
  g.use(M.marble, tint)
  for (let k = 0; k < 7; k++) { const a = PI / 2 + (k - 3) * 0.5, l = h * (0.8 - 0.09 * abs(k - 3)); lobe(g, 0, h * 0.13, a, l, h * 0.17, z, fine) }
  g.ball(0, h * 0.13, 0.012, h * 0.075, { seg: 6 })
  for (const s of [-1, 1]) g.tube(Array.from({ length: fine ? 11 : 6 }, (_, i, n = fine ? 10 : 5) => { const t = i / n, a = -PI / 2 + t * 4.6, q = w * 0.13 * (1 - 0.55 * t); return [s * (w * 0.335 - q * cos(a) * 1.0), h * 0.24 + q * sin(a) + h * 0.05 * t, 0.012] }), 0.008, { seg: fine ? 5 : 3, end: 0.012, caps: false })
  g.tube([[-w / 2, h * 0.05, 0.006], [0, h * 0.09, 0.012], [w / 2, h * 0.05, 0.006]], 0.007, { seg: 4, caps: false })
})
/** Eagle seen from the front with open wings, the head turned aside, w wide and h high, feet at y = 0. */
export const eagle = (m, { w = 0.3, h = 0.22, tint = 0xf6efe0, interior = true, far = 14 } = {}) => L.piece(m, `frieze-eagle-${w}-${h}${interior ? '' : '-out'}`, { interior, far, plain: 45, coarse: false, solid: false, shadow: false }, (g) => {
  const fine = !g.level, z = () => 0.004, s1 = fine ? 10 : 6
  g.use(M.marble, tint)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) { const t = k / 5; lobe(g, s * w * (0.09 + 0.28 * t), h * (0.62 + 0.2 * sin(t * 2.2)), -PI / 2 + s * (0.12 + 0.34 * t), h * (0.5 - 0.1 * t), h * 0.13, () => 0.006, fine) }
    g.tube([[s * w * 0.06, h * 0.62, 0.02], [s * w * 0.2, h * 0.8, 0.026], [s * w * 0.38, h * 0.83, 0.018], [s * w * 0.42, h * 0.72, 0.01]], h * 0.05, { seg: fine ? 6 : 4, end: h * 0.025, caps: false })
    g.tube([[s * w * 0.05, h * 0.3, 0.016], [s * w * 0.08, h * 0.03, 0.02]], h * 0.028, { seg: 4 })
  }
  for (let k = -1; k < 2; k++) lobe(g, k * w * 0.03, h * 0.3, -PI / 2 + k * 0.3, h * 0.29, h * 0.12, z, fine)
  g.surf(s1, fine ? 6 : 3, (u, v) => { const a = u * TAU, e = sin(PI * (0.08 + 0.92 * v)) * h * 0.145; return [e * cos(a), h * (0.72 - 0.46 * v), 0.012 + 0.03 * max(0, sin(a)) * sin(PI * v)] }, { flip: false })
  g.tube([[0, h * 0.66, 0.026], [w * 0.008, h * 0.84, 0.032], [w * 0.035, h * 0.9, 0.03]], h * 0.062, { seg: s1 > 8 ? 7 : 5, end: h * 0.05 })
  g.tube([[w * 0.05, h * 0.9, 0.03], [w * 0.1, h * 0.875, 0.028]], h * 0.03, { seg: 4, end: h * 0.006 })
})
/** Alternating pieces along a path: two names in turn. */
export const alternate = (m, g, names, path, y, step, o = {}) => { if (!g.level) along(path, step, (x, z, yaw, i, k) => L.put(m, g, names[i % names.length], x, y, z, yaw, { scale: [k, 1, 1] }), o) }
