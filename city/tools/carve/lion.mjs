// Seated marble lion, late antique: weight on upright forelegs set apart, haunches folded, mane in thick waving locks, mouth a little open.
// Own work, modelled after the character of the pair from the Boukoleon palace (Istanbul, Archaeological Museums), not after any scan.
// 1 m high with its plinth. Modelled looking towards +z; the finished file looks towards −x.
import { PI, cos, hypot, lerp, max, min, random, sin, smooth } from '../../kit/geom.js'
import { Clay, smin } from '../../monuments/imperial/clay.js'
import { noise3 } from './solid.mjs'

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

function body(c) {
  c.k = 0.05
  // rump, loin and chest: the back falls steeply from the withers
  c.ball([0, 0.255, -0.21], [0.128, 0.155, 0.145]).cone([0, 0.29, -0.17], [0, 0.5, 0.0], 0.14, 0.135, { k: 0.08 }).ball([0, 0.48, 0.055], [0.142, 0.185, 0.13], { k: 0.06 })
  c.ball([0, 0.43, 0.13], [0.085, 0.12, 0.075], { k: 0.06 }).cone([0, 0.56, 0.05], [0, 0.8, 0.09], 0.14, 0.115, { k: 0.06 })
  // spine and hips
  c.chain([[0, 0.52, -0.1, 0.03], [0, 0.42, -0.225, 0.026], [0, 0.31, -0.325, 0.024], [0, 0.2, -0.35, 0.026]], { k: 0.04, k2: 0.03 })
  c.sides((s) => {
    c.ball([s * 0.07, 0.385, -0.225], [0.035, 0.05, 0.06], { k: 0.05 })
    // ribs, seen faintly on the flank
    for (let i = 0; i < 4; i++) c.chain([[s * 0.1, 0.5 - i * 0.028, -0.055 - i * 0.02, 0.007], [s * 0.136, 0.41 - i * 0.025, 0.01 - i * 0.026, 0.008], [s * 0.115, 0.35 - i * 0.02, 0.045 - i * 0.024, 0.006]], { k: 0.022, k2: 0.02 })
    // shoulder, foreleg with elbow, wrist
    c.ball([s * 0.1, 0.45, 0.065], [0.062, 0.145, 0.085], { k: 0.035, turn: [0, 0.2, 0] })
    c.chain([[s * 0.112, 0.42, 0.1, 0.06], [s * 0.116, 0.3, 0.125, 0.048], [s * 0.12, 0.2, 0.14, 0.0385], [s * 0.121, 0.145, 0.15, 0.043]], { k: 0.04, k2: 0.03 }).ball([s * 0.11, 0.335, 0.075], [0.036, 0.05, 0.04], { k: 0.03 })
    c.cone([s * 0.108, 0.37, 0.15], [s * 0.116, 0.2, 0.172], 0.018, 0.012, { k: 0.03 })
    // forepaw: broad, four toes with knuckles and claws
    c.ball([s * 0.123, 0.118, 0.19], [0.05, 0.036, 0.06], { k: 0.025 })
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5, x = s * 0.123 + u * 0.0275, z = 0.262 - u * u * 0.006
      c.cone([x * 0.96 + s * 0.005, 0.132, 0.205], [x, 0.121, z - 0.012], 0.0165, 0.018, { k: i ? 0.004 : 0.02 }).ball([x, 0.104, z + 0.004], [0.0155, 0.0165, 0.018], { k: 0.007 }).cone([x, 0.107, z + 0.02], [x, 0.09, z + 0.03], 0.0065, 0.003, { k: 0.003 })
    }
    // haunch: thigh with the knee pushed forward, shank running back to the hock, long foot
    c.ball([s * 0.135, 0.265, -0.15], [0.066, 0.15, 0.115], { k: 0.026, turn: [0, -0.3, 0] }).cone([s * 0.142, 0.27, -0.11], [s * 0.165, 0.265, -0.035], 0.082, 0.05, { k: 0.045 })
    c.cone([s * 0.168, 0.235, -0.03], [s * 0.165, 0.14, -0.15], 0.04, 0.03, { k: 0.03 }).ball([s * 0.165, 0.128, -0.215], [0.034, 0.045, 0.04], { k: 0.03 }).cone([s * 0.165, 0.112, -0.19], [s * 0.172, 0.112, -0.035], 0.03, 0.034, { k: 0.02 })
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5, x = s * 0.174 + u * 0.023, z = 0.018 - u * u * 0.005
      c.cone([x * 0.98, 0.122, -0.03], [x, 0.114, z - 0.01], 0.0145, 0.0155, { k: i ? 0.004 : 0.02 }).ball([x, 0.101, z + 0.002], [0.0135, 0.0145, 0.016], { k: 0.006 }).cone([x, 0.103, z + 0.015], [x, 0.09, z + 0.023], 0.0055, 0.003, { k: 0.003 })
    }
  })
}
function head(c) {
  c.ball([0, 0.875, 0.125], [0.088, 0.088, 0.1], { k: 0.05 }).ball([0, 0.9, 0.18], [0.05, 0.035, 0.035], { k: 0.03 })
  c.sides((s) => {
    c.ball([s * 0.058, 0.822, 0.165], [0.043, 0.056, 0.06], { k: 0.03 }) // cheek
    c.ball([s * 0.036, 0.897, 0.2155], [0.034, 0.0185, 0.0245], { k: 0.016, turn: [0, 0, s * 0.3] }) // brow
    c.ball([s * 0.02, 0.925, 0.192], [0.022, 0.024, 0.02], { k: 0.02 }) // forehead, with a furrow between the halves
  })
  c.cone([0, 0.878, 0.205], [0, 0.846, 0.283], 0.026, 0.0245, { k: 0.02, flat: 1.15 }).cone([0, 0.812, 0.2], [0, 0.806, 0.255], 0.05, 0.04, { k: 0.03 })
  c.sides((s) => c.ball([s * 0.0235, 0.808, 0.279], [0.031, 0.0275, 0.036], { k: 0.01 }).ball([s * 0.043, 0.795, 0.255], [0.02, 0.028, 0.035], { k: 0.015 }))
  c.ball([0, 0.8445, 0.301], [0.0275, 0.0165, 0.0165], { k: 0.008 }).ball([0, 0.829, 0.309], [0.011, 0.012, 0.01], { k: 0.005 })
  c.sides((s) => c.ball([s * 0.0145, 0.8405, 0.315], [0.0072, 0.0055, 0.009], { k: 0.004, op: 'cut' }))
  c.cone([0, 0.826, 0.322], [0, 0.79, 0.319], 0.0036, 0.0036, { k: 0.004, op: 'cut' })
  // lower jaw, open mouth with tongue and fangs
  c.ball([0, 0.749, 0.238], [0.041, 0.024, 0.055], { k: 0.022 }).ball([0, 0.744, 0.275], [0.023, 0.018, 0.02], { k: 0.012 })
  c.ball([0, 0.7755, 0.28], [0.037, 0.0125, 0.05], { k: 0.006, op: 'cut' }).ball([0, 0.767, 0.262], [0.02, 0.008, 0.036], { k: 0.004 })
  c.sides((s) => {
    c.cone([s * 0.0215, 0.79, 0.298], [s * 0.021, 0.773, 0.3], 0.0062, 0.0025, { k: 0.003 })
    // eye: deep socket, ball between two sharp lids, drilled pupil
    c.ball([s * 0.0435, 0.8655, 0.234], [0.027, 0.017, 0.0215], { k: 0.01, op: 'cut' }).ball([s * 0.0425, 0.865, 0.2135], [0.0195, 0.0172, 0.0165], { k: 0.0015 })
    for (const [up, r] of [[1, 0.0052], [-1, 0.0042]]) c.chain([0, 1, 2, 3, 4].map((i) => { const a = (i / 4) * PI; return [s * (0.0425 - 0.0242 * cos(a)), 0.865 + up * 0.0142 * sin(a) - (i ? 0 : 0.004), 0.2155 + 0.0145 * sin(a) + (i > 2 ? -0.005 : 0.001), r] }), { k: 0.004, k2: 0.004 })
    c.ball([s * 0.0415, 0.8655, 0.231], [0.0048, 0.0048, 0.006], { k: 0.0015, op: 'cut' })
    // round ear, hollow, half buried in the mane
    c.ball([s * 0.09, 0.937, 0.125], [0.034, 0.034, 0.018], { k: 0.012, turn: [s * 0.55, -0.15, 0] }).ball([s * 0.097, 0.939, 0.141], [0.0225, 0.023, 0.015], { k: 0.006, op: 'cut', turn: [s * 0.55, -0.15, 0] })
    for (let i = 0; i < 3; i++) c.cone([s * 0.02, 0.8155 - i * 0.0085, 0.318 - i * 0.001], [s * 0.05, 0.818 - i * 0.012, 0.296], 0.0018, 0.0018, { k: 0.003, op: 'cut' })
  })
}
/** Thick locks over neck, breast and crown. Each is three strands that follow the surface, wave once and end in a turned tip. */
function mane(c) {
  const from = c.list.length
  c.ball([0, 0.86, 0.06], [0.122, 0.122, 0.105], { k: 0.03 }).cone([0, 0.8, 0.05], [0, 0.58, 0.07], 0.133, 0.158, { k: 0.05 }).ball([0, 0.57, 0.145], [0.098, 0.125, 0.07], { k: 0.04 })
  const r = random(93), base = [...c.list], D = (p) => c.eval(p[0], p[1], p[2], base), e = 0.004
  const grad = (p) => unit([0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += e, b[k] -= e; return D(a) - D(b) })), stick = (p, off) => { for (let i = 0; i < 4; i++) p = add(p, grad(p), off - D(p)); return p }
  const lock = (root, flow, l, w, lift, turn) => {
    const N = 7, mid = [], side = []
    let p = stick(root, lift)
    for (let i = 0; i <= N; i++) {
      const t = i / N, n = grad(p), f0 = unit(flow(p, t)), f = unit(add(f0, n, -dot(f0, n))), s = cross(n, f)
      mid.push(p), side.push([s, n])
      const wave = turn * (0.75 * cos(t * PI * 1.7) - (t > 0.72 ? 2.6 * (t - 0.72) / 0.28 : 0))
      p = stick(add(p, unit(add(f, s, wave)), l / N), lift + w * (0.35 * sin(PI * t) - (t > 0.6 ? 0.35 * (t - 0.6) : 0)))
    }
    for (const q of [-1, 0, 1]) c.chain(mid.map((m, i) => {
      const t = i / N, spread = w * 0.74 * smooth(0, 0.25, t + 0.12) * (1 - smooth(0.55, 1, t) * 0.92), rad = w * (0.3 + 0.13 * sin(PI * min(1, t * 1.2))) * (1 - 0.72 * smooth(0.55, 1, t)) * (q ? 1 : 1.12)
      return [...add(add(m, side[i][0], q * spread), side[i][1], q ? -w * 0.12 : w * 0.16), rad]
    }), { k: 0.0015, k2: 0.0015 })
  }
  // Direction: away from the face, then down; on the breast towards the middle.
  const face = [0, 0.845, 0.2], flow = (p) => { const o = unit([p[0], p[1] - face[1], (p[2] - face[2]) * 0.9]), h = smooth(0.6, 0.86, p[1]); return add(add([0, -1, 0], o, 1.5 * h), [-p[0] * 3.2 * smooth(0.72, 0.5, p[1]) * (p[2] > 0.08 ? 1 : 0), 0, 0]) }
  // rows from the edge of the mane up to the face: higher ones lie over lower ones
  const rows = [[0.5, 17, 0.12, 0.021], [0.565, 19, 0.125, 0.0215], [0.63, 21, 0.125, 0.021], [0.695, 22, 0.12, 0.0205], [0.755, 22, 0.115, 0.0195], [0.81, 21, 0.11, 0.019], [0.865, 20, 0.1, 0.018], [0.915, 17, 0.09, 0.017]]
  rows.forEach(([y, n, l, w], j) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5 + r.range(-0.16, 0.16)) / n) * 2 * PI, front = cos(a), Y = y + r.range(-0.012, 0.012) - 0.05 * max(0, front) * (j < 3 ? 1 : 0) + 0.05 * max(0, -front) * (j < 2 ? 1 : 0), ax = [0, Y, lerp(0.03, 0.085, smooth(0.5, 0.9, y))]
      if (front > 0 && Y > 0.72 && hypot(sin(a) * 0.16, 0) < 0.115) continue // the face stays free
      if (front > 0.35 && Y > 0.76) continue
      let d = 0.02
      const dir = [sin(a), 0, front]
      for (let k = 0; k < 40; k++) { const v = D(add(ax, dir, d)); if (v > -0.001) break; d += max(0.002, -v * 0.8) }
      lock(add(ax, dir, d), flow, l * r.range(0.88, 1.15), w * r.range(0.9, 1.12), 0.0065 + j * 0.0011, (i % 2 ? 1 : -1) * r.range(0.6, 1))
    }
  })
  // frame of the face: from the parting over the brow round to the chin
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = lerp(0.12, 2.75, i / 8), root = [s * 0.098 * sin(a) * (1 + 0.12 * sin(a)), 0.842 + 0.094 * cos(a), 0.168 - 0.008 * cos(a) + (i > 6 ? 0.012 : 0)], out = [s * sin(a), cos(a) * (i < 3 ? 1.1 : 0.9), -0.9]
      lock(root, (p, t) => add(add(out, [0, -1, 0], t * 1.6), [0, 0, -1], i < 3 ? 1 : 0), i > 6 ? 0.1 : 0.092, 0.0175, 0.006, s * (i % 2 ? 0.7 : -0.7))
    }
    // beard under the jaw
    for (let i = 0; i < 3; i++) lock([s * (0.012 + i * 0.024), 0.735 - i * 0.004, 0.225 - i * 0.02], () => [s * 0.12, -1, 0.05], 0.105, 0.017, 0.006, s * (i % 2 ? -0.8 : 0.8))
  }
  // crown: combed back over the skull
  for (let i = -2; i <= 2; i++) for (const z of [0.05, 0.13]) lock([i * 0.026 + (z > 0.1 ? 0.013 : 0), 0.97, z], (p) => [p[0] * 4 + (i || 0.3) * 0.12, -0.1, -1], 0.1, 0.018, z > 0.1 ? 0.008 : 0.005, i % 2 ? 0.7 : -0.7)
  return base.slice(from)
}
/** soft: gaps between the locks filled and no small wear, as the source of the lighter levels. */
export function lion(soft = false) {
  const c = new Clay()
  body(c), head(c)
  const skin = mane(c)
  // tail: from the rump round the right haunch, tuft on the plinth
  c.chain([[0, 0.17, -0.345, 0.03], [0.05, 0.115, -0.375, 0.024], [0.13, 0.103, -0.368, 0.02], [0.205, 0.103, -0.31, 0.018], [0.232, 0.103, -0.22, 0.017], [0.236, 0.104, -0.13, 0.018]], { k: 0.02, k2: 0.02 })
  for (const [u, v] of [[-0.008, 0.004], [0.008, 0.006], [0, 0.014]]) c.chain([[0.236 + u * 0.5, 0.104 + v * 0.4, -0.14, 0.015], [0.236 + u * 1.6, 0.106 + v, -0.095, 0.0165], [0.23 + u * 1.2, 0.104 + v * 0.8, -0.05, 0.012], [0.222, 0.1, -0.02, 0.004]], { k: 0.004, k2: 0.01 })
  // plinth, cut in one with the figure
  c.box([0, 0.044, -0.05], [0.268, 0.044, 0.36], 0.012, { k: 0.01 })
  const a = noise3(11), b = noise3(12)
  c.eval2 = (x, y, z, list) => { let v = 1e3; for (const p of list) { const q = p.f(x, y, z); v = p.op === 'add' ? smin(v, q, p.k) : -smin(-v, q, p.k) } return v }
  c.relief = (x, y, z, d) => {
    if (d > 0.03 || d < -0.03) return d
    if (soft) return y > 0.45 ? min(d, c.eval2(x, y, z, skin) - 0.0135) : d
    const p = smooth(0.1, 0.07, y) // chiselled plinth, weathered figure
    return d + (0.0016 + 0.004 * p) * a(x * 14, y * 14, z * 14) + (0.0007 + 0.0014 * p) * b(x * 46, y * 46, z * 46) + 0.0022 * max(0, a(x * 5 + 9, y * 5, z * 5))
  }
  const m = c.mesh([-0.3, -0.012, -0.44], [0.3, 1.03, 0.36], soft ? 0.006 : 0.0036), { pos } = m
  let lo = 1e9, hi = -1e9
  for (let i = 1; i < pos.length; i += 3) lo = min(lo, pos[i]), hi = max(hi, pos[i])
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], k = 1 / (hi - lo); pos[i] = -(z + 0.05) * k, pos[i + 1] = (y - lo) * k, pos[i + 2] = x * k }
  return m
}
/** Where bends count more: the face. In the turned frame. */
export const face = (x, y, z) => (x < -0.08 && y > 0.7 && Math.abs(z) < 0.085 ? 1 : 0)
