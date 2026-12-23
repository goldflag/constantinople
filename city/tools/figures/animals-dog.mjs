// Street dog and cat. The dog is of the pariah type: lean, 0.52 m at the withers, prick or half-hanging ears, sickle tail.
import { PI, DEG, abs, min, max, sin, cos, hypot, clamp, mix, smooth, smin, smax, egg, rod, noise, fbm, loft } from './animals-core.mjs'
import { quadruped, rows, eye, slit } from './animals-quad.mjs'
import { hex, mix3, scale3 } from './animals-paint.mjs'
import { lay, curve, tones } from './animals-hair.mjs'
import { F } from '../../kit/figures/materials.js'

const mouth = (s) => -0.0665 + 0.012 * smooth(0.13, 0.215, s) - 0.004 * smooth(0.1, 0.13, s)
const eyeD = eye({ s: 0.1, v: -0.0205, x: 0.0285, r: 0.0098, ahead: 0.72, up: 0.12, tilt: 0.22, open: [0.98, 0.66], lid: 0.16, brow: 0.8 })
const headD = {
  at: [0.385, 0.672], turn: -20 * DEG, mouth, jaw: [0.05],
  rows: [[-0.012, -0.014, -0.08, 0.032], [0.02, 0.003, -0.096, 0.045], [0.055, 0.007, -0.1, 0.0515], [0.085, 0.003, -0.095, 0.0465], [0.11, -0.012, -0.087, 0.035], [0.135, -0.023, -0.081, 0.028], [0.165, -0.029, -0.077, 0.0245], [0.192, -0.032, -0.073, 0.022], [0.21, -0.036, -0.068, 0.0165]],
  features: [
    { k: 0.018, f: egg([0.06, -0.055, 0.036], [0.04, 0.026, 0.015]) }, { k: 0.012, f: egg([0.09, -0.004, 0.022], [0.02, 0.009, 0.012]) },
    { k: 0.004, f: egg([0.2085, -0.0375, 0.0], [0.0115, 0.0105, 0.0125]) }, { cut: true, k: 0.002, f: egg([0.2165, -0.0385, 0.0072], [0.006, 0.0036, 0.0034], 0.4) }, { cut: true, k: 0.002, f: (x, s, v) => max(x - 0.0006, abs(v + 0.052) - 0.012, 0.2 - s) },
    ...eyeD.features, slit(mouth, 0.1, 0.3, { half: 0.0012, deep: 0.006, k: 0.0025 }),
  ],
}
const spec = {
  size: 0.45,
  joints: {
    hips: [-0.15, 0.44], loin: [-0.05, 0.445], chest: [0.07, 0.435], neck1: [0.25, 0.45], neck2: [0.305, 0.52], neck3: [0.35, 0.575], head: [0.392, 0.625], jaw: [0.415, 0.585], ear: [0.395, 0.675, 0.03],
    tail1: [-0.252, 0.475], tail2: [-0.342, 0.41], tail3: [-0.384, 0.31],
    scapula: [0.2, 0.5, 0.045], humerus: [0.29, 0.365, 0.062], radius: [0.2, 0.287, 0.066], 'cannon-fore': [0.211, 0.106, 0.062], 'foot-fore': [0.225, 0.031, 0.062],
    femur: [-0.17, 0.42, 0.045], tibia: [-0.088, 0.28, 0.06], 'cannon-hind': [-0.262, 0.147, 0.058], 'foot-hind': [-0.245, 0.032, 0.058],
  },
  ends: { head: [0.59, 0.56], jaw: [0.56, 0.54], ear: [0.38, 0.77, 0.055], tail3: [-0.36, 0.2], 'foot-fore': [0.275, 0.006, 0.062], 'foot-hind': [-0.2, 0.006, 0.058] },
  feet: { F: { toe: 0.274, heel: 0.202 }, H: { toe: -0.199, heel: -0.262, couple: 0.92, min: -20 } },
  hindWidth: [0.16, 0.18, 0.045, 0.026], /* wide at the knee, or the thigh turns inside out when the animal sits */ spine: { at: [-0.075, 0.03], width: [0.06, 0.07] },
  trunk: [
    [-0.262, 0.468, -0.258, 0.395, 0.036], [-0.232, 0.503, -0.226, 0.365, 0.058], [-0.16, 0.523, -0.156, 0.338, 0.071], [-0.06, 0.517, -0.06, 0.337, 0.069], [0.04, 0.511, 0.04, 0.308, 0.081], [0.13, 0.515, 0.13, 0.278, 0.089], [0.205, 0.53, 0.21, 0.263, 0.08, 0, 0.45, 1.8, 2], [0.26, 0.512, 0.285, 0.29, 0.066], [0.298, 0.455, 0.325, 0.35, 0.044],
  ],
  neck: [[0.19, 0.522, 0.305, 0.36, 0.056], [0.25, 0.556, 0.335, 0.43, 0.05], [0.3, 0.597, 0.365, 0.49, 0.0445], [0.345, 0.642, 0.4, 0.535, 0.0415], [0.385, 0.668, 0.425, 0.565, 0.038]],
  head: headD,
  fore: [
    [0.31, 0.4, 0.18, 0.425, 0.028, 0.05], [0.298, 0.345, 0.163, 0.36, 0.034, 0.057], [0.262, 0.297, 0.157, 0.305, 0.029, 0.062], [0.238, 0.245, 0.177, 0.25, 0.021, 0.065], [0.231, 0.185, 0.188, 0.185, 0.0165, 0.064], [0.229, 0.135, 0.193, 0.135, 0.0147, 0.062], [0.233, 0.106, 0.192, 0.106, 0.0163, 0.062], [0.235, 0.076, 0.2, 0.07, 0.0145, 0.062],
    [0.243, 0.051, 0.205, 0.04, 0.0162, 0.062], [0.262, 0.036, 0.203, 0.019, 0.021, 0.063], [0.276, 0.018, 0.199, 0.008, 0.0235, 0.063], [0.279, -0.01, 0.198, -0.01, 0.0225, 0.063],
  ],
  hind: [
    [-0.085, 0.435, -0.258, 0.44, 0.034, 0.04], [-0.063, 0.355, -0.272, 0.392, 0.042, 0.048], [-0.06, 0.29, -0.248, 0.335, 0.036, 0.056], [-0.095, 0.24, -0.228, 0.285, 0.0265, 0.06], [-0.15, 0.2, -0.24, 0.236, 0.0185, 0.06], [-0.205, 0.17, -0.27, 0.196, 0.0142, 0.059], [-0.237, 0.146, -0.292, 0.166, 0.0142, 0.058], [-0.244, 0.12, -0.284, 0.122, 0.0142, 0.058],
    [-0.24, 0.08, -0.272, 0.076, 0.0132, 0.058], [-0.232, 0.05, -0.266, 0.042, 0.0152, 0.058], [-0.21, 0.035, -0.264, 0.019, 0.0202, 0.059], [-0.197, 0.017, -0.264, 0.008, 0.0222, 0.059], [-0.194, -0.01, -0.265, -0.01, 0.0215, 0.059],
  ],
  tail: [[-0.258, 0.49, -0.24, 0.458, 0.016], [-0.312, 0.466, -0.294, 0.436, 0.0145], [-0.366, 0.41, -0.336, 0.388, 0.0155], [-0.398, 0.33, -0.366, 0.322, 0.015], [-0.4, 0.25, -0.372, 0.256, 0.012], [-0.372, 0.196, -0.362, 0.206, 0.005]],
  ear: { at: [0.394, 0.668, 0.031], axis: [-0.1, 1, 0.38], open: [0.8, 0, 0.6], length: 0.074, width: [0.019, 0.0245, 0.0215, 0.0152, 0.0082, 0.0014], depth: 0.62, thick: 0.0026 },
  more: () => [
    { name: 'shoulder', chart: 'trunk', field: loft(rows([[0.235, 0.5, 0.165, 0.47, 0.02, 0.038], [0.28, 0.43, 0.175, 0.4, 0.024, 0.048], [0.31, 0.37, 0.19, 0.35, 0.022, 0.054]])), k: 0.024, bones: () => ({ scapula: 0.75, chest: 0.25 }), owns: () => false },
    { name: 'breast', chart: 'trunk', field: egg([0.295, 0.36, 0.02], [0.03, 0.045, 0.03]), k: 0.03, bones: () => ({ chest: 0.8, humerus: 0.2 }), owns: () => false },
  ],
}
/** Claws, dark clefts between the toes and dust on a paw. f0: heel, x0: middle, gap: distance of the clefts, k: size (1 = dog). */
function paws(c, x, f, y, f0, x0, gap, k) {
  const claw = smooth(0.066 * k, 0.07 * k, f - f0) * smooth(0.02 * k, 0.014 * k, y)
  c = mix3(c, hex('#39302a'), claw * 0.9)
  for (const o of [-gap, 0, gap]) c = scale3(c, 1 - 0.5 * smooth(0.002 * k, 0.0006 * k, abs(x - x0 - o * (0.75 + ((f - f0) / k) * 6))) * smooth(0.03 * k, 0.045 * k, f - f0) * smooth(0.045 * k, 0.035 * k, y))
  return mix3(c, hex('#a08a6c'), smooth(0.06 * k, 0, y) * 0.3)
}
/** One ear is not like the other: bends the tips forward after the halves have been joined. turns: { L, R } in radians. */
const tipped = ({ at, axis, open, length }, turns) => (L, sk) => {
  const nrm = (v) => { const l = hypot(...v); return v.map((q) => q / l) }, a = nrm(axis), k = open[0] * a[0] + open[1] * a[1] + open[2] * a[2], n = nrm(open.map((q, i) => q - a[i] * k)), l0 = length * 0.56, r = length * 0.17
  for (const [side, th] of Object.entries(turns)) {
    const s = side === 'R' ? 1 : -1, own = sk.index['ear.' + side]
    for (let i = 0; i < L.pos.length / 3; i++) {
      let w = 0; for (let q = 0; q < 4; q++) if (L.bone[i * 4 + q] === own) w += L.weight[i * 4 + q]
      if (w < 0.5) continue
      const p = [-L.pos[i * 3 + 2] - at[0], L.pos[i * 3 + 1] - at[1], s * L.pos[i * 3] - at[2]], u = p[0] * a[0] + p[1] * a[1] + p[2] * a[2], v = p[0] * n[0] + p[1] * n[1] + p[2] * n[2]
      if (u <= l0) continue
      const phi = min((u - l0) / r, th), rest = max(0, u - l0 - r * th), C = cos(phi), S = sin(phi), e = max(r - v, r * 0.12), U = l0 + S * e + C * rest, V = r - C * e + S * rest, m = [-L.nor[i * 3 + 2], L.nor[i * 3 + 1], s * L.nor[i * 3]], mu = m[0] * a[0] + m[1] * a[1] + m[2] * a[2], mv = m[0] * n[0] + m[1] * n[1] + m[2] * n[2]
      const P = p.map((q, j) => at[j] + q + a[j] * (U - u) + n[j] * (V - v)), M = m.map((q, j) => q + a[j] * (mu * C - mv * S - mu) + n[j] * (mu * S + mv * C - mv))
      L.pos[i * 3] = s * P[2]; L.pos[i * 3 + 1] = P[1]; L.pos[i * 3 + 2] = -P[0]; L.nor[i * 3] = s * M[2]; L.nor[i * 3 + 1] = M[1]; L.nor[i * 3 + 2] = -M[0]
    }
  }
}
export function dog({ id = 'dog', pied = false, lop = false } = {}) {
  const s0 = lop ? { ...spec, ear: { ...spec.ear, axis: [-0.06, 1, 0.5], length: 0.078 } } : spec, Q = quadruped(s0), { toHead } = Q
  const toes = (x, f, y, d, f0, x0) => { // three clefts in a paw, deeper towards the front
    if (y > 0.045) return d
    for (const o of [-0.0112, 0, 0.0112]) { const w = o * (0.75 + (f - f0) * 6), c = max(abs(x - x0 - w) - 0.0009, 0.028 + f0 - f, -d - 0.006 * smooth(0.02, 0.06, f - f0)); d = smax(d, -c, 0.004) }
    return d
  }
  const finish = (x, f, y, d) => { d = f > 0 ? toes(x, f, y, d, 0.205, 0.063) : toes(x, f, y, d, -0.262, 0.059); return max(d, 0.0004 - y) }
  const sand = hex('#94795a'), pale = hex('#c6b79e'), dark = hex('#3f3024'), black = hex('#1b1714'), white = hex('#c4bcae'), skin = hex('#2b2523'), rust = hex('#825d3c')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), leg = R.fore + R.hind, [s, v] = toHead(f, y), [n1, n2, n3] = tones(x, f, y, 2), inner = leg > 0.05 ? Q.inner(x, f, y) : 0, side = smooth(0.012, 0.02, x)
    let c, rough = 0.8, hair = 1.2, amp = 1, h = 0
    if (!pied) {
      // darker along the back (black hair tips), pale belly, throat, breeches and inside of the legs, dark mask
      c = scale3(mix3(sand, rust, clamp(0.35 + n1)), 1 + n2 * 0.1 + n3 * 0.04)
      c = mix3(c, dark, smooth(0.44, 0.53, y) * (R.trunk * 0.42 + R.neck * 0.2) * clamp(0.75 + n2 * 1.2))
      c = mix3(c, pale, clamp(R.trunk * smooth(0.4, 0.31, y + n1 * 0.02 + 0.25 * max(0, -f - 0.05)) * 0.92 + R.neck * smooth(0.02, -0.03, y - 0.44 - (f - 0.3)) * 0.6 + leg * (0.18 + 0.45 * inner + smooth(0.3, 0.1, y) * 0.5)))
      c = mix3(c, pale, R.hind * smooth(0.02, -0.02, f + 0.235 - (y - 0.33) * 0.1) * smooth(0.24, 0.3, y) * 0.55)
      c = mix3(c, dark, R.tail * smooth(0.36, 0.24, y) * 0.6)
      c = mix3(c, dark, R.head * smooth(0.115, 0.17, s + v * 0.2) * 0.75); c = mix3(c, pale, R.head * clamp(smooth(-0.062, -0.082, v) * smooth(0.15, 0.1, s) * 0.6 + smooth(0.013, 0.006, hypot(s - 0.092, v + 0.004)) * side * 0.45))
      if (part === 'ear') c = label.endsWith('+') ? mix3(pale, skin, 0.4) : mix3(c, dark, 0.55)
    } else {
      // black coat with white collar, breast, feet, tail tip and blaze; rusty points over the eyes and on the cheeks
      const wob = n1 * 0.05
      const w = R.trunk * max(smooth(0.33, 0.3, y + wob + 0.2 * max(0, -f)), smooth(0.245, 0.275, f + wob) * smooth(0.52, 0.47, y)) + R.neck * smooth(0.05, 0.02, abs(f * 0.75 + y * 0.66 - 0.57) + wob) + leg * smooth(0.17, 0.14, y + wob) + R.tail * smooth(0.27, 0.24, y + wob * 0.6)
        + R.head * max(smooth(0.012, 0.006, x + abs(wob) * 0.1 - 0.02 * smooth(0.1, 0.16, s)), smooth(0.15, 0.17, s + wob * 0.4) * smooth(-0.02, -0.035, v))
      c = scale3(mix3(black, hex('#33261d'), clamp(0.3 + n1)), 1 + n2 * 0.2)
      c = mix3(c, rust, R.head * max(smooth(0.008, 0.004, hypot(s - 0.098, v + 0.003)) * side, smooth(0.1, 0.13, s) * smooth(-0.045, -0.06, v) * side) * 0.8)
      c = mix3(c, scale3(white, 1 + n2 * 0.1), clamp(w))
      if (part === 'ear' && label.endsWith('+')) c = mix3(c, hex('#6e564b'), 0.6)
    }
    hair += R.tail * 0.8; amp += R.tail * 0.3
    if (R.head > 0.01) {
      const k = R.head, nose = smooth(0.0155, 0.0125, hypot(s - 0.2095, (v + 0.0385) * 1.02, x * 0.8)), lip = smooth(0.0036, 0.0012, abs(v - mouth(s))) * smooth(0.098, 0.115, s), lid = smooth(0.0148, 0.011, hypot(s - 0.1, (v + 0.0205) * 1.35)) * side, bare = clamp(max(nose, lip * 0.8, lid)) * k
      c = mix3(c, skin, bare); amp *= 1 - bare; rough = mix(rough, 0.35, nose * k); hair = mix(hair, 0.6, k)
      h = nose * k * 0.0002 * noise(x * 900, s * 900, v * 900)
      for (let i = 0; i < 3; i++) c = scale3(c, 1 - 0.35 * k * smooth(0.0014, 0.0006, abs(v + 0.045 + i * 0.006 + 0.002 * sin(s * 600))) * smooth(0.6, 1, sin(s * 900 + i)) * smooth(0.15, 0.165, s) * smooth(0.2, 0.19, s))
    }
    if (y < 0.12 && leg > 0.3) c = paws(c, x, f, y, f > 0 ? 0.205 : -0.262, f > 0 ? 0.063 : 0.059, 0.0112, 1)
    return { c, rough, hair: mix(hair, 0.7, leg * smooth(0.25, 0.12, y)), amp, h }
  }
  const flow = lay(Q, { haunch: -0.08, shoulder: 0.18, size: 0.5, face: [0.2, -0.93, 0.3] })
  // hair of the breeches and of the tail
  const extras = (g, l, { field }) => {
    if (l > 1) return
    const white2 = pied ? 0xe6dfd2 : 0xd9c39c, body = pied ? 0x3a322d : 0xc9a87c
    const line = curve([[-0.3, 0.452], [-0.355, 0.4], [-0.384, 0.32], [-0.384, 0.24], [-0.366, 0.195]])
    g.use(F.lock, body, 'coat').on((p) => { const a = smooth(0.46, 0.4, p[1]), b = smooth(0.36, 0.28, p[1]); return { tail1: 1 - a, tail2: a * (1 - b), tail3: b } })
    for (const o of l ? [0] : [-0.006, 0, 0.006]) g.fringe(l ? 4 : 9, 1, (t) => { const p = line(t * 0.7); return [p[0], p[1], o * 0.7] }, (t, v) => { const k = v * sin(PI * mix(0.12, 0.97, t)) ** 0.7; return [-0.022 * k, -0.034 * k, o * 1.2 * v] }, { tiles: 1.1, shift: o * 40, tint: undefined, normal: () => [-0.6, 0, o < 0 ? -0.8 : 0.8] })
    for (const s of [1, -1]) { g.use(F.lock, pied ? 0x3a322d : white2, 'coat').on({ femur: 0.6, hips: 0.4 }); g.fringe(l ? 2 : 5, 2, (t) => { const y = mix(0.4, 0.3, t); return [-0.262 + 0.016 * t, y, s * 0.045] }, (t, v) => [-0.009 * sin(v * 2.4), -0.03 * v, s * 0.002 * v], { tiles: 0.5, normal: () => [-0.8, 0, s * 0.6] }) }
    void field
  }
  return {
    id, rig: 'dog', shape: tipped(s0.ear, lop ? { L: 1.5, R: 2.35 } : { L: 2.3 }), sk: Q.sk, parts: Q.parts, finish, height: 0.52, cell: 0.0018, box: [[0.12, -0.43, -0.006], [0.12, 0.62, 0.79]], material: pied ? 'dog-pied' : 'dog', soft: 0.01, spread: 0.006, fine: 0.5, detail: 0.0008,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.02 && f > 0.36 ? (hypot(s - 0.1, v + 0.02) < 0.02 && x > 0.015 ? 50 : s > 0.13 ? 14 : 9) : y < 0.05 ? 7 : y < 0.2 ? 3 : 1 },
    stretch: 1e-4, paint, flow, extras, mouthPoint: Q.fromHead(0.218, -0.055), hair: { fine: 0.13, lock: 0.07, relief: 0.12, L: 8 }, ao: [[0.005, 0.5], [0.015, 0.6], [0.045, 0.55], [0.1, 0.4]],
    eye: { ...eyeD.ball, kind: 3, frame: Q.fromHead, turn: headD.turn }, roles: ['dog'],
    dyes: { coat: pied ? ['#ffffff', '#f3e9dc'] : ['#ffffff', '#e8d2b8', '#fff2dc', '#cbb098', '#a58e7a', '#e2dad2'] }, Q,
  }
}

