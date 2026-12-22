import { CatmullRomCurve3, Vector3 } from 'three/webgpu'
import { PI, TAU, sin, cos, range, rand, patch, beam, shade } from './geometry'
import { tree } from './materials'

// A curved, tapered stem, with shallow, twisting flutes on old wood.
function branch(path, low, high, roughness = 0.17) {
  const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p)))
  const n = (path.length - 1) * 3,
    w = low > 0.17 ? 22 : 10
  const { normals, binormals } = curve.computeFrenetFrames(n)
  const points = curve.getSpacedPoints(n)
  const length = curve.getLength(),
    phase = rand() * TAU
  patch(tree, w, n, (u, v) => {
    const i = Math.round(v * n),
      a = TAU * u,
      t = a + v * 0.77
    const ridge = 0.59 * sin(t * 7 + phase) + 0.28 * cos(t * 3 - v * 2) + 0.23 * sin(11 * t)
    const r = (low + (high - low) * v) * (1 + ridge * roughness)
    const p = points[i]
      .clone()
      .addScaledVector(normals[i], r * cos(a))
      .addScaledVector(binormals[i], r * sin(a))
    return [p.x, p.y, p.z, u * Math.max(0.5, TAU * low), v * length, 0.82 + 0.19 * ridge]
  })
}

export function frond(mat, x, y, z, width, height, a, bend, light = 1) {
  const dx = sin(a) * width,
    dz = cos(a) * width
  patch(shade(mat, light), 2, 2, (u, v) => {
    const bow = bend * (v + 0.21 * sin(PI * v)) + 0.074 * cos(PI * 2 * u)
    return [
      x + dx * (u - 0.5) + bow * cos(a),
      y + v * height + 0.157 * sin(PI * v) * height + 0.181 * sin(a) * (u - 0.5) * width,
      z + dz * (u - 0.5) - bow * sin(a),
      u,
      v,
      0.53 + v * 0.55,
    ]
  })
}

export function cypress(x, z, h, w) {
  const drift = range(-0.31, 0.31)
  const leaf = ['fir', 0xedf0ee]
  branch(
    [
      [x, 0, z],
      [x, 0.45 * h, z + 0.061],
      [x + drift, h - 1, z],
    ],
    0.21,
    0.037,
  )
  for (let i = 0; i < 810; i++) {
    const v = (i + rand()) / 810,
      y = 1.09 + v * (h - 1.9),
      a = TAU * rand()
    const shape = (0.63 + 0.3 * sin(PI * v)) * (1 - v ** 2.5) ** 0.83
    const r = shape * w * (0.94 + 0.09 * sin(a * 3 + v * 12) + 0.07 * sin(v * 29))
    const d = range(0.18, 0.91) * r,
      side = range(0.16, 0.45) * r
    frond(
      leaf,
      x + drift * v + d * cos(a),
      y,
      z - d * sin(a),
      (r + 0.19) * range(0.4, 0.92),
      range(0.69, 1.61) * (1 - 0.4 * v),
      a + range(-0.74, 0.74),
      side,
      range(0.85, 1.2) * (0.84 + d * 0.43),
    )
  }
}

const foliage = ['olive', 0xe6edda]
export function olive(x, z, h, w) {
  const twist = rand() * TAU
  const center = [x + 0.23 * cos(twist), h * 0.376, z + 0.34 * sin(twist)]
  branch(
    [
      [x, 0.37, z],
      [x + 0.039, 0.78, z + 0.03],
      [x - 0.11, 1.14, z + 0.08],
      [x + 0.023, 1.6, z - 0.071],
      center,
      [x + 0.05, h * 0.52, z - 0.14],
    ],
    0.424,
    0.164,
    0.32,
  )
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    branch(
      [
        [x + 0.03, 1.16, z],
        [x + 0.28 * cos(a), 0.73, z + 0.28 * sin(a)],
        [x + range(0.61, 0.99) * cos(a), 0.5, z + range(0.65, 1) * sin(a)],
      ],
      0.138,
      0.03,
    )
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39996 + twist
    const high = i % 3 === 1
    const reach = w * (high ? 0.29 : range(0.39, 0.61))
    const joint = [x + reach * cos(a), h * (high ? 0.78 : range(0.52, 0.678)), z + reach * sin(a)]
    const from = i % 2 === 1 ? center : [x - 0.018, 1.59 + 0.1 * i, z - 0.03]
    branch(
      [
        from,
        [x + reach * 0.38 * cos(a - 0.34), from[1] + 0.27, z + reach * 0.38 * sin(a - 0.34)],
        [x + reach * 0.7 * cos(a + 0.05), joint[1] - 0.21, z + reach * 0.7 * sin(a + 0.05)],
        joint,
      ],
      range(0.131, 0.185),
      0.066,
    )
    for (let j = 0; j < 4; j++) {
      const b = a + (j - 1.5) * 0.637 + range(-0.21, 0.21),
        dist = w * range(0.24, 0.458)
      const end = [joint[0] + cos(b) * dist, joint[1] + range(0.31, 1.12), joint[2] + sin(b) * dist]
      branch(
        [
          joint,
          [
            joint[0] + 0.51 * dist * cos(b + 0.34),
            joint[1] + range(0.23, 0.73),
            joint[2] + 0.51 * dist * sin(b + 0.34),
          ],
          end,
        ],
        0.073,
        0.023,
      )
      for (let k = 0; k < 6; k++) {
        const t = b + range(-1.94, 1.94),
          d = range(0.22, 0.94)
        const tip = [end[0] + cos(t) * d, end[1] + range(-0.34, 0.69), end[2] + sin(t) * d]
        beam(tree, end, tip, 0.026, 0.008, 5)
        const light = (tip[1] - 1.21) * 0.22 + 0.38
        for (let m = 0; m < 6; m++) {
          const dir = t + range(-1.73, 1.73),
            len = range(0.21, 0.88)
          frond(
            foliage,
            tip[0],
            tip[1] - 0.127,
            tip[2],
            range(0.68, 1.31),
            range(0.32, 0.99),
            -dir,
            len,
            range(0.75, 1.37) * light,
          )
        }
      }
    }
  }
}
