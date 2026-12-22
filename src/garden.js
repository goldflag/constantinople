import { seascape } from './shore'
import { cypress, olive, frond } from './trees'
import {
  PI,
  TAU,
  sin,
  cos,
  range,
  choose,
  rand,
  box,
  place,
  patch,
  floor,
  beam,
  lathe,
  oval,
  ring,
  cyl,
  circle,
  block,
  shade,
  region,
} from './geometry'
import {
  marble,
  brick,
  stone,
  lime,
  plaster,
  pearl,
  porphyry,
  verde,
  bronze,
  lead,
  cedar,
  tile,
  water,
  braid,
  black,
  pavement,
} from './materials'
import { arcade, blind, cross, hanging } from './details'
import { dome, cap } from './vaults'

const stream = ['stream', 0xb3c5c7]
export const ground = -0.85

function planter(x, z, d, olives = false) {
  const lat = olives ? 4.65 : 2.81
  place(x, 0, z, 0, () => {
    box(stone, 0, 0.19, 0, lat, 0.38, d, true)
    box(marble, 0, 0.41, 0, lat + 0.14, 0.16, d + 0.17)
    box(['pavers', 0x57482c], 0, 0.5, 0, lat - 0.38, 0.044, d - 0.31)
    if (olives) olive(0, 0, 5.23, 3.95)
    else cypress(0, 0, range(9.5, 14.17), range(1, 1.45))
    for (let i = 0; i < 75 * d; i++) {
      const a = range(-lat * 0.45, lat * 0.45),
        b = range(-d * 0.48, d * 0.48)
      const h = range(0.46, 1.03)
      frond(
        ['olive', choose([0x94a442, 0xcbb74c, 0x789435, 0x8db75d])],
        a,
        0.5,
        b,
        h,
        h * 0.86,
        rand() * TAU,
        range(-0.41, 0.41),
      )
      if (rand() < 0.16) {
        const m = choose([
          ['stone', 0xffd468],
          ['stone', 0xe05d38],
          ['stone', 0xfff5bb],
        ])
        oval(m, a, 0.5 + h * 0.65, b, 0.052, 0.036, 0.061, 5)
      }
    }
  })
}
function fountain() {
  place(0, 0, 72.5, 0, () => {
    circle(0, 0, 3.67)
    cyl(marble, 0, 0.01, 0, 3.86, 0.122, 16)
    cyl(stone, 0, 0.128, 0, 3.57, 0.163, 16)
    ring(verde, 0, 0.26, 0, 3.33, 0.34, 0.63, 16)
    ring(braid, 0, 0.339, 0, 3.347, 0.055, 0.355, 16)
    lathe(
      marble,
      0,
      0,
      0,
      [
        [2.84, 0.706],
        [3.378, 0.706],
        [3.421, 0.736],
        [3.442, 0.774],
        [3.482, 0.793],
        [3.486, 0.858],
        [3.444, 0.898],
        [2.883, 0.898],
        [2.84, 0.854],
        [2.84, 0.706],
      ],
      16,
    )
    ring(marble, 0, 0.305, 0, 3.408, 0.184, 0.054, 16)
    ring(bronze, 0, 0.686, 0, 3.361, 0.054, 0.023, 16)
    ring(pearl, 0, 0.697, 0, 3.381, 0.18, 0.088, 16)
    cyl(water, 0, 0.73, 0, 2.99, 0.044, 64)
    lathe(
      marble,
      0,
      0,
      0,
      [
        [0.88, 0.59],
        [0.9, 0.87],
        [0.71, 0.99],
        [0.54, 1.057],
        [0.505, 1.09],
        [0.45, 1.115],
        [0.29, 1.34],
        [0.378, 1.41],
        [0.385, 1.46],
        [0.31, 1.51],
        [0.318, 1.58],
        [0.85, 1.71],
        [1.29, 1.93],
        [1.34, 2.07],
        [1.19, 2.07],
        [1.14, 1.96],
        [0, 1.91],
      ],
      64,
    )
    ring(verde, 0, 1.92, 0, 1.36, 0.13, 0.084, 36)
    cyl(water, 0, 2, 0, 1.23, 0.034, 48)
    lathe(
      bronze,
      0,
      2,
      0,
      [
        [0.25, 0],
        [0.29, 0.21],
        [0.14, 0.27],
        [0.12, 0.39],
        [0.2, 0.51],
        [0.09, 0.54],
      ],
      20,
    )
    oval(stream, 0, 2.68, 0, 0.082, 0.225, 0.081, 12)
    for (let i = 0; i < 8; i++)
      place(0, 0, 0, (i * PI) / 4, () => {
        for (let j = 0; j < 3; j++) {
          patch(stream, 6, 14, (u, v) => {
            const a = u * TAU,
              r = 1.393 + v * 0.72,
              t = (0.025 + 0.014 * rand()) * (1 - 0.29 * v) * (j === 1 ? 1 : 0.62),
              slope = (0.21 - 2.826 * v) / 0.72,
              normal = (t * cos(a)) / Math.hypot(1, slope)
            return [
              t * sin(a) + (j - 1) * (0.026 + v * 0.027),
              1.978 + 0.21 * v - 1.413 * v * v + normal,
              r - normal * slope,
              0.3 * u,
              v * 3,
            ]
          })
        }
        patch(stream, 5, 10, (u, v) => [
          0.028 * sin(u * TAU),
          2.57 + 0.74 * v - 1.31 * v * v + 0.032 * cos(u * TAU),
          0.86 * v,
          u,
          v,
        ])
        oval(bronze, 0, 1.956, 1.339, 0.109, 0.096, 0.068)
        beam(bronze, [0, 1.95, 1.326], [0, 1.977, 1.427], 0.087, 0.057, 16)
      })
  })
}
function paving() {
  floor(pavement, 0, 0, 62, 119.8, 190)
  for (const s of [-1, 1]) {
    for (const [x, w, m] of [
      [5, 0.54, verde],
      [5.48, 0.21, porphyry],
      [4.58, 0.12, porphyry],
      [22.16, 0.38, verde],
      [22.6, 0.37, marble],
    ]) {
      floor(m, s * x, 0.012, 74, w, 53)
    }
    for (const z of [56.5, 88.5, 97.5]) {
      floor(verde, s * 14, 0.016, z, 17, 0.34)
      floor(marble, s * 14, 0.016, z - 0.34, 17, 0.33)
    }
  }
  for (const [r, w, m] of [
    [4.93, 0.25, verde],
    [4.45, 0.27, porphyry],
    [4.68, 0.23, marble],
  ]) {
    ring(m, 0, 0.02, 72.5, r, w, 0.011, 64)
  }
  for (let j = 0; j < 16; j++)
    place(0, 0.021, 72.5, (j * PI) / 8, () => {
      place(0, 0, 5.37, PI / 4, () => floor(porphyry, 0, 0.011, 0, 0.35, 0.35))
    })
}
function colonnade() {
  for (const s of [-1, 1]) {
    place(s * 23.72, 0, 74.75, PI / 2, () => arcade(10, 5.12, 4.36, 7.15, 0.93, 0.39))
    box(lime, s * 26.77, 7.35, 74.75, 7.12, 0.55, 51.64)
    box(tile, s * 26.77, 7.8, 74.75, 7.54, 0.42, 52.4)
    place(s * 29.85, 0, 74.75, (-s * PI) / 2, () => {
      for (let j = -5; j < 5; j++) {
        const x = (j + 0.5) * 5.12
        if (s === 1 && (j === 0 || j === -1)) {
          box(brick, x, 6.48, 0, 5.12, 1.84, 0.79)
          // Both openings share the central pier and a continuous lintel.
          if (j === 0) {
            box(stone, 0, 5.52, 0.04, 10.331, 0.46, 1.12)
            box(verde, 0, 5.94, 0.04, 10.26, 0.23, 1.01)
            for (const t of [-1, 0, 1]) {
              box(stone, 4.82 * t, 2.78, 0, t ? 0.62 : 1.16, 5.56, 1.03, true)
              box(lime, 4.82 * t, 0.38, 0, t ? 0.71 : 1.28, 0.75, 1.3)
            }
          }
          hanging(x, 4.52, 0, 5.3, 0.28, 6)
        } else {
          box(brick, x, 3.7, 0, 5.12, 7.4, 0.71, true)
          blind(x, 1.42, 0.39, 2, 4.32, lime)
          box(lime, x + 2.52, 3.55, 0.38, 0.41, 7.12, 0.282)
          for (const y of [0.6, 1.05, 5.21, 6.48]) box(stone, x, y, 0.38, 5.12, 0.19, 0.194)
        }
      }
    })
  }
  place(0, 0, 100.35, 0, () => arcade(9, 47.44 / 9, 4.36, 7.162, 0.91, 0.39, 'court', true, true))
  box(stone, 0, 7.47, 103.44, 60, 0.36, 7.27)
  box(tile, 0, 7.81, 103.44, 60.8, 0.39, 7.81)
  box(brick, 0, 3.7, 106.52, 60, 7.4, 0.88, true)
  for (let i = -5; i <= 5; i++)
    place(i * 5.23, 0, 106, PI, () => blind(0, 0.63, 0, 3.21, 5.52, stone, i ? cedar : bronze))
  for (const s of [-1, 1]) box(brick, s * 29.88, 3, 103.34, 0.8, 7, 7, true)
}
function city() {
  for (const s of [-1, 1]) {
    for (let i = 0; i < (s === 1 ? 3 : 14); i++)
      // Leave a lane between the first northern houses and the ramp tower.
      place(s * (s < 0 && i < 4 ? range(49.6, 58) : range(38, 50)), 0, 31 + i * 6.6, (-s * PI) / 2, () => {
        const w = range(7, 13),
          h = range(7, 15)
        box(choose([lime, plaster, brick]), 0, h / 2, 0, w, h, 9)
        for (let j = -1; j <= 1; j++) blind(j * w * 0.28, h - 3.66, 4.51, 1.46, 2.99)
        box(stone, 0, h, 0, w + 0.3, 0.33, 9.21)
        for (const k of [-1, 1])
          patch(tile, 1, 1, (u, v) => [
            (u - 0.5) * (w + 0.6),
            h + 0.21 + 2 * v,
            (1 - v) * k * 5.15,
            u * w,
            v * 5,
          ])
        if (i % 4 === 0) dome(0, h + 0.48, 0, 4.62, 4.51, TAU, 16, false)
      })
  }
  for (let i = -5; i <= 5; i++)
    place(i * 11, 0, range(114, 126), PI, () => {
      const h = range(8, 16.5)
      box(i % 2 ? lime : brick, 0, h / 2, 0, 11, h, 11)
      dome(0, h, 0, 5.46, 4.7, TAU, 16, false)
      if (i % 3 === 0) cap(0, h + 5.07, 0, 0.54)
    })
}
export function atrium() {
  region('court')
  place(0, ground, 0, 0, () => {
    paving()
    colonnade()
    fountain()
    for (const s of [-1, 1]) {
      for (const z of [57, 76, 91]) planter(18.4 * s, z, 5.5)
      planter(17.4 * s, 66, 6.6, true)
      planter(18.6 * s, 84, 7.21, true)
      planter(12.26 * s, 58, 3.5)
      planter(13.3 * s, 89.33, 5.2)
    }
    region('terrace')
    terrace()
    region('city')
    city()
  })
}

