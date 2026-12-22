import { mineralScale } from './minerals'
import { capital } from './capitals'
import {
  PI,
  TAU,
  sin,
  cos,
  abs,
  sqrt,
  max,
  range,
  box,
  cyl,
  ring,
  beam,
  lathe,
  place,
  patch,
  wall,
  arch,
  spandrel,
  vault,
  disc,
  circle,
  galleryObstacles,
  shade,
  oval,
  world,
} from './geometry'
import {
  stone,
  marble,
  marmara,
  verde,
  porphyry,
  pearl,
  brick,
  lime,
  cedar,
  iron,
  bronze,
  gold,
  mosaic,
  braid,
  glass,
  shutter,
  fire,
} from './materials'

export const lamps = []
export function cross(x, y, z, h, mat = gold, base = false) {
  const t = h * 0.085
  box(mat, x, y + h * 0.5, z, t, h, t)
  box(mat, x, y + h * 0.64, z, h * 0.63, t, t * 1.03)
  for (const s of [-1, 1]) box(mat, x + s * h * 0.31, y + h * 0.64, z, t * 0.45, t * 1.58, t * 1.22)
  for (const k of [0, 0.98]) box(mat, x, y + h * k, z, t * 1.6, t * 0.54, t * 1.22)
  if (base) cyl(mat, x, y - h * 0.18, z, h * 0.21, h * 0.18, 16, h * 0.08)
}
export function column(x, y, z, h, r, mat = marble, solid = true, ornate = true) {
  const n = r > 0.38 ? 36 : 24
  if (solid) circle(x, z, r * 1.27, solid === 'gallery' ? galleryObstacles : undefined)
  box(stone, x, y + r * 0.18, z, r * 2.85, r * 0.36, r * 2.85)
  lathe(
    marble,
    x,
    y,
    z,
    [
      [1.41, 0.36],
      [1.39, 0.54],
      [1.19, 0.74],
      [1.24, 0.86],
      [1.22, 0.97],
      [1, 1.12],
    ].map(([a, b]) => [a * r, b * r]),
    n,
  )
  const [wx, wy, wz] = world(x, y, z)
  const phase = sin(wx * 21 + wz * 8.71 + wy * 1.6)
  const shaftLength = h - 3.28 * r
  // A slight entasis and a continuous stone cut around each shaft. Make
  // the circumferential UV repeat an integer number of times at the seam.
  const scale = mineralScale[mat[0]] ?? 1
  const turns = Math.max(1, Math.round(TAU * 0.94 * r * scale))
  const turn = turns / scale
  patch(mat, n, 6, (u, v) => {
    const a = u * TAU
    const radius = r * (1 - 0.18 * v + 0.018 * sin(PI * v))
    return [
      x + radius * sin(a),
      y + r * 1.12 + v * shaftLength,
      z + radius * cos(a),
      u * turn + phase * 7,
      v * shaftLength * (1 + phase * 0.11) + phase * 3,
      1 + phase * 0.05,
      turns * 2,
    ]
  })
  capital(x, y + h, z, r, ornate)
  if (ornate) {
    lathe(
      bronze,
      x,
      y,
      z,
      [
        [1.02 * r, 1.11 * r],
        [1.02 * r, 1.25 * r],
      ],
      n,
    )
  }
}
export function voussoirs(x, y, z, r, t, d, mat = stone, second = brick, n = 17) {
  for (let i = 0; i < n; i++) {
    arch(shade(i % 2 ? mat : second, range(0.77, 1.12)), x, y, z, r, t, d, 2, (i * PI) / n, PI / n)
  }
}
export function arcade(
  count,
  pitch,
  height,
  top,
  depth,
  r,
  style = 'court',
  solid = true,
  sharedEnds = false,
) {
  const out = style === 'court' || style === 'west',
    rad = (pitch - r * 2.05) / 2,
    span = count * pitch
  const base = style === 'west' ? marmara : out ? lime : marble
  for (let i = 0; i <= count; i++) {
    const x = i * pitch - span * 0.5
    if (!sharedEnds || (i > 0 && i < count))
      column(
        x,
        0,
        0,
        height,
        r,
        out ? marble : style === 'red' ? porphyry : verde,
        style === 'gallery' ? 'gallery' : solid,
        !out,
      )
    box(base, x, (height + top) * 0.5, 0, pitch - 2 * rad, top - height, depth)
    if (i === count) break
    const c = x + pitch / 2
    spandrel(base, c, height, 0, rad, top, depth)
    for (const s of [-1, 1]) {
      const z = s * depth * 0.5
      if (out) voussoirs(c, height, z, rad, 0.29, 0.14, stone, brick, 19)
      else {
        arch(braid, c, height, z, rad, r * 0.73, 0.12)
        // Keep the two outer fillets inside the column's half-bay.
        const fillet = Math.min(0.08, r * 0.141)
        arch(porphyry, c, height, z, rad + r * 0.73, fillet, 0.16)
        arch(pearl, c, height, z, rad + r * 0.73 + fillet, fillet, 0.17)
      }
      arch(out ? stone : gold, c, height - 0.012, z, rad - 0.05, 0.085, 0.23)
      if (!out) {
        disc(verde, c - rad * 0.97, height + rad * 0.9, z + s * 0.065, r * 0.52)
        arch(pearl, c - rad * 0.97, height + rad * 0.9, z + s * 0.062, r * 0.53, r * 0.12, 0.09, 20, 0, TAU)
      }
    }
    if (!out) vault(mosaic, c, height, 0, rad - 0.018, rad - 0.018, depth - 0.04)
  }
  // The gallery slab and cornice take the place of this cap in the nave.
  if (style === 'nave') return
  box(stone, 0, top + 0.11, 0, span + r * 2.5, 0.22, depth + 0.38)
  box(out ? brick : braid, 0, top + 0.325, 0, span + r * 2.58, 0.21, depth + 0.25)
  box(marble, 0, top + 0.53, 0, span + r * 2.68, 0.2, depth + 0.52)
}
// Arched opening with a real reveal. Exterior grille and interior translucent
// pane are separate surfaces, so the sun can project a lattice into the church.
export function windowBay(w, h, d, low, spring, r, outer = brick, inner = mosaic, grille = true, inset = 0) {
  const side = w / 2 - r
  box(outer, 0, low / 2, 0, w, low, d)
  for (const s of [-1, 1]) box(outer, s * (r + side / 2), (h + low) / 2, 0, side, h - low, d)
  spandrel(outer, 0, spring, 0, r, h, d, 14)
  const span = spring - low
  for (const s of [-1, 1]) {
    const m = s > 0 ? shutter : glass
    const z = s * d * 0.018 + inset
    wall(m, 0, low, z, 2 * r, span)
    patch(m, 16, 1, (u, v) => [
      cos(u * PI) * r,
      spring + sin(u * PI) * r * v,
      z,
      cos(u * PI) * r + r,
      sin(u * PI) * r * v + span,
    ])
    const f = s * (d / 2 + 0.02)
    if (s > 0) {
      arch(stone, 0, spring, f, r, 0.16, 0.14, 16)
      for (const a of [-1, 1]) box(stone, a * (r + 0.09), low + span / 2, f, 0.17, span, 0.15)
      box(stone, 0, low - 0.065, f, 2 * r + 0.55, 0.18, 0.36)
    } else {
      wall(inner, 0, 0, f, w, low)
      for (const a of [-1, 1]) wall(inner, a * (r + side / 2), low, f, side, h - low)
      patch(inner, 14, 1, (u, v) => {
        const y = spring + r * sin(u * PI)
        return [r * cos(u * PI), y + (h - y) * v, f, r * cos(u * PI), y + (h - y) * v]
      })
      arch(braid, 0, spring, f, r, 0.17, 0.1, 16)
      for (const a of [-1, 1]) box(pearl, a * (r + 0.077), low + span / 2, f, 0.15, span, 0.08)
      box(stone, 0, low - 0.065, f, 2 * r + 0.53, 0.18, 0.27)
    }
  }
  if (grille) {
    const t = r * 0.09
    for (let i = -1; i <= 1; i++) {
      const x = i * r * 0.5
      box(stone, x, low + (span + sqrt(r * r - x * x)) / 2, 0, t, span + sqrt(r * r - x * x), d * 0.097)
    }
    for (let i = 1; i <= 3; i++) box(stone, 0, low + (span * i) / 3, 0, 2 * r, t, d * 0.11)
  }
}
export function blind(x, y, z, w, h, rim = stone, fill = shutter, detail = true) {
  const r = w / 2,
    k = h - r,
    cy = y + k
  wall(fill, x, y, z, w, k)
  patch(fill, 12, 1, (u, v) => [
    x + r * cos(u * PI),
    cy + r * sin(u * PI) * v,
    z,
    r + r * cos(u * PI),
    k + r * sin(u * PI) * v,
  ])
  arch(rim, x, cy, z, r, w * 0.102, 0.21, 14)
  for (const s of [-1, 1]) box(rim, x + s * w * 0.55, y + k / 2, z, w * 0.1, k, 0.22)
  box(rim, x, y - 0.06, z, w * 1.33, 0.15, 0.33)
  if (detail) {
    box(rim, x, y + h / 2, z, w * 0.057, h, 0.155)
    for (let i = 1; i < 4; i++) box(rim, x, y + (k * i) / 3, z, w, 0.075, 0.14)
  }
}
export function doorLeaf(w, h) {
  box(cedar, 0, h / 2, 0, w - 0.014, h, 0.17)
  for (const s of [-1, 1]) {
    const z = s * 0.105
    for (const t of [-1, 1]) box(bronze, t * (w / 2 - 0.08), h / 2, z, 0.115, h, 0.045)
    for (let j = 0; j < 4; j++) box(bronze, 0, ((h - 0.24) * j) / 3 + 0.12, z, w - 0.009, 0.155, 0.05)
    for (let j = 0; j < 3; j++) {
      const y = 0.12 + ((h - 0.24) * (j + 0.5)) / 3
      box(iron, 0, y, z, w * 0.8, h * 0.238, 0.04)
      box(cedar, 0, y, z + s * 0.028, w * 0.73, h * 0.22, 0.055)
      arch(bronze, 0, y, z + s * 0.082, w * 0.18, 0.04, 0.035, 20, 0, TAU)
      cross(0, y - 0.2 * w, z + s * 0.08, w * 0.38)
    }
    for (let j = 0; j < 10; j++)
      for (const a of [-1, 1])
        oval(gold, a * (w / 2 - 0.08), ((j + 0.5) * h) / 10, z + s * 0.04, 0.04, 0.04, 0.04, 6)
  }
}
// Small wick flames narrow into a bent tip. Keep the flame and the partly
// lit glass cup separate, including for lamps viewed from the galleries.
export function wick(x, y, z, h = 0.111) {
  patch(fire, 7, 5, (u, v) => {
    const r = h * 0.235 * sin(PI * v) ** 0.64 * (1.36 - 0.94 * v)
    return [x + r * cos(TAU * u) + 0.069 * h * v * v, y + h * v, z + r * sin(TAU * u), u, v]
  })
  lamps.push(world(x, y + h * 0.45, z))
}

