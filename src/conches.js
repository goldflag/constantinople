import { PI, TAU, abs, sin, cos, arch, beam, box, disc, patch, place, vault, shade } from './geometry'
import { marble, pearl, mosaic, brick, lead, stone, gold, porphyry, braid, glass, shutter } from './materials'
import { cross } from './details'

const half = PI / 2
const spring = 22.39
const mean = 23.51
const radius = 15.53
const center = 15.55
const rise = 15.55
const level = 30.32
const join = Math.asin((level - mean) / rise)

// The conches and the two larger shells above them share the same window
// construction. All the reveals and the grilles follow the curvature of
// the shell, including the outer lead skin. There is no solid wall behind
// the glass to block daylight.
function shell(rx, ry, rz, base, large) {
  const width = large ? 0.045 : 0.122,
    foot = base + (large ? 0.054 : 0.107)
  const shoulder = foot + (large ? 0.106 : 0.192),
    head = large ? 0.052 : 0.109
  const thick = large ? 0.81 : 0.47
  const layers = large ? 22 : 14
  const stonework = (a, b, off) => [
    (rx + off) * sin(a) * cos(b),
    (ry + off) * sin(b),
    (rz + off) * cos(a) * cos(b),
  ]
  function row(m, low, high, off) {
    patch(m, 120, 1, (u, v) => {
      const a = (u - 0.5) * PI,
        b = low + (high - low) * v
      return [...stonework(a, b, off), rx * PI * u * cos(low), ry * b]
    })
  }
  for (const [material, depth] of [
    [mosaic, 0],
    [lead, thick],
  ])
    row(material, base, foot, depth)
  row(braid, base, base + (large ? 0.036 : 0.072), -0.027)
  row(gold, base + 0.012, base + 0.019, -0.041)
  row(braid, 1.263, 1.263 + 0.46 / rx, -0.057)
  for (let j = -2; j <= 2; j++) {
    const mid = (j * PI) / 5
    const point = (u, v, off) => {
      const a = mid + width * cos(u * PI),
        b = foot + (shoulder - foot + head * sin(u * PI)) * v
      return [...stonework(a, b, off), rx * width * (1 + cos(u * PI)), ry * (b - foot)]
    }
    // Each central panel rises over a round-headed opening. Solid sectors
    // fill the two shoulders between adjacent openings.
    for (const [material, off] of [
      [mosaic, 0],
      [lead, thick],
    ]) {
      for (const sign of [-1, 1]) {
        patch(material, 10, layers, (u, v) => {
          const a = mid + sign * (width + (PI / 10 - width) * u)
          const b = foot + (half - foot) * v
          return [...stonework(a, b, off), a * rx, b * ry]
        })
      }
      patch(material, 16, layers, (u, v) => {
        const a = mid + width * cos(u * PI)
        const low = shoulder + head * sin(u * PI),
          b = low + (half - low) * v
        return [...stonework(a, b, off), a * rx, b * ry]
      })
    }
    const open = large || abs(j) < 2
    for (const [m, offset] of [
      [open ? glass : shutter, 0.21],
      [shutter, 0.24],
    ]) {
      patch(m, 16, 5, (u, v) => point(u, v, offset))
    }
    for (const s of [-1, 1]) {
      const a = mid + s * width
      patch(marble, 8, 1, (u, v) => [
        ...stonework(a, foot + (shoulder - foot) * u, v * thick),
        u * ry * (shoulder - foot),
        v * thick,
      ])
      patch(porphyry, 8, 1, (u, v) => [
        ...stonework(a + (s * 0.137 * v) / rx, foot + (shoulder - foot) * u, -0.047),
        u * 2,
        v * 0.14,
      ])
    }
    patch(marble, 16, 1, (u, v) => point(u, 1, thick * v))
    patch(marble, 16, 1, (u, v) => point(u, 0, thick * v))
    patch(porphyry, 16, 1, (u, v) => {
      const a = mid + (width + (0.137 * v) / rx) * cos(u * PI),
        b = shoulder + (head + (0.137 * v) / ry) * sin(u * PI)
      return [...stonework(a, b, -0.049), u * 2.14, 0.137 * v]
    })
    if (open) {
      // Slender stone muntins, with the bright glass just behind them.
      for (const s of [-0.32, 0.32]) {
        const a = mid + s * width
        const high = shoulder + head * 0.947
        for (let i = 0; i < 3; i++)
          beam(
            pearl,
            stonework(a, foot + ((high - foot) * i) / 3, 0.175),
            stonework(a, foot + ((high - foot) * (i + 1)) / 3, 0.175),
            0.034,
          )
      }
      for (let i = 1; i <= 3; i++) {
        const b = foot + ((shoulder - foot) * i) / 3
        beam(pearl, stonework(mid - width, b, 0.16), stonework(mid + width, b, 0.16), 0.032)
      }
    }
  }
  // The mosaic bands between the windows narrow as they reach the crown.
  const count = large ? 20 : 10
  for (let i = 0; i < count; i++) {
    const a = -half + (PI * (i + 0.5)) / count
    const limit = base + 0.024
    for (const [m, offset, span, end] of [
      [braid, -0.071, 0.168, 1.27],
      [shade(lead, 1.49), thick + 0.052, 0.069, 1.534],
    ]) {
      patch(m, 1, layers, (u, v) => {
        const b = limit + (end - limit) * v,
          t = a + ((2 * u - 1) * span) / rx
        return [...stonework(t, b, offset), b * ry, u * span * 2]
      })
    }
  }
}

