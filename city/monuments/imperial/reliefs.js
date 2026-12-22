// Reliefs of the base of Theodosius' obelisk, as height fields. After the four sides as they stand: the emperor and his court in
// the Kathisma, rows of spectators, dancers between two water organs, kneeling envoys with gifts; on the lower block the chariot
// race and the hauling of the obelisk. Single figures are free, their dress and stance follow the monument.
import { PI, abs, atan2, clamp, cos, hypot, lerp, max, min, pow, sin, smooth, sqrt } from '../../kit/geom.js'

const { exp } = Math
const hash = (n) => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }
const bump = (x, y, rx, ry) => exp(-((x / rx) ** 2) - (y / ry) ** 2)
const dome = (x, y, rx, ry) => sqrt(max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2))
/** Height of a round limb from a to b above its axis; 0 outside. */
const limb = (x, y, ax, ay, bx, by, ra, rb = ra) => {
  const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1), r = lerp(ra, rb, k), q = hypot(x - ax - dx * k, y - ay - dy * k) / r
  return q < 1 ? r * sqrt(1 - q * q) : 0
}
/** Several limbs along points [x, y, r]. */
const limbs = (x, y, p) => { let h = 0; for (let i = 0; i < p.length - 1; i++) h = max(h, limb(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], p[i][2], p[i + 1][2])); return h }

// ------------------------------------------------------------------ heads; unit: half the height of the head

/** Face from the front, turned by φ (−1…1): bowl-cut hair, brow, large eyes, nose, mouth, chin. */
function face(a, b, turn, { beard = 0, hair = 0, crown = false, veil = false } = {}) {
  const base = max(dome(a, b - 0.14, 0.8, 0.88), 0.95 * dome(a - turn * 0.08, b + 0.36, 0.57, 0.66))
  const s = turn * 0.36, c = a - s, ear = dome(a + turn * 0.16 - 0.76, b - 0.02, 0.13, 0.24) + dome(a + turn * 0.16 + 0.76, b - 0.02, 0.13, 0.24)
  if (!base) return ear > 0 && !veil ? 0.12 + 0.3 * ear : 0
  const line = 0.44 - 1.25 * max(0, abs(a - s * 0.5) - 0.5) - (hair === 1 ? 0.45 * max(0, abs(a - s * 0.5) - 0.36) : 0) - 0.05 * abs(sin(a * 13 + hair))
  let z = 0.95 * base
  if (b > line || veil && abs(c) > 0.6) {
    z += 0.13 * smooth(0, 0.1, abs(c) > 0.6 && veil ? 1 : b - line)
    if (crown && b > 0.42 && b < 0.68) return z + 0.1 + 0.07 * abs(sin(c * 15))
    if (veil) return z + 0.03 * sin(hypot(a, b - 0.2) * 22)
    return z + 0.05 * sin(atan2(a, b - 0.55) * 11 + hair * 2) * smooth(0.05, 0.3, hypot(a, b - 0.6))
  }
  z += 0.1 * bump(c, b - 0.25, 0.52, 0.075) // brow
  for (const e of [-0.28, 0.28]) z += -0.2 * bump(c - e, b - 0.07, 0.19, 0.13) + 0.17 * bump(c - e, b - 0.06, 0.125, 0.08)
  if (b < 0.26 && b > -0.36) { const k = clamp((0.22 - b) / 0.5, 0, 1); z += (0.09 + 0.24 * k) * exp(-(((c - turn * 0.05) / (0.075 + 0.07 * k)) ** 2)) * smooth(-0.36, -0.27, b) }
  z += -0.13 * bump(c, b + 0.52, 0.21, 0.04) + 0.06 * bump(c, b + 0.44, 0.17, 0.05) + 0.07 * bump(c, b + 0.61, 0.14, 0.05) + 0.07 * bump(c, b + 0.83, 0.18, 0.12)
  if (beard) z += (0.09 + 0.035 * sin(a * 26 + sin(b * 9))) * smooth(-0.16, -0.4, b + 0.5 * max(0, 0.45 - abs(c)) * (b > -0.62 ? 1 : 0)) * (1 - bump(c, b + 0.52, 0.2, 0.09))
  return z
}
/** Head in profile, looking towards +a. */
function profile(a, b, { beard = 0, cap = false, hair = 1 } = {}) {
  const skull = dome(a + 0.08, b - 0.2, 0.86, 0.8), jaw = dome(a - 0.2, b + 0.35, 0.5, 0.6), nose = limb(a, b, 0.7, 0.2, 0.9, -0.14, 0.09, 0.13), chin = beard ? limb(a, b, 0.42, -0.6, 0.5, -1.05, 0.34, 0.16) : dome(a - 0.45, b + 0.72, 0.2, 0.2) * 0.4, peak = cap ? limbs(a, b, [[-0.1, 0.7, 0.55], [0.1, 1.15, 0.34], [0.42, 1.28, 0.16]]) : 0
  const base = max(skull, jaw * 0.95, nose * 3, chin * 1.6, peak * 1.7)
  if (!base) return 0
  let z = 0.8 * base
  const line = a < 0.32 + 0.25 * max(0, b - 0.2) && b > -0.32 + 0.4 * a
  if (cap && b > 0.4) return z + 0.12 + 0.03 * sin(a * 16)
  if (line && hair) return z + 0.12 + 0.05 * sin(atan2(a, b) * 12)
  z += -0.16 * bump(a - 0.5, b - 0.12, 0.17, 0.12) + 0.1 * bump(a - 0.5, b - 0.1, 0.09, 0.06) + 0.1 * bump(a - 0.55, b - 0.34, 0.24, 0.08) - 0.12 * bump(a - 0.72, b + 0.47, 0.18, 0.04)
  return beard && b < -0.3 ? z + 0.04 * sin(a * 24 + b * 8) : z
}

