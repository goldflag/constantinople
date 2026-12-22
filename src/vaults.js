import {
  PI,
  TAU,
  sin,
  cos,
  max,
  sqrt,
  box,
  place,
  ring,
  patch,
  lathe,
  shade,
  arch,
  vault,
  wall,
  region,
  oval,
} from './geometry'
import { brick, stone, lead, mosaic, braid, pearl, porphyry, gold } from './materials'
import { cross, windowBay } from './details'
import { halfDomes } from './conches'
import { masonry } from './masonry'

// Elliptical shells have separate copper/lead coverings and mosaic soffits.
export function dome(x, y, z, r, h, sweep = TAU, ribs = 40, interior = true) {
  const n = ribs * 3,
    m = 14,
    rise = Math.min(0.83, r * 0.095)
  function skin(mat, r, h, dy, angle, span, lo, hi, slices, stacks) {
    patch(mat, slices, stacks, (u, v) => {
      const a = angle + span * u
      const b = lo + v * (hi - lo)
      return [
        x + sin(a) * r * cos(b),
        y + dy + h * sin(b),
        z + cos(a) * r * cos(b),
        u * span * r,
        v * (hi - lo) * r,
      ]
    })
  }
  const begin = -sweep / 2
  skin(lead, r + rise, h + rise, 0, begin, sweep, 0, PI / 2, n, m)
  ring(stone, x, y - 0.26, z, r + rise + 0.21, rise + 0.26, 0.28, n, begin, sweep)
  if (interior) {
    skin(mosaic, r, h, 0, begin, sweep, 0, PI / 2, n, m)
    for (const b of [0, 0.12, 1.21]) skin(braid, r - 0.05, h - 0.06, 0, begin, sweep, b, b + 0.48 / r, n, 1)
    ring(gold, x, y - 0.32, z, r + 0.05, 0.22, 0.24, n, begin, sweep)
  }
  for (let i = 0; i < ribs; i++) {
    const a = begin + (i * sweep) / ribs
    const t = 0.082 / r
    skin(shade(lead, 1.48), r + rise + 0.084, h + rise + 0.063, 0, a - t, 2 * t, 0, 1.51, 1, m)
    if (interior) {
      const w = 0.13 / r
      skin(braid, r - 0.117, h - 0.12, 0, a - w, 2 * w, 0, 1.21, 1, m)
      for (const s of [-1, 1]) skin(pearl, r - 0.12, h - 0.13, 0, a + w * s, 0.035 / r, 0, 1.21, 1, m)
    }
  }
}
export function cap(x, y, z, r) {
  lathe(
    lead,
    x,
    y,
    z,
    [
      [r, 0],
      [r, 0.25],
      [r * 0.62, 0.4],
      [r * 0.45, 0.71],
      [0, 0.71],
    ],
    24,
  )
  oval(gold, x, y + 0.93, z, r * 0.34, r * 0.38, r * 0.34, 24)
  cross(x, y + 1.24, z, r * 2.95, ['finial', 0xffc256], true)
}
function mainDome() {
  const r = 15.55,
    d = 1.42,
    mid = r + d / 2,
    w = 2 * mid * Math.tan(PI / 40)
  ring(stone, 0, 39, 0, 17.81, 2.55, 0.64, 80)
  ring(braid, 0, 39.08, 0, 15.45, 0.41, 0.48, 80)
  for (let i = 0; i < 40; i++) {
    place(0, 39.6, 0, (i * TAU) / 40, () => {
      place(0, 0, mid, 0, () => windowBay(w + 0.04, 4.63, d, 0.37, 3.21, 0.76))
      box(brick, w / 2, 1.97, mid + 0.85, 0.66, 4.11, 1.54)
      box(stone, w / 2, 3.9, mid + 0.93, 0.79, 0.22, 1.6)
      arch(brick, 0, 3.22, mid + 0.78, 0.95, 0.22, 0.43, 14)
      box(pearl, w / 2, 2.17, r, 0.29, 4.42, 0.32)
    })
  }
  dome(0, 44.16, 0, 15.56, 11.5)
  // Gilded summit on a stepped lead finial.
  lathe(
    lead,
    0,
    56.43,
    0,
    [
      [2.38, 0],
      [2.12, 0.54],
      [1.49, 1.02],
      [1.16, 2.11],
    ],
    32,
  )
  cap(0, 58.48, 0, 1.87)
  // An eleventh-century parallel from Daphni stands in for the lost Pantokrator.
  place(0, 55.03, 0, 0, () => {
    patch(['daphni', 0xffffff], 80, 12, (u, v) => {
      const x = sin(TAU * u) * v,
        z = cos(TAU * u) * v
      return [x * 4.74, 0.31 - 0.51 * v * v, z * 4.74, 0.496 + x * 0.21, 0.49 + z * 0.118]
    })
    ring(braid, 0, -0.24, 0, 5.04, 0.48, 0.21, 80)
    ring(gold, 0, -0.27, 0, 4.63, 0.11, 0.22, 80)
  })
}
function pendentive(angle) {
  const r = 15.5
  place(0, 0, 0, angle, () => {
    // Intersection of a sphere with the vertical planes of the four great arches.
    patch(mosaic, 32, 28, (u, v) => {
      const dy = v * r,
        R = sqrt(2 * r * r - dy * dy),
        delta = PI / 4 - Math.acos(r / R)
      const a = PI / 4 + (2 * u - 1) * delta
      return [sin(a) * R, 23.5 + dy, cos(a) * R, u * 24, v * r]
    })
    // Fill the outside of the triangular vault between its arches.
    patch(brick, 32, 16, (u, v) => {
      const dy = v * r,
        R = sqrt(2 * r * r - dy * dy) + 0.4,
        delta = PI / 4 - Math.acos((r + 0.29) / R)
      const a = PI / 4 + (2 * u - 1) * delta
      return [sin(a) * R, 23.5 + dy, cos(a) * R, u * 24, v * r]
    })
    for (const s of [-1, 1]) {
      arch(braid, 0, 23.5, r + s * 0.19, r - 0.47, 0.51, 0.26, 48)
      arch(gold, 0, 23.5, r + s * 0.2, r - 0.57, 0.11, 0.28, 48)
    }
    vault(mosaic, 0, 23.5, r, r - 0.5, r - 0.5, 1.1, 48)
    // Project Remataklan's photograph onto the spherical stone. Each row
    // traces a pair of wing tips and compensates for the oblique viewpoint
    // in the original. The same surviving figure stands in for all four.
    const rows = [
      [62, 530, 539],
      [93, 519, 595],
      [114, 477, 594],
      [147, 460, 601],
      [177, 456, 605],
      [231, 440, 607],
      [233, 439, 607, 312, 705, 175],
      [260, 426, 606, 301, 718, 218],
      [291, 422, 606, 300, 710, 254],
      [319, 418, 605, 350, 677, 310],
      [330, 422, 603, 409, 621, 329],
      [351, 427, 603],
      [418, 431, 596],
      [491, 446, 585],
      [549, 466, 561],
      [575, 475, 544],
      [602, 471, 548],
      [622, 500, 534],
    ]
    place(0, 0, 0, PI / 4, () => {
      patch(['seraph', 0xffffff], 36, rows.length - 1, (u, v) => {
        const [height, left, right, wl = left, wr = right, tip = height] =
          rows[Math.round(v * (rows.length - 1))]
        const a = u * 3 - 1
        const b = Math.max(0, -a, a - 1)
        const py = height + (tip - height) * b * b
        const px =
          a < 0 ? left + b * (wl - left) : a > 1 ? right + b * (wr - right) : left + a * (right - left)
        const center = 520 - 0.021 * (py - 256)
        const x = (center - px) * 0.0136,
          y = 39.42 - 0.01656 * py
        const z = sqrt(2 * r * r - (y - 23.5) ** 2 - x * x) - 0.056
        const skew = (px - center) * 0.18 * Math.min(1, (580 - py) / 288)
        return [x, y, z, px / 1100, 1 - (py + skew) / 733]
      })
    })
  })
}
function tympanum() {
  // Filling of one lateral great arch, cut through in two tiers.
  const base = 22.35,
    w = 4.1,
    r = 15.62,
    y0 = 23.5
  for (let i = -3; i <= 3; i++) {
    place(i * w, base, 15.85, 0, () => windowBay(w, 6.14, 0.73, 0.82, 4.42, 1.31))
  }
  for (let i = -2; i <= 2; i++) place(i * w, 28.49, 15.85, 0, () => windowBay(w, 5.7, 0.73, 0.42, 4.13, 1.43))
  box(pearl, 0, 28.49, 15.85, 29.8, 0.23, 1.46)
  for (const s of [-1, 1]) {
    box(brick, 12.3 * s, 30.48, 15.85, 4.1, 4, 1.14)
    wall(mosaic, 12.3 * s, 28.49, 15.26, 4.1, 4)
    box(brick, s * 15, 25.9, 15.85, 1.37, 7.52, 1.14)
    for (const z of [15.26, 16.43]) {
      for (const [a, b, baseY] of [
        [0, 10.25, 34.19],
        [10.25, 14.35, 32.49],
        [14.35, 15.55, 28.49],
      ]) {
        patch(z < 16 ? mosaic : brick, 14, 1, (u, v) => {
          const x = a + (b - a) * u,
            h = y0 + sqrt(max(0, r * r - x * x)) + 0.14
          const y = baseY + Math.max(0, h - baseY) * v
          return [x * s, y, z, x, y]
        })
      }
    }
  }
  arch(brick, 0, y0, 16.78, r - 0.46, 1.27, 2.64, 44, 0, PI, masonry.greatArchFace)
  arch(stone, 0, y0, 18.14, r + 0.53, 0.25, 0.31, 44)
  vault(lead, 0, y0, 16.7, r + 1, r + 1, 3.54, 52)
  arch(braid, 0, y0, 15.17, r - 1, 0.57, 0.35, 44)
  arch(pearl, 0, y0, 15.15, r - 1.14, 0.13, 0.36, 44)
  arch(braid, 0, 35.86, 15.17, 1, 0.14, 0.2, 32, 0, TAU)
  cross(0, 35.02, 15.08, 1.48, porphyry)
}
export function crown() {
  region('roof')
  mainDome()
  for (let i = 0; i < 4; i++)
    place(0, 0, 0, (i * PI) / 2, () => {
      // Two full-length courses meet two shorter returns at each corner.
      // Stop each return at the inside face of the neighbouring wall.
      for (const [m, gap, y, h, depth] of [
        [brick, 11.63, 38.08, 2.63, 1.1],
        [stone, 11.74, 38.97, 0.24, 2.68],
        [lead, 0, 39.46, 0.26, 2.83],
      ]) {
        const end = 17.09 + ((i % 2 ? -1 : 1) * depth) / 2
        if (gap === 0) box(m, 0, y, 17.09, end * 2, h, depth)
        else for (const s of [-1, 1]) box(m, (s * (gap + end)) / 2, y, 17.09, end - gap, h, depth)
      }
    })
  for (let i = 0; i < 4; i++) pendentive((i * PI) / 2)
  for (const a of [-PI / 2, PI / 2]) place(0, 0, 0, a, tympanum)
  halfDomes()
}
