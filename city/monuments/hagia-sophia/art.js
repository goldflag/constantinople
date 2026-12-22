// Figural mosaics, drawn tessera by tessera (see Cartoon in lib.js). Compositions follow the surviving mosaics and early descriptions;
// every line is drawn here, nothing is copied from a photograph.
import { M } from '../../kit/materials.js'
import { random } from '../../kit/geom.js'
import { PI, TAU, abs, cos, floor, hypot, lerp, max, min, sin, sqrt } from './math.js'
import { D } from './dims.js'
import { Cartoon, archivolt, border, halo, plane, stone, tile } from './lib.js'

const SKIN = 0xd2a486, SKIN_D = 0xa8755a, SKIN_L = 0xecccb2, LINE = 0x4a2a22
/** Cloth: a base colour broken into long folds by darker and lighter stripes. */
const folds = (base, dark, light, { f = 9, x0 = 0, tilt = 0.25, k = 1, gold = 0 } = {}) => (x, y) => {
  const s = sin(((x - x0) * f + y * tilt * f * 0.3 + 0.9 * sin(y * 1.7 * k + x * 2)) * 2)
  if (gold && s > 0.86) return 'gold'
  return s > 0.62 ? light : s < -0.55 ? dark : base
}
const WHITE = [0xe6e0d0, 0xb7bdbd, 0xfaf6ea], BLUE = [0x28406f, 0x18274a, 0x4a6b9c], PURPLE = [0x5b2c4c, 0x371a32, 0x84506e], RED = [0x9a3a2c, 0x6a2420, 0xc06a50]
const GOLD = [0xc99a45, 0x8f6426, 0xe9cb84], GREEN = [0x4d7250, 0x2f4a38, 0x7b9c70]

/** Head with halo. x,y = middle of the face, r = half its width. */
function headOf(c, x, y, r, { hair = 0x5a3a26, beard = 0, halo = 'gold', rim = 'red', cross = false, veil = 0, turn = 0, R = 2.25 } = {}) {
  if (halo) {
    c.ellipse(x, y + r * 0.1, r * R * 1.09, r * R * 1.09, rim)
    c.ellipse(x, y + r * 0.1, r * R * 1.0, r * R * 1.0, 'white')
    c.ellipse(x, y + r * 0.1, r * R * 0.93, r * R * 0.93, halo === 'gold' ? 'gold' : halo)
    if (cross) for (const a of [0, PI / 2, PI]) c.poly([[-0.17, 1.0], [0.17, 1.0], [0.26, R * 0.93], [-0.26, R * 0.93]].map(([u, v]) => { const b = a - PI / 2; return [x + r * (u * cos(b) - v * sin(b)), y + r * 0.1 + r * (u * sin(b) + v * cos(b))] }), 0x9a3a2c)
  }
  if (veil) {
    c.ellipse(x, y + r * 0.22, r * 1.42, r * 1.62, veil)
    c.poly([[x - r * 1.42, y + r * 0.2], [x + r * 1.42, y + r * 0.2], [x + r * 1.75, y - r * 1.9], [x - r * 1.75, y - r * 1.9]], veil)
    c.ellipse(x, y + r * 0.18, r * 1.12, r * 1.4, 0xd8d2c4)
  } else if (hair) c.ellipse(x, y + r * 0.28, r * 1.2, r * 1.34, hair)
  // Neck, face, shadow on one side.
  c.poly([[x - r * 0.45, y - r * 1.9], [x + r * 0.45, y - r * 1.9], [x + r * 0.45, y - r * 0.6], [x - r * 0.45, y - r * 0.6]], SKIN_D)
  if (beard) c.ellipse(x, y - r * 0.55, r * 0.92, r * 1.15, beard)
  c.ellipse(x, y, r * 0.92, r * 1.24, (u, v) => (u * (turn < 0 ? -1 : 1) > 0.62 || v < -0.86 ? SKIN_D : u * u + (v - 0.1) ** 2 < 0.22 ? SKIN_L : SKIN))
  if (hair && !veil) c.ellipse(x, y + r * 1.02, r * 0.78, r * 0.36, hair)
  if (beard) c.ellipse(x, y - r * 0.95, r * 0.62, r * 0.55, beard), c.ellipse(x, y - r * 0.6, r * 0.34, r * 0.1, 0xb06a58)
  const t = r * 0.13
  for (const s of [-1, 1]) {
    c.line([[x + s * r * 0.16, y + r * 0.42], [x + s * r * 0.42, y + r * 0.5], [x + s * r * 0.68, y + r * 0.36]], t, LINE)
    c.ellipse(x + s * r * 0.4, y + r * 0.2, r * 0.22, r * 0.12, 0xf4ecdc)
    c.ellipse(x + s * r * 0.4 + turn * r * 0.08, y + r * 0.2, r * 0.1, r * 0.13, 0x2a1a18)
  }
  c.line([[x + r * 0.08, y + r * 0.4], [x + r * 0.1, y - r * 0.16], [x - r * 0.08, y - r * 0.24]], t, SKIN_D)
  if (!beard) c.line([[x - r * 0.24, y - r * 0.55], [x + r * 0.24, y - r * 0.55]], t * 1.2, 0xa84a3c)
}
const hand = (c, x, y, r, up = true) => {
  c.ellipse(x, y, r, r * 1.15, SKIN)
  for (const k of [-0.6, -0.1, 0.4]) c.line([[x + r * k, y], [x + r * k * 1.15, y + (up ? r * 2.1 : -r * 1.9)]], r * 0.42, SKIN_L)
}
const book = (c, x, y, w, h) => {
  c.poly([[x - w / 2 - 0.02, y - h / 2 - 0.02], [x + w / 2 + 0.02, y - h / 2 - 0.02], [x + w / 2 + 0.02, y + h / 2 + 0.02], [x - w / 2 - 0.02, y + h / 2 + 0.02]], LINE)
  c.poly([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], 'gold')
  for (const [u, v, k] of [[0, 0, 'red'], [-0.32, 0.36, 'blue'], [0.32, 0.36, 'green'], [-0.32, -0.36, 'green'], [0.32, -0.36, 'blue']]) c.ellipse(x + u * w, y + v * h, w * 0.12, w * 0.12, k)
}

