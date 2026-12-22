// Basket capitals. Each face starts on a quarter circle above the metal
// collar, flaring into the square abacus. All dimensions are shaft radii.
import { PI, TAU, sin, cos, abs, hypot, patch, place, lathe, box, ornament, shade } from './geometry'
import { stone, marble, bronze } from './materials'

const carved = ['marble', 0xf8f5e9]
function face(t, v, depth, light) {
  const a = (PI / 4) * t
  const f = Math.max(0, v) ** 1.24
  const x = (1 - f) * 0.92 * sin(a) + f * 1.28 * t
  const z = (1 - f) * 0.92 * cos(a) + f * (1.21 + 0.07 * t * t)
  const normal = a * (1 - f * 0.82)
  return [x + depth * sin(normal), -1.94 + 1.55 * v, z + depth * cos(normal), x, v * 1.55, light]
}

// A carved rib with a convex profile. The ridges turn inwards below the
// surface at each side, leaving deep, genuinely open spaces between leaves.
function rib(ax, ay, bx, by, cx, cy, width, leaf = false, depth = 0.074, segments = 7) {
  patch(carved, leaf ? 4 : 3, segments, (u, t) => {
    const s = 1 - t,
      k = 2 * u - 1
    const x = s * s * ax + 2 * s * t * bx + t * t * cx,
      y = s * s * ay + 2 * s * t * by + t * t * cy
    const dx = s * (bx - ax) + t * (cx - bx),
      dy = (s * (by - ay) + t * (cy - by)) * 1.55
    const len = hypot(dx, dy) || 1
    const shape = leaf ? 0.025 + sin(t * PI) ** 0.74 * (1.24 - 0.59 * t) : 1
    const w = width * shape * k
    const crest = 1 - abs(k) ** 2.5
    const lift = (depth + 0.026 * t) * crest - 0.034 * (1 - crest) + (leaf ? 0.053 * sin(t * PI) : 0)
    return face(x - (w * dy) / len, y + (w * dx) / (len * 1.55), lift, 0.49 + 0.57 * crest)
  })
}

function acanthus(s) {
  // Main stem and feathered outward-facing sprays.
  rib(s * 0.17, 0.016, s * 0.39, 0.42, s * 0.45, 1, 0.047, false, 0.078, 13)
  for (let j = 0; j < 5; j++) {
    const x = 0.18 + j * 0.058,
      y = 0.045 + j * 0.175
    const tip = 0.59 + 0.071 * j
    rib(s * x, y, s * (x + 0.13), y + 0.22, s * tip, y + 0.135, 0.04, false, 0.066)
    for (let i = 0; i < 3; i++) {
      const a = x + 0.075 + i * 0.083,
        b = y + 0.071 + i * 0.035
      rib(s * a, b, s * (a - 0.008), b + 0.085, s * (a + 0.078), b + 0.107, 0.037, true, 0.057, 5)
    }
    rib(
      s * (tip - 0.15),
      y + 0.158,
      s * (tip - 0.014),
      y + 0.13,
      s * (tip + 0.029),
      y + 0.042,
      0.059,
      true,
      0.075,
    )
    // Curled tips return over the deep slots of the next spray.
    rib(
      s * (tip - 0.13),
      y + 0.151,
      s * (tip - 0.01),
      y + 0.049,
      s * (tip - 0.121),
      y + 0.044,
      0.041,
      true,
      0.061,
    )
    if (j < 3) {
      rib(s * x, y, s * (x - 0.042), y + 0.14, 0, y + 0.18, 0.046, false, 0.069)
      rib(s * (x - 0.051), y + 0.097, s * (x - 0.159), y + 0.054, s * 0.013, y + 0.048, 0.043, true)
    }
  }
  rib(s * 0.47, 0.031, s * 0.79, 0.43, s * 0.94, 0.83, 0.063, false, 0.117, 14)
  for (let j = 0; j < 6; j++) {
    const x = 0.5 + j * 0.076,
      y = 0.026 + j * 0.113
    rib(s * x, y, s * (x + 0.19), y + 0.023, s * Math.min(1.005, x + 0.177), y + 0.122, 0.066, true, 0.112)
  }
}

function volute(s) {
  // A rolled volute terminates the stem at each corner. Turn the disk so
  // its projecting lip can be seen from the aisle below.
  patch(carved, 24, 7, (u, v) => {
    const a = u * TAU,
      r = v * 0.223,
      x = cos(a) * r,
      y = sin(a) * r
    const h = 0.058 + 0.097 * v + 0.027 * cos(4 * PI * v)
    return [
      s * (1.085 + x + 0.25 * h),
      -0.65 + y - 0.28 * h,
      1.222 + h + 0.28 * y - x * 0.24,
      x,
      y,
      0.73 + 0.22 * cos(4 * PI * v),
    ]
  })
  patch(carved, 32, 3, (u, v) => {
    const a = u * TAU * 1.88,
      r = 0.2 - u * 0.18 + 0.024 * (v - 0.5)
    const x = cos(a) * r,
      y = sin(a) * r,
      h = 0.117 + 0.051 * (1 - u) + sin(PI * v) * 0.048
    return [s * (1.085 + x + 0.25 * h), -0.65 + y - 0.28 * h, 1.222 + h + 0.28 * y - x * 0.24, x, y]
  })
  patch(carved, 24, 1, (u, v) => {
    const a = u * TAU,
      x = cos(a) * 0.223,
      y = sin(a) * 0.223,
      h = -0.255 + v * 0.437
    return [
      s * (1.085 + x + 0.25 * h),
      -0.65 + y - 0.28 * h,
      1.222 + h + 0.28 * y - x * 0.24,
      x,
      h,
      0.45 + 0.55 * v,
    ]
  })
}

