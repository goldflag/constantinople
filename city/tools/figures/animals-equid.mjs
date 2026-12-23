// Donkey, mule and riding horse.
import { PI, DEG, abs, min, max, sin, cos, hypot, clamp, mix, smooth, smin, smax, egg, rod, noise, fbm, loft, cells } from './animals-core.mjs'
import { grown } from './animals-rig.mjs'
import { quadruped, rows, eye, slit, sideOf } from './animals-quad.mjs'
import { hex, mix3, scale3 } from './animals-paint.mjs'
import { lay, curve, beside, brush, plumeTail, hoofed, ribs, tones, scaled } from './animals-hair.mjs'
import { F } from '../../kit/figures/materials.js'

// ---- donkey, 1.12 m at the withers. Sections read off a side view: withers, back, croup, dock; chest under the elbows; belly rising to the flank.
const headD = {
  at: [0.955, 1.335], turn: -54 * DEG,
  rows: [[-0.01, -0.012, -0.13, 0.046], [0.05, 0.008, -0.185, 0.067], [0.12, 0.018, -0.212, 0.082], [0.18, 0.02, -0.21, 0.083], [0.25, 0.014, -0.178, 0.069], [0.32, 0.007, -0.142, 0.053], [0.385, 0.002, -0.117, 0.045], [0.43, 0.0, -0.108, 0.048], [0.465, -0.008, -0.104, 0.046], [0.49, -0.022, -0.096, 0.037]],
}
const mouthD = (s) => -0.078 - 0.02 * smooth(0.46, 0.36, s)
const eyeD = eye({ s: 0.168, v: -0.046, x: 0.0635, r: 0.0235, ahead: 0.4, up: 0.12, tilt: -0.16, open: [0.96, 0.62], lid: 0.17 })
headD.mouth = mouthD
headD.jaw = [0.13]
headD.features = [
  { k: 0.04, f: egg([0.115, -0.135, 0.05], [0.085, 0.07, 0.033]) }, // cheek
  { k: 0.03, f: rod([0.21, -0.088, 0.066], [0.33, -0.074, 0.046], 0.011, 0.007) }, // facial crest
  { k: 0.03, f: egg([0.17, -0.036, 0.058], [0.045, 0.028, 0.026]) }, // orbit
  { k: 0.02, f: egg([0.435, -0.042, 0.04], [0.03, 0.026, 0.017]) }, // nostril wing
  { k: 0.02, f: egg([0.45, -0.108, 0.0], [0.032, 0.018, 0.028]) }, // chin
  ...eyeD.features,
  { cut: true, k: 0.008, f: (x, s, v) => egg([0.449, -0.04, 0.052], [0.021, 0.0085, 0.02], 0.55)(x, s, v) },
  slit(mouthD, 0.36, 0.6, { half: 0.0022, deep: 0.012 }),
]
export const donkeySpec = {
  k: { hind: 0.11, fore: 0.075 },
  joints: {
    hips: [-0.3, 0.98], loin: [0.03, 1.0], chest: [0.14, 0.97], neck1: [0.5, 0.93], neck2: [0.66, 1.05], neck3: [0.8, 1.155], head: [0.925, 1.255], jaw: [0.96, 1.17], ear: [0.93, 1.335, 0.045],
    tail1: [-0.5, 1.03], tail2: [-0.565, 0.87], tail3: [-0.572, 0.67],
    scapula: [0.4, 1.02, 0.08], humerus: [0.56, 0.76, 0.12], radius: [0.42, 0.66, 0.122], 'cannon-fore': [0.426, 0.36, 0.12], 'foot-fore': [0.419, 0.115, 0.118],
    femur: [-0.36, 0.87, 0.1], tibia: [-0.21, 0.67, 0.13], 'cannon-hind': [-0.5, 0.435, 0.12], 'foot-hind': [-0.512, 0.115, 0.12],
  },
  ends: { head: [1.2, 0.95], jaw: [1.14, 0.95], ear: [0.92, 1.57, 0.1], tail3: [-0.57, 0.42], 'foot-fore': [0.48, 0, 0.118], 'foot-hind': [-0.45, 0, 0.12] },
  feet: { F: { toe: 0.497, heel: 0.408 }, H: { toe: -0.428, heel: -0.52, couple: 1 } },
  spine: { at: [-0.17, 0.05], width: [0.12, 0.14] },
  trunk: [
    [-0.525, 0.965, -0.515, 0.83, 0.075, 0, 0.5], [-0.485, 1.045, -0.47, 0.76, 0.14, 0, 0.5], [-0.38, 1.118, -0.37, 0.71, 0.186, 0, 0.56], [-0.26, 1.138, -0.25, 0.695, 0.2, 0, 0.55], [-0.12, 1.122, -0.12, 0.655, 0.212, 0, 0.52], [0.05, 1.105, 0.05, 0.605, 0.234, 0, 0.5],
    [0.2, 1.104, 0.2, 0.595, 0.232, 0, 0.5], [0.34, 1.122, 0.34, 0.615, 0.2, 0, 0.45, 1.75, 2.1], [0.46, 1.118, 0.48, 0.65, 0.165, 0, 0.42, 1.65, 2.1], [0.54, 1.03, 0.57, 0.69, 0.142, 0, 0.45], [0.585, 0.93, 0.615, 0.745, 0.1, 0, 0.5],
  ],
  neck: [
    [0.34, 1.09, 0.5, 0.7, 0.115], [0.47, 1.125, 0.605, 0.79, 0.108], [0.59, 1.178, 0.7, 0.9, 0.085], [0.71, 1.243, 0.79, 0.995, 0.068], [0.82, 1.302, 0.87, 1.065, 0.06], [0.925, 1.342, 0.925, 1.115, 0.055],
  ],
  head: headD,
  fore: [
    [0.585, 0.81, 0.36, 0.84, 0.05, 0.108], [0.555, 0.72, 0.348, 0.735, 0.062, 0.113], [0.51, 0.635, 0.353, 0.655, 0.054, 0.118], [0.486, 0.55, 0.377, 0.555, 0.043, 0.121], [0.469, 0.46, 0.392, 0.46, 0.035, 0.121], [0.464, 0.405, 0.391, 0.405, 0.034], [0.468, 0.365, 0.384, 0.365, 0.0375], [0.464, 0.33, 0.386, 0.33, 0.034],
    [0.451, 0.29, 0.394, 0.29, 0.0255], [0.446, 0.22, 0.392, 0.22, 0.0215], [0.447, 0.155, 0.39, 0.155, 0.0225], [0.456, 0.115, 0.378, 0.113, 0.0285], [0.461, 0.083, 0.401, 0.075, 0.0225], [0.474, 0.058, 0.404, 0.045, 0.029], [0.49, 0.022, 0.408, 0.015, 0.0335], [0.502, -0.02, 0.41, -0.02, 0.036],
  ].map((r) => (r.length < 6 ? [...r, 0.12] : r)),
  hind: [
    [-0.18, 0.93, -0.465, 0.95, 0.045, 0.085], [-0.14, 0.79, -0.51, 0.85, 0.082, 0.1], [-0.15, 0.68, -0.5, 0.765, 0.084, 0.114], [-0.205, 0.6, -0.468, 0.685, 0.061, 0.121], [-0.3, 0.535, -0.468, 0.59, 0.044, 0.122], [-0.392, 0.487, -0.5, 0.527, 0.0335, 0.121], [-0.443, 0.446, -0.553, 0.486, 0.034, 0.12], [-0.461, 0.392, -0.556, 0.405, 0.034, 0.12],
    [-0.476, 0.32, -0.541, 0.325, 0.0255, 0.12], [-0.483, 0.23, -0.54, 0.23, 0.022, 0.12], [-0.483, 0.16, -0.542, 0.16, 0.023, 0.12], [-0.474, 0.117, -0.552, 0.115, 0.029, 0.12], [-0.468, 0.084, -0.527, 0.076, 0.023, 0.12], [-0.454, 0.058, -0.524, 0.045, 0.029, 0.12], [-0.437, 0.022, -0.52, 0.015, 0.0335, 0.12], [-0.424, -0.02, -0.519, -0.02, 0.036, 0.12],
  ],
  tail: [[-0.485, 1.05, -0.47, 1.01, 0.018], [-0.54, 1.012, -0.512, 0.985, 0.0185], [-0.575, 0.92, -0.542, 0.915, 0.017], [-0.583, 0.8, -0.555, 0.8, 0.014], [-0.586, 0.69, -0.56, 0.69, 0.0135], [-0.6, 0.6, -0.552, 0.6, 0.023], [-0.6, 0.5, -0.55, 0.5, 0.024], [-0.584, 0.4, -0.562, 0.4, 0.01]],
  ear: { at: [0.93, 1.33, 0.044], axis: [-0.12, 1, 0.3], open: [0.75, 0, 0.66], length: 0.25, width: [0.02, 0.031, 0.036, 0.033, 0.022, 0.003], depth: 0.75, thick: 0.0052 },
  more: ({ trunk }) => [
    // shoulder blade with its muscles, triceps, point of the hip, breast muscles, upright mane
    { name: 'shoulder', chart: 'trunk', owns: () => false, field: loft(rows([[0.42, 1.0, 0.3, 0.97, 0.03, 0.09], [0.5, 0.92, 0.33, 0.85, 0.042, 0.105], [0.565, 0.8, 0.36, 0.76, 0.046, 0.112], [0.565, 0.72, 0.4, 0.7, 0.04, 0.112]])), k: 0.08, bones: () => ({ scapula: 0.75, chest: 0.25 }) },
    { name: 'breast', chart: 'trunk', owns: () => false, field: egg([0.56, 0.745, 0.055], [0.06, 0.075, 0.055]), k: 0.05, bones: () => ({ chest: 0.7, humerus: 0.3 }) },
    { name: 'point of hip', chart: 'trunk', owns: () => false, field: egg([-0.2, 1.035, 0.15], [0.055, 0.04, 0.035], 0.4), k: 0.115, bones: () => ({ hips: 1 }) },
    { name: 'mane', chart: 'mane', density: 0.9, field: loft(rows([[0.42, 1.128, 0.45, 1.09, 0.012, 0, 0.2], [0.485, 1.18, 0.515, 1.115, 0.013, 0, 0.2], [0.575, 1.235, 0.605, 1.16, 0.013, 0, 0.2], [0.69, 1.303, 0.725, 1.225, 0.013, 0, 0.2], [0.805, 1.362, 0.83, 1.285, 0.013, 0, 0.2], [0.9, 1.4, 0.91, 1.325, 0.014, 0, 0.2], [0.965, 1.398, 0.95, 1.33, 0.016, 0, 0.2]]), { n: 40, caps: [0.3, 0.6] }), k: 0.01, soft: 0.006, bones: (x, f) => { const q = smooth(0.48, 0.62, f), a = smooth(0.66, 0.78, f), b = smooth(0.8, 0.9, f), c = smooth(0.9, 0.96, f); return { chest: 1 - q, neck1: q * (1 - a), neck2: a * (1 - b), neck3: b * (1 - c), head: c } } },
  ],
}

