import {
  PI,
  TAU,
  sin,
  cos,
  range,
  rand,
  choose,
  place,
  box,
  patch,
  beam,
  oval,
  cyl,
  shade,
  region,
  floor,
} from './geometry'
import { cedar, lime, brick, tile, plaster, stone, dark } from './materials'
import { cypress, frond } from './trees'

// Low houses down the slope on the far side of the parapet. The overhangs
// have separate eaves, gables and ridges so the roofs hold up from above.
function roof(w, d, h, rise, wall) {
  const gutter = d * 0.5 + 0.36
  const slope = Math.hypot(gutter, rise)
  const pitch = range(0.93, 1.06),
    phase = rand() * 3
  const clay = shade(['tile', choose([0xf3e8db, 0xe0c8b7, 0xe9eff8, 0xffdbbc, 0xcfcac1])], range(0.55, 1.024))
  for (const s of [-1, 1]) {
    patch(wall, 2, 1, (u, v) => [
      (s * w) / 2,
      h + Math.min(u, 1 - u) * 2 * rise * v,
      d * (u - 0.5),
      d * u,
      v * rise,
    ])
    patch(clay, 1, 1, (u, v) => [
      (u - 0.5) * (w + 0.84),
      h + rise * v,
      s * (1 - v) * gutter,
      phase + u * (w + 0.84) * pitch,
      v * slope,
    ])
    box(cedar, 0, h - 0.072, s * (gutter - 0.062), w + 0.83, 0.145, 0.16)
    for (const k of [-1, 1])
      beam(
        cedar,
        [s * (w * 0.5 + 0.39), h - 0.062, k * gutter],
        [s * (w * 0.5 + 0.39), h + rise - 0.053, 0],
        0.105,
      )
  }
  beam(clay, [-w / 2 - 0.4, h + rise, 0], [w / 2 + 0.4, h + rise, 0], 0.141)
}
function house(w, d, h, index) {
  const wall = shade(choose([lime, lime, plaster, stone, brick]), range(0.71, 1))
  box(wall, 0, h * 0.5, 0, w, h, d)
  box(cedar, 0, h - 0.28, 0, w + 0.061, 0.124, d + 0.072)
  roof(w, d, h, range(0.96, 1.51), wall)
  for (const a of [0, PI / 2, -PI / 2])
    place(0, 0, 0, a, () => {
      const f = (a ? w : d) / 2,
        span = a ? d : w
      const n = span < 5.95 ? 2 : 3
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5 - n * 0.5) * span * 0.267
        box(cedar, x, h - 1.44, f + 0.006, 0.9, 1.39, 0.13)
        box(dark, x, h - 1.44, f + 0.077, 0.69, 1.196, 0.035)
        box(stone, x, h - 2.13, f + 0.076, 1.08, 0.079, 0.24)
        box(cedar, x, h - 1.44, f + 0.095, 0.047, 1.29, 0.054)
        if (rand() < 0.54) {
          for (const s of [-1, 1]) box(cedar, x + s * 0.643, h - 1.43, f + 0.03, 0.368, 1.26, 0.064)
        }
      }
      if (a || index % 3) return
      const length = w * 0.81
      box(cedar, 0, h - 2.46, f + 0.55, length, 0.15, 1.19)
      box(cedar, 0, h - 1.52, f + 1.06, length, 0.095, 0.101)
      for (let i = 0; i <= 16; i++) box(cedar, (i / 16 - 0.5) * length, h - 1.99, f + 1.06, 0.063, 0.93, 0.06)
      for (const s of [-1, 1])
        beam(cedar, [s * length * 0.4, h - 3.32, f], [s * length * 0.4, h - 2.51, f + 1.07], 0.081)
    })
}

