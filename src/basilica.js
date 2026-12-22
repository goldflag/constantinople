import {
  PI,
  abs,
  sin,
  cos,
  sqrt,
  max,
  box,
  place,
  patch,
  floor,
  wall,
  ring,
  disc,
  block,
  galleryObstacles,
  arch,
  vault,
  spandrel,
  region,
} from './geometry'
import {
  marble,
  brick,
  pearl,
  porphyry,
  verde,
  gold,
  lead,
  black,
  red,
  mosaic,
  braid,
  glass,
  flooring,
} from './materials'
import { arcade, blind, cross, windowBay, column, hanging } from './details'
import { revet } from './entrance'
import { dome } from './vaults'
import { omphalion } from './inlay'
import { promenade, imperialMosaic, aisleVaults } from './promenade'

function pier(x, z) {
  place(x, 0, z, 0, () => {
    box(marble, 0, 11.82, 0, 6.64, 23.64, 6.55)
    block(0, 0, 7.06, 7.06)
    block(0, 0, 7.12, 7.12, galleryObstacles)
    for (let i = 0; i < 4; i++)
      place(0, 0, 0, (i * PI) / 2, () => {
        for (const [y, h, m] of [
          [0.3, 4.72, verde],
          [5.32, 4.54, porphyry],
          [11.59, 4.78, red],
          [16.48, 4.3, verde],
        ]) {
          for (const s of [-1, 1]) revet(s * 1.48, y, 3.342, 2.96, h, m)
        }
        for (const s of [-1, 1]) {
          const x = s * 3
          box(porphyry, x, 5.1, 3.41, 0.17, 10.2, 0.26)
          box(pearl, x, 16.24, 3.41, 0.21, 9.62, 0.31)
        }
        box(braid, 0, 5.15, 3.386, 6.5, 0.27, 0.15)
        box(braid, 0, 10.52, 3.44, 6.73, 0.5, 0.22)
        box(black, 0, 11.12, 3.39, 6.76, 0.17, 0.24)
        box(braid, 0, 21.88, 3.42, i % 2 ? 6.63 : 7.05, 0.49, 0.203)
      })
    for (const [y, h, w, m] of [
      [0.19, 0.38, 7.13, black],
      [0.47, 0.16, 6.98, pearl],
      [10.1, 0.34, 7.07, marble],
      [10.85, 0.22, 7.28, pearl],
      [11.29, 0.29, 7.11, marble],
      [21.23, 0.55, 7.25, marble],
      [22.45, 0.36, 7.33, marble],
      [22.88, 0.23, 7.24, pearl],
      [23.17, 0.38, 7.33, mosaic],
    ])
      box(m, 0, y, 0, w, h, w)
  })
}
function balustrade(width, height = 11) {
  block(0, 0, width, 0.49, galleryObstacles)
  box(verde, 0, height + 0.511, 0, width, 1.022, 0.264)
  for (const y of [height + 0.126, height + 1.022]) box(marble, 0, y, 0, width, 0.128, 0.36)
  const n = Math.round(width / 1.8),
    b = width / n
  for (let i = 0; i < n; i++) {
    const x = b * (i + 0.5 - n / 2)
    box(pearl, x - b / 2, height + 0.52, 0, 0.1, 1.011, 0.365)
    for (const s of [-1, 1]) {
      disc(pearl, x, height + 0.564, s * 0.147, 0.336, 36)
      disc(porphyry, x, height + 0.564, s * 0.162, 0.267, 36)
      cross(x, height + 0.36, s * 0.182, 0.39)
    }
  }
}
function gallery() {
  arcade(5, 5.5, 7.32, 10.54, 1.64, 0.72, 'nave')
  place(0, 11, 0, 0, () => arcade(7, 27.5 / 7, 7.09, 10.62, 1.38, 0.48, 'gallery', false))
  balustrade(27.45)
  box(braid, 0, 10.47, 0, 27.5, 0.44, 1.91)
  box(pearl, 0, 10.78, 0, 27.5, 0.19, 2.13)
  box(marble, 0, 10.928, 0, 27.5, 0.132, 1.95)
  box(mosaic, 0, 22.7, 0, 27.5, 1.16, 1.62)
  box(braid, 0, 22.72, 0, 27.5, 0.63, 1.75)
  box(pearl, 0, 23.24, 0, 27.5, 0.24, 2.12)
}
function exedra() {
  // Three curved bays of porphyry support the smaller upper arcade.
  const r = 10.38,
    ox = 7.77,
    oz = 17.6
  for (const [n, b, h, t, k] of [
    [3, 0, 7.38, 10.6, 0.65],
    [5, 11, 7.16, 10.62, 0.44],
  ]) {
    const angle = (PI * 0.5) / n
    for (let i = 0; i <= n; i++) {
      const a = i * angle
      if (i > 0 && i < n)
        column(ox + r * sin(a), b, oz + r * cos(a), h, k, b ? verde : porphyry, b ? 'gallery' : true)
      if (i === n) break
      const m = a + angle / 2,
        R = r * cos(angle / 2),
        pitch = r * 2 * sin(angle / 2),
        rad = pitch / 2 - k
      place(ox + R * sin(m), b, oz + R * cos(m), m, () => {
        spandrel(marble, 0, h, 0, rad, t, 1.33)
        vault(mosaic, 0, h, 0, rad - 0.01, rad - 0.01, 1.34)
        for (const s of [-1, 1]) {
          // At a shared capital the two adjacent wedges meet on a radial
          // joint. A square end on each would occupy the same stone.
          for (const f of [-1, 1]) {
            const tip = 0.665 * f * Math.tan(angle / 2)
            const end = pitch / 2 + tip
            patch(marble, 1, 1, (u, v) => [
              s * (rad + u * (end - rad)),
              h + (t - h) * v,
              f * 0.665,
              u * k,
              v * (t - h),
            ])
            patch(marble, 1, 1, (u, v) => [
              s * (rad + u * (k + abs(tip) * (v * 2 - 1))),
              f < 0 ? h : t,
              (v - 0.5) * 1.33,
              u * k,
              v * 1.33,
            ])
          }
          arch(braid, 0, h + 0.019, s * 0.68, rad, k * 0.62, 0.12)
          arch(
            porphyry,
            0,
            h + 0.027,
            s * 0.68,
            rad + k * 0.62,
            Math.min(0.09, k * 0.38 - 0.755 * Math.tan(angle / 2) - 0.004),
            0.15,
          )
          arch(gold, 0, h + 0.012, s * 0.68, rad - 0.06, 0.1, 0.19)
        }
        if (b) balustrade(pitch + 0.15, 0)
      })
    }
  }
  for (const [y, m, w, h] of [
    [10.3, braid, 1.98, 0.48],
    [10.746, marble, 2.37, 0.36],
    [21.608, braid, 2.07, 0.51],
    [22.095, pearl, 2.4, 0.38],
  ]) {
    ring(m, ox, y, oz, r + (m === braid ? 0.787 : 0.81), w, h, 36, 0, PI / 2)
  }
}
function exedraEnd() {
  box(marble, 8.55, 11.29, 29.45, 1.79, 22.59, 3.5, true)
  block(8.55, 29.45, 1.8, 3.55, galleryObstacles)
  for (const y of [0, 11.3]) place(8.55, y, 27.65, PI, () => revet(0, 0.26, 0, 2, 9.88, porphyry))
}
// Join the flat roofs of the galleries to the circular springing line of the half-domes.
function ceiling() {
  for (const s of [-1, 1])
    place(0, 0, 0, s === 1 ? 0 : PI, () => {
      for (const a of [-1, 1]) {
        patch(mosaic, 64, 1, (u, v) => {
          const z = 15.55 + u * 15.54,
            x = 7.768 + sqrt(max(0, 10.36 ** 2 - max(0, z - 17.6) ** 2))
          return [a * (x + (34 - x) * v), 22.35, z, x + (34 - x) * v, z]
        })
      }
      if (s === 1) floor(mosaic, 0, 22.33, 31.32, 68, 0.51)
      floor(mosaic, 24.85, 22.35, 0, 18.83, 31.15)
      if (s === 1) box(lead, 0, 22.57, 32.35, 67.87, 0.4, 2.28)
      else
        for (const sign of [-1, 1]) {
          box(lead, sign * 20.1, 22.57, 32.35, 27.71, 0.4, 2.28)
        }
      for (const a of [-1, 1]) {
        patch(lead, 64, 1, (u, v) => {
          const z = 15.55 + u * 15.92,
            x = 7.77 + sqrt(max(0, 10.46 ** 2 - max(0, z - 17.6) ** 2))
          return [a * (x + (34 - x) * v), 22.61, z, x + (34 - x) * v, z]
        })
      }
      box(lead, 25.34, 22.64, 0, 17.32, 0.34, 31.16)
    })
}
function sideAisle() {
  for (let i = -5; i <= 5; i++) {
    const x = 5.71 * i
    place(x, 0, 33.28, 0, () => {
      windowBay(5.71, 10.8, 1.2, 2.1, 7.8, 1.52, brick, marble)
      place(0, 11, 0, 0, () => windowBay(5.71, 11.39, 1.2, 1.22, 7.7, 1.78, brick, mosaic))
      block(0, 0, 5.71, 1.31)
      for (const s of [-1, 1]) {
        place(s * 2.18, 0, -0.65, PI, () => revet(0, 0.21, 0, 1.24, 8.86, i % 2 ? verde : porphyry))
      }
      box(verde, 0, 0.31, -0.68, 5.71, 0.62, 0.26)
      box(pearl, 0, 1.9, -0.68, 5.71, 0.23, 0.26)
    })
    if (abs(i) < 3) continue
    hanging(x, 4.21, 27.48, 10.312, 0.77, 9)
  }
  aisleVaults(5.86)
  place(0, 0, 24.59, 0, () => {
    for (let i = -3; i <= 4; i++) {
      const x = (i - 0.5) * 8.73
      column(x, 0, 0, 5.86, 0.49, verde)
      column(x, 11, 0, 6.76, 0.5, marble, 'gallery')
      if (i === 4) break
      for (const [y, h] of [
        [5.86, 10.46],
        [17.76, 22.37],
      ]) {
        const c = x + 4.365
        spandrel(marble, c, y, 0, 3.84, h, 0.92)
        arch(braid, c, y, 0, 3.8, 0.34, 1.06)
        box(marble, x, (y + h) / 2, 0, 1.05, h - y, 0.92)
        if (i === 3) box(marble, x + 8.73, (y + h) / 2, 0, 1.05, h - y, 0.92)
      }
    }
  })
  for (const z of [16.66, 24.52, 32.57]) {
    box(pearl, 0, 10.83, z, 61.1, 0.21, 0.97)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) box(marble, s * 31, 3, 20.39 + 8.1 * i, 1.25, 6, 1.49, true)
}
function eastEnd() {
  // The barrel vault over the bema penetrates the eastern half-dome.
  vault(mosaic, 0, 21.94, -30, 6.12, 6.15, 3.38)
  vault(lead, 0, 22.06, -30, 6.76, 6.64, 3.38)
  for (const t of [-1, 1]) box(mosaic, t * 6.21, 22.48, -30.41, 0.31, 1.86, 2.62)
  // Faceted apse and its tiered seats.
  for (let i = -3; i <= 3; i++) {
    const a = PI + (i * PI) / 7
    place(0, 0, -31.59, a, () => {
      place(0, 0, 6.21, 0, () => {
        windowBay(2.85, 13.22, 1, 6.05, 11.42, 0.85, brick, marble)
        place(0, 13.22, 0, 0, () => windowBay(2.85, 8.76, 1, 1.51, 6.61, 0.92))
        block(0, 0, 2.85, 1.11)
        place(0, 0, -0.6, PI, () => revet(0, 1.31, 0, 2.71, 4.32, i % 2 ? verde : porphyry))
      })
    })
  }
  // The tiers of the synthronon rise outward, toward the curved apse wall.
  for (let i = 0; i < 6; i++) {
    const r = 3.92 + i * 0.41,
      h = 0.24 * (i + 1)
    const material = i % 2 ? pearl : marble
    ring(material, 0, 0.415, -31.59, r, 0.53, h, 36, PI / 2, PI)
    for (const s of [-1, 1]) box(material, s * (r - 0.205), 0.415 + h / 2, -31.515, 0.41, h, 0.15)
  }
  for (const s of [-1, 1]) block(s * 4.88, -31.59, 2.92, 0.15)
  ring(braid, 0, 13, -31.59, 6.26, 0.74, 0.48, 36, PI / 2, PI)
  ring(braid, 0, 21.26, -31.59, 6.26, 0.74, 0.71, 36, PI / 2, PI)
  place(0, 0, -31.59, PI, () => dome(0, 22, 0, 6.17, 6.19, PI, 7))
  // Wrap the Theotokos on the curved soffit.
  patch(['virgin', 0xffffff], 36, 36, (u, v) => {
    const a = (u - 0.5) * 1.36,
      b = v * 1.33
    return [5.96 * sin(a) * cos(b), 22 + 6.02 * sin(b), -31.59 - 5.96 * cos(b) * cos(a), u, v]
  })
  arch(braid, 0, 21.94, -31.37, 6.03, 0.71, 0.76, 40)
  arch(pearl, 0, 21.94, -31.37, 6.74, 0.24, 0.91, 40)
  for (const s of [-1, 1]) {
    box(brick, s * 20.16, 11.21, -32.2, 27.72, 22.49, 1.49, true)
    block(s * 20.25, -31.5, 27.66, 0.58)
    // There is no room to step between the last aisle column and this wall.
    block(s * 24.59, -31.04, 1.08, 1)
    wall(marble, s * 20.19, 0, -31.394, 27.68, 22.27)
    for (let i = 0; i < 5; i++) {
      const x = s * (9.37 + 5.4 * i)
      revet(x, 0, -31.32, 5.31, 5.42, i % 2 ? verde : porphyry)
      blind(x, 6.01, -31.31, 3.39, 4.97, verde, glass)
      if (s === 1 && i === 2) imperialMosaic(x)
      else blind(x, 12.03, -31.31, 3.19, 8.49, porphyry, glass)
    }
    box(braid, s * 20, 11.48, -31.24, 27.49, 0.55, 0.33)
  }
}
function pavement() {
  floor(flooring, 0, 0, 0, 69, 63.3)
  floor(flooring, 0, 0, -34.62, 14, 7.32)
  for (const s of [-1, 1]) {
    for (const x of [13.29, 22.56, 31.27]) {
      floor(verde, s * x, 0.008, 0, 0.45, 62.91)
      floor(porphyry, s * (x - 0.36), 0.008, 0, 0.12, 62.9)
    }
    for (const x of [5.43, 8.27, 15.33, 24.72]) floor(verde, 0, 0.012, s * x, 65, 0.29)
  }
  place(9.22, 0.018, -8.31, 0, omphalion)
}
export function basilica() {
  region('nave')
  pavement()
  for (const a of [PI / 2, -PI / 2]) {
    place(0, 0, 0, a, () => {
      place(0, 0, 15.71, 0, gallery)
      sideAisle()
    })
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) pier(s * 16.68, t * 16.58)
  for (let i = 0; i < 4; i++) {
    // Reflect the quarter arc about both axes, keeping the same chord lengths.
    const s = i % 2 ? 1 : -1,
      t = i < 2 ? 1 : -1
    place((s - t) * 8.55, 0, 0, t === 1 ? 0 : PI, exedraEnd)
    if (s === t) place(0, 0, 0, s === 1 ? 0 : PI, exedra)
    else place(s * (7.77 - 17.6), 0, t * (17.6 - 7.77), s === 1 ? PI / 2 : -PI / 2, exedra)
  }
  ceiling()
  eastEnd()
  promenade()
}