function jar(x, y, z, h, mat) {
  const v = (r, k) => [r * h, k * h]
  lathe(
    mat,
    x,
    y,
    z,
    [
      v(0.14, 0),
      v(0.165, 0.06),
      v(0.21, 0.19),
      v(0.32, 0.55),
      v(0.34, 0.69),
      v(0.315, 0.77),
      v(0.15, 0.88),
      v(0.14, 0.95),
      v(0.18, 0.96),
      v(0.18, 1),
      v(0.127, 1),
      v(0.11, 0.88),
      v(0, 0.82),
    ],
    14,
  )
  ring(choose([pearl, black, porphyry]), x, y + 0.65 * h, z, 0.339 * h, 0.018 * h, 0.051 * h, 14)
  for (const s of [-1, 1]) {
    patch(mat, 10, 5, (u, t) => [
      x + s * (0.235 + sin(u * PI) * 0.125 + cos(t * TAU) * 0.033) * h,
      y + (0.79 + cos(u * PI) * 0.151) * h,
      z + sin(t * TAU) * 0.033 * h,
    ])
  }
}
function basket(x, z) {
  const wicker = ['linen', 0xd7b98a]
  // Coiled rim, dark interior and a pair of alternating woven passes.
  cyl(shade(wicker, 0.6), x, 1.011, z, 0.346, 0.226, 26, 0.453)
  for (let j = 0; j < 6; j++) {
    const t = j / 6
    patch(wicker, 80, 3, (u, v) => {
      const a = TAU * u
      const b = cos(a * 20 + j * PI) * 0.009
      const r = 0.372 + t * 0.104 + 0.018 * v + 0.004 * sin(PI * v) + b
      return [
        x + cos(a) * r,
        1.013 + 0.039 * (j + v),
        z + sin(a) * r,
        u * 2.74,
        t * 0.238 + 0.04 * v,
        0.86 + 12 * b,
      ]
    })
  }
  ring(wicker, x, 1.238, z, 0.489, 0.044, 0.039, 32)
  const specific = choose([0xcf6c36, 0xc89c58, 0x94a25a, 0x8c4747])
  for (let layer = 0; layer < 3; layer++) {
    const n = 2 - layer,
      r = 0.166 * n
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        if (Math.hypot(i * 0.163, j * 0.166) > r + 0.053) continue
        const col = shade(['stone', specific], range(0.68, 1.15))
        const b = range(0.075, 0.091)
        const dx = x + i * 0.163 + range(-0.009, 0.009) + layer * 0.029
        const dz = z + j * 0.165 + range(-0.01, 0.01) - layer * 0.032
        const h = 1.253 + layer * 0.142 + range(-0.007, 0.008)
        oval(col, dx, h, dz, b, b * 1.046, b, 9)
        beam(cedar, [dx, h + b * 0.91, dz], [dx + 0.008, h + b + 0.026, dz], 0.005, 0.003, 4)
      }
  }
}
function awning(color, w) {
  const cream = ['canopy', 0xe0cca6],
    cloth = ['canopy', color]
  const fall = (u) => 0.086 * sin(PI * u) + 0.021 * sin(TAU * 4 * u)
  for (let k = 0; k < 10; k++) {
    const col = shade(k % 3 ? cloth : cream, range(0.96, 1.045))
    function point(u, v) {
      const t = (u + k) / 10,
        a = sin(PI * v)
      const sag = fall(t) * v + a * (0.076 * sin(PI * t) + 0.112 * cos(TAU * 2 * t))
      return [
        (t - 0.5) * w,
        3.176 + 1.42 * (1 - v) - 0.421 * a - sag + 0.032 * sin(PI * u),
        v * 4.54,
        t * w,
        v * 4.72,
      ]
    }
    patch(col, 10, 18, point)
    for (const [l, r, m] of [
      [0, 0.84, col],
      [0.84, 0.901, cream],
      [0.901, 1, col],
    ])
      patch(m, 10, 1, (u, b) => {
        const [x, y] = point(u, 1)
        const v = l + (r - l) * b
        return [
          x,
          y - (0.198 + 0.127 * sin(PI * u)) * v,
          4.54 + 0.041 * v * cos(PI * u * 2) + 0.023 * sin((u + k) * 3.82) * v,
          u * 0.68,
          v * 0.347,
        ]
      })
  }
  for (const s of [-1, 1]) {
    cyl(cedar, s * (w / 2 - 0.19), 0, 4.408, 0.087, 3.181, 8)
    block(s * (w / 2 - 0.19), 4.45, 0.4, 0.31)
    beam(cedar, [s * (w / 2 - 0.19), 2.13, 4.408], [s * (w / 2 - 0.19), 3.253, 3.03], 0.073)
  }
  beam(cedar, [-w / 2, 4.561, 0], [w / 2, 4.561, 0], 0.088)
  for (let i = 0; i < 10; i++)
    beam(
      cedar,
      [(i / 10 - 0.5) * w, 3.105 - fall(i / 10), 4.408],
      [((i + 1) / 10 - 0.5) * w, 3.105 - fall((i + 1) / 10), 4.408],
      0.052,
    )
  box(cedar, 0, 0.92, 2.85, w * 0.79, 0.18, 1.29, true)
  // Cloth across the planks, with an irregular hem facing the street.
  const hessian = ['linen', 0xb09071]
  patch(hessian, 48, 3, (u, v) => [
    (u - 0.5) * w * 0.732,
    1.015 + 0.004 * sin(u * 11) * v,
    2.43 + v * 1.081,
    u * w * 0.732,
    v,
  ])
  patch(hessian, 48, 8, (u, v) => {
    const j = sin(u * TAU * 6) + cos(u * TAU * 11)
    return [
      (u - 0.5) * w * 0.732,
      1.015 + 0.004 * sin(u * 11) - v * (0.462 + j * 0.036),
      3.511 + (0.063 + 0.027 * j) * v,
      u * w * 0.732,
      1 + v * 0.47,
    ]
  })
  for (const s of [-1, 1])
    for (const t of [-1, 1]) box(cedar, s * w * 0.36, 0.41, 2.85 + t * 0.52, 0.13, 0.88, 0.14)
  for (let j = -2; j <= 2; j++) {
    const x = j * w * 0.143
    if (rand() < 0.46) {
      jar(x, 1.015, 2.85, range(0.64, 1.12), choose([plaster, ['stone', 0xa66147], ['stone', 0xb47450]]))
    } else {
      basket(x, 2.81)
    }
  }
  for (const s of [-1, 1]) {
    jar(s * w * 0.425, 0, 1.9, 1.3, plaster)
    circle(s * w * 0.425, 1.9, 0.37)
  }
}
function terrace() {
  // An imagined south-side street, looking down across tiled roofs to the sea.
  for (let i = 0; i < 4; i++)
    place(34.25 + i * 7.4, 0, 97.22, PI, () => {
      const h = range(8, 12)
      box(i % 2 ? lime : plaster, 0, h * 0.5, 0, 7.4, h, 6, true)
      box(tile, 0, h, 0, 7.397, 0.43, 6.52)
      for (const y of [1, 5.26, h - 0.58]) box(stone, 0, y, 0, 7.39, 0.23, 6.22)
      for (const x of [-2, 0, 2]) blind(x, h - 3.82, 3.04, 1.23, 2.65)
      blind(0, 0.15, 3.09, 2.24, 4.03, stone, cedar, false)
      place(0, 0, 3.14, 0, () => awning([0x97452b, 0x4e6c69, 0x894545, 0xaf7847][i], 7.21))
    })
  place(0, 0, 0, 0, () => {
    box(brick, 44.88, 4.43, 50.52, 30, 8.86, 2, true)
    box(stone, 44.88, 8.93, 50.52, 30.6, 0.27, 2.58)
    for (let i = 0; i < 7; i++) blind(32.51 + i * 4.1, 1.11, 51.58, 2.55, 5.94)
  })
  // Small domed building adjoining the street.
  place(41.3, 0, 58, 0, () => {
    box(brick, 0, 4.38, 0, 12.82, 8.76, 12.82, true)
    for (let i = 0; i < 4; i++)
      place(0, 0, 0, (i * PI) / 2, () => {
        for (const k of [1.08, 1.45, 5.98, 6.35, 8.14, 8.55]) box(stone, 0, k, 6.38, 12.57, 0.19, 0.18)
        blind(0, 0, 6.49, 3.72, 5.68, stone, cedar, false)
        for (const x of [-4.31, 4.31]) blind(x, 2.62, 6.49, 1.33, 2.7)
        cross(0, 2, 6.7, 1.94)
      })
    box(lead, 0, 8.86, 0, 13.64, 0.34, 13.64)
    cyl(brick, 0, 8.89, 0, 5.46, 4.81, 16)
    ring(stone, 0, 9.32, 0, 5.56, 0.34, 0.18, 16)
    for (let j = 0; j < 16; j++)
      place(0, 0, 0, ((j + 0.5) * TAU) / 16, () => blind(0, 9.89, 5.41, 1.32, 3.24))
    dome(0, 13.55, 0, 5.6, 5.37, TAU, 18, false)
    cap(0, 19.34, 0, 0.71)
  })
  for (const j of [-1, 1])
    place(30.31, 0, 74.75 + j * 15.27, PI / 2, () => {
      block(0, 0, 20, 0.27)
      for (let k = -2; k <= 2; k++) blind(4.36 * k, 1.2, 0, 2.62, 4.63)
      for (const h of [0.53, 0.86, 5.91]) box(stone, 0, h, 0, 20, 0.12, 0.22)
    })
  planter(52.97, 59.3, 5.13)
  planter(35.48, 83.31, 5.6, true)
  planter(55.5, 83.31, 5.6, true)
  for (let i = 0; i < 5; i++) {
    const x = 36.46 + i * 4.2
    floor(verde, x, 0.01, 75.85, 0.13, 22.1)
  }
  box(lime, 59.51, 0.43, 73.75, 0.59, 0.86, 46, true)
  box(marble, 59.51, 0.89, 73.75, 0.76, 0.12, 46)
  for (let i = 0; i < 12; i++) box(stone, 59.51, 0.56, 52 + i * 4, 0.75, 1.12, 0.72, true)
  seascape()
}