// ------------------------------------------------------------------ figures; unit: the height H of the figure, own left at +u

const HEAD = 0.112, STOUT = 1.24
/** Folds of cloth hanging from (fu, ft): ridges with narrow valleys, fanning out. */
const folds = (u, t, fu, ft, n, ph) => { const a = atan2(u - fu, ft - t + 0.02), w = sin(a * n + ph + 0.8 * sin(a * n * 0.37 + ph * 2)); return (1 - pow(1 - (w * 0.5 + 0.5), 2)) * smooth(0.02, 0.2, hypot(u - fu, ft - t)) }
const drop = (u, n, ph, t) => { const w = sin(u * n + ph + 0.7 * sin(t * 5 + ph)); return 1 - pow(1 - (w * 0.5 + 0.5), 2) }

/** Dignitary in a chlamys pinned on the right shoulder: diagonal edge, slanting hem over the left arm, tablion, tunic below. */
function courtier(u, t, o) {
  let z = 0
  if (t < 0.13) { for (const s of [-1, 1]) { const h = dome(u - s * 0.055 - s * 0.012 * (0.05 - t) * 20, t - 0.03, 0.032, 0.045); if (h) z = max(z, 0.02 + 0.035 * h) } }
  const wide = (0.105 + 0.05 * smooth(0.78, 0.2, t)) * sqrt(clamp((0.815 - t) / 0.055, 0, 1)), q = abs(u) / (wide || 1e-9)
  if (q < 1 && t > 0.075) {
    const round = pow(1 - pow(q, 2.8), 0.45)
    z = max(z, 0.03 + 0.036 * round + 0.02 * drop(u, 78, o.ph, t) * smooth(0.75, 0.55, t)) // long tunic
    if (t > 0.5 && t < 0.525) z += 0.008
    const edge = -0.062 + 0.055 * sin(PI * clamp((0.8 - t) / 0.72, 0, 1)) + o.open, hem = 0.1 + (0.75 + o.lift) * (u + 0.05) + 0.012 * sin(u * 60 + o.ph)
    if (u > edge && t > hem) {
      const tab = t > 0.4 && t < 0.52 && u < edge + 0.075 && u > edge + 0.008
      z = 0.05 + 0.044 * round + (tab ? 0.014 : 0.03 * folds(u, t, -0.07, 0.84, 13, o.ph)) + 0.008 * smooth(0.02, 0.0, min(u - edge, t - hem))
    }
    z = max(z, 0.066 + 1.1 * limb(u, t, 0.115, 0.62, 0.035, 0.53 + o.arm * 0.02, 0.04, 0.026)) // left forearm under the cloth
  }
  const hand = [[-0.015, 0.63], [-0.13, 0.43], [-0.035, 0.52], [0.02, 0.69]][o.arm], el = o.arm === 1 ? [-0.14, 0.58] : [-0.15, 0.56]
  const arm = limbs(u, t, [[-0.095, 0.755, 0.036], [...el, 0.032], [...hand, 0.021]])
  if (arm) z = max(z, 0.07 + 1.05 * arm + 0.004 * sin((u * 0.6 - t) * 62 + o.ph))
  const h = dome(u - hand[0], t - hand[1], 0.026, 0.028)
  if (h) z = max(z, 0.09 + 0.026 * h)
  if (o.arm === 2) { const roll = limb(u, t, hand[0] - 0.03, hand[1] + 0.035, hand[0] + 0.035, hand[1] - 0.04, 0.012); if (roll) z = max(z, 0.108 + roll) }
  const pin = dome(u + 0.066, t - 0.775, 0.017, 0.017)
  return pin ? max(z, 0.1 + 0.02 * pin) : z
}
/** Guardsman: long hair, short belted tunic, spear, oval shield. */
function guard(u, t, o) {
  let z = 0
  for (const s of [-1, 1]) { const h = limbs(u, t, [[s * 0.05, 0.4, 0.045], [s * 0.056, 0.24, 0.032], [s * 0.06, 0.05, 0.022], [s * 0.085, 0.022, 0.024]]); if (h) z = max(z, 0.016 + 1.1 * h) }
  const wide = (t > 0.52 ? 0.105 : 0.095 + 0.07 * smooth(0.5, 0.3, t)) * sqrt(clamp((0.815 - t) / 0.055, 0, 1)), q = abs(u) / (wide || 1e-9)
  if (q < 1 && t > 0.3 + 0.015 * sin(u * 40)) z = max(z, 0.036 + 0.044 * pow(1 - pow(q, 2.8), 0.45) + 0.02 * drop(u, t > 0.52 ? 48 : 66, o.ph, t) + (abs(t - 0.52) < 0.014 ? 0.012 : 0))
  const spear = max(0.009 - abs(u + 0.17), 0)
  if (spear && t < 1.12) z = max(z, 0.05 + spear * 2.4)
  const tip = dome(u + 0.17, t - 1.15, 0.018, 0.06)
  if (tip) z = max(z, 0.05 + 0.02 * tip)
  const arm = limbs(u, t, [[-0.095, 0.75, 0.036], [-0.16, 0.6, 0.03], [-0.17, 0.72, 0.024]])
  if (arm) z = max(z, 0.06 + 1.1 * arm)
  const r = hypot((u - 0.055) / 0.125, (t - 0.42) / 0.215)
  if (r < 1) z = max(z, 0.084 + 0.028 * sqrt(1 - r * r) + (r > 0.88 ? 0.012 : 0) + (r < 0.17 ? 0.026 * sqrt(1 - (r / 0.17) ** 2) : 0) + (r > 0.32 && r < 0.8 ? 0.006 * smooth(-0.3, 0.3, cos(atan2((t - 0.42) / 0.215, (u - 0.055) / 0.125) * 8)) : 0))
  return z
}
/** Dancing girl: hands linked with her neighbours, belted dress flying to one side. */
function dancer(u, t, o) {
  let z = 0
  const sway = o.sway * (0.75 - t) * (0.75 - t) * 0.35, v = u - sway
  for (const s of [-1, 1]) { const h = limbs(u, t, [[s * 0.035 + o.sway * 0.05, 0.2, 0.026], [s * 0.05 + o.sway * 0.09 * (s > 0 ? 1 : 0.4), 0.05, 0.018], [s * 0.05 + o.sway * 0.15, 0.02, 0.018]]); if (h) z = max(z, 0.014 + 1.1 * h) }
  const wide = (t > 0.58 ? lerp(0.078, 0.092, smooth(0.58, 0.72, t)) : 0.078 + 0.12 * pow((0.58 - t) / 0.5, 0.8)) * sqrt(clamp((0.81 - t) / 0.05, 0, 1)), q = abs(v) / (wide || 1e-9)
  if (q < 1 && t > 0.12 + 0.02 * sin(v * 55 + o.ph)) z = max(z, 0.034 + 0.05 * pow(1 - pow(q, 2.4), 0.5) + 0.028 * folds(v, t, 0, t > 0.58 ? 0.95 : 0.74, 13, o.ph) + (abs(t - 0.58) < 0.013 ? 0.013 : 0))
  for (const s of [-1, 1]) { const up = o.arm === 0 && s > 0, h = limbs(u, t, up ? [[0.085, 0.76, 0.028], [0.17, 0.84, 0.023], [0.12, 1.0, 0.017]] : [[s * 0.085, 0.76, 0.028], [s * 0.165, 0.64, 0.022], [s * 0.25, 0.6 + 0.03 * s, 0.017]]); if (h) z = max(z, 0.045 + 1.15 * h) }
  return z
}
/** Workman in a short tunic, leaning into a rope or a bar towards +u. */
function worker(u, t) {
  let z = max(0, ...[limbs(u, t, [[-0.02, 0.42, 0.05], [0.09, 0.27, 0.036], [0.03, 0.06, 0.024], [0.09, 0.025, 0.022]]), limbs(u, t, [[-0.05, 0.42, 0.05], [-0.15, 0.25, 0.034], [-0.27, 0.06, 0.023], [-0.21, 0.025, 0.022]])].map((h) => h && 0.014 + 1.1 * h))
  const body = limbs(u, t, [[-0.05, 0.38, 0.1], [0.0, 0.56, 0.082], [0.075, 0.74, 0.085]])
  if (body && t > 0.3) z = max(z, 0.03 + 0.75 * body + 0.012 * drop(u - 0.4 * t, 80, 1, t) + (abs(t - 0.5 + u * 0.3) < 0.012 ? 0.012 : 0))
  const arm = limbs(u, t, [[0.075, 0.75, 0.036], [0.17, 0.62, 0.028], [0.31, 0.62, 0.02]])
  return arm ? max(z, 0.07 + 1.1 * arm) : z
}
/**
 * One figure of height H standing at (cx, y0), projecting about d. kind: court, king, bust (spectator, only the upper half is ever
 * seen), guard, dancer, worker. Everything about it follows from the seed: size ±6 %, turn and tilt of the head, hair, beard, arms.
 */