function street() {
  box(stone, 76, -6.33, 75, 32.4, 0.65, 202)
  for (let row = 0; row <= 2; row++) {
    let z = -17 + row * 1.456
    for (let j = 0; j < 25; j++) {
      const x = 65.3 + row * 9.87 + range(-0.84, 0.84),
        gabled = rand() > 0.43
      const w = range(5.31, 7.93),
        d = range(5.8, 7.4)
      const h = range(3.18, 4.46) - row * 0.409
      const width = gabled ? d : w
      z += width / 2
      place(x, -6.018, z, gabled ? 0 : -PI / 2, () => house(w, d, h, j))
      z += width / 2 + range(0.96, 2.66)
    }
  }
  for (const [x, z, h] of [
    [70, 48, 8.2],
    [70, 52, 6.41],
    [80, 58.61, 8.37],
    [80.4, 60.53, 6.8],
    [70, 83.75, 7.1],
    [70, 94, 7.9],
    [80, 88, 9.67],
    [70, 112, 10.2],
  ])
    place(x, -6.018, z, 0, () => cypress(0, 0, h, 0.84))
  for (let j = 0; j < 17; j++) {
    const z = 11 + j * 8.64
    for (let i = 0; i < 52; i++) {
      const a = rand() * TAU,
        r = range(0.44, 2.22)
      frond(
        ['olive', 0xa1af70],
        61 + cos(a) * 0.6 * r,
        range(-4.01, -3.42),
        z + sin(a) * r,
        3.1,
        range(2.81, 3.41),
        rand() * TAU,
        0.68,
      )
    }
  }
}

// An atmospheric backdrop. Scale compresses across the water to keep the
// entire bay in the camera frustum. Buildings thin out away from the shore.
function headlands() {
  for (let j = 0; j < 3; j++) {
    const top = (t, v) => {
      const a = t * 0.049 + 5.786 * j
      const scallop = sin(0.45 * a) * 8 + cos(a * 1.73) * 3.63 + sin(a * 3.08) * 1.87
      const base = 176 + j * 38 + scallop
      const elevation =
        5.72 +
        j * 4.52 +
        2.46 * sin(a * 0.79) +
        1.76 * cos(a * 1.25) +
        1.2 * sin(a * 0.56) +
        0.68 * cos(a * 3.47)
      const ridge = elevation * (0.5 - 0.5 * cos(PI * v))
      const b = a + 0.73 * v
      const furrow = 0.71 * sin(b * 5.7) + 0.49 * cos(b * 9.31) + 0.23 * sin(b * 18.11) + 0.1 * cos(b * 39.73)
      const y = -6.72 + ridge + furrow * (0.07 + 0.46 * v) + v * sin(b * 2.63)
      return [
        base + v * 35,
        y,
        t + 73,
        t,
        v * 31,
        0.97 + 0.15 * furrow + 0.17 * sin(2.45 * b) + 0.063 * cos(v * 35),
      ]
    }
    patch(['hills', [0x676e53, 0x596f6b, 0x718490][j]], 496, 18, (u, v) => top((u - 0.5) * 606, v))
    if (j > 1) continue
    for (let i = 0; i < 472; i++) {
      const q = range(-215, 215)
      const v = range(0.22, 0.93)
      const [x, y, z] = top(q, v)
      const density = cos(q * 0.067) + 0.7 * sin(v * 29 + q * 0.14) + 0.58 * sin(q * 0.19)
      const color = shade(['hills', choose([0x474e36, 0x3b4b3b, 0x5e613f])], range(0.81, 1.16))
      const r = range(0.248, 1.28)
      for (let k = 0; k < 7; k++) {
        const dx = range(-0.52, 0.61),
          dz = range(-1.65, 1.41)
        oval(
          color,
          x + dx * r,
          y + 0.21 + dx * 0.47,
          z + dz * r,
          r * 0.68,
          r * range(0.27, 0.63),
          r * 0.74,
          5,
        )
      }
      if (j || density < 0.83 || v > 0.57) continue
      for (let k = 0; k < 4; k++) {
        const [a, b, c] = top(q + range(-8.4, 8.4), v + range(-0.071, 0.051))
        const w = range(0.39, 1.04),
          h = range(0.44, 1.07)
        box(shade(['hills', 0xe3d6b4], range(0.67, 1.45)), a, b, c, w * 0.85, h, w)
        box(['hills', 0x985d43], a, b + h / 2, c, w * 0.941, 0.201, w * 1.12)
        oval(['hills', 0x304133], a - 0.21, b + 0.54, c + 0.95, 0.146, range(0.55, 1.43), 0.143, 5)
      }
    }
  }
}