// ---------------------------------------------------------------- figures

/** Bishop standing in a niche: white phelonion, omophorion with crosses, gospel book. */
function bishop(i) {
  const W = 1.6, c = new Cartoon(W, 2.55, 0.033), x = W / 2, r = random(40 + i)
  const age = r(), hair = age > 0.55 ? 0xcfcac0 : age > 0.25 ? 0x8a7f74 : 0x4a3426, long = r() > 0.4
  // Green ground under the feet.
  c.poly([[0, 0], [W, 0], [W, 0.2], [0, 0.2]], (u, v) => (sin(u * 23) + sin(v * 60) > 0.9 ? 'leaf' : 'green'))
  c.poly([[x - 0.3, 0.12], [x + 0.3, 0.12], [x + 0.33, 1.2], [x - 0.33, 1.2]], folds(0xd9d2c2, 0xa6a29a, 0xf0ebdd, { f: 14, x0: x }))
  for (const s of [-1, 1]) c.line([[x + s * 0.1, 0.16], [x + s * 0.12, 1.0]], 0.045, s > 0 ? 0x8c3a34 : 0x8c3a34), c.ellipse(x + s * 0.13, 0.1, 0.09, 0.05, 0x3a2622)
  const tone = [WHITE, [0xd8c9b0, 0xa28f78, 0xf0e6d2], [0xc4b7c0, 0x8c7e8c, 0xe4dbe2]][i % 3]
  c.poly([[x - 0.42, 0.62], [x - 0.22, 0.34], [x + 0.24, 0.34], [x + 0.42, 0.62], [x + 0.44, 1.3], [x + 0.3, 1.74], [x, 1.84], [x - 0.3, 1.74], [x - 0.44, 1.3]], folds(...tone, { f: 11, x0: x, tilt: 0.6 }))
  // Omophorion.
  c.line([[x - 0.3, 1.6], [x - 0.05, 1.42], [x + 0.05, 1.42], [x + 0.3, 1.6]], 0.16, 0xf6f2e6)
  c.line([[x, 1.45], [x - 0.01, 0.5]], 0.17, 0xf6f2e6)
  for (const [u, v] of [[x, 1.3], [x, 0.98], [x, 0.66], [x - 0.24, 1.56], [x + 0.24, 1.56]]) c.line([[u - 0.055, v], [u + 0.055, v]], 0.035, 0x2a2430), c.line([[u, v - 0.06], [u, v + 0.06]], 0.035, 0x2a2430)
  book(c, x + 0.25, 1.12, 0.26, 0.34)
  hand(c, x + 0.23, 0.92, 0.055)
  hand(c, x - 0.21, 1.2, 0.055)
  headOf(c, x, 2.0, 0.125, { hair, beard: hair, R: 2.0 })
  if (long) c.poly([[x - 0.09, 1.92], [x + 0.09, 1.92], [x, 1.62]], hair)
  // Name in vertical letters on both sides.
  const rr = random(7 + i)
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) letter(c, x + s * 0.6, 1.95 - k * 0.17, 0.1, floor(rr() * 9))
  return c
}
/** Greek capital made of a few strokes. */
function letter(c, x, y, h, k, col = 0x2a1f2a) {
  const w = h * 0.36, t = h * 0.2, L = [
    [[[-1, -1], [-1, 1]], [[1, -1], [1, 1]], [[-1, 0], [1, 0]]], [[[-1, -1], [0, 1], [1, -1]], [[-0.5, -0.3], [0.5, -0.3]]], [[[-1, -1], [-1, 1], [1, 1], [1, -1]]],
    [[[-1, -1], [0, 1], [1, -1]]], [[[-1, 1], [1, 1]], [[0, 1], [0, -1]]], [[[1, 1], [-1, 1], [-1, -1], [1, -1]]], [[[-1, 1], [1, -1]], [[-1, -1], [1, 1]]],
    [[[1, 1], [-1, 1], [-1, -1], [1, -1]], [[-1, 0], [0.7, 0]]], [[[-1, -1], [-1, 1], [1, -1], [1, 1]]],
  ][k % 9]
  for (const p of L) c.line(p.map(([u, v]) => [x + u * w, y + (v * h) / 2]), t, col)
}
/** The Virgin enthroned with the Child, on a jewelled bench throne without a back. */
function theotokos() {
  const W = 3.9, c = new Cartoon(W, 5.0, 0.04), x = W / 2
  // Footstool and throne.
  c.poly([[x - 1.05, 0.0], [x + 1.05, 0.0], [x + 0.9, 0.42], [x - 0.9, 0.42]], (u, v) => (v < 0.1 || v > 0.33 ? LINE : sin(u * 22) > 0.6 ? 'red' : 'gold'))
  c.poly([[x - 1.55, 0.3], [x + 1.55, 0.3], [x + 1.55, 1.85], [x - 1.55, 1.85]], (u, v) => {
    const e = abs(u - x)
    if (e > 1.48 || v < 0.38 || abs(v - 1.4) < 0.05) return LINE
    return v > 1.4 ? (sin(u * 18) > 0.55 ? 'blue' : 'gold') : e > 1.2 ? (sin(v * 17) > 0.4 ? 'green' : 'gold') : 0x7a4a22
  })
  c.ellipse(x, 1.95, 1.62, 0.27, 0x3d6a4a)
  c.ellipse(x, 2.12, 1.45, 0.24, (u) => (abs(u) > 0.86 ? 'gold' : 0x9a3a2c))
  // Skirt spreading over the knees, then the mantle.
  const deep = folds(...BLUE, { f: 4.4, x0: x, tilt: 0.7, k: 1.4 })
  c.poly([[x - 0.62, 0.36], [x + 0.62, 0.36], [x + 0.98, 1.5], [x + 0.92, 2.3], [x - 0.92, 2.3], [x - 0.98, 1.5]], folds(0x1d3158, 0x111d38, 0x3a5a8a, { f: 5, x0: x, tilt: 0.1 }))
  for (const s of [-1, 1]) c.ellipse(x + s * 0.3, 0.42, 0.18, 0.09, 0x8c2f2a)
  c.poly([[x - 1.0, 1.35], [x - 0.5, 1.05], [x + 0.5, 1.05], [x + 1.0, 1.35], [x + 0.98, 2.4], [x + 0.72, 3.25], [x + 0.36, 3.55], [x - 0.36, 3.55], [x - 0.72, 3.25], [x - 0.98, 2.4]], deep)
  for (const s of [-1, 1]) c.ellipse(x + s * 0.66, 1.86, 0.34, 0.4, (u, v) => (u * u + v * v < 0.35 ? 0x4a6b9c : 0x28406f))
  headOf(c, x, 3.98, 0.24, { hair: 0, veil: 0x223a66, R: 2.35 })
  for (const [u, v] of [[0, 0.55], [-0.62, -0.72], [0.62, -0.72]]) c.line([[x + u - 0.07, 3.98 + v], [x + u + 0.07, 3.98 + v]], 0.045, 'gold'), c.line([[x + u, 3.91 + v], [x + u, 4.05 + v]], 0.045, 'gold')
  // The Child on her lap, in gold.
  c.poly([[x - 0.3, 1.45], [x + 0.32, 1.45], [x + 0.36, 2.1], [x + 0.24, 2.6], [x - 0.24, 2.6], [x - 0.34, 2.1]], folds(...GOLD, { f: 11, x0: x, tilt: 0.9 }))
  for (const s of [-1, 1]) c.ellipse(x + s * 0.13, 1.42, 0.08, 0.06, SKIN)
  headOf(c, x, 2.85, 0.15, { hair: 0x6a4526, cross: true, R: 1.95 })
  c.line([[x - 0.26, 2.42], [x - 0.42, 2.2], [x - 0.3, 2.05]], 0.1, 0xc99a45)
  hand(c, x - 0.3, 2.12, 0.055)
  c.line([[x + 0.15, 2.0], [x + 0.3, 2.3]], 0.09, 0xf0e8d4)
  // Her hands, one on his shoulder and one at his knee.
  hand(c, x + 0.36, 2.52, 0.1, false)
  hand(c, x - 0.38, 1.72, 0.1, false)
  return c
}
/** Archangel in court dress with loros-like border, staff and globe, wings reaching to the ankles. */
function archangel(flip) {
  const W = 3.5, c = new Cartoon(W, 4.9, 0.042), x = W / 2, s = flip ? -1 : 1
  for (const e of [-1, 1]) {
    c.poly([[x + e * 0.25, 3.5], [x + e * 0.85, 4.05], [x + e * 1.3, 3.55], [x + e * 1.42, 2.4], [x + e * 1.18, 1.1], [x + e * 0.86, 0.5], [x + e * 0.62, 1.4], [x + e * 0.42, 2.6]], (u, v) => {
      const q = abs(u - x), band = sin((v * 1.3 + q * 2.4) * 7)
      if (q > 1.05 + 0.14 * sin(v * 2)) return band > 0.3 ? 0xf0eadb : 0xb9c4cc
      return v > 3.3 ? (band > 0 ? 'gold' : 0xb98a3c) : band > 0.55 ? 0xe9d9b0 : band < -0.6 ? 0x3f6b48 : 0x6f8fae
    })
  }
  c.poly([[x - 0.42, 0.12], [x + 0.42, 0.12], [x + 0.46, 2.2], [x - 0.46, 2.2]], folds(...WHITE, { f: 8, x0: x }))
  c.poly([[x - 0.6, 0.75], [x - 0.1, 0.4], [x + 0.55, 0.9], [x + 0.62, 2.6], [x + 0.5, 3.3], [x, 3.5], [x - 0.5, 3.3], [x - 0.6, 2.4]], folds(...[0xe4dcc8, 0xa9b3b4, 0xfcf7ea], { f: 6, x0: x, tilt: 1.1 }))
  c.line([[x + s * 0.44, 3.2], [x + s * 0.1, 2.3], [x - s * 0.35, 1.7], [x - s * 0.42, 0.9]], 0.2, 'gold')
  c.line([[x + s * 0.44, 3.2], [x + s * 0.1, 2.3], [x - s * 0.35, 1.7], [x - s * 0.42, 0.9]], 0.07, 0x8c2f2a)
  for (const e of [-1, 1]) c.ellipse(x + e * 0.2, 0.12, 0.15, 0.09, 0x8c2f2a)
  // Staff and globe.
  c.line([[x - s * 0.95, 0.15], [x - s * 0.82, 4.3]], 0.055, 0x8c2f2a)
  c.ellipse(x - s * 0.82, 4.32, 0.11, 0.11, 'gold')
  c.line([[x - s * 0.45, 2.9], [x - s * 0.8, 2.35]], 0.24, 0xe4dcc8)
  hand(c, x - s * 0.86, 2.35, 0.09, false)
  c.ellipse(x + s * 0.72, 2.35, 0.3, 0.3, (u, v, d) => (d > 0.86 ? 0x2a3a58 : u + v < -0.5 ? 0x5a84a8 : 0x9cc0d4))
  c.line([[x + s * 0.72, 2.2], [x + s * 0.72, 2.52]], 0.05, 'gold')
  c.line([[x + s * 0.6, 2.4], [x + s * 0.84, 2.4]], 0.05, 'gold')
  hand(c, x + s * 0.72, 2.0, 0.09, true)
  headOf(c, x, 3.95, 0.25, { hair: 0x6a4526, R: 2.1 })
  for (const e of [-1, 1]) c.line([[x + e * 0.24, 4.2], [x + e * 0.5, 4.02], [x + e * 0.62, 3.86]], 0.05, 0xf4ecdc)
  return c
}
/** Christ enthroned, an emperor at his feet, the Virgin and an angel in medallions: lunette 4.7 m wide. */
function imperial() {
  const R = 2.35, c = new Cartoon(2 * R, R, 0.0235), x = R
  const inside = (u, v) => hypot(u - R, v) < R - 0.02
  c.poly([[0, 0], [2 * R, 0], [2 * R, R], [0, R]], (u, v) => (inside(u, v) ? (v < 0.26 ? (sin(u * 9) * sin(v * 40) > 0.5 ? 'leaf' : 'green') : 'gold') : null))
  // Lyre-backed throne and cushion.
  c.poly([[x - 0.52, 0.3], [x + 0.52, 0.3], [x + 0.52, 0.86], [x - 0.52, 0.86]], (u, v) => (abs(u - x) > 0.46 || abs(v - 0.7) < 0.03 ? LINE : sin(u * 40) > 0.5 ? 'red' : 0xb98a3c))
  c.poly([[x - 0.42, 0.86], [x + 0.42, 0.86], [x + 0.55, 1.62], [x + 0.38, 1.72], [x - 0.38, 1.72], [x - 0.55, 1.62]], (u, v) => (abs(u - x) > 0.3 + (v - 0.86) * 0.12 ? (sin(v * 34) > 0 ? 'white' : 0xb98a3c) : 0x7c8a9a))
  c.ellipse(x, 0.92, 0.55, 0.1, 0x3d6a4a)
  c.poly([[x - 0.46, 0.06], [x + 0.46, 0.06], [x + 0.4, 0.24], [x - 0.4, 0.24]], 0xb98a3c)
  // Christ in white and silver.
  c.poly([[x - 0.27, 0.24], [x + 0.27, 0.24], [x + 0.42, 0.8], [x + 0.36, 1.2], [x + 0.26, 1.52], [x - 0.26, 1.52], [x - 0.36, 1.2], [x - 0.42, 0.8]], folds(0xe2dccb, 0x8f9aa2, 0xfbf7ea, { f: 13, x0: x, tilt: 0.9, k: 2 }))
  c.line([[x + 0.24, 1.46], [x - 0.05, 1.05], [x - 0.3, 0.8]], 0.12, 0xf6f2e6)
  for (const s of [-1, 1]) c.ellipse(x + s * 0.12, 0.23, 0.07, 0.045, SKIN)
  headOf(c, x, 1.78, 0.115, { hair: 0x4a2f22, beard: 0x5a3a28, cross: true, R: 2.0 })
  c.line([[x - 0.27, 1.38], [x - 0.42, 1.22], [x - 0.34, 1.36]], 0.1, 0xd8d2c2)
  hand(c, x - 0.34, 1.34, 0.045)
  c.poly([[x + 0.12, 0.92], [x + 0.46, 0.97], [x + 0.44, 1.26], [x + 0.1, 1.21]], 0xf8f4e8)
  for (let k = 0; k < 4; k++) c.line([[x + 0.16, 1.16 - k * 0.06], [x + 0.4, 1.2 - k * 0.06]], 0.02, 0x3a2a2a)
  // The emperor, bent to the ground.
  const e = 0.95
  c.poly([[e - 0.52, 0.12], [e + 0.1, 0.12], [e + 0.42, 0.2], [e + 0.46, 0.34], [e + 0.16, 0.62], [e - 0.2, 0.72], [e - 0.5, 0.5]], folds(...GREEN, { f: 11, x0: e, tilt: 0.7 }))
  c.poly([[e - 0.52, 0.12], [e - 0.1, 0.12], [e - 0.02, 0.5], [e - 0.32, 0.62], [e - 0.52, 0.44]], folds(0xcfc6ae, 0x9b8f78, 0xefe8d4, { f: 12, x0: e }))
  c.line([[e + 0.34, 0.34], [e + 0.66, 0.24]], 0.09, 0xcfc6ae)
  hand(c, e + 0.7, 0.24, 0.035)
  c.ellipse(e + 0.36, 0.6, 0.27, 0.27, 'red')
  c.ellipse(e + 0.36, 0.6, 0.245, 0.245, 'gold')
  headOf(c, e + 0.36, 0.58, 0.1, { hair: 0x5a4030, beard: 0x6a5040, halo: 0, turn: 1 })
  c.poly([[e + 0.24, 0.7], [e + 0.48, 0.7], [e + 0.5, 0.8], [e + 0.22, 0.8]], (u) => (sin(u * 60) > 0.2 ? 'gold' : 'red'))
  // Medallions.
  for (const [mx, k] of [[x - 1.12, 0], [x + 1.12, 1]]) {
    const y = 1.24, q = 0.42
    c.ellipse(mx, y, q, q, 'white')
    c.ellipse(mx, y, q * 0.93, q * 0.93, k ? 0x7f97a8 : 0xb9b2a0)
    c.ellipse(mx, y, q * 0.86, q * 0.86, k ? 0xa9bcc6 : 0xd0c8b4)
    c.poly([[mx - 0.27, y - 0.28], [mx + 0.27, y - 0.28], [mx + 0.2, y - 0.06], [mx, y + 0.02], [mx - 0.2, y - 0.06]], folds(...(k ? WHITE : BLUE), { f: 16, x0: mx }))
    headOf(c, mx, y + 0.13, 0.085, k ? { hair: 0x6a4526, R: 1.9 } : { hair: 0, veil: 0x28406f, R: 1.9 })
  }
  for (let k = 0; k < 3; k++) letter(c, x - 0.72 + k * 0.1, 1.92 - abs(k - 1) * 0.0, 0.08, k), letter(c, x + 0.52 + k * 0.1, 1.92, 0.08, k + 4)
  // Nothing outside the arch.
  return c.each(0, 0, 2 * R, R, (u, v) => (inside(u, v) ? null : 'clear'))
}
/** The Virgin between Justinian, who offers the church, and Constantine, who offers the city. */
function donors() {
  const R = 1.78, H = 1.74, c = new Cartoon(2 * R, H, 0.0225), x = R, inside = (u, v) => hypot((u - R) / R, v / H) < 0.99
  c.poly([[0, 0], [2 * R, 0], [2 * R, H], [0, H]], (u, v) => (inside(u, v) ? (v < 0.2 ? (v < 0.1 ? 'green' : 'leaf') : 'gold') : null))
  c.poly([[x - 0.4, 0.2], [x + 0.4, 0.2], [x + 0.4, 0.74], [x - 0.4, 0.74]], (u, v) => (abs(u - x) > 0.35 ? LINE : sin(u * 44) * sin(v * 40) > 0.4 ? 'blue' : 0xb98a3c))
  c.ellipse(x, 0.76, 0.42, 0.07, 0x9a3a2c)
  c.poly([[x - 0.3, 0.06], [x + 0.3, 0.06], [x + 0.26, 0.18], [x - 0.26, 0.18]], 0xb98a3c)
  c.poly([[x - 0.18, 0.18], [x + 0.18, 0.18], [x + 0.28, 0.62], [x + 0.25, 0.95], [x + 0.17, 1.16], [x - 0.17, 1.16], [x - 0.25, 0.95], [x - 0.28, 0.62]], folds(...BLUE, { f: 16, x0: x, tilt: 0.8, k: 2 }))
  headOf(c, x, 1.32, 0.082, { hair: 0, veil: 0x28406f, R: 2.1 })
  c.poly([[x - 0.09, 0.66], [x + 0.1, 0.66], [x + 0.11, 0.86], [x + 0.06, 0.96], [x - 0.06, 0.96], [x - 0.1, 0.84]], folds(...GOLD, { f: 26, x0: x }))
  headOf(c, x, 1.03, 0.048, { hair: 0x6a4526, cross: true, R: 1.8 })
  for (const s of [-1, 1]) {
    const e = x + s * 0.95
    c.poly([[e - 0.17, 0.1], [e + 0.17, 0.1], [e + 0.2, 0.9], [e + 0.14, 1.06], [e - 0.14, 1.06], [e - 0.2, 0.9]], folds(...PURPLE, { f: 15, x0: e, tilt: 0.3 }))
    c.line([[e + s * 0.12, 1.02], [e - s * 0.02, 0.75], [e + s * 0.02, 0.14]], 0.1, (0xd9b25c))
    c.line([[e - 0.17, 0.62], [e + 0.18, 0.72]], 0.09, 0xd9b25c)
    for (const q of [-1, 1]) c.ellipse(e + q * 0.07, 0.09, 0.05, 0.03, 0x9a2f28)
    headOf(c, e, 1.2, 0.075, { hair: 0x6a5a4a, R: 1.95, turn: -s })
    c.poly([[e - 0.1, 1.27], [e + 0.1, 1.27], [e + 0.12, 1.35], [e - 0.12, 1.35]], (u) => (sin(u * 80) > 0.3 ? 'gold' : 'red'))
    // Gifts: a domed church on the left, a walled city on the right.
    const q = e - s * 0.32, y = 0.86
    if (s < 0) {
      c.poly([[q - 0.13, y - 0.1], [q + 0.13, y - 0.1], [q + 0.13, y + 0.05], [q - 0.13, y + 0.05]], 0xd8c8a8)
      c.ellipse(q, y + 0.06, 0.1, 0.09, 0x8a96a0)
      c.line([[q, y + 0.12], [q, y + 0.24]], 0.022, 0x9a3a2c), c.line([[q - 0.04, y + 0.2], [q + 0.04, y + 0.2]], 0.022, 0x9a3a2c)
    } else {
      c.poly([[q - 0.16, y - 0.1], [q + 0.16, y - 0.1], [q + 0.16, y + 0.05], [q - 0.16, y + 0.05]], (u, v) => (abs(u - q) < 0.035 && v < y ? LINE : 0xd8c8a8))
      for (const k of [-0.14, -0.05, 0.05, 0.14]) c.poly([[q + k - 0.03, y], [q + k + 0.03, y], [q + k + 0.03, y + 0.13], [q + k - 0.03, y + 0.13]], 0xb0563f)
    }
    c.line([[e - s * 0.16, 0.86], [q + s * 0.08, y - 0.12]], 0.075, 0x5b2c4c)
    hand(c, q + s * 0.03, y - 0.13, 0.03)
  }
  return c.each(0, 0, 2 * R, H, (u, v) => (inside(u, v) ? null : 'clear'))
}
/** Emperor Alexander (912–913) in loros and crown, with orb and akakia. */
function alexander() {
  const W = 1.3, c = new Cartoon(W, 2.55, 0.026), x = W / 2
  c.poly([[0, 0], [W, 0], [W, 2.55], [0, 2.55]], (u, v) => (v < 0.22 ? (v < 0.12 ? 'green' : 'leaf') : 'gold'))
  c.poly([[x - 0.3, 0.14], [x + 0.3, 0.14], [x + 0.34, 1.35], [x + 0.26, 1.74], [x - 0.26, 1.74], [x - 0.34, 1.35]], folds(...PURPLE, { f: 11, x0: x }))
  const jewel = (u, v) => { const a = sin(u * 48) * sin(v * 48); return a > 0.45 ? 'red' : a < -0.45 ? 'green' : 0xe0bb68 }
  c.line([[x, 1.6], [x, 0.24]], 0.2, 0xe0bb68)
  c.poly([[x - 0.1, 0.24], [x + 0.1, 0.24], [x + 0.1, 1.6], [x - 0.1, 1.6]], jewel)
  c.poly([[x - 0.27, 1.5], [x + 0.27, 1.5], [x + 0.2, 1.74], [x - 0.2, 1.74]], jewel)
  c.poly([[x - 0.33, 0.98], [x + 0.33, 1.08], [x + 0.33, 1.26], [x - 0.33, 1.16]], jewel)
  for (const s of [-1, 1]) c.ellipse(x + s * 0.12, 0.12, 0.09, 0.05, 0x9a2f28)
  c.line([[x - 0.27, 1.55], [x - 0.42, 1.28], [x - 0.3, 1.18]], 0.13, 0x5b2c4c)
  c.line([[x + 0.27, 1.55], [x + 0.42, 1.28], [x + 0.34, 1.18]], 0.13, 0x5b2c4c)
  hand(c, x - 0.32, 1.2, 0.05), hand(c, x + 0.36, 1.2, 0.05)
  c.ellipse(x + 0.4, 1.38, 0.09, 0.09, 0xf0eadb)
  c.line([[x - 0.32, 1.14], [x - 0.32, 1.42]], 0.055, 0x9a2f28)
  headOf(c, x, 1.97, 0.12, { hair: 0x9a5a34, beard: 0xa4633a, halo: 0 })
  c.poly([[x - 0.15, 2.09], [x + 0.15, 2.09], [x + 0.18, 2.24], [x - 0.18, 2.24]], jewel)
  c.line([[x, 2.22], [x, 2.36]], 0.03, 'red'), c.line([[x - 0.045, 2.31], [x + 0.045, 2.31]], 0.03, 'red')
  for (const s of [-1, 1]) {
    c.line([[x + s * 0.15, 2.1], [x + s * 0.17, 1.84]], 0.03, 0xf4ecdc)
    c.ellipse(x + s * 0.45, 1.86, 0.15, 0.15, 0x28406f)
    for (const [a, b, k] of [[-0.05, 0.03, 0], [0.05, 0.03, 3], [-0.05, -0.07, 7], [0.05, -0.07, 4]]) letter(c, x + s * 0.45 + a, 1.88 + b, 0.075, k, 0xf4ecdc)
  }
  return c
}
/** Medallion bust of the Virgin and full figures of apostles for the western arch (Basil I). */
function apostle(peter) {
  const W = 1.7, c = new Cartoon(W, 3.3, 0.045), x = W / 2
  c.poly([[x - 0.34, 0.1], [x + 0.34, 0.1], [x + 0.36, 1.7], [x - 0.36, 1.7]], folds(...(peter ? BLUE : [0x7f8fa0, 0x54647a, 0xb4c2cc]), { f: 8, x0: x }))
  c.poly([[x - 0.46, 0.7], [x - 0.1, 0.45], [x + 0.44, 0.8], [x + 0.46, 1.9], [x + 0.36, 2.4], [x, 2.5], [x - 0.36, 2.4], [x - 0.46, 1.8]], folds(...(peter ? [0xc9ad7a, 0x94794a, 0xe9d6ac] : PURPLE), { f: 7, x0: x, tilt: 1 }))
  for (const s of [-1, 1]) c.ellipse(x + s * 0.17, 0.1, 0.13, 0.07, SKIN)
  peter ? c.line([[x + 0.52, 0.6], [x + 0.5, 2.7]], 0.05, 0x8c2f2a) : book(c, x + 0.3, 1.6, 0.34, 0.42)
  hand(c, x - 0.28, 1.75, 0.075), hand(c, x + 0.42, 1.55, 0.07)
  headOf(c, x, 2.78, 0.18, { hair: peter ? 0xd6d0c4 : 0x4a2f22, beard: peter ? 0xd6d0c4 : 0x4a2f22, R: 2.0 })
  return c
}
function bust() {
  const R = 1.35, c = new Cartoon(2 * R, 2 * R, 0.045), x = R
  c.ellipse(x, R, R, R, 'red'), c.ellipse(x, R, R * 0.95, R * 0.95, 'white'), c.ellipse(x, R, R * 0.9, R * 0.9, 0x6f8fae), c.ellipse(x, R, R * 0.8, R * 0.8, 'gold')
  c.ellipse(x, R, R * 0.79, R * 0.79, (u, v) => (v < 0.05 - 0.9 * abs(u) ** 2.2 ? folds(...BLUE, { f: 7, x0: 0 })(u, v) : null))
  headOf(c, x, R + 0.32, 0.23, { hair: 0, veil: 0x223a66, R: 1.95 })
  c.ellipse(x, 0.72, 0.24, 0.3, 0xc99a45)
  headOf(c, x, 1.02, 0.11, { hair: 0x6a4526, R: 1.7 })
  return c
}