const person = (cx, y0, H, d, seed = 0, kind = 'court', s = 1) => {
  const r = (k) => hash(seed * 1.37 + k * 7.7)
  H *= kind === 'king' ? 1 : 1 + 0.12 * (r(1) - 0.5)
  const o = { ph: r(2) * 6, open: 0.03 * (r(3) - 0.5), lift: 0.5 * r(4), arm: Math.floor(r(5) * 4), sway: r(6) < 0.5 ? -1 : 1 }, turn = clamp((r(7) - 0.5) * 2.6, -1, 1), tilt = 0.22 * (r(8) - 0.5), lean = 0.05 * (r(9) - 0.5)
  const look = { beard: kind !== 'dancer' && r(10) < 0.3 ? 1 : 0, hair: kind === 'guard' ? 1 : Math.floor(r(11) * 3) * 2, crown: kind === 'king', veil: kind === 'dancer' && r(12) < 0.4 }
  const body = kind === 'guard' ? guard : kind === 'dancer' ? dancer : kind === 'worker' ? worker : courtier, side = kind === 'worker', hx = side ? 0.12 : lean, hy = side ? 0.86 : 1 - HEAD, hd = HEAD * (kind === 'king' ? 1.12 : 1), c = cos(side ? -0.25 : tilt), n = sin(side ? -0.25 : tilt), k = d / 0.13
  const reach = kind === 'dancer' ? 0.3 : 0.34
  return { head: [cx + hx * H * s, y0 + hy * H, hd * H], x0: cx - reach * H, x1: cx + reach * H, y0, y1: y0 + 1.22 * H, f: (x, y) => {
    const u = ((x - cx) / H) * s, t = (y - y0) / H, a0 = (u - hx) / hd, b0 = (t - hy) / hd, a = a0 * c + b0 * n, b = b0 * c - a0 * n
    let z = body((u - lean * clamp((t - 0.3) / 0.6, 0, 1)) / (kind === 'court' || kind === 'king' || kind === 'bust' ? STOUT : 1.1), t, o)
    const neck = limb(u, t, hx * 0.6, 0.76, hx, hy - hd * 0.5, 0.042, 0.036)
    if (neck) z = max(z, 0.045 + neck)
    if (abs(a) < 1.1 && abs(b) < 1.6) { const h = side ? profile(a, b, { beard: look.beard }) : face(a, b, turn, look); if (h) z = max(z, 0.06 + h * hd * 0.72) }
    return z * k
  } }
}
/** Envoy on one knee, looking towards s, holding out a dish. */
const kneeling = (cx, y0, H, d, s, seed = 1) => ({ head: [cx + 0.1 * H * s, y0 + 0.9 * H, 0.14 * H], x0: cx - 0.7 * H, x1: cx + 0.7 * H, y0, y1: y0 + 1.15 * H, f: (x, y) => {
  const u = ((x - cx) * s) / H, t = (y - y0) / H, r = (k) => hash(seed * 3.1 + k * 5.3)
  let z = 0
  const far = limbs(u, t, [[-0.06, 0.3, 0.085], [0.24, 0.33, 0.062], [0.2, 0.06, 0.036], [0.28, 0.03, 0.03]]), near = limbs(u, t, [[-0.1, 0.27, 0.1], [0.1, 0.07, 0.066], [-0.24, 0.045, 0.036], [-0.32, 0.05, 0.03]])
  if (far) z = max(z, 0.02 + 0.75 * far)
  const body = limbs(u, t, [[-0.1, 0.24, 0.14], [-0.08, 0.45, 0.115], [0.02, 0.68, 0.12]])
  if (body) z = max(z, 0.035 + 0.6 * body + 0.014 * folds(u, t, 0.03, 0.82, 13, seed) + (abs(t - 0.42) < 0.014 ? 0.012 : 0))
  if (near) z = max(z, 0.05 + 0.72 * near + 0.006 * sin((u + t) * 60))
  if (r(1) < 0.6) { const cloak = limbs(u, t, [[-0.1, 0.72, 0.09], [-0.2, 0.45, 0.075], [-0.27, 0.16, 0.07]]); if (cloak) z = max(z, 0.045 + 0.7 * cloak + 0.016 * drop(u + 0.3 * t, 60, seed, t)) }
  const arm = limbs(u, t, [[0.04, 0.7, 0.055], [0.17, 0.52, 0.045], [0.37, 0.58, 0.03]])
  if (arm) z = max(z, 0.08 + 0.9 * arm)
  const dish = t > 0.6 && t < 0.66 && abs(u - 0.39) < 0.09 + (t - 0.6) * 1.1, gift = dome(u - 0.39, t - 0.68, 0.085, 0.07)
  if (dish) z = max(z, 0.1 + 0.03 * dome(u - 0.39, 0, 0.17, 1))
  if (gift && t > 0.64) z = max(z, 0.085 + 0.035 * gift + 0.008 * sin(u * 90) * sin(t * 90))
  const h = profile((u - 0.09) / 0.13, (t - 0.9) / 0.13, { beard: 1, cap: r(2) < 0.55 })
  if (h) z = max(z, 0.055 + h * 0.085)
  return z * d / 0.16
} })
/** Four-horse chariot at a gallop towards s, its driver leaning over the reins with a whip. */
const chariot = (cx, y0, H, d, s, seed = 0) => ({ head: [cx - 0.37 * H * s, y0 + 0.945 * H, 0.09 * H], x0: cx - 1.15 * H, x1: cx + 1.25 * H, y0, y1: y0 + 1.2 * H, f: (x, y) => {
  const u = ((x - cx) * s) / H, t = (y - y0) / H
  let z = 0
  for (let i = 3; i >= 0; i--) {
    const p = hash(seed + i * 3) * 0.12, X = u - 0.3 - i * 0.055, Y = t - i * 0.018 - 0.02 * sin(seed + i * 2), nod = 0.05 * (hash(seed * 2 + i) - 0.5)
    let h = max(limbs(X, Y, [[-0.22, 0.56, 0.12], [0.0, 0.53, 0.112], [0.2, 0.56, 0.12]]), limbs(X, Y, [[0.2, 0.62, 0.1], [0.33, 0.8, 0.066], [0.37, 0.9 + nod, 0.055]]), limbs(X, Y, [[0.37, 0.91 + nod, 0.058], [0.5, 0.81 + nod, 0.034], [0.53, 0.785 + nod, 0.03]]))
    h = max(h, limb(X, Y, 0.35, 0.97 + nod, 0.345, 1.03 + nod, 0.02, 0.008))
    for (const [ax, bx, by, ex, ey] of [[0.24, 0.42 + p, 0.4, 0.4 + p, 0.24], [0.2, 0.36 - p, 0.32, 0.5 - p, 0.2], [-0.26, -0.36 - p, 0.3, -0.52 - p, 0.13], [-0.22, -0.26 + p, 0.28, -0.4 + p, 0.08]]) h = max(h, limbs(X, Y, [[ax, 0.48, 0.062], [bx, by, 0.034], [ex, ey, 0.02], [ex + 0.03, ey - 0.025, 0.026]]))
    const tail = limbs(X, Y, [[-0.32, 0.62, 0.03], [-0.44, 0.6, 0.036], [-0.54, 0.48, 0.02]])
    h = max(h, tail)
    if (h) z = max(z, 0.03 + (3 - i) * 0.026 + 0.55 * h + (tail === h ? 0.006 * sin(Y * 160) : 0) + (Y > 0.66 && X < 0.33 && X > 0.12 && h < 0.05 ? 0.007 * sin(X * 150 + Y * 90) : 0))
    if (h && abs(X - 0.17 - (Y - 0.5) * 0.15) < 0.012) z += 0.007 // girth
  }
  const wx = u + 0.5, wr = hypot(wx, t - 0.2)
  if (wr < 0.2) { const spoke = abs(sin(atan2(t - 0.2, wx) * 3 + 0.4)) * wr; z = max(z, 0.05, wr > 0.155 ? 0.13 : wr < 0.035 ? 0.145 : spoke < 0.018 ? 0.115 : 0) }
  if (abs(wx - 0.06) < 0.15 && t > 0.3 && t < 0.56 - 0.5 * abs(wx + 0.02)) z = max(z, 0.1 + 0.008 * sin(wx * 80) * sin(t * 80))
  const pole = limb(u, t, -0.42, 0.33, 0.1, 0.5, 0.013)
  if (pole) z = max(z, 0.1 + pole)
  const body = limbs(u, t, [[-0.5, 0.42, 0.07], [-0.49, 0.6, 0.065], [-0.42, 0.78, 0.07]]), arm = limbs(u, t, [[-0.41, 0.79, 0.034], [-0.3, 0.68, 0.026], [-0.17, 0.7, 0.018]]), whip = limbs(u, t, [[-0.45, 0.8, 0.034], [-0.58, 0.88, 0.024], [-0.53, 1.0, 0.018]])
  if (body) z = max(z, 0.07 + 0.75 * body + (t > 0.52 && t < 0.72 ? 0.007 * sin(t * 170) : 0.01 * drop(u, 70, 0, t)))
  if (arm) z = max(z, 0.11 + arm)
  if (whip) z = max(z, 0.08 + whip)
  const lash = limbs(u, t, [[-0.53, 1.0, 0.009], [-0.3, 1.12, 0.008], [-0.02, 1.08, 0.007]]), rein = limb(u, t, -0.17, 0.7, 0.62, 0.8, 0.007)
  if (lash) z = max(z, 0.03 + lash * 1.5)
  if (rein) z = max(z, 0.115 + rein)
  const h = profile((u + 0.37) / 0.085, (t - 0.945) / 0.085, { cap: false })
  if (h) z = max(z, 0.075 + h * 0.06)
  return z * d / 0.15
} })