/** Donkey, or with mule = true its bigger half-brother: dark brown with a mealy nose, shorter ears, no cross, longer mane. */
export function donkey({ mule = false } = {}) {
  const Q = quadruped(mule ? { ...donkeySpec, ear: { ...donkeySpec.ear, length: 0.195, width: [0.019, 0.029, 0.032, 0.027, 0.016, 0.002] } } : donkeySpec), { toHead } = Q, manePart = Q.parts.find((p) => p.name === 'mane'), base = manePart.field
  // tufts along the top of the mane
  manePart.field = Object.assign((x, f, y) => { const d = base(x, f, y); return d > 0.04 ? d - 0.012 : d + 0.007 * (0.5 + 0.5 * noise(f * 95 + y * 20, 3, 1)) * smooth(0.0, 0.06, y - 1.06 - (f - 0.42) * 0.5) }, { param: base.param })
  const finish = (x, f, y, d) => {
    d = max(d, 0.0005 - y)
    return d
  }
  const grey = hex(mule ? '#463629' : '#7a746d'), dun = hex(mule ? '#58432f' : '#7d7161'), pale = hex(mule ? '#a08a6e' : '#cdc3b2'), dark = hex('#3a312b'), muzzleDark = hex('#4a433e'), skin = hex('#55493f'), hoof = hex('#48413b'), mane = hex('#40362f'), dust = hex('#b09a7c')
  const noseLine = (s) => smooth(0.33, 0.38, s)
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), n1 = fbm(x * 5, f * 5, y * 5, 3), n2 = fbm(x * 21 + 7, f * 21, y * 21, 2), n3 = noise(x * 90, f * 60, y * 90)
    let c = scale3(mix3(grey, dun, clamp(0.45 + n1 * 0.9)), 1 + n2 * 0.09 + n3 * 0.03), rough = 0.86, hair = 1, amp = 1, h = R.trunk * ribs(f, y, { a: -0.24, b: 0.28, low: 0.62, high: 1.0, step: 0.047, deep: 0.0005 })
    const leg = R.fore + R.hind, body = R.trunk + R.neck + leg, low = smooth(0.62, 0.5, y)
    if (part === 'ear') {
      const l = clamp((y - 1.33) / 0.24)
      if (label.endsWith('+')) { c = mix3(mix3(pale, scale3(skin, 1.6), 0.45), pale, smooth(0.2, 0.6, l) * 0.4); hair = 1.8; amp = 1.3 } else c = mix3(c, dark, smooth(0.6, 0.95, l) * 0.85)
      return { c: mix3(c, dark, smooth(0.86, 0.97, l) * 0.9), rough, hair: 1.2, amp: 1.2, h }
    }
    if (part === 'mane') { c = mix3(mane, grey, smooth(0.013, 0.0, y - 1.06 - (f - 0.42) * 0.5) * 0.4); return { c: mix3(c, scale3(mane, 0.6), smooth(0.02, 0.07, y - 1.1 - (f - 0.42) * 0.5)), rough, hair: 2, amp: 1.8, h } }
    if (part === 'tail') { c = mix3(c, dark, smooth(0.72, 0.6, y) * 0.92); return { c: mix3(c, dark, smooth(0.012, 0.004, x) * smooth(0.6, 0.8, y) * 0.6), rough, hair: 2.2, amp: 1.5, h } }
    // darker upper side, pale belly with a soft edge that rises in the flank, pale between and inside the legs
    c = scale3(c, mix(1.06, 0.93, smooth(0.75, 1.05, y) * R.trunk))
    const edge = 0.695 + 0.06 * smooth(-0.02, -0.25, f) + 0.09 * n1
    const belly = max(smooth(edge + 0.04, edge - 0.05, y) * smooth(0.6, 0.45, f) * smooth(-0.34, -0.2, f + (y - 0.7) * 0.5) * (1 - R.head - R.fore * 0.75), smooth(0.105, 0.05, x) * smooth(0.86, 0.74, y) * (R.trunk + leg) * smooth(0.62, 0.5, f) * 0.85) * (1 - 0.65 * R.hind * (1 - (leg > 0.05 ? Q.inner(x, f, y) : 0)))
    const inner = leg > 0.05 ? Q.inner(x, f, y) : 0
    c = mix3(c, pale, clamp(max(belly * 0.86, leg * (inner * 0.6 * smooth(0.2, 0.45, y) + 0.1))))
    // stripe along the back, cross over the shoulders
    const back = smooth(0.021, 0.009, x + noise(f * 30, 5, 2) * 0.004) * smooth(0.93, 1.0, y) * smooth(0.95, 0.8, f) * (R.trunk + R.neck)
    const cx = 0.425 - (1.12 - y) * 0.09 + noise(y * 26, 9, 4) * 0.006, cross = smooth(0.02, 0.008, abs(f - cx)) * smooth(0.74, 0.93, y) * (R.trunk + R.neck + R.fore)
    c = mix3(c, dark, max(back, mule ? 0 : cross) * (mule ? 0.4 : 0.82))
    if (mule) c = mix3(c, scale3(dark, 0.7), leg * smooth(0.5, 0.3, y) * 0.75)
    // saddle marks: rubbed hair grown back white
    const rub = smooth(0.055, 0.0, hypot(f - 0.2, (x - 0.12) * 0.8)) * smooth(1.0, 1.03, y)
    c = mix3(c, pale, smooth(0.3, 0.9, rub + n2 * 1.3) * rub * 0.22)
    if (leg > 0.3) {
      const ring = smooth(0.25, 0.75, sin(y * 105 + noise(x * 40, y * 12, 3) * 2.2)) * smooth(0.3, 0.42, y) * smooth(0.6, 0.5, y)
      c = mix3(c, dark, ring * 0.15 * (1 - inner) * leg)
      c = mix3(c, scale3(dark, 1.5), smooth(0.13, 0.07, y) * 0.5)
      if (inner > 0.5 && f > 0) { const q = smooth(0.017, 0.011, hypot(f - 0.43, y - 0.42)); c = mix3(c, scale3(skin, 0.7), q); amp *= 1 - q } // chestnut
      hair = mix(1, 0.7, leg)
      const cor = f > 0 ? 0.052 + (f - 0.44) * 0.1 : 0.052 + (f + 0.49) * 0.1
      if (y < cor + 0.004) { const q = smooth(cor + 0.004, cor - 0.004, y); c = mix3(c, scale3(mix3(hoof, hex('#77695a'), 0.5 + 0.5 * noise(f * 60, y * 9, x * 60)), 1 + 0.08 * sin(y * 700)), q); amp = 1 - q; rough = mix(rough, 0.55, q); hair = 0.3; h = -0.002 * q + 0.0002 * q * sin(y * 700) }
      c = mix3(c, dust, smooth(0.16, 0.0, y) * 0.4)
    }
    if (R.head > 0.01) {
      const [s, v] = toHead(f, y), k = R.head, m = noseLine(s + v * 0.35 + n1 * 0.03), e = hypot(s - 0.17, (v + 0.05) * 1.15), side = smooth(0.03, 0.05, x)
      c = mix3(c, pale, max(m * 0.9 * (mule ? smooth(0.46, 0.43, s) : 1), smooth(0.066, 0.034, e) * side * (mule ? 0.16 : 0.36)) * k)
      const lids = smooth(0.036, 0.026, hypot((s - 0.17) * 0.95, (v + 0.047) * 1.45)) * side
      c = mix3(c, skin, lids * 0.92 * k)
      const lip = smooth(0.452, 0.478, s - 0.25 * max(v + 0.07, 0)), nos = smooth(0.034, 0.014, hypot(s - 0.448, (v + 0.04) * 1.3)) * smooth(0.02, 0.035, x), line = 0.8 * smooth(0.004, 0.001, abs(v - mouthD(s))) * smooth(0.36, 0.385, s), bare = clamp(max(lip * 0.75, nos, line)) * k
      c = mix3(c, muzzleDark, bare)
      amp *= 1 - max(bare * 0.75, lids * 0.6); rough = mix(rough, 0.6, bare)
      c = mix3(c, hex('#8a6a4c'), smooth(0.06, 0.12, s) * smooth(0.36, 0.26, s) * smooth(-0.02, 0.01, v) * 0.35 * k)
      c = mix3(c, pale, smooth(-0.13, -0.19, v) * smooth(0.02, 0.1, s) * 0.5 * k)
      hair = mix(hair, mix(0.7, 0.35, m), k)
    }
    return { c, rough, hair, amp, h }
  }
  const flow = lay(Q)
  // crest of the neck for the mane; the line of the dock for the tail tuft
  const crest = curve([[0.43, 1.118], [0.52, 1.142], [0.61, 1.188], [0.72, 1.248], [0.83, 1.307], [0.91, 1.339], [0.955, 1.342]]), dock = curve([[-0.55, 1.0], [-0.57, 0.8], [-0.574, 0.65], [-0.575, 0.52]])
  const neckBones = (p) => { const f = p[0], q = smooth(0.48, 0.62, f), a = smooth(0.66, 0.78, f), b = smooth(0.8, 0.9, f), c = smooth(0.9, 0.96, f); return { chest: 1 - q, neck1: q * (1 - a), neck2: a * (1 - b), neck3: b * (1 - c), head: c } }
  const hair = mule ? 0x3a3029 : 0x65584c
  const extras = (g, l) => {
    if (l > 1) return
    brush(g, crest, () => [-0.42, 0.9], (t) => (mule ? 0.1 : 0.072) * smooth(0, 0.18, t) * mix(1, 0.8, t) + 0.018, { tint: hair, nu: l ? 7 : 18, tiles: 4, bones: neckBones, rowsN: 3, half: 0.012 })
    g.use(F.lock, hair, 'coat').on('head')
    g.fringe(3, 2, (t) => [...Q.fromHead(0, 0.012), (t - 0.5) * 0.06], (t, v) => { const a = Q.fromHead(0.085 * v, 0.014 + 0.016 * sin(v * 2.6)), b = Q.fromHead(0, 0.012); return [a[0] - b[0], a[1] - b[1], 0] }, { tiles: 0.5, normal: () => [0.6, 0.8, 0] })
    plumeTail(g, dock, (t) => 0.014, l ? [[0.62, 0.34, 0.034]] : [[0.5, 0.28, 0.026], [0.66, 0.26, 0.036], [0.84, 0.24, 0.04]], { tint: hair, seg: l ? 5 : 7, nv: l ? 2 : 4, tiles: 1, bones: (p) => { const q = smooth(0.8, 0.6, p[1]); return { tail2: 1 - q, tail3: q } } })
  }
  return {
    id: mule ? 'mule' : 'donkey', rig: mule ? 'mule' : 'equid', sk: mule ? grown(Q.sk, 1.2) : Q.sk, grow: mule ? 1.2 : 0, parts: Q.parts, finish, height: mule ? 1.34 : 1.12, cell: 0.0036, box: [[0.3, -0.66, -0.01], [0.3, 1.32, 1.64]], material: mule ? 'mule' : 'donkey',
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.03 && f > 0.8 ? (hypot(s - 0.17, v + 0.048) < 0.045 && x > 0.04 ? 60 : s > 0.34 ? 14 : 8) : y < 0.5 ? 3 : 1 },
    paint, flow, extras, hair: { fine: 0.1, lock: 0.055, relief: 0.13, L: 7 },
    mouthPoint: Q.fromHead(0.488, -0.07).map((v) => v * (mule ? 1.2 : 1)),
    eye: { ...eyeD.ball, kind: 0, frame: Q.fromHead, turn: headD.turn },
    roles: [mule ? 'mule' : 'donkey'], dyes: { coat: mule ? ['#ffffff', '#f4e8da', '#cfc2b8', '#eedcc8', '#b0a6a0'] : ['#ffffff', '#f2e6d8', '#e3d8cf', '#d6c8b8', '#b4a294', '#fff4e4', '#cfc8c2'] }, Q,
  }
}