export function hanging(x, y, z, height, r, count = 12) {
  const gauge = Math.min(1.21, 0.59 + r * 0.35)
  const band = 0.046 * gauge,
    n = Math.max(42, count * 4)
  const hub = Math.min(height - 0.08, y + 1.96 * r)
  ring(bronze, x, y - band * 0.42, z, r + band, 2 * band, band * 0.91, n)
  ring(gold, x, y + 0.46 * band, z, r + 1.06 * band, band * 0.46, 0.25 * band, n)
  ring(gold, x, y - 0.68 * band, z, r + 1.06 * band, band * 0.46, 0.29 * band, n)
  if (r > 0.65) {
    ring(bronze, x, y - 0.108, z, r * 0.9, 0.03, 0.028, n)
    for (let i = 0; i < count; i++) {
      const a = (TAU * (i + 0.5)) / count
      const inner = [x + sin(a) * (0.9 * r - 0.015), y - 0.087, z + cos(a) * (0.9 * r - 0.015)]
      for (const s of [-1, 1]) {
        const b = a + (s * PI) / count
        beam(bronze, inner, [x + sin(b) * r, y, z + cos(b) * r], 0.012, 0.012, 5)
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = ((i + 0.5) * TAU) / 3
    const u = x + sin(a) * r,
      v = z + cos(a) * r
    beam(bronze, [u, y, v], [x, hub, z], 0.013 * gauge)
    oval(gold, u, y + 0.024, v, 0.032, 0.056, 0.032, 7)
  }
  beam(iron, [x, hub, z], [x, height, z], 0.013 * gauge)
  lathe(
    bronze,
    x,
    hub,
    z,
    [
      [0, -0.13],
      [0.042, -0.093],
      [0.031, -0.043],
      [0.078, -0.009],
      [0.062, 0.035],
      [0.034, 0.058],
      [0.038, 0.107],
      [0, 0.107],
    ].map(([u, v]) => [u * gauge, v * gauge]),
    12,
  )
  if (r > 0.79) {
    cross(x, hub + 0.19, z, 0.32 * gauge, bronze)
    ring(gold, x, hub - 0.005, z, 0.079 * gauge, 0.012, 0.014, 12)
  }
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count,
      u = x + r * sin(a),
      v = z + r * cos(a)
    const k = gauge * (1 + 0.061 * sin(a * 4 + r))
    // A tapering glass oil vessel drops through the opening in a metal cup.
    lathe(
      ['oil', 0xffe5c5],
      u,
      y,
      v,
      [
        [0, -0.16],
        [0.036, -0.15],
        [0.054, -0.109],
        [0.077, 0.023],
        [0.09, 0.094],
        [0.082, 0.11],
        [0, 0.103],
      ].map(([d, b]) => [d * k, b * k]),
      12,
    )
    ring(bronze, u, y - 0.021 * k, v, 0.091 * k, 0.017 * k, 0.037 * k, 12)
    ring(gold, u, y + 0.093 * k, v, 0.093 * k, 0.012 * k, 0.01 * k, 12)
    wick(u, y + 0.105 * k, v, k * 0.13)
  }
}