// ---- cat, 0.24 m at the shoulder: wild-coloured with narrow stripes ------------------------------------------------------------------------------------
const mouthC = (s) => -0.0412 - 0.0015 * smooth(0.075, 0.06, s)
const eyeC = eye({ s: 0.0545, v: -0.0145, x: 0.0198, r: 0.0086, ahead: 0.86, up: 0.08, tilt: 0.3, open: [0.99, 0.72], lid: 0.12, brow: 0.5 })
const catSpec = {
  size: 0.21, k: { fore: 0.014, hind: 0.02, neck: 0.024, head: 0.012, tail: 0.008, ear: 0.004 },
  joints: {
    hips: [-0.1, 0.207], loin: [-0.03, 0.212], chest: [0.04, 0.203], neck1: [0.122, 0.205], neck2: [0.145, 0.225], neck3: [0.165, 0.242], head: [0.183, 0.257], jaw: [0.2, 0.242], ear: [0.18, 0.284, 0.022], tail1: [-0.158, 0.222], tail2: [-0.23, 0.17], tail3: [-0.298, 0.098],
    scapula: [0.095, 0.232, 0.02], humerus: [0.138, 0.168, 0.03], radius: [0.1, 0.125, 0.033], 'cannon-fore': [0.105, 0.042, 0.031], 'foot-fore': [0.112, 0.0145, 0.031], femur: [-0.11, 0.195, 0.022], tibia: [-0.062, 0.13, 0.032], 'cannon-hind': [-0.15, 0.066, 0.03], 'foot-hind': [-0.14, 0.0145, 0.03],
  },
  ends: { head: [0.256, 0.232], jaw: [0.245, 0.226], ear: [0.176, 0.338, 0.034], tail3: [-0.372, 0.09], 'foot-fore': [0.134, 0.002, 0.031], 'foot-hind': [-0.118, 0.002, 0.03] },
  feet: { F: { toe: 0.1365, heel: 0.099 }, H: { toe: -0.1135, heel: -0.154, couple: 0.92, min: -20 } }, hindWidth: [0.2, 0.3, 0.06, 0.026], spine: { at: [-0.05, 0.015], width: [0.035, 0.04] },
  trunk: [
    [-0.168, 0.212, -0.165, 0.172, 0.02], [-0.15, 0.235, -0.146, 0.152, 0.034], [-0.1, 0.247, -0.098, 0.138, 0.042], [-0.03, 0.244, -0.03, 0.132, 0.044], [0.035, 0.24, 0.035, 0.123, 0.0455], [0.085, 0.245, 0.087, 0.12, 0.043], [0.118, 0.238, 0.127, 0.128, 0.036], [0.14, 0.218, 0.153, 0.152, 0.025],
  ],
  neck: [[0.098, 0.243, 0.144, 0.15, 0.034], [0.128, 0.257, 0.162, 0.182, 0.031], [0.153, 0.27, 0.18, 0.206, 0.0285], [0.178, 0.283, 0.196, 0.226, 0.027]],
  head: {
    at: [0.17, 0.29], turn: -14 * DEG, mouth: mouthC, jaw: [0.03],
    rows: [[-0.008, -0.006, -0.05, 0.023], [0.012, 0.0045, -0.061, 0.0345], [0.034, 0.005, -0.063, 0.0388], [0.052, -0.003, -0.059, 0.034], [0.063, -0.014, -0.054, 0.0245], [0.074, -0.023, -0.049, 0.018], [0.0815, -0.0285, -0.0455, 0.012]],
    features: [{ k: 0.009, f: egg([0.074, -0.0365, 0.0085], [0.0105, 0.0085, 0.009]) }, { k: 0.008, f: egg([0.07, -0.05, 0], [0.0095, 0.006, 0.0085]) }, { k: 0.01, f: egg([0.05, -0.036, 0.026], [0.018, 0.015, 0.009]) }, { k: 0.003, f: egg([0.0828, -0.0265, 0], [0.0036, 0.0042, 0.0052]) }, ...eyeC.features, { cut: true, k: 0.0012, f: egg([0.0862, -0.0275, 0.0028], [0.0022, 0.0013, 0.0014], 0.4) }, slit(mouthC, 0.06, 0.12, { half: 0.0005, deep: 0.003, k: 0.0011 })],
  },
  fore: [
    [0.15, 0.188, 0.083, 0.198, 0.015, 0.025], [0.146, 0.16, 0.08, 0.167, 0.0175, 0.029], [0.127, 0.135, 0.083, 0.14, 0.0145, 0.032], [0.118, 0.11, 0.09, 0.112, 0.0115, 0.033], [0.116, 0.08, 0.094, 0.08, 0.0093, 0.032], [0.116, 0.055, 0.095, 0.055, 0.0088, 0.031], [0.117, 0.04, 0.096, 0.038, 0.0088, 0.031], [0.122, 0.026, 0.1, 0.02, 0.0097, 0.031],
    [0.131, 0.018, 0.1, 0.009, 0.0118, 0.0315], [0.137, 0.009, 0.098, 0.004, 0.0128, 0.0315], [0.1375, -0.005, 0.098, -0.005, 0.012, 0.0315],
  ],
  hind: [
    [-0.06, 0.203, -0.155, 0.208, 0.018, 0.02], [-0.046, 0.165, -0.163, 0.184, 0.024, 0.025], [-0.044, 0.135, -0.15, 0.157, 0.021, 0.029], [-0.064, 0.11, -0.138, 0.132, 0.0155, 0.031], [-0.095, 0.09, -0.14, 0.108, 0.0108, 0.031], [-0.125, 0.076, -0.158, 0.089, 0.0088, 0.0305], [-0.14, 0.063, -0.169, 0.071, 0.0086, 0.03], [-0.138, 0.045, -0.162, 0.043, 0.0083, 0.03],
    [-0.133, 0.028, -0.157, 0.02, 0.009, 0.03], [-0.122, 0.018, -0.156, 0.009, 0.0115, 0.0305], [-0.113, 0.009, -0.155, 0.004, 0.0125, 0.0305], [-0.112, -0.005, -0.155, -0.005, 0.012, 0.0305],
  ],
  tail: [[-0.158, 0.232, -0.152, 0.213, 0.0095], [-0.2, 0.211, -0.19, 0.194, 0.0092], [-0.24, 0.171, -0.226, 0.16, 0.0092], [-0.274, 0.125, -0.262, 0.115, 0.009], [-0.306, 0.097, -0.3, 0.081, 0.0088], [-0.345, 0.092, -0.345, 0.075, 0.0076], [-0.374, 0.097, -0.374, 0.087, 0.0045]],
  ear: { at: [0.18, 0.2805, 0.0225], axis: [-0.04, 1, 0.34], open: [0.85, 0, 0.5], length: 0.0455, width: [0.0188, 0.0202, 0.0182, 0.0144, 0.0094, 0.0036], depth: 0.5, thick: 0.0016 },
  more: () => [{ name: 'shoulder', chart: 'trunk', owns: () => false, field: loft(rows([[0.112, 0.237, 0.08, 0.225, 0.009, 0.018], [0.134, 0.2, 0.084, 0.19, 0.0115, 0.024], [0.147, 0.17, 0.09, 0.163, 0.011, 0.027]])), k: 0.014, bones: () => ({ scapula: 0.75, chest: 0.25 }) }],
}
export function cat() {
  const Q = quadruped(catSpec), { toHead } = Q, X = catSpec.joints['foot-fore'][2]
  const finish = (x, f, y, d) => {
    if (y < 0.022) { const f0 = f > 0 ? 0.099 : -0.155, x0 = f > 0 ? 0.0315 : 0.0305; for (const o of [-0.0056, 0, 0.0056]) d = smax(d, -max(abs(x - x0 - o * (0.75 + (f - f0) * 12)) - 0.0004, 0.014 + f0 - f, -d - 0.003 * smooth(0.01, 0.03, f - f0)), 0.002) }
    return max(d, 0.0003 - y)
  }
  const ground = hex('#85735c'), warm = hex('#8c6f4e'), pale = hex('#b7a88e'), black = hex('#2a231e'), nose = hex('#7a5048'), skin = hex('#2b2422')
  const stripes = (u, n) => smooth(-0.1, 1.05, sin(u) + n * 1.5)
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), leg = R.fore + R.hind, [s, v] = toHead(f, y), [n1, n2, n3] = tones(x, f, y, 4), inner = leg > 0.05 ? Q.inner(x, f, y) : 0, wob = noise(x * 45, f * 45, y * 45) * 0.9
    let c = scale3(mix3(ground, warm, clamp(0.4 + n1)), 1 + n2 * 0.16 + n3 * 0.1), rough = 0.8, hair = 1.2, amp = 1.1, h = 0
    // mackerel stripes: down the flanks, across legs and tail, rings on the neck, a dark line along the back
    const flank = stripes((f + (y - 0.18) * 0.35 * (f > 0 ? 1 : -1)) * 270 + wob * 2, n2) * smooth(0.135, 0.165, y) * R.trunk, limb = stripes(y * 330 + f * 120 + wob, n2) * leg * (1 - inner * 0.6) * smooth(0.02, 0.05, y), ring = stripes((f * 0.75 + y * 0.66) * 190 + wob, n2) * R.neck, tails = stripes((f - y * 0.6) * 170, n2 * 0.6) * R.tail
    // the stripes break up into dashes and fade
    const broken = smooth(-0.32, 0.22, noise(x * 60 + 5, f * 34, y * 85)) * clamp(0.75 + n1 * 1.8)
    let dark = clamp(flank * 0.55 * broken + limb * 0.45 * mix(0.5, 1, broken) + ring * 0.32 * broken + tails * 0.6 + smooth(0.0085, 0.003, x + n2 * 0.002) * (R.trunk + R.neck) * smooth(0.2, 0.235, y) * 0.8)
    dark = max(dark, R.tail * smooth(-0.345, -0.36, f))
    c = mix3(c, pale, clamp(R.trunk * smooth(0.155, 0.13, y + n1 * 0.01) * 0.85 + leg * inner * 0.5 + R.neck * smooth(0.0, -0.02, y - 0.2 - (f - 0.14) * 0.9) * 0.7))
    if (part === 'ear') { const inside = label.endsWith('+'); return { c: inside ? mix3(pale, hex('#a87e6c'), 0.5) : mix3(c, black, 0.35 + 0.4 * smooth(0.325, 0.335, y)), rough: 0.8, hair: inside ? 2 : 1, amp: inside ? 1.4 : 1, h: 0 } }
    if (R.head > 0.01) {
      const k = R.head, side = smooth(0.008, 0.014, x), front = smooth(0.03, 0.02, x) * smooth(-0.02, -0.006, v) * smooth(0.055, 0.045, s)
      const m = front * smooth(0.2, 0.7, sin(x * 780 + 1.2)) + stripes((v * 1.0 - s * 0.35) * 420 + 1.4, 0) * smooth(0.02, 0.028, x) * smooth(0.055, 0.045, s) * smooth(0.0, 0.015, s) * smooth(-0.01, -0.018, v)
      dark = max(dark * (1 - k), clamp(m) * 0.5 * k)
      c = mix3(c, pale, k * clamp(smooth(0.056, 0.066, s - v * 0.15) * smooth(-0.024, -0.032, v) * 0.95 + smooth(-0.045, -0.055, v) * 0.8 + smooth(0.015, 0.0115, hypot(s - 0.0545, v + 0.0145)) * side * 0.6))
      const n = smooth(0.0058, 0.0042, hypot(s - 0.084, (v + 0.0262) * 1.1, x * 0.95)), lids = smooth(0.0084, 0.0074, hypot(s - 0.0545, (v + 0.0145) * 1.32)) * side * 0.85, line = max(smooth(0.0011, 0.0004, abs(v - mouthC(s))) * smooth(0.06, 0.068, s), smooth(0.0009, 0.0003, x) * smooth(0.074, 0.078, s) * smooth(-0.03, -0.031, v) * smooth(-0.043, -0.041, v)) * 0.7
      c = mix3(c, black, dark); dark = 0
      c = mix3(c, nose, n * k); c = mix3(c, skin, max(lids, line) * k); amp *= 1 - max(n, lids) * k; rough = mix(rough, 0.45, n * k); hair = mix(hair, 0.7, k)
      // rows of dark spots where the whiskers stand
      for (let i = 0; i < 3; i++) c = scale3(c, 1 - 0.4 * k * smooth(0.0007, 0.0003, abs(v + 0.0335 + i * 0.0032)) * smooth(0.5, 1, sin(s * 1900 + i)) * smooth(0.069, 0.073, s) * smooth(0.081, 0.079, s))
    }
    c = mix3(c, black, dark)
    if (y < 0.05 && leg > 0.3) c = paws(c, x, f, y, f > 0 ? 0.099 : -0.155, f > 0 ? 0.0315 : 0.0305, 0.0056, 0.5)
    return { c, rough, hair: mix(hair, 0.7, leg * 0.6), amp, h }
  }
  void X
  return {
    id: 'cat', rig: 'cat', sk: Q.sk, parts: Q.parts, finish, height: 0.25, cell: 0.00092, box: [[0.06, -0.385, -0.003], [0.06, 0.27, 0.345]], material: 'cat', soft: 0.005, spread: 0.003, fine: 0.25, detail: 0.0004, stretch: 2e-4,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.01 && f > 0.16 ? (hypot(s - 0.0545, v + 0.0145) < 0.014 && x > 0.008 ? 45 : s > 0.06 ? 20 : 10) : y < 0.025 ? 6 : y < 0.1 ? 3 : 1 },
    paint, flow: lay(Q, { haunch: -0.05, shoulder: 0.09, size: 0.24, face: [0.35, -0.9, 0.3] }), hair: { fine: 0.15, lock: 0.09, relief: 0.13, L: 9 }, ao: [[0.0025, 0.5], [0.008, 0.6], [0.024, 0.55], [0.055, 0.4]], mouthPoint: Q.fromHead(0.085, -0.044), eye: { ...eyeC.ball, kind: 4, frame: Q.fromHead, turn: catSpec.head.turn },
    extras: (g, l) => {
      if (l > 1) return
      // hair on the cheeks and the tail; whiskers
      const at = Q.fromHead
      if (!l) for (const s of [1, -1]) for (let i = 0; i < 7; i++) {
        const [f, y] = at(0.0765 - (i % 3) * 0.002, -0.034 - 0.0028 * (i % 4)), a = -0.5 + (i / 6) * 0.75; g.use(F.horn, 0xe8e2d6).on('head')
        const x = 0.015 * s, tip = [f - 0.012 - 0.012 * (i % 3), y - 0.02 * a - 0.006, x + s * (0.05 - 0.004 * (i % 3))]
        g.tri(g.v([f, y + 0.00025, x], [0, 1, 0], 0, 0), g.v([f, y - 0.00025, x], [0, 1, 0], 0.01, 0), g.v(tip, [0, 1, 0], 0, 0.1))
      }
      for (const s of [1, -1]) { g.use(F.lock, 0xc4b498, 'coat').on('head'); g.fringe(l ? 2 : 4, 1, (t) => { const [f, y] = at(0.03 - 0.018 * t, -0.03 - 0.026 * t); return [f, y, s * (0.036 - 0.008 * t)] }, (t, v) => [-0.014 * v, -0.008 * v, s * 0.004 * v], { tiles: 0.3, normal: () => [0.2, 0, s] }) }
    },
    roles: ['cat'], dyes: { coat: ['#ffffff', '#fff4e6', '#f2e4d2', '#e0b890', '#a89a8e', '#5e5450'] }, Q,
  }
}
