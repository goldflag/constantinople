import { PI, box, floor, patch, place, region, arch, disc, spandrel, sin, cos } from './geometry'
import {
  marble,
  lime,
  stone,
  verde,
  porphyry,
  mosaic,
  lead,
  braid,
  black,
  glass,
  flooring,
} from './materials'
import { hanging, blind, cross } from './details'
import { revet } from './entrance'
import { slabs } from './stonework'

export const galleryHeight = 11
// Six ascending runs and five shared landings. Walking height and geometry
// share these coordinates, so turning back partway through a climb is allowed.
export const rise = galleryHeight / 6
const pavers = ['pavers', 0xfff4e6, 2.2]
const brick = ['rampBrick', 0xfff9ed]
// A stepped stone base follows the pitch of each run. Its top and end
// surfaces close against the walls, including on the return around the core.
function plinth(x, y, z, side, sign, distance) {
  const along = (u, h, projection) => [
    x + sign * 8.86 * u,
    y + rise * u + h,
    z + side * (distance - projection),
  ]
  const section = [
    [0, 0.172],
    [0.1, 0.172],
    [0.155, 0.109],
    [0.42, 0.109],
    [0.45, 0.13],
    [0.5, 0.13],
    [0.52, 0.079],
    [0.529, 0],
  ]
  const point = (u, i) => along(u, ...section[i])
  for (let i = 0; i + 1 < section.length; i++) {
    const m = i === 2 ? stone : marble
    patch(m, 1, 1, (u, v) => [...point(u, i + v), u * 9, section[i + v][0]])
    for (const u of [0, 1])
      patch(m, 1, 1, (v, w) => {
        const [h, a] = section[i + v]
        return [...along(u, h, a * (1 - w)), a * w, h]
      })
  }
}
function rampVault(start, y, z, sign) {
  // End the profile at the two wall faces. Extending a cap into the
  // centre wall would leave two faces sharing the plane at the landing.
  const left = Math.acos((z > 38 ? 2.065 : 1.95) / 2.176)
  const right = Math.acos(-(z > 38 ? 1.95 : 2.155) / 2.176)
  const profile = (v) => {
    const a = left + v * (right - left)
    return [2.31 + 1.035 * sin(a), 2.176 * cos(a)]
  }
  patch(brick, 1, 32, (u, v) => {
    const [h, r] = profile(v)
    return [start + sign * u * 8.86, y + rise * u + h, z + r, u * 8.92, v * 5.39]
  })
  for (const u of [0, 1]) {
    patch(brick, 32, 1, (v, w) => {
      const [h, r] = profile(v)
      return [start + sign * u * 8.86, y + rise * u + h + (3.607 - h) * w, z + r, r, h + (3.607 - h) * w]
    })
  }
}
export function ramp() {
  region('ramp')
  for (const s of [-1, 1]) {
    box(brick, -34.53, 8, 38.19 + s * 5.69, 15.73, 16, 0.67)
    for (const y of [0.58, 4, 8, 12, 15.7]) box(stone, -34.53, y, 38.19 + s * 5.69, 15.94, 0.24, 0.86)
  }
  slabs(-34.53, 0.04, 44.215, 15.73, 15.73, 10, 12)
  box(brick, -42.07, 8, 38.21, 0.73, 16, 11.98)
  box(brick, -34.26, 7.46, 38.235, 8.86, 14.93, 2.59)
  for (const y of [1.89, 5.54, 9.2]) {
    place(-41.669, y, 38.21, PI / 2, () => blind(0, 0.58, 0, 1.57, 2.51, stone, glass))
    hanging(-40.12, y + 2.48, 38.21, y + 3.42, 0.41, 6)
  }
  for (let i = 0; i < 6; i++) {
    const even = i % 2 === 0,
      start = even ? -29.83 : -38.69,
      sign = even ? -1 : 1
    const y = i * rise,
      z = even ? 41.48 : 34.99
    // Shallow stone courses with a flat landing on each turn.
    patch(pavers, 1, 1, (u, v) => [
      start + sign * u * 8.86,
      y + rise * u,
      z + 4.38 * (v - 0.5),
      u * 8.96,
      v * 4.38 + i * 6.31,
    ])
    patch(lime, 1, 1, (u, v) => [
      start + sign * u * 8.86,
      y + rise * u - 0.23,
      z + 4.38 * (v - 0.5),
      u * 8.96,
      v * 4.38,
    ])
    for (const s of [-1, 1]) {
      patch(porphyry, 1, 1, (u, v) => [
        start + sign * u * 8.86,
        y + rise * u + 0.012,
        z + s * (1.36 + 0.14 * v),
        u * 9,
        v,
      ])
      const inner = even ? s < 0 : s > 0
      plinth(start, y, z, s, sign, inner ? 1.95 : even ? 2.065 : 2.155)
    }
    rampVault(start, y, z, sign)
    hanging(-34.26, y + 3.39, z, y + 4.263, 0.41, 6)
    if (i < 5) box(stone, even ? -40.24 : -28.28, y + rise - 0.121, 38.15, 3.127, 0.24, 10.88)
  }
  for (const [z, y] of [
    [41.48, 0],
    [34.99, 11],
  ]) {
    box(marble, -28.27, y - 0.12, z, 3.14, 0.239, 4.08)
    place(-27, y, z, PI / 2, () => {
      spandrel(marble, 0, 2.13, 0, 1.61, 3.84, 0.554)
      for (const s of [-1, 1]) box(marble, 1.926 * s, 1.908, 0, 0.635, 3.816, 0.518)
      for (const s of [-1, 1]) box(verde, 1.76 * s, 1.88, 0, 0.46, 3.76, 0.53)
      arch(marble, 0, 2.13, 0, 1.54, 0.38, 0.63)
      arch(braid, 0, 2.116, 0, 1.48, 0.18, 0.69)
    })
  }
  box(brick, -27.05, 9.71, 41.42, 0.56, 11.88, 4.48)
  box(brick, -27.05, 5.46, 34.94, 0.56, 10.93, 4.47)
  box(lime, -27.05, 16.28, 34.94, 0.589, 3.08, 4.47)
  box(brick, -27.05, 7.92, 38.193, 0.596, 15.84, 2.136)
  for (const y of [3.67, 7.33]) {
    const ceiling = y > 5 ? 2.732 : 3.426
    if (y > 5) box(lime, -28.56, y + ceiling + 0.07, 38.15, 2.64, 0.14, 10.91)
    hanging(-28.48, y + 2.36, 38.12, y + ceiling, 0.376, 6)
    place(-27.37, y, 38.12, -PI / 2, () => blind(0, 0.45, 0, 1.55, 1.99, stone, glass))
  }
  box(mosaic, -34.55, 14.74, 38.19, 14.36, 0.31, 10.64)
  for (let i = 0; i < 4; i++) blind(-40.04 + i * 3.52, 12.69, 44.266, 1.53, 2.58)
  box(lead, -34.53, 16.14, 38.19, 16.34, 0.33, 12.55)
  // The west gallery, with a pierced front overlooking the nave.
  floor(flooring, 0, 11, 34.87, 53.96, 6.42)
  for (const z of [32.59, 36.94]) {
    floor(verde, 0, 11.016, z, 53.99, 0.27)
    floor(porphyry, 0, 11.018, z + 0.3, 53.99, 0.11)
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 5.81
    if (i % 2) hanging(x, 14.32, 34.98, 17.93, 0.572, 8)
    box(braid, x, 17.61, 34.88, 0.47, 0.24, 6.27)
    if (i < 4) box(verde, x + 2.91, 17.54, 34.88, 0.13, 0.11, 6.27)
  }
  box(marble, 26.63, 14.39, 34.65, 1.11, 6.81, 6.64)
  place(26.01, 11, 34.99, -PI / 2, () => {
    revet(0, 0.11, 0, 5.68, 6.39, porphyry)
    disc(mosaic, 0, 3.18, 0.12, 1.72)
    arch(braid, 0, 3.18, 0.19, 1.72, 0.23, 0.1, 36, 0, PI * 2)
    cross(0, 2, 0.26, 2.4, black)
  })
}