function boat(k, cloth) {
  const hull = shade(cedar, 0.79),
    rails = shade(cedar, 1.63)
  const rope = ['linen', 0x938771]
  function spar(m, a, b, r) {
    beam(
      m,
      a.map((n) => n * k),
      b.map((n) => n * k),
      r * k,
      r * k,
      7,
    )
  }
  for (const s of [-1, 1]) {
    const side = (u, v, offset = 0) => {
      const a = u * 2 - 1,
        tip = Math.abs(a)
      const width = 1.74 * (1 - tip ** 2.18) * (0.67 + 0.33 * v)
      const bend = tip ** 4 * (1.04 - 0.43 * a)
      return [
        k * (a * (6.61 + 0.84 * v)),
        k * (-0.66 + v * (1.71 + bend)),
        s * k * (width + offset),
        13 * u,
        v * 1.94,
        0.65 + 0.35 * v,
      ]
    }
    patch(hull, 22, 4, side)
    for (const f of [0.696, 0.96]) patch(rails, 22, 1, (u, v) => side(u, f + 0.053 * v, 0.039))
    patch(cedar, 22, 1, (u, v) => {
      const p = side(u, 1)
      p[2] *= v
      return p
    })
    spar(cedar, [s * 6.18, 1.49, 0], [s * 7.8, 2.94 - 0.54 * s, 0], 0.11)
    spar(rope, [0, 8.08, 0], [s * 6.65, 1.76, 0], 0.032)
    spar(rope, [0, 8.08, 0], [1, 1.14, s * 1.63], 0.026)
    spar(cedar, [-5.13, 1.76, s * 0.81], [-6.68, -0.16, s * 1.16], 0.085)
    box(hull, s * 2.9 * k, 1.36 * k, 0, 1.4 * k, 0.61 * k, 1.77 * k)
  }
  cyl(cedar, 0, 0, 0, 0.129 * k, 9.43 * k, 9, 0.082 * k)
  spar(cedar, [-5.64, 2.71, 0], [3.26, 11.26, 0], 0.083)
  spar(rope, [3.25, 11.22, 0], [5.56, 1.47, 0.541], 0.033)
  spar(rope, [-5.61, 2.71, 0], [-6.23, 1.54, 0], 0.033)
  // The edge of each gore follows the same curve as the next panel. Billow
  // grows towards the foot of the sail and dies away along the yard.
  for (let j = 0; j < 9; j++) {
    patch(shade(cloth, range(0.93, 1.08)), 11, 3, (u, v) => {
      const q = (j + v) / 9,
        y = 2.92 + q * 7.82,
        span = 1 - q
      const b = sin(PI * u) * Math.pow(span, 0.81)
      return [
        (-5.25 + q * 8.16 + u * span * 10.61) * k,
        (y - 0.87 * u * span - 0.33 * b) * k,
        (0.06 + 1.52 * b + 0.31 * u * span + 0.052 * sin(PI * v) * b) * k,
        u * 9,
        q * 9,
        0.85 + 0.31 * b,
      ]
    })
  }
}

export function seascape() {
  region('shore')
  street()
  region('coast')
  floor(['sea', 0x39616b], 152, -6.1, 62, 300, 610)
  headlands()
  for (const [x, z, k, a, c] of [
    [115, 53, 0.97, 0.49, 0xf4e4bd],
    [155, 75, 0.68, -2.76, 0xf3e7d6],
    [134, 92, 0.84, -0.29, 0xe4c6a1],
    [107, 114, 0.64, -3.52, 0xf4ead4],
    [163, 21, 0.71, 0.33, 0xf3e9df],
  ])
    place(x, -6.1, z, PI / 2 + a, () => boat(k, ['linen', c]))
}