// Between each pair of main piers, three arches spring from the lower
// cornice and gather into one circular springing line above the conches.
// The axial arch opens into the apse in the east and the west lunette
// above the gallery in the opposite direction.
const axial = 6.076,
  axialZ = 28.683,
  axialY = 21.94
const cx = 12.36,
  cz = 23.04,
  axis = 0.716,
  cr = 6.19
function flank(x) {
  return [cx + x * cos(axis), spring, cz - x * sin(axis)]
}
function infill(start, end, low) {
  for (const [m, offset] of [
    [mosaic, 0],
    [brick, 0.81],
  ]) {
    patch(m, 36, 12, (u, v) => {
      const [x, y, z, t] = low(u)
      const theta = start + (end - start) * t
      const r = (radius + offset) * cos(join)
      const far = (radius + 0.81) * cos(join)
      const h = level + offset * sin(join)
      return [
        (x + sin(theta) * offset) * (1 - v) + r * sin(theta) * v,
        y * (1 - v) + h * v,
        (z + cos(theta) * offset) * (1 - v) + (center + r * cos(theta)) * v,
        theta * far,
        y + (h - y) * v,
      ]
    })
  }
}
function portal(y, z, r) {
  arch(marble, 0, y, z, r - 0.056, 0.75, 0.554, 48)
  arch(braid, 0, y + 0.013, z - 0.284, r - 0.087, 0.49, 0.173, 48)
  arch(porphyry, 0, y + 0.016, z - 0.283, r + 0.416, 0.097, 0.149, 48)
  arch(gold, 0, y - 0.008, z - 0.337, r - 0.132, 0.1, 0.26, 48)
}
function endVault(east) {
  place(0, mean, center, 0, () => shell(radius, rise, radius, join, true))
  const fill = (point, end) => (t) => [...point.map((a, i) => a + (end[i] - a) * t), t]
  for (const side of [-1, 1]) {
    const near = flank(-cr),
      far = flank(cr)
    const mirror = (fn) => (u) => {
      const p = fn(u)
      p[0] *= side
      return p
    }
    infill(
      0,
      side * 0.449,
      mirror((u) => {
        const t = sin(u * half)
        return [t * axial, axialY + cos(u * half) * axial, axialZ, t]
      }),
    )
    infill(side * 0.449, side * 0.54, mirror(fill([axial, axialY, axialZ], near)))
    infill(
      side * 0.54,
      side * 1.362,
      mirror((u) => {
        const t = -cos(PI * u),
          p = flank(cr * t)
        p[1] += cr * sin(PI * u)
        return [...p, 0.5 + t / 2]
      }),
    )
    infill(side * 1.362, side * half, mirror(fill(far, [15.34, 23.51, center])))
    // The two small niches turn towards the great central space.
    place(side * cx, spring, cz, side * axis, () => {
      shell(cr, cr, 3.425, 0, false)
      portal(0, 0, cr)
      // A splayed cornice follows the elliptic footprint of each niche.
      for (const [m, y, dy, extent] of [
        [marble, -0.238, 0.281, 0.96],
        [braid, -0.52, 0.284, 0.898],
      ]) {
        patch(m, 48, 1, (u, v) => {
          const a = (u - 0.5) * PI
          return [cr * extent * sin(a), y + dy * v, 3.425 * extent * cos(a), u * 16, dy * v]
        })
        patch(m, 48, 1, (u, v) => {
          const a = (u - 0.5) * PI
          return [
            (cr * extent + v * 1.66) * sin(a),
            y,
            (3.425 * extent + v * 1.66) * cos(a),
            u * 16,
            v * 1.66,
          ]
        })
      }
    })
    // The returns of the two piers close the gap between the curved
    // gallery cornice and the straight walls of the axial opening.
    box(marble, side * 7.117, 21.99, 30.007, 2.039, 1.037, 3.287)
    box(braid, side * 7.11, 21.718, 28.409, 2.13, 0.283, 0.31)
    // Narrow piers between the three arches.
    place(side * 7.135, 21.75, 28.21, side * 0.616, () => {
      box(pearl, 0, 0.201, 0.27, 2.06, 0.75, 1.89)
      box(marble, 0, 0.654, 0.27, 2.54, 0.232, 2.18)
      box(braid, 0, 0.43, 0.27, 2.36, 0.25, 2.027)
    })
    place(side * 6.53, 27.47, 27.504, PI + side * 0.541, () => {
      disc(porphyry, 0, 0, 0, 1.061)
      arch(marble, 0, 0, 0.009, 0.918, 0.079, 0.11, 40, 0, TAU)
      arch(braid, 0, 0, 0.028, 1.01, 0.26, 0.132, 40, 0, TAU)
      cross(0, -0.652, 0.092, 1.296, gold)
    })
  }
  portal(axialY, axialZ, axial)
  if (!east) {
    vault(mosaic, 0, axialY, 30.995, 6.11, 6.102, 4.895, 48)
    vault(lead, 0, axialY, 30.96, 6.718, 6.675, 4.98, 48)
    for (const s of [-1, 1]) box(mosaic, 6.412 * s, 22.04, 30.972, 0.834, 1.269, 4.826)
    arch(braid, 0, axialY, 33.181, 6.01, 0.546, 0.463, 48)
  }
}
export function halfDomes() {
  endVault(false)
  place(0, 0, 0, PI, () => endVault(true))
}
