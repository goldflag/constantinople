import {
  PI,
  TAU,
  abs,
  sin,
  world,
  cos,
  box,
  place,
  patch,
  floor,
  wall,
  arch,
  vault,
  spandrel,
  cyl,
  ring,
  disc,
  block,
  region,
  galleryObstacles,
} from './geometry'
import {
  brick,
  stone,
  marmara,
  greyStone,
  marble,
  mosaic,
  braid,
  pearl,
  porphyry,
  verde,
  gold,
  lead,
  tile,
  relief,
  shutter,
  glass,
} from './materials'
import { blind, voussoirs, cross, doorLeaf, arcade, hanging } from './details'
import { slabs, plaque, westWindow } from './stonework'
import { dome } from './vaults'

export function revet(x, y, z, w, h, mat = verde) {
  wall(marble, x, y, z, w, h)
  wall(mat, x, y + 0.25, z + 0.018, w - 0.26, h - 0.5)
  wall(pearl, x, y + 0.34, z + 0.028, w - 0.48, h - 0.68)
  wall(marble, x, y + 0.42, z + 0.036, w - 0.62, h - 0.84)
  // Bookmatched slabs share a cut across the centre of each panel.
  const [px, py, pz] = world(x, y, z)
  const phase = px * 2.63 + py * 2.37 + pz * 1.684
  const tilt = 0.217 * sin(phase * 1.76)
  for (const s of [-1, 1]) {
    patch(mat, 1, 1, (u, v) => [
      x + s * (w - 0.8) * u * 0.5,
      y + 0.54 + v * (h - 1.08),
      z + 0.064,
      4.7 * cos(phase) + u * (w - 0.8) * 0.5,
      3.41 * sin(phase) + v * (h - 1.08) + u * tilt,
      0.917 + 0.097 * cos(phase * 0.614),
    ])
  }
}
function portalBay(i, row) {
  const center = !i,
    outer = row === 2,
    main = row === 0,
    width = 6
  const r = center ? 2.22 : 1.4,
    h = center ? 6.08 : 4.6,
    d = outer ? 1.5 : 1.08
  const solid = abs(i) > (outer ? 2 : 3) || abs(i) === 2
  const side = width / 2 - r,
    base = outer ? greyStone : marble
  for (const s of [-1, 1]) {
    const x = s * (r + side / 2)
    box(base, x, 5.47, 0, side, 10.94, d, true)
    if (outer) {
      slabs(x, 0, d / 2, side, 6.08, 1, 5)
      for (const y of [1.12, 5.58, 5.94]) box(stone, x, y, d / 2 + 0.06, side, 0.16, 0.16)
    } else if (side > 1.3) revet(x, 0, d / 2 + 0.012, side, 4.53, i % 2 ? verde : porphyry)
    if (side > 1.37)
      place(x, 0, -d / 2 - 0.012, PI, () => revet(0, 0, 0, side, 4.53, i % 2 ? porphyry : verde))
    box(outer ? marble : verde, s * (r + 0.14), h / 2, d * 0.52, 0.29, h, 0.39, true)
    box(pearl, s * (r + 0.34), h / 2, d * 0.52, 0.09, h, 0.24)
    box(stone, s * (r + 0.19), h + 0.06, d * 0.51, 0.52, 0.25, 0.6)
  }
  box(base, 0, (h + 10.94) * 0.5, 0, 2 * r, 10.94 - h, d)
  if (solid) {
    place(0, 0, 0, 0, () => {
      for (const s of [-1, 1]) place((s * r) / 2, 0, 0, 0, () => doorLeaf(r, h))
    })
    block(0, 0, 2 * r, 0.3)
  } else {
    for (const s of [-1, 1]) {
      place(s * (r - 0.13), 0, -r * 0.5, PI / 2, () => {
        doorLeaf(r, h)
        block(0, 0, r + 0.16, 0.33)
      })
    }
  }
  for (const sign of [-1, 1]) {
    place(0, 0, sign * (d / 2 + 0.012), sign > 0 ? 0 : PI, () => {
      box(marble, 0, h + 0.13, 0, 2 * r + 0.66, 0.316, 0.44)
      box(outer ? relief : braid, 0, h + 0.42, 0, 2 * r + 0.82, 0.34, 0.35)
      box(pearl, 0, h + 0.66, 0, 2 * r + 0.96, 0.17, 0.53)
      if (main && center && sign > 0) {
        // UVs follow the lunette in Myrabella's photograph.
        patch(['leo', 0xffffff], 40, 1, (u, v) => [
          2.71 * cos(u * PI),
          h + 0.34 + 2.74 * sin(u * PI) * v,
          0.24,
          0.5 + 0.5 * cos(u * PI),
          0.218 + 0.715 * sin(u * PI) * v,
        ])
        arch(gold, 0, h + 0.35, 0.24, 2.69, 0.095, 0.09, 36)
      } else {
        const rad = r + 0.19
        patch(outer && sign === 1 ? shutter : mosaic, 24, 1, (u, v) => [
          rad * cos(u * PI),
          h + 0.76 + rad * sin(u * PI) * v,
          0.05,
          rad * cos(u * PI),
          rad * sin(u * PI) * v,
        ])
        arch(outer ? stone : braid, 0, h + 0.76, 0.09, rad, 0.21, 0.3)
        if (outer && sign > 0) {
          voussoirs(0, h + 0.76, 0.07, rad + 0.19, 0.27, 0.16, stone, brick, 19)
          for (let j = -2; j <= 2; j++)
            box(stone, j * rad * 0.32, h + 0.76 + rad * 0.36, 0.14, 0.078, rad * (1 - abs(j) * 0.14), 0.1)
        } else cross(0, h + 0.9, 0.17, rad * 0.75, porphyry)
      }
    })
  }
}
function corridor(z, d) {
  for (let i = -4; i <= 4; i++) {
    const x = i * 6
    vault(mosaic, x, 6, z, 3, 3, d, 26)
    for (let t = -1; t <= 1; t += 2) {
      arch(braid, x, 6, z + t * (d / 2 - 0.38), 2.93, 0.068, 0.66)
      if (t === 1 || i === -4) box(marble, x + t * 3, 5.72, z, 0.38, 0.56, d)
      if (t === 1 || i === -4) box(braid, x + t * 3, 5.39, z, 0.43, 0.24, d)
      for (const j of [-1, 1]) box(porphyry, x + t * 2.9, 0.023, z + j * d * 0.27, 0.13, 0.012, d * 0.46)
    }
    // Gold ground and a woven longitudinal band at the crown.
    vault(braid, x, 6, z, 2.98, 2.98, d, 4, PI / 2 - 0.09, 0.18)
    if (i !== 4) {
      place(x + 3, 0, z, PI / 2, () => {
        spandrel(marble, 0, 4.16, 0, 2.31, 6.9, 0.5)
        for (const s of [-1, 1]) arch(braid, 0, 4.16, s * 0.26, 2.3, 0.29, 0.13)
        for (const s of [-1, 1]) box(verde, s * 2.65, 2.94, 0, 0.69, 5.88, 0.76, true)
      })
    }
    if (i % 2 !== 0) hanging(x, 4.22, z, 9, 0.54, 8)
  }
  for (const s of [-1, 1]) {
    // The thinner, pierced wall of the ramp tower closes the north end.
    if (s === 1) box(brick, s * 28.5, 5, z, 3, 10, d + 0.2, true)
    box(verde, 0, 0.025, z + s * (d / 2 - 1.15), 54, 0.018, 0.35)
    box(porphyry, 0, 0.026, z + s * (d / 2 - 1.48), 54, 0.018, 0.079)
  }
}
function facade() {
  box(marmara, 0, 9.56, 44.84, 57, 1.46, 2.18)
  for (const h of [9.48, 9.93, 10.27]) box(stone, 0, h, 45, 57.8, 0.16, 2.34)
  box(tile, 0, 10.5, 41, 58, 0.34, 11)
  // Set back the upper galleries so the lead half-dome clears the western roof.
  for (let i = -4; i <= 4; i++) {
    place(i * 5.81, 10.1, 38.43, 0, () => {
      if (abs(i) === 2) {
        box(marmara, 0, 3.8, 0, 5.81, 7.6, 1.49)
        place(0, 0.9, -0.771, PI, () => {
          for (const s of [-1, 1]) revet(s * 1.41, 0.15, 0, 2.82, 6.26, verde)
        })
      } else westWindow(i)
    })
  }
  for (const h of [10.88, 17.38, 17.69]) box(stone, 0, h, 38.59, 56, 0.21, 1.77)
  box(lead, 0, 18, 35.25, 56.14, 0.5, 8.39)
  for (const s of [-1, 1]) {
    if (s === 1) {
      box(brick, s * 29.73, 10, 36, 7.6, 20, 10.64, true)
      slabs(29.73, 0, 41.32, 7.6, 19.76, 5, 15)
    } else {
      box(brick, -29.73, 18, 36, 7.6, 4, 10.64)
      slabs(-29.73, 16, 41.32, 7.6, 3.76, 5, 3)
      box(brick, -29.73, 8, 31.64, 7.6, 16, 1.82, true)
      block(-29.73, 31.64, 7.6, 1.82, galleryObstacles)
    }
    box(lead, s * 29.73, 20.09, 36, 7.93, 0.32, 10.99)
    for (const k of s === 1 ? [1, 5, 9, 13, 17, 19.77] : [17, 19.77])
      box(stone, s * 29.73, k, 36, 7.84, 0.23, 10.88)
    // Two flanking western masonry buttresses.
    for (const [x, z, w, h] of [
      [11.75, 38.9, 3.95, 22.3],
      [26.9, 40.3, 4.2, 19.65],
    ]) {
      place(s * x, 0, z, 0, () => {
        box(greyStone, 0, (h + 10.32) / 2, 0.99, w, h - 10.32, 2.52)
        slabs(0, 10.6, 2.25, w, h - 11.08, 2, 8)
        for (const side of [-1, 1])
          place((side * w) / 2, 0, 0.99, (side * PI) / 2, () => slabs(0, 10.6, 0, 2.52, h - 11.08, 2, 8))
        const depth = s < 0 && x > 25 ? 1.99 : 4
        box(marmara, 0, 9.56, 5.3 - depth / 2, w + 0.48, 1.86, depth)
        box(tile, 0, 10.61, 3.11, w + 0.82, 0.27, 4.61)
        for (const y of [11.09, 16.35, 18.41]) box(stone, 0, y, 1.95, w + 0.12, 0.18, 0.84)
        for (const f of [-1, 1]) blind(f * w * 0.2, 12.08, 2.302, 0.92, 3.77, marmara)
        plaque(0, 16.78, 2.279, 1.59, 1.18, true)
        box(stone, 0, h - 0.31, 0, w + 0.38, 0.45, 4.72)
        box(lead, 0, h + 0.02, 0, w + 0.49, 0.29, 4.85)
      })
    }
  }
  // Front porch, with a broad central approach.
  place(0, 0, 48.7, 0, () => arcade(9, 6, 4.98, 8.19, 0.92, 0.43, 'west'))
  box(marmara, 0, 8.74, 46.56, 55.6, 0.32, 5.78)
  box(tile, 0, 9, 46.56, 56, 0.27, 6.32)
  for (let i = -4; i <= 4; i++) {
    if (i % 2 === 0 && i) hanging(6 * i, 3.32, 47.12, 8.7, 0.39, 6)
    disc(verde, i * 6 - 2.9, 7.25, 49.19, 0.452)
    arch(pearl, i * 6 - 2.9, 7.25, 49.22, 0.45, 0.11, 0.12, 20, 0, TAU)
    cross(i * 6 - 2.9, 6.98, 49.26, 0.54, pearl)
  }
  cross(0, 29.12, 33.42, 1.74, gold, true)
}
export function entrance() {
  region('west')
  floor(['tiles', 0xffffff], 0, 0, 40.75, 65, 18.2)
  for (let j = 0; j < 5; j++) {
    box(j === 0 ? marble : stone, 0, -0.11 - j * 0.17, 49.99 + j * 0.45, 58.8, 0.215, 0.5)
    box(marble, 0, -0.025 - j * 0.17, 50.19 + j * 0.45, 58.92, 0.105, 0.156)
  }
  for (let i = -4; i <= 4; i++)
    for (let row = 0; row < 3; row++) {
      place(i * 6, 0, 31.5 + 6.66 * row, 0, () => portalBay(i, row))
    }
  corridor(34.83, 6.66)
  corridor(41.49, 6.66)
  facade()
  box(marble, 0.34, 10.25, 35.04, 55.27, 1.45, 7.48)
  box(mosaic, 0, 17.84, 34.53, 54, 0.27, 7.31)
  place(0, 11, 31.53, 0, () => arcade(9, 5.81, 4.1, 6.72, 1.18, 0.47, 'gallery', false))
  // Only the three central bays overlook the drop. The side bays open
  // through the arcade onto both arms of the upper gallery.
  const rail = 3 * 5.81
  box(verde, 0, 11.5, 31.48, rail, 1, 0.43)
  box(marble, 0, 12.02, 31.47, rail, 0.14, 0.52)
  block(0, 31.48, rail, 0.54, galleryObstacles)
  box(braid, 0, 10.18, 31.03, 54, 0.48, 0.42)
  box(marble, 0, 10.68, 30.89, 54, 0.27, 0.72)
  box(mosaic, 0, 20.13, 31.54, 54, 4.1, 1.67)
  for (let i = -4; i <= 4; i++) {
    place(i * 5.8, 19.98, 30.68, PI, () => {
      disc(porphyry, 0, 0, 0, 1.23)
      arch(braid, 0, 0, 0.05, 1.21, 0.3, 0.19, 28, 0, TAU)
      cross(0, -0.85, 0.08, 1.73)
    })
  }
}