// ------------------------------------------------------------------ the slabs

/** Slab w × h, x from −w/2, y from 0, whose front stands out by z(x, y); heads = [x, y, radius] are to be meshed more finely. */
const slab = (w, h, cell, list, frame, front, counts) => ({ w, h, cell, z: compose(list, frame, front), heads: list.filter((q) => q.head).map((q) => q.head), counts })
/** Layers from the back to the front: each figure covers what lies behind it. frame lies behind all, front before all. */
const compose = (list, frame, front) => (x, y) => {
  let z = frame ? frame(x, y) : 0
  for (const q of list) if (x > q.x0 && x < q.x1 && y >= q.y0 && y < q.y1) { const h = q.f(x, y); if (h > 0) z = max(h, z * 0.55) }
  if (front) z = max(z, front(x, y))
  // weathering: worn unevenly, a few knocks
  const chip = smooth(0.93, 0.995, sin(x * 9.3 + sin(y * 7.1) * 2.3) * sin(y * 10.7 + sin(x * 5.9) * 2.1))
  return z * (0.96 + 0.04 * sin(x * 11 + sin(y * 9) * 2) - 0.16 * chip)
}
const row = (n, x0, x1, y, H, d, kind, seed) => Array.from({ length: n }, (_, i) => { const q = i * 3.17 + seed * 11.3; return person(lerp(x0, x1, (i + 0.5) / n) + 0.024 * (hash(q) - 0.5), y + 0.02 * (hash(q + 1) - 0.5), H, d, q, typeof kind === 'function' ? kind(i) : kind) })
/** Water organ: chest with panels, pipes in falling lengths held by two bars. */
const organ = (cx, s) => ({ x0: cx - 0.2, x1: cx + 0.2, y0: 0.07, y1: 0.56, f: (x, y) => {
  const u = (x - cx) * s, t = y - 0.07, pipe = (((u + 0.165) / 0.03) % 1 + 1) % 1, k = Math.floor((u + 0.165) / 0.03), len = 0.44 - 0.018 * k
  if (t < 0.16 && abs(u) < 0.185) return 0.05 + (abs(u) < 0.16 && t > 0.03 && t < 0.13 ? -0.012 : 0) + (t > 0.145 || t < 0.015 ? 0.012 : 0)
  if (abs(u) < 0.165 && t < len) return (abs(t - 0.24) < 0.012 || abs(t - 0.24 + (u + 0.165) * 0.2) < 0.01 ? 0.052 : 0) || 0.022 + 0.022 * sqrt(max(0, 1 - (2 * pipe - 1) ** 2)) - (abs(t - 0.185) < 0.008 && abs(pipe - 0.5) < 0.25 ? 0.014 : 0)
  return 0
} })
/** The lower rows end behind the ledge under them. */
const above = (y, list) => list.map((q) => ({ ...q, y0: max(q.y0, y) }))
function courtSide(side) {
  const W = 2.86, top = 2.36, f = [], kings = side % 2 ? 3 : 4, bx = 0.56
  // imperial box in the middle of the upper zone, court and guards on both sides in two tiers
  for (const s of [-1, 1]) f.push(...row(5, s * 0.62, s * 1.4, 1.7, 0.57, 0.05, (i) => (i % 2 ? 'guard' : 'bust'), side + s * 3), ...row(4, s * 0.62, s * 1.39, 1.37, 0.64, 0.07, (i) => (i === 3 ? 'guard' : 'court'), side * 2 + s * 5 + 1))
  f.push(...row(kings, -0.51, 0.51, 1.44, 0.7, 0.07, 'king', side + 20))
  if (side === 0) f.push(...above(0.55, [...row(13, -1.41, 1.41, 0.63, 0.63, 0.046, 'bust', 4), ...row(12, -1.36, 1.36, 0.4, 0.66, 0.058, 'bust', 9)]), organ(-1.19, 1), organ(1.19, -1), ...row(8, -0.97, 0.97, 0.065, 0.46, 0.06, 'dancer', 2))
  else if (side === 2) f.push(...row(13, -1.4, 1.4, 0.63, 0.63, 0.042, (i) => (i % 3 ? 'bust' : 'guard'), 6), ...row(11, -1.36, 1.36, 0.36, 0.63, 0.052, 'bust', 13), ...[-1.02, -0.6, -0.2].map((x, i) => kneeling(x, 0.065, 0.66, 0.072, 1, i + 1)), ...[1.04, 0.63, 0.22].map((x, i) => kneeling(x, 0.065, 0.66, 0.072, -1, i + 5)))
  else f.push(...row(13, -1.41, 1.4, 0.62, 0.64, 0.044, 'bust', 5 + side), ...row(12, -1.38, 1.4, 0.36, 0.66, 0.055, 'bust', 8 + side), ...row(11, -1.4, 1.4, 0.09, 0.68, 0.068, 'court', 1 + side))
  const frame = (x, y) => max(0.085 * smooth(1.4, 1.425, abs(x)), 0.085 * smooth(2.31, 2.335, y), abs(x) < bx && y > 1.38 && y < 2.2 ? -0.012 : 0)
  const front = (x, y) => {
    let z = 0
    if (abs(x) < bx + 0.06 && y > 1.36 && y < 2.32) {
      for (const c of [-bx, bx]) { const q = abs(x - c); if (q < 0.03 && y > 1.36 && y < 2.12) z = max(z, 0.055 + 0.03 * sqrt(1 - (q / 0.03) ** 2)); if (q < 0.03 + max(0, y - 2.07) * 0.35 && y > 2.07 && y < 2.15) z = max(z, 0.082 + 0.006 * sin(x * 220)); if (q < 0.044 && y < 1.4) z = max(z, 0.09) }
      const arc = 2.15 + 0.13 * (1 - (x / bx) ** 2)
      if (y > arc - 0.035 && y < arc + 0.03 && abs(x) < bx + 0.05) z = max(z, y > arc ? 0.088 : 0.074)
      // parapet of crossed bars, open between them
      if (y > 1.37 && y < 1.55 && abs(x) < bx) { const c = (v) => abs(((v / 0.112) % 1 + 1) % 1 - 0.5), bar = y < 1.392 || y > 1.527 || max(c(x + y), c(x - y)) > 0.41; z = max(z, bar ? 0.086 : 0.05) }
    }
    for (const [a, b, d] of [[1.29, 1.37, 0.074], [side === 0 ? 0.53 : 0.066, side === 0 ? 0.57 : 0.09, 0.06], [0, 0.066, 0.078]]) if (y > a && y < b && !(y > 1.3 && abs(x) < bx + 0.03)) z = max(z, d - (y > b - 0.02 ? 0 : 0.012))
    return z
  }
  return slab(W, top, 0.0032, f, frame, front, [24500, 3000, 300])
}
const border = (x, y) => (y < 0.08 || y > 0.79 || abs(x) > 1.56 ? 0.055 : 0)
/** Turning post on the spine of the race: three cones on a drum. */
const meta = (cx) => ({ x0: cx - 0.1, x1: cx + 0.1, y0: 0.08, y1: 0.62, f: (x, y) => { let z = 0; for (const o of [-0.045, 0.045, 0]) { const w = 0.034 * (1 - clamp((y - 0.24) / 0.36, 0, 0.86)), q = abs(x - cx - o) / w; if (y > 0.24 && q < 1) z = max(z, 0.026 + (o ? 0 : 0.012) + 0.02 * sqrt(1 - q * q)) } return y < 0.26 && abs(x - cx) < 0.09 ? 0.052 : z } })
export const reliefs = {}
for (const side of [0, 1, 2, 3]) reliefs['base-' + side] = () => courtSide(side)
reliefs['base-race'] = () => slab(3.2, 0.84, 0.0034, [meta(-1.46), chariot(-0.92, 0.09, 0.56, 0.056, 1, 3), chariot(-0.0, 0.1, 0.56, 0.056, 1, 8), chariot(0.92, 0.09, 0.56, 0.056, 1, 14)], border, null, [9000, 1500, 200])
reliefs['base-raising'] = () => slab(3.2, 0.84, 0.0034, [
  // the shaft lies on its sledge and is hauled by gangs on both sides, with a capstan at each end
  { x0: -0.62, x1: 0.72, y0: 0.08, y1: 0.6, f: (x, y) => { const k = (x + 0.6) / 1.3, w = lerp(0.095, 0.06, k), q = abs(y - 0.33 - 0.05 * k), tip = x > 0.58 ? (0.7 - x) / 0.12 : 1; if (q < w * tip) return 0.058 + (q > w * tip - 0.012 ? -0.012 : 0) - (abs(sin(x * 27)) < 0.5 && q < w * 0.55 ? 0.008 : 0); return x < 0.62 && y > 0.15 && y < 0.25 && x > -0.56 ? 0.04 : x < 0.55 && x > -0.5 && y <= 0.15 ? 0.036 * dome(((x + 0.5) % 0.21) - 0.1, y - 0.115, 0.04, 0.036) : 0 } },
  { x0: -1.5, x1: 1.5, y0: 0.2, y1: 0.7, f: (x, y) => (abs(x) > 0.55 && abs(y - 0.44 + 0.03 * sin(x * 3)) < 0.011 ? 0.034 + 0.005 * sin(x * 150 + y * 200) : 0) },
  ...[-1.4, 1.42].map((cx) => ({ x0: cx - 0.13, x1: cx + 0.13, y0: 0.08, y1: 0.6, f: (x, y) => { const q = abs(x - cx); return q < 0.045 ? 0.03 + 0.03 * sqrt(1 - (q / 0.045) ** 2) + (abs(y - 0.44) < 0.05 ? 0.008 * sin(y * 260) : 0) : y > 0.5 && y < 0.53 && q < 0.13 ? 0.045 : 0 } })),
  ...[-1.18, -0.96, -0.76].map((x, i) => person(x, 0.09, 0.56, 0.055, 31 + i * 5, 'worker', -1)), ...[0.86, 1.05, 1.24].map((x, i) => person(x, 0.09, 0.56, 0.055, 51 + i * 5, 'worker', 1)), person(-0.05, 0.09, 0.62, 0.06, 77, 'court'),
], border, null, [7000, 1400, 200])
