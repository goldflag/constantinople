import {
  PI,
  TAU,
  abs,
  sin,
  cos,
  range,
  box,
  place,
  patch,
  floor,
  beam,
  lathe,
  oval,
  ring,
  cyl,
  disc,
  block,
  arch,
  spandrel,
  region,
  circle,
} from './geometry'
import { marble, pearl, porphyry, verde, gold, bronze, black, mosaic, braid } from './materials'
import { cross, column, hanging, wick } from './details'

const silver = ['metal', 0xe8e1cc],
  silken = ['linen', 0x9b3a3c]
const brocade = ['linen', 0xe4b575]
// Gather the pleats at the cord partway down the hanging. The golden
// selvedge is a strip of the fabric, sharing the vertices of the last fold.
function curtain(s, x, z, bottom, top, width) {
  const small = width < 0.82,
    start = x + s * (small ? 0.893 : 2.168)
  const height = top - bottom,
    tilt = s * (small ? 0.017 : 0.03)
  const gather = 0.34
  const span = (v) => width * (0.224 + 0.776 * ((v - gather) / 0.66) ** 2)
  const pattern = (u, v) => {
    const w = span(v),
      k = w / width
    const phase = TAU * (3.26 * u + 0.082 * sin(3.32 * v + 1.91 * u) + 0.037 * cos(8.82 * u))
    const pull = sin(v * PI) * cos(u * PI)
    const d = 0.074 * Math.sqrt(k) * (small ? 0.87 : 1.18)
    return [
      start - s * (u * w + 0.023 * pull),
      bottom + height * v - 0.046 * sin(PI * u) * (1 - v) + tilt * cos(phase) * (1 - v),
      z + cos(phase) * d + 0.027 * sin(phase * 2) * k + 0.018 * pull,
      u * width,
      v * height,
      0.87 + 0.115 * cos(phase) - 0.071 * sin(phase * 2),
    ]
  }
  for (const [m, l, r, n] of [
    [silken, 0, 0.909, 33],
    [brocade, 0.909, 0.966, 3],
    [silken, 0.966, 1, 2],
  ]) {
    patch(m, n, 18, (u, v) => pattern(l + (r - l) * u, v))
  }
  const cy = bottom + gather * height,
    cx = start - s * span(gather) * 0.45
  patch(brocade, 24, 4, (u, v) => {
    const a = TAU * u
    return [
      cx + cos(a) * (span(gather) * 0.7 + 0.017),
      cy + (v - 0.5) * 0.078 + 0.039 * s * cos(a),
      z + 0.084 * sin(a),
      u * 0.53,
      v * 0.078,
    ]
  })
  beam(brocade, [cx, cy, z + 0.082], [cx - s * 0.022, cy - 0.2, z + 0.097], 0.013)
  oval(gold, cx - s * 0.022, cy - 0.208, z + 0.097, 0.024, 0.045, 0.024, 8)
  cyl(brocade, cx - s * 0.022, cy - 0.326, z + 0.097, 0.038, 0.102, 10, 0.014)
}
function candleRack(x, z, h) {
  lathe(
    bronze,
    x,
    0,
    z,
    [
      [0.44, 0],
      [0.44, 0.13],
      [0.28, 0.19],
      [0.14, 0.37],
      [0.08, 0.55],
      [0.08, h - 0.37],
      [0.17, h - 0.24],
      [0.1, h - 0.13],
      [0.51, h],
      [0.54, h + 0.1],
      [0, h + 0.11],
    ],
    12,
  )
  ring(gold, x, h, z, 0.54, 0.04, 0.078, 20)
  for (let i = 0; i < 9; i++) {
    const X = x + sin((i * TAU) / 9) * 0.37,
      Z = z + cos((i * TAU) / 9) * 0.37,
      Y = range(0.13, 0.38)
    cyl(pearl, X, h + 0.1, Z, 0.034, Y, 6)
    wick(X, h + 0.1 + Y, Z, 0.104)
  }
  circle(x, z, 0.42)
}
function parapet(w, height = 0.96, solid = true) {
  box(pearl, 0, height / 2, 0, w, height, 0.22, solid)
  for (const s of [-1, 1]) {
    const z = 0.123 * s
    box(porphyry, 0, height / 2, z, w * 0.91, height * 0.79, 0.055)
    box(marble, 0, height / 2, z + s * 0.035, w * 0.84, height * 0.71, 0.032)
    arch(gold, 0, height * 0.5, z + s * 0.058, height * 0.26, 0.041, 0.04, 18, 0, TAU)
    disc(verde, 0, height * 0.5, z + s * 0.063, height * 0.255, 20)
    cross(0, height * 0.32, z + s * 0.075, height * 0.36)
    if (w > 1.5)
      for (const a of [-1, 1]) {
        disc(porphyry, a * w * 0.31, height * 0.5, z + s * 0.063, height * 0.18, 18)
        arch(pearl, a * w * 0.31, height * 0.5, z + s * 0.079, height * 0.18, 0.026, 0.025, 18, 0, TAU)
      }
  }
  box(marble, 0, height + 0.03, 0, w + 0.013, 0.14, 0.32)
  box(gold, 0, height + 0.116, 0, w + 0.017, 0.032, 0.34)
}
function screen(n, pitch, side = 0) {
  const gate = side === 0
  const w = n * pitch
  for (let j = 0; j <= n; j++) {
    const x = j * pitch - w / 2
    // Both return screens share their westernmost post with the front.
    if (gate || x * side > -w / 2 + 0.01) column(x, 0, 0, 3.75, 0.18, silver)
    if (j === n) break
    const c = x + pitch / 2
    if (abs(c) < 1 && gate) {
      arch(gold, c, 3.69, 0, pitch / 2, 0.16, 0.33)
      cross(c, 4.88, 0, 0.94)
      continue
    }
    place(c, 0, 0, 0, () => parapet(pitch - (gate ? 0.24 : 0.387), 1.04))
    if (abs(c) > 2.2) {
      for (const s of [-1, 1]) curtain(s, c, 0, 1.23, 3.728, pitch * 0.301)
    }
  }
  for (const [y, h, d, m] of [
    [3.768, 0.144, 0.39, gold],
    [4.01, 0.34, 0.376, braid],
    [4.23, 0.1, 0.44, silver],
  ])
    if (gate) box(m, 0, y, 0, w + 0.455, h, d)
    else box(m, side * 0.22, y, 0, w - 0.024, h, d)
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * pitch - w * 0.5
    disc(gold, x, 4.04, 0.206, 0.292)
    disc(porphyry, x, 4.04, 0.216, 0.257)
    cross(x, 3.86, 0.25, 0.35)
  }
}
function ambo() {
  place(0, 0, 1.74, 0, () => {
    cyl(marble, 0, 0, 0, 2.07, 0.16, 12)
    cyl(black, 0, 0.16, 0, 1.91, 0.15, 12)
    cyl(verde, 0, 0.31, 0, 1.68, 1.32, 12)
    cyl(pearl, 0, 1.63, 0, 1.84, 0.14, 12)
    cyl(marble, 0, 1.77, 0, 1.96, 0.15, 12)
    ring(braid, 0, 1.7, 0, 1.902, 0.12, 0.13, 36)
    // Reserve a clear route up either flight and across the reading platform.
    for (const s of [-1, 1]) block(s * 1.42, 0, 1.15, 3.49)
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12
      if (i % 6 === 0) continue
      place(0, 0, 0, a, () => {
        place(0, 1.92, 1.738, 0, () => parapet(0.829, 0.86, false))
        column(0.44, 0.29, 1.6, 1.38, 0.088, porphyry, false, false)
      })
    }
    for (const a of [0, PI])
      place(0, 0, 0, a, () => {
        for (let j = 0; j < 10; j++) {
          box(marble, 0, 0.0955 * (10 - j), 1.92 + j * 0.33, 1.64, 0.191 * (10 - j), 0.33)
          box(gold, 0, 0.191 * (10 - j) - 0.04, 2.085 + j * 0.33, 1.64, 0.035, 0.032)
        }
        for (const s of [-1, 1]) {
          block(s * 0.84, 3.385, 0.19, 3.49)
          patch(verde, 1, 1, (u, v) => [s * 0.84, 0.06 + (2.86 - u * 1.87) * v, 1.64 + u * 3.49, u * 3.49, v])
          beam(pearl, [s * 0.84, 2.91, 1.64], [s * 0.84, 1.04, 5.13], 0.095)
          beam(gold, [s * 0.84, 2.77, 1.64], [s * 0.84, 0.91, 5.13], 0.044)
          for (const t of [0, 1]) {
            cyl(porphyry, s * 0.84, 0.12, 1.66 + 3.42 * t, 0.12, 2.9 - 1.77 * t, 12)
            oval(gold, s * 0.84, 3 - 1.77 * t, 1.66 + 3.42 * t, 0.165, 0.191, 0.165)
          }
        }
      })
  })
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) place(1.51 * s, 0, -4.58 - 2.08 * j, PI / 2, () => parapet(2.08, 0.75))
    for (let j = 0; j <= 6; j++) {
      box(marble, 1.51 * s, 0.5, -3.54 - 2.08 * j, 0.36, 1, 0.36, true)
      cyl(gold, 1.51 * s, 0.99, -3.54 - 2.08 * j, 0.13, 0.11, 12)
    }
  }
  floor(marble, 0, 0.03, -9.75, 2.94, 12.54)
}
function ciborium() {
  place(0, 0.41, -24.31, 0, () => {
    for (const s of [-1, 1]) for (const t of [-1, 1]) column(2.41 * s, 0, 2.41 * t, 5.34, 0.22, silver)
    for (let j = 0; j < 4; j++)
      place(0, 0, 0, (j * PI) / 2, () => {
        beam(bronze, [-2.41, 5.324, 2.41], [2.41, 5.324, 2.41], 0.076)
        arch(gold, 0, 5.34, 2.41, 2.17, 0.35, 0.32)
        arch(braid, 0, 5.34, 2.41, 2.22, 0.19, 0.4)
        spandrel(mosaic, 0, 5.34, 2.41, 2.16, 8, 0.24)
        for (const s of [-1, 1]) box(gold, s * 2.29, 6.66, 2.41, 0.26, 2.66, 0.23)
        box(gold, 0, 8.03, 2.41, 4.37, 0.18, 0.45)
        box(gold, 2.41, 8.03, 2.41, 0.45, 0.18, 0.45)
        for (const s of [-1, 1]) {
          block(s * 1.99, 2.41, 0.88, 0.31)
          curtain(s, 0, 2.41, 0.18, 5.341, 1.18)
        }
      })
    lathe(
      gold,
      0,
      8.11,
      0,
      [
        [3.5, 0],
        [2.67, 0.45],
        [0.19, 2.46],
        [0, 2.48],
      ],
      4,
      PI / 4,
    )
    cross(0, 10.58, 0, 1.47, gold, true)
    box(porphyry, 0, 0.12, 0, 3.51, 0.24, 2.17, true)
    box(gold, 0, 0.73, 0, 2.79, 1.09, 1.44)
    box(marble, 0, 1.28, 0, 3.18, 0.22, 1.76)
    box(silken, 0, 1.4, 0, 1.16, 0.046, 1.78)
    box(silken, 0, 0.94, 0.893, 1.15, 0.97, 0.033)
    cross(0, 0.68, 0.915, 0.55, gold)
    cross(0, 1.49, -0.26, 1.65, gold, true)
    for (const s of [-1, 1]) {
      cyl(gold, 1.18 * s, 1.39, 0.21, 0.091, 0.39, 16)
      cyl(pearl, 1.18 * s, 1.78, 0.21, 0.053, 0.45, 10)
      wick(1.18 * s, 2.23, 0.21, 0.137)
    }
  })
}
export function liturgy() {
  region('altar')
  ambo()
  for (let j = 0; j < 3; j++)
    box(marble, 0, 0.069 * (j + 1), -23.31 - 0.17 * j, 16.54 - j * 0.34, 0.138 * (j + 1), 16.52 - j * 0.34)
  cyl(marble, 0, 0.02, -31, 5.64, 0.404, 48)
  place(0, 0.41, -16.46, 0, () => screen(7, 2.21))
  for (const s of [-1, 1]) {
    place(s * 7.735, 0.41, -23.83, (s * PI) / 2, () => screen(7, 2.106, s))
    for (const x of [3.52, 7.23]) candleRack(s * x, -13.96, 1.14)
    for (const z of [-9, 2.78, 13.65, 25.98]) candleRack(s * (z === -9 ? 13.3 : 11.52), z, 1.29)
    for (const z of [-19, -9, 0, 9, 19]) hanging(s * 10.49, 5.37, z, 22.52, 1.04, 12)
    for (const z of [-13, 0, 13]) hanging(s * 21.54, 3.84, z, 10.33, 0.61, 9)
  }
  ciborium()
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    hanging(6.81 * sin(a), 7.48, 6.81 * cos(a), 53.95, 0.98, 10)
  }
  hanging(0, 8.16, 0, 54.98, 3.02, 36)
  hanging(0, 6.5, 0, 15.54, 1.48, 16)
  hanging(0, 6.11, 17.61, 38.86, 1.78, 16)
}