export const art = {
  father: (g, P, h, i) => bishop(i).lay(g, P, h.x - 0.8, h.y, { d: 0.012, run: 0.4 }),
  greatArch: (g, S, L, dp, east) => {
    // u along the arc seen from the nave side, v across the depth.
    if (east) return
    const Q = (u, v, d) => S(v, L - u, d), b = bust(), A = L / 2
    // Upright for a viewer who looks at the west arch from the nave.
    b.lay(g, (u, v, d) => S(dp / 2 + (v - 1.35) * 1, A - (u - 1.35), d), 0, 0, { d: 0.02 })
    for (const s of [-1, 1]) {
      const c = apostle(s < 0)
      // Feet towards the springing on either side.
      const P = s < 0 ? (u, v, d) => S(dp / 2 - (u - 0.85), A + 2.0 + 3.3 - v + 0.4, d) : (u, v, d) => S(dp / 2 + (u - 0.85), A - 2.4 - 3.3 + v, d)
      c.lay(g, P, 0, 0, { d: 0.02 })
    }
    void Q
  },
  archangels: () => {},
  imperial: (g, P, u, y) => {
    const c = imperial()
    c.lay(g, P, u - c.w / 2, y, { d: 0.03, run: 0.6 })
    halo(g, P, { x: u, y, w: c.w, h: 0, arch: 1 }, [['red', 0.05], ['white', 0.04], ['green', 0.13], ['white', 0.04], ['red', 0.05]], { d: 0.034, legs: false, seg: 36 })
  },
  donors: (g) => {
    const P = plane([31.65, 47.6], [31.65, 43.9]), c = donors()
    c.lay(g, P, P.len / 2 - c.w / 2, 5.02, { d: 0.03, run: 0.5 })
  },
}
/** Theotokos in the conch, archangels on the bema vault, Alexander in the north gallery. */
export function mosaics(m) {
  const IN = { interior: true, shadow: false }
  m.part('m-theotokos', IN, (g) => {
    const r = D.AP
    // Oblique coordinates on the sphere keep the figure in proportion.
    const S = (u, v, d = 0) => { const b = u / r, e = v / r, k = r - d; return [k * sin(b), D.AY + k * cos(b) * sin(e), -D.AZ - k * cos(b) * cos(e)] }
    const c = theotokos()
    c.lay(g, S, -c.w / 2, 3.25, { d: 0.035, run: 0.5 })
    // Green ground and the band with the dedication along the front edge of the conch.
    border(g, (u, v, d) => { const t = u / r, q = v / r, k = r - d; return [-k * cos(t) * cos(q), D.AY + k * sin(t) * cos(q), -D.AZ - k * sin(q)] }, 0.05, PI * r - 0.05, 0.05, 0.5, { kind: 'lozenge', ground: 'blue', du: 0.5 })
  })
  m.part('m-archangels', IN, (g) => {
    const r = D.BR
    for (const s of [1, -1]) {
      const zc = -34.05, S = (u, v, d = 0) => { const a = v / r; return [s * (r - d) * cos(a), D.AY + (r - d) * sin(a), zc + s * u] }, c = archangel(s < 0)
      c.lay(g, S, -c.w / 2, 0.7, { d: 0.03, run: 0.5 })
    }
  })
  m.part('m-alexander', IN, (g) => {
    // On the inner face of the north-west pier, seen from the gallery.
    const P = plane([-D.PX, 13.4], [-D.PX, 16.0]), c = alexander(), u = 1.3 - c.w / 2
    stone(g, 'white')
    g.at(0, 0, 0, 0, () => {
      for (const [a, b, y0, y1] of [[u - 0.12, u, 14.52, 17.32], [u + c.w, u + c.w + 0.12, 14.52, 17.32], [u - 0.12, u + c.w + 0.12, 14.52, 14.64], [u - 0.12, u + c.w + 0.12, 17.2, 17.32]]) g.surf(1, 1, (i, j) => P(lerp(a, b, i), lerp(y0, y1, j), 0.07))
    })
    c.lay(g, P, u, 14.64, { d: 0.055, run: 0.5 })
  })
}
