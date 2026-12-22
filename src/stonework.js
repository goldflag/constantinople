// The joints, mouldings and carved faces are individual stone surfaces. A
// pair of slabs cut from the same block shares the direction of its veins.
import { TAU, abs, arch, box, cos, patch, shade, sin, world } from './geometry'
import { greyStone, marmara, stone } from './materials'
import { windowBay } from './details'

export function slabs(x, y, z, width, height, columns, courses) {
  const [a, b, c] = world(x, y, z)
  const w = width / columns,
    h = height / courses
  const size = (u, span) => [0.003, 0.014, span - 0.014, span - 0.003][Math.round(u * 3)]
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < courses; j++) {
      const phase = a * 7.65 + b * 3.48 + c * 2.73 + j * 16.54 + Math.floor(i / 2) * 4.36
      const t = sin(phase),
        k = cos(phase * 0.79)
      const tone = 0.951 + 0.056 * k + 0.025 * cos(phase + i)
      patch(shade(marmara, tone), 3, 3, (u, v) => {
        const l = size(u, w),
          m = size(v, h)
        const edge = u === 0 || v === 0 || u === 1 || v === 1
        const grain = i % 2 ? w - l : l
        return [
          x + w * i + l - width / 2,
          y + h * j + m,
          z + (edge ? 0.008 : 0.021 + 0.003 * t),
          grain + t * 3,
          m + grain * (0.14 + 0.26 * k) + 4 * k,
          edge ? 0.59 : 1,
        ]
      })
    }
  }
}

// Shallow stepped frames based on the panels below the gallery windows.
// The arms of the cross flare out at their ends.
export function plaque(x, y, z, width, height, marked) {
  const w = width,
    h = height
  slabs(x, y, z, w, h, 1, 1)
  for (let n = 0; n < 2; n++) {
    const rim = n ? 0.042 : 0.055
    const a = w / 2 - 0.067 - 0.067 * n,
      b = h / 2 - 0.073 - 0.062 * n
    for (const s of [-1, 1]) {
      box(n ? marmara : greyStone, x + s * a, y + h * 0.5, z + 0.028, rim, b * 2 + rim, n ? 0.056 : 0.032)
      box(n ? marmara : greyStone, x, y + h * 0.5 + s * b, z + 0.028, a * 2 - rim, rim, n ? 0.056 : 0.032)
    }
  }
  if (!marked) return
  const r = Math.min(h * 0.338, w * 0.33)
  arch(greyStone, x, y + h / 2, z + 0.025, r - 0.031, 0.047, 0.026, 40, 0, TAU)
  arch(marmara, x, y + h / 2, z + 0.049, r - 0.021, 0.021, 0.036, 40, 0, TAU)
  for (let i = 0; i < 4; i++) {
    const s = sin((i * TAU) / 4),
      c = cos((i * TAU) / 4)
    patch(marmara, 4, 5, (u, v) => {
      const l = (2 * u - 1) * r * (0.061 + 0.118 * v ** 7)
      const m = r * (0.05 + v * (i % 2 ? 0.64 : 0.81))
      return [x + c * l + s * m, y + h / 2 + c * m - s * l, z + 0.024 + 0.056 * (1 - abs(2 * u - 1)), l, m]
    })
  }
}

export function westWindow(index) {
  // A wide arched opening divided by two deep marble mullions. The three
  // lower panels are about 1.59 x 1.18 metres, as on the surviving frontage.
  const r = 2.385,
    low = 2.17,
    spring = 4.47
  windowBay(5.81, 7.6, 1.49, low, spring, r, marmara, marmara, false)
  for (let i = -1; i <= 1; i++) {
    plaque(i * 1.59, 0.87, 0.747, 1.59, 1.18, i === 0)
    const x = 1.59 * i
    box(stone, x, 2.98, 0.008, 1.59, 0.115, 0.38)
    box(marmara, x, 2.55, -0.001, 0.087, 0.755, 0.36)
    arch(marmara, x, 3.71, -0.01, 0.689, 0.116, 0.35)
    for (const s of [-1, 1]) box(marmara, x + 0.717 * s, 3.371, -0.018, 0.103, 0.676, 0.333)
    for (let j = -1; j <= 1; j++) {
      const dx = j * 0.348
      box(stone, x + dx, 3.675, 0, 0.058, 1.276 - 0.092 * abs(j), 0.127)
    }
  }
  box(marmara, 0, spring, -0.005, 2 * r, 0.165, 0.46)
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.3975,
      h = Math.sqrt(r * r - x * x)
    box(marmara, x, spring + h / 2, 0, abs(i) === 2 ? 0.16 : 0.067, h, 0.28)
  }
  for (const h of [0.61, 1.2, 1.74, 2.12]) {
    box(marmara, 0, spring + h, -0.017, 2 * Math.sqrt(r * r - h * h), 0.067, 0.27)
  }
  for (const s of [-1, 1]) {
    box(marmara, s * 0.795, (spring + low) / 2, 0.009, 0.177, spring - low, 0.472)
    box(stone, s * 0.795, 3.69, -0.013, 0.288, 0.11, 0.543)
    slabs(s * 2.725, 0.89, 0.746, 0.36, 6.36, 1, 5)
  }
  if (abs(index) !== 2) arch(greyStone, 0, spring, 0.79, r + 0.184, 0.13, 0.13, 32)
}