// Western lunette and the paired projecting shoulders of the great arches.
export function silhouette() {
  region('westRoof')
  box(greyStone, 0, 20.19, 32.32, 53.8, 4.38, 1.03)
  slabs(0, 18, 32.835, 53.8, 4.28, 34, 3)
  for (const y of [19.15, 19.54, 22.37]) box(stone, 0, y, 32.39, 54.47, 0.22, 1.18)
  for (const s of [-1, 1]) {
    place(s * 20.28, 0, 14.56, 0, () => {
      // Set the inner toe back from the curve of the conch. The larger
      // upper blocks span over it from the level of the shoulder course.
      box(brick, s * 1.033, 25.185, 0, 6.726, 5.52, 8.24)
      box(brick, 0, 30.905, 0, 8.8, 5.92, 8.24)
      box(marmara, s * 0.687, 27.62, 4.19, 5.96, 8.46, 0.18)
      for (const t of [-1, 1]) {
        const foot = t === s ? 23.955 : 27.689
        box(brick, 3.77 * t, (37.465 + foot) / 2, 4.41, 2.76, 37.465 - foot, 3.4)
        box(stone, 3.77 * t, 37.11, 4.41, 3.09, 0.54, 3.77)
        box(lead, 3.77 * t, 37.61, 4.41, 3.21, 0.41, 3.86)
        for (const y of [27.81, 28.11, 33.2, 35.73]) box(stone, 3.77 * t, y, 4.41, 2.93, 0.19, 3.54)
        blind(1.11 * t, 26.71, 4.31, 1.33, 3.9, brick)
      }
      box(stone, s * 1.132, 25.42, 0.2, 6.91, 0.32, 8.39)
      for (const k of [32.18, 33.72]) box(stone, 0, k, 0.2, 9.17, 0.32, 8.39)
      box(lead, 0, 34, 0, 9.47, 0.23, 8.87)
    })
    place(s * 22.17, 22.28, 26.19, 0, () => {
      dome(0, 0, 0, 4.67, 3.43, TAU, 16, false)
    })
    place(s * 14.94, 22.67, 30.71, 0, () => {
      ring(brick, 0, -0.37, 0, 5.27, 0.58, 3.6, 24, -PI / 2, PI)
      ring(stone, 0, -0.38, 0, 5.43, 0.74, 0.31, 24, -PI / 2, PI)
      box(greyStone, 0, -1.82, 3.92, 9.12, 3.21, 2.26)
      slabs(0, -3.39, 5.05, 9.12, 2.86, 6, 2)
      box(stone, 0, -0.46, 3.92, 9.41, 0.22, 2.46)
      for (let j = -2; j <= 2; j++) place(0, 0, 0, j * 0.52, () => blind(0, 0.3, 5.25, 1.53, 2.32))
      dome(0, 3.25, 0, 5.22, 3.12, PI, 16, false)
    })
  }
  // The lunette sits above the western gallery.
  for (const s of [-1, 1]) box(marmara, s * 7.49, 23.63, 32.76, 1.51, 4, 1.44)
  for (const s of [-1, 1]) {
    box(marmara, 7.96 * s, 23.8, 33.5, 1.61, 4.3, 0.45)
    box(stone, 7.96 * s, 26.07, 33.5, 1.83, 0.27, 0.85)
    cyl(brick, 7.96 * s, 26.19, 33.5, 0.81, 1.27, 16)
    dome(7.96 * s, 27.49, 33.5, 0.88, 0.84, TAU, 8, false)
  }
  const r = 6.73
  patch(shutter, 32, 1, (u, v) => [
    r * cos(PI * u),
    21.57 + r * sin(PI * u) * v,
    33.54,
    r * cos(PI * u),
    r * sin(PI * u) * v,
  ])
  patch(glass, 32, 1, (u, v) => [
    r * cos(PI * u),
    21.57 + r * sin(PI * u) * v,
    33.488,
    r * cos(PI * u),
    r * sin(PI * u) * v,
  ])
  for (let j = -4; j <= 4; j++) {
    const h = Math.sqrt(r * r - (j * 1.33) ** 2)
    box(stone, j * 1.33, 21.57 + h / 2, 33.529, j % 2 ? 0.12 : 0.25, h, 0.28)
  }
  for (let i = 0; i < 5; i++) {
    const h = 1.31 * i
    box(stone, 0, 21.57 + h, 33.515, 2 * Math.sqrt(r * r - h * h), 0.15, 0.24)
  }
  arch(brick, 0, 21.57, 32.44, r, 0.92, 2.36, 36)
  arch(stone, 0, 21.558, 33.77, r - 0.017, 0.24, 0.36, 36)
  arch(stone, 0, 21.559, 33.77, r + 0.8, 0.21, 0.41, 36)
  vault(lead, 0, 21.57, 32.45, r + 1.08, r + 1.08, 3.46, 36)
}