// ---- riding horse of the eastern type, 1.45 m at the withers: dished face, big jowl, arched neck carried high, short back, tail set high.
const mouthH = (s) => -0.083 - 0.022 * smooth(0.545, 0.44, s)
const eyeH = eye({ s: 0.193, v: -0.05, x: 0.0765, r: 0.0265, ahead: 0.42, up: 0.12, tilt: -0.14, open: [0.96, 0.66], lid: 0.17 })
const headH = {
  at: [1.035, 1.925], turn: -57 * DEG, mouth: mouthH, jaw: [0.15],
  rows: [[-0.012, -0.014, -0.15, 0.052], [0.06, 0.012, -0.215, 0.077], [0.14, 0.024, -0.248, 0.095], [0.21, 0.02, -0.243, 0.097], [0.29, 0.006, -0.198, 0.08], [0.37, -0.004, -0.152, 0.061], [0.45, -0.006, -0.124, 0.051], [0.505, -0.004, -0.114, 0.0545], [0.548, -0.012, -0.11, 0.0525], [0.578, -0.028, -0.1, 0.041]],
  features: [
    { k: 0.045, f: egg([0.135, -0.155, 0.058], [0.1, 0.085, 0.038]) }, { k: 0.03, f: rod([0.24, -0.1, 0.078], [0.38, -0.082, 0.054], 0.012, 0.007) }, { k: 0.03, f: egg([0.195, -0.038, 0.068], [0.052, 0.033, 0.03]) },
    { k: 0.024, f: egg([0.508, -0.044, 0.042], [0.036, 0.03, 0.018]) }, { k: 0.022, f: egg([0.53, -0.106, 0.0], [0.03, 0.013, 0.026]) }, ...eyeH.features,
    { cut: true, k: 0.009, f: egg([0.528, -0.042, 0.06], [0.026, 0.0125, 0.024], 0.6) }, slit(mouthH, 0.44, 0.7, { half: 0.0024, deep: 0.013 }),
  ],
}
export const horseSpec = {
  size: 1.28, k: { hind: 0.14, fore: 0.09, neck: 0.15 },
  joints: {
    hips: [-0.4, 1.27], loin: [0.05, 1.29], chest: [0.18, 1.25], neck1: [0.6, 1.18], neck2: [0.77, 1.41], neck3: [0.9, 1.62], head: [1.0, 1.8], jaw: [1.03, 1.71], ear: [1.02, 1.925, 0.05],
    tail1: [-0.7, 1.33], tail2: [-0.82, 1.12], tail3: [-0.83, 0.82],
    scapula: [0.5, 1.32, 0.1], humerus: [0.665, 0.96, 0.145], radius: [0.505, 0.81, 0.143], 'cannon-fore': [0.517, 0.462, 0.14], 'foot-fore': [0.507, 0.153, 0.138],
    femur: [-0.5, 1.12, 0.12], tibia: [-0.31, 0.87, 0.155], 'cannon-hind': [-0.655, 0.565, 0.14], 'foot-hind': [-0.667, 0.153, 0.14],
  },
  ends: { head: [1.31, 1.47], jaw: [1.24, 1.43], ear: [1.0, 2.08, 0.09], tail3: [-0.8, 0.4], 'foot-fore': [0.58, 0, 0.138], 'foot-hind': [-0.59, 0, 0.14] },
  feet: { F: { toe: 0.606, heel: 0.503 }, H: { toe: -0.561, heel: -0.675, couple: 1 } },
  spine: { at: [-0.23, 0.07], width: [0.16, 0.18] },
  trunk: [
    [-0.742, 1.23, -0.73, 1.05, 0.09], [-0.69, 1.335, -0.67, 0.965, 0.175], [-0.56, 1.432, -0.545, 0.905, 0.235], [-0.4, 1.455, -0.385, 0.885, 0.256], [-0.2, 1.42, -0.2, 0.825, 0.266], [0.02, 1.38, 0.02, 0.76, 0.288],
    [0.2, 1.378, 0.2, 0.742, 0.282], [0.36, 1.422, 0.36, 0.755, 0.245, 0, 0.45, 1.75, 2.1], [0.5, 1.447, 0.52, 0.785, 0.202, 0, 0.42, 1.65, 2.1], [0.6, 1.35, 0.645, 0.84, 0.172, 0, 0.45], [0.665, 1.22, 0.705, 0.92, 0.12, 0, 0.5],
  ],
  neck: [[0.4, 1.42, 0.62, 0.88, 0.145], [0.54, 1.475, 0.735, 1.03, 0.132], [0.67, 1.575, 0.82, 1.2, 0.103], [0.785, 1.7, 0.895, 1.37, 0.083], [0.885, 1.82, 0.96, 1.52, 0.072], [0.965, 1.9, 1.01, 1.63, 0.066], [1.02, 1.935, 1.04, 1.68, 0.062]],
  head: headH,
  fore: [
    [0.7, 1.02, 0.45, 1.06, 0.055, 0.125], [0.67, 0.9, 0.43, 0.92, 0.075, 0.135], [0.617, 0.79, 0.433, 0.815, 0.066, 0.14], [0.585, 0.685, 0.462, 0.69, 0.053, 0.143], [0.563, 0.575, 0.48, 0.575, 0.0415, 0.142], [0.556, 0.512, 0.48, 0.512, 0.0405, 0.14], [0.561, 0.466, 0.473, 0.466, 0.045, 0.14], [0.556, 0.425, 0.476, 0.425, 0.0395, 0.14],
    [0.54, 0.37, 0.483, 0.37, 0.0285, 0.139], [0.534, 0.29, 0.481, 0.29, 0.024, 0.138], [0.535, 0.2, 0.478, 0.2, 0.025, 0.138], [0.547, 0.155, 0.464, 0.152, 0.0325, 0.138], [0.556, 0.112, 0.492, 0.1, 0.026, 0.138], [0.578, 0.077, 0.5, 0.058, 0.035, 0.138], [0.596, 0.028, 0.503, 0.02, 0.042, 0.138], [0.611, -0.02, 0.505, -0.02, 0.045, 0.138],
  ],
  hind: [
    [-0.3, 1.24, -0.62, 1.26, 0.05, 0.1], [-0.228, 1.05, -0.725, 1.12, 0.098, 0.12], [-0.235, 0.89, -0.712, 0.99, 0.098, 0.133], [-0.3, 0.78, -0.665, 0.888, 0.074, 0.142], [-0.41, 0.692, -0.655, 0.766, 0.054, 0.143], [-0.515, 0.628, -0.662, 0.682, 0.0415, 0.142], [-0.58, 0.578, -0.72, 0.628, 0.042, 0.14], [-0.603, 0.507, -0.724, 0.525, 0.0415, 0.14],
    [-0.622, 0.412, -0.703, 0.417, 0.0315, 0.14], [-0.631, 0.3, -0.7, 0.3, 0.026, 0.14], [-0.631, 0.205, -0.702, 0.205, 0.027, 0.14], [-0.62, 0.156, -0.715, 0.152, 0.0335, 0.14], [-0.612, 0.114, -0.685, 0.1, 0.0265, 0.14], [-0.594, 0.079, -0.68, 0.06, 0.035, 0.14], [-0.573, 0.028, -0.675, 0.02, 0.042, 0.14], [-0.557, -0.02, -0.673, -0.02, 0.045, 0.14],
  ],
  tail: [[-0.68, 1.365, -0.67, 1.315, 0.022], [-0.755, 1.345, -0.73, 1.3, 0.023], [-0.83, 1.235, -0.79, 1.21, 0.024], [-0.85, 1.05, -0.81, 1.05, 0.025], [-0.852, 0.85, -0.812, 0.85, 0.025], [-0.845, 0.65, -0.81, 0.65, 0.02], [-0.835, 0.5, -0.812, 0.5, 0.01]],
  ear: { at: [1.018, 1.922, 0.05], axis: [-0.02, 1, 0.2], open: [0.85, 0, 0.5], length: 0.155, width: [0.021, 0.032, 0.0345, 0.027, 0.015, 0.002], depth: 0.8, thick: 0.0052 },
  more: () => [
    { name: 'shoulder', chart: 'trunk', owns: () => false, field: loft(rows([[0.52, 1.3, 0.38, 1.26, 0.035, 0.115], [0.61, 1.18, 0.4, 1.1, 0.05, 0.135], [0.68, 1.02, 0.44, 0.97, 0.055, 0.143], [0.675, 0.91, 0.49, 0.88, 0.048, 0.143]])), k: 0.1, bones: () => ({ scapula: 0.75, chest: 0.25 }) },
    { name: 'breast', chart: 'trunk', owns: () => false, field: egg([0.68, 0.95, 0.075], [0.07, 0.095, 0.068]), k: 0.06, bones: () => ({ chest: 0.7, humerus: 0.3 }) },
    { name: 'point of hip', chart: 'trunk', owns: () => false, field: egg([-0.28, 1.31, 0.165], [0.075, 0.055, 0.04], 0.4), k: 0.17, bones: () => ({ hips: 1 }) },
  ],
}
export function horse({ grey = false } = {}) {
  const Q = quadruped(horseSpec), { toHead } = Q, finish = (x, f, y, d) => max(d, 0.0005 - y)
  const bay = hex('#4b2f21'), bay2 = hex('#644632'), black = hex('#1a1513'), white = hex('#d6d0c6'), skin = hex('#2c2623'), hoof = hex('#3b342e'), dust = hex('#a08a6c'), light = hex('#c9c6c0'), steel = hex('#77767a')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), [n1, n2, n3] = tones(x, f, y, 0.8), leg = R.fore + R.hind, [s, v] = toHead(f, y)
    let c, rough = 0.68, hair = 1, amp = 1, h = R.trunk * 0.6 * ribs(f, y, { a: -0.3, b: 0.32, low: 0.84, high: 1.3 })
    const points = max(leg * smooth(0.72, 0.48, y + n1 * 0.12), R.tail)
    if (grey) {
      // dapples: pale discs in a darker net, strongest on the barrel and the haunch
      const w = [x * 21 + n1 * 1.5, f * 21 + n2, y * 21 + n1], q = net(...w), dap = (1 - smooth(0, 0.62, q)) * smooth(0.75, 0.95, y) * (R.trunk + leg * 0.8) * clamp(0.65 + n1 * 1.4)
      c = mix3(light, steel, clamp(0.2 + n1 * 0.45 + dap * 0.42 + points * 0.5)); rough = 0.68
      c = scale3(c, 1 + n2 * 0.06 + n3 * 0.03)
      // flea bites on head and neck
      c = mix3(c, hex('#6b4a36'), smooth(0.55, 0.75, noise(x * 120, f * 120, y * 120)) * (R.head + R.neck) * 0.4)
    } else {
      c = scale3(mix3(bay, bay2, clamp(0.4 + n1 * 0.9 + 0.35 * smooth(1.0, 0.8, y) * R.trunk)), 1 + n2 * 0.09 + n3 * 0.03)
      c = scale3(c, mix(1, 0.72, smooth(1.2, 1.42, y) * (R.trunk + R.neck)))
      c = mix3(c, black, points * 0.93)
      // one white sock behind, star and stripe on the face
      if (f < 0) c = mix3(c, white, smooth(0.27, 0.23, y + n1 * 0.05) * leg)
    }
    const belly = R.trunk * smooth(0.86, 0.76, y + n1 * 0.05)
    c = mix3(c, grey ? light : hex('#8a6b4c'), belly * 0.4)
    if (part === 'ear') { if (label.endsWith('+')) { c = mix3(c, grey ? steel : hex('#5a4030'), 0.7); hair = 1.8; amp = 1.3 } return { c: mix3(c, black, smooth(2.03, 2.07, y) * 0.85), rough: 0.75, hair, amp, h } }
    if (part === 'tail') return { c: grey ? mix3(steel, light, 0.5) : black, rough, hair: 2, amp: 1.3, h }
    if (R.head > 0.01) {
      const k = R.head, muzzle = smooth(0.42, 0.52, s + v * 0.3 + n1 * 0.03), side = smooth(0.035, 0.055, x)
      if (!grey) c = mix3(c, white, k * max(smooth(0.03, 0.022, hypot((s - 0.17) * 0.8, x) + n2 * 0.006), smooth(0.011, 0.006, x + n2 * 0.004 + 0.01 * smooth(0.36, 0.42, s)) * smooth(0.15, 0.2, s) * smooth(0.45, 0.42, s)) * smooth(-0.05, -0.02, v))
      c = mix3(c, grey ? hex('#3b3839') : black, muzzle * 0.85 * k)
      const lids = smooth(0.042, 0.03, hypot((s - 0.195) * 0.95, (v + 0.051) * 1.4)) * side, nos = smooth(0.042, 0.018, hypot(s - 0.525, (v + 0.042) * 1.3)) * smooth(0.025, 0.045, x), line = 0.8 * smooth(0.0045, 0.0012, abs(v - mouthH(s))) * smooth(0.445, 0.47, s), bare = clamp(max(nos, line, smooth(0.54, 0.565, s) * 0.7)) * k
      c = mix3(c, skin, max(bare, lids * 0.9 * k)); amp *= 1 - max(bare * 0.8, lids * 0.6); rough = mix(rough, 0.55, bare); hair = mix(hair, 0.45, k)
    }
    let q = { c, rough, hair: mix(hair, 0.7, leg), amp, h }
    q = hoofed(q, x, f, y, f > 0 ? 0.068 + (f - 0.54) * 0.14 : 0.068 + (f + 0.63) * 0.14, hoof, hex('#6a5c4e'))
    q.c = mix3(q.c, dust, smooth(0.2, 0, y) * 0.35)
    return q
  }
  const crest = curve([[0.52, 1.47], [0.6, 1.515], [0.7, 1.605], [0.8, 1.72], [0.89, 1.828], [0.96, 1.9], [1.01, 1.935]]), dock = curve([[-0.71, 1.335], [-0.78, 1.29], [-0.815, 1.2], [-0.83, 1.05], [-0.832, 0.85], [-0.83, 0.6]])
  const nb = (p) => { const y = p[1] + (p[0] - 0.8) * 0.3, q = smooth(1.2, 1.45, y), a = smooth(1.42, 1.6, y), b = smooth(1.6, 1.78, y), c = smooth(1.8, 1.92, y); return { chest: 1 - q, neck1: q * (1 - a), neck2: a * (1 - b), neck3: b * (1 - c), head: c } }
  const maneTint = grey ? 0x8d8a88 : 0x35302e, tb = (p) => { const y = p[1], a = smooth(1.28, 1.16, y), b = smooth(1.0, 0.8, y); return { hips: smooth(1.3, 1.36, y), tail1: (1 - a) * smooth(1.36, 1.3, y), tail2: a * (1 - b), tail3: b } }
  const extras = (g, l, { field }) => {
    if (l > 1) return
    // mane: three layers falling to the right, lying on the neck
    for (const [side, k, L0] of l ? [[1, 0, 0.3], [-1, 1, 0.15]] : [[1, 0, 0.3], [1, 1, 0.26], [-1, 0, 0.17], [-1, 1, 0.13]]) {
      g.use(F.lock, maneTint, 'coat').on(nb)
      const len = (t) => L0 * smooth(-0.12, 0.25, t) * mix(1, 0.75, t) * (1 + 0.16 * noise(t * 9, k * 4.7, 2))
      g.fringe(l ? 7 : 13, l ? 3 : 5, (t) => { const p = crest(t); return [p[0], p[1] - 0.002, side * (-0.012 + 0.003 * k)] }, (t, v) => {
        const p = crest(t), L = len(t), y = p[1] + 0.022 * sin(min(1, v * 4) * PI) - L * max(0, v - 0.08) * 1.05, f = p[0] - 0.05 * v + 0.012 * sin(t * 31 + k * 2) * v, x = v < 0.06 ? 0 : beside(field, f, y, 0.006, 0.3) + 0.008 + 0.0045 * k + 0.012 * v * v
        return [f - p[0], y - p[1], side * (x + 0.012 - 0.003 * k)]
      }, { tiles: l ? 2.4 : 3.1, shift: k * 0.31, normal: (p, t, v) => { const q = [0.12 * sin(t * 40 + k), mix(0.75, 0.2, v), 0.9 * side]; const m = hypot(...q); return q.map((z) => z / m) } })
    }
    g.use(F.lock, maneTint, 'coat').on('head')
    g.fringe(l ? 3 : 6, 3, (t) => [...Q.fromHead(0.0, 0.014), (t - 0.5) * 0.075], (t, v) => { const a = Q.fromHead(0.17 * v, 0.02 + 0.02 * sin(v * 2.6)), b = Q.fromHead(0, 0.02); return [a[0] - b[0], a[1] - b[1], (t - 0.5) * 0.03 * v] }, { tiles: 0.7, normal: () => [0.85, 0.5, 0.1] })
    plumeTail(g, dock, (t) => 0.02, l ? [[0.12, 0.95, 0.075]] : [[0.04, 0.62, 0.052], [0.22, 0.72, 0.075], [0.42, 0.66, 0.085], [0.65, 0.5, 0.075]], { tint: maneTint, seg: l ? 6 : 9, nv: l ? 4 : 6, tiles: 2, bones: tb })
  }
  return {
    id: grey ? 'horse-grey' : 'horse', rig: 'horse', sk: Q.sk, parts: Q.parts, finish, height: 1.45, cell: 0.0045, box: [[0.34, -0.93, -0.01], [0.34, 1.43, 2.14]], material: grey ? 'horse-grey' : 'horse', soft: 0.024, spread: 0.014,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.03 && f > 0.95 ? (hypot(s - 0.193, v + 0.05) < 0.055 && x > 0.05 ? 50 : s > 0.42 ? 13 : 7) : y < 0.62 ? 3 : 1 },
    paint, flow: lay(Q, { haunch: -0.15, shoulder: 0.4, size: 1.3 }), extras, hair: { fine: 0.075, lock: 0.04, relief: 0.1, L: 6 }, mouthPoint: Q.fromHead(0.578, -0.075), eye: { ...eyeH.ball, kind: 0, frame: Q.fromHead, turn: headH.turn },
    roles: ['horse'], dyes: { coat: grey ? ['#ffffff', '#e8e4de', '#d5cfc8'] : ['#ffffff', '#dccabc', '#b4a298', '#f2dfca', '#988c86'] }, Q,
  }
}
/** Net between cells in space, 0 on the net. */
const CELL = {}
const net = (x, y, z) => { cells(x, y, z, CELL); return CELL.d2 - CELL.d1 }