function roundel(formal) {
  patch(carved, 36, 5, (u, v) => {
    const a = u * TAU,
      r = 0.188 + 0.055 * v
    return face(
      cos(a) * r,
      0.684 + (sin(a) * r) / 1.55,
      0.075 + 0.093 * sin(PI * v),
      0.54 + 0.54 * sin(PI * v),
    )
  })
  if (formal) {
    // Openwork cruciform monogram.
    for (const s of [-1, 1]) {
      rib(s * 0.135, 0.583, s * 0.129, 0.68, s * 0.122, 0.78, 0.022, false, 0.14)
      rib(0, 0.68, s * 0.085, 0.741, s * 0.131, 0.767, 0.021, false, 0.153)
      rib(0, 0.68, s * 0.104, 0.615, s * 0.151, 0.604, 0.021, false, 0.153)
      rib(s * 0.118, 0.737, s * 0.262, 0.816, s * 0.012, 0.804, 0.018, false, 0.139)
    }
    rib(0, 0.551, 0, 0.68, 0, 0.809, 0.024, false, 0.131)
  } else {
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3
      rib(
        0,
        0.684,
        cos(a) * 0.112,
        0.684 + sin(a) * 0.061,
        cos(a) * 0.194,
        0.684 + sin(a) * 0.122,
        0.055,
        true,
      )
    }
  }
  for (const s of [-1, 1]) {
    rib(s * 0.31, 0.396, s * 0.31, 0.87, 0, 0.934, 0.039, false, 0.087)
    rib(s * 0.412, 0.72, s * 0.409, 0.911, s * 0.085, 0.966, 0.064, true)
    rib(s * 0.31, 0.656, s * 0.164, 0.541, s * 0.143, 0.338, 0.039, true)
  }
}

function carving(formal) {
  for (let i = 0; i < 4; i++)
    place(0, 0, 0, (i * PI) / 2, () => {
      for (const s of [-1, 1]) {
        acanthus(s)
        volute(s)
      }
      roundel(formal)
      // The narrow pierced frieze beneath the top stone.
      for (let j = -6; j <= 6; j++) {
        const x = j * 0.195
        for (const s of [-1, 1])
          patch(carved, 3, 6, (u, v) => {
            const t = PI * v
            // Vary the radius across the lip so the two mirrored halves
            // meet along a radial edge at the top and bottom of each oval.
            const width = (u - 0.5) * 0.031
            return [
              x + s * sin(t) * (0.08 + width),
              -0.268 - (0.088 + width) * cos(t),
              1.314 + 0.065 * sin(PI * u),
              u * 0.07,
              v * 0.22,
              0.48 + 0.6 * sin(PI * u),
            ]
          })
      }
    })
}

export function capital(x, y, z, r, formal) {
  // Structural stone also casts a shadow when its fine relief is out of view.
  place(x, y, z, 0, () => {
    for (let i = 0; i < 4; i++)
      place(0, 0, 0, (i * PI) / 2, () => {
        patch(shade(marble, 0.43), 12, 5, (u, v) => {
          const [px, py, pz] = face(2 * u - 1, v, 0)
          return [px * r, py * r, pz * r, u * 2.5 * r, v * 1.54 * r, 0.48 + v * 0.42]
        })
      })
    box(marble, 0, -0.392 * r, 0, 2.69 * r, 0.065 * r, 2.69 * r)
    box(shade(stone, 0.51), 0, -0.266 * r, 0, 2.64 * r, 0.21 * r, 2.64 * r)
    box(marble, 0, -0.158 * r, 0, 2.8 * r, 0.06 * r, 2.8 * r)
    box(stone, 0, -0.063 * r, 0, 2.89 * r, 0.131 * r, 2.89 * r)
    lathe(
      formal ? bronze : marble,
      0,
      0,
      0,
      [
        [0.812, -2.22],
        [0.89, -2.2],
        [0.9, -2.16],
        [0.863, -2.147],
        [0.87, -2.01],
        [0.947, -1.99],
        [0.963, -1.952],
        [0.94, -1.914],
        [0.89, -1.914],
      ].map(([d, h]) => [r * d, r * h]),
      32,
    )
    if (r > 0.1) ornament(formal ? 'acanthus' : 'rosette', 0, 0, 0, r, () => carving(formal))
  })
}
