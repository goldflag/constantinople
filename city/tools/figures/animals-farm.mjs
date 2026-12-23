// Draught ox, goat, fat-tailed sheep, pig and dromedary. Tables as in animals-equid.mjs: sections read off side views, [front/top f, y, back/bottom f, y, half width …].
import { PI, DEG, abs, min, max, sin, cos, hypot, clamp, mix, smooth, smin, smax, egg, rod, noise, fbm, loft, gradient } from './animals-core.mjs'
import { quadruped, rows, eye, slit } from './animals-quad.mjs'
import { hex, mix3, scale3 } from './animals-paint.mjs'
import { lay, curve, beside, brush, plumeTail, horn, skirt, hoofed, ribs, tones } from './animals-hair.mjs'
import { F } from '../../kit/figures/materials.js'

const DUST = hex('#a08a6c')
/** Cleft between the two toes. x0: middle of the foot, toe: f of its tip, deep: how far back the cleft goes, top: up to which height. */
const cloven = (d, x, f, y, x0, toe, deep, top, w, k) => (y > top || f < toe - deep - 0.02 ? d : smax(d, -max(abs(x - x0) - w * (0.5 + 0.8 * clamp((f - toe + deep) / deep)), toe - deep - f, y - top + 0.004), k))
const legRow = (x) => (r) => (r.length < 6 ? [...r, x] : r)
/** Extra shapes of the shoulder and rump that every hoofed animal has. */
const muscles = ({ shoulder, breast, hip, k }) => () => [
  { name: 'shoulder', chart: 'trunk', owns: () => false, field: loft(rows(shoulder)), k: k * 0.9, bones: () => ({ scapula: 0.75, chest: 0.25 }) },
  { name: 'breast', chart: 'trunk', owns: () => false, field: egg(...breast), k: k * 0.6, bones: () => ({ chest: 0.7, humerus: 0.3 }) },
  ...(hip ? [{ name: 'point of hip', chart: 'trunk', owns: () => false, field: egg(...hip, 0.4), k: k * 1.5, bones: () => ({ hips: 1 }) }] : []),
]
const headArea = (s, v, S, V, a, b, f = 1) => smooth(b, a, hypot(s - S, (v - V) * f))

// ---- draught ox, 1.28 m: a small grey ox of the steppe and Anatolian kind, dark round the shoulder, black muzzle with a pale ring ----------------
const mouthO = (s) => -0.1 - 0.018 * smooth(0.45, 0.34, s)
const eyeO = eye({ s: 0.185, v: -0.052, x: 0.0865, r: 0.0265, ahead: 0.36, up: 0.1, tilt: -0.1, open: [0.98, 0.62], lid: 0.18 })
const oxSpec = {
  size: 1.2, k: { hind: 0.13, fore: 0.095, neck: 0.15 },
  joints: {
    hips: [-0.42, 1.13], loin: [-0.12, 1.15], chest: [0.2, 1.1], neck1: [0.58, 1.03], neck2: [0.74, 1.07], neck3: [0.88, 1.11], head: [0.985, 1.165], jaw: [1.02, 1.08], ear: [0.99, 1.2, 0.09],
    tail1: [-0.72, 1.25], tail2: [-0.8, 1.02], tail3: [-0.808, 0.72],
    scapula: [0.46, 1.12, 0.11], humerus: [0.625, 0.82, 0.155], radius: [0.495, 0.69, 0.16], 'cannon-fore': [0.51, 0.395, 0.15], 'foot-fore': [0.5, 0.128, 0.15],
    femur: [-0.5, 0.99, 0.13], tibia: [-0.32, 0.75, 0.17], 'cannon-hind': [-0.635, 0.485, 0.155], 'foot-hind': [-0.648, 0.128, 0.155],
  },
  ends: { head: [1.29, 0.86], jaw: [1.22, 0.84], ear: [0.93, 1.19, 0.28], tail3: [-0.8, 0.4], 'foot-fore': [0.58, 0, 0.15], 'foot-hind': [-0.565, 0, 0.155] },
  feet: { F: { toe: 0.595, heel: 0.493 }, H: { toe: -0.55, heel: -0.655, couple: 1 } },
  spine: { at: [-0.25, 0.07], width: [0.16, 0.18] },
  trunk: [
    [-0.765, 1.19, -0.745, 1.0, 0.1], [-0.705, 1.27, -0.68, 0.88, 0.19], [-0.55, 1.3, -0.53, 0.76, 0.245], [-0.38, 1.288, -0.37, 0.69, 0.262, 0, 0.52, 2.2, 2], [-0.15, 1.272, -0.15, 0.595, 0.3, 0, 0.5, 2.1, 2], [0.08, 1.262, 0.08, 0.53, 0.322], [0.28, 1.275, 0.28, 0.52, 0.3],
    [0.44, 1.3, 0.46, 0.54, 0.25, 0, 0.45, 1.75, 2.1], [0.58, 1.255, 0.62, 0.575, 0.21], [0.68, 1.15, 0.715, 0.64, 0.165], [0.74, 1.03, 0.77, 0.73, 0.1],
  ],
  neck: [[0.46, 1.29, 0.65, 0.72, 0.17], [0.61, 1.285, 0.77, 0.77, 0.145], [0.76, 1.283, 0.87, 0.85, 0.12], [0.88, 1.275, 0.955, 0.925, 0.1], [0.985, 1.265, 1.02, 0.985, 0.09]],
  head: {
    at: [1.02, 1.262], turn: -50 * DEG, mouth: mouthO, jaw: [0.15],
    rows: [[-0.015, -0.015, -0.15, 0.07], [0.04, 0.008, -0.195, 0.093, 0.55, 2.5], [0.11, 0.013, -0.22, 0.1, 0.55, 2.6], [0.18, 0.008, -0.213, 0.095, 0.55, 2.5], [0.26, 0, -0.18, 0.078], [0.34, -0.006, -0.152, 0.066], [0.41, -0.01, -0.136, 0.064], [0.452, -0.018, -0.13, 0.068], [0.487, -0.034, -0.12, 0.059]],
    features: [
      { k: 0.045, f: egg([0.12, -0.14, 0.062], [0.09, 0.07, 0.034]) }, { k: 0.03, f: egg([0.18, -0.038, 0.076], [0.05, 0.032, 0.028]) }, { k: 0.03, f: egg([-0.004, 0.002, 0.045], [0.032, 0.026, 0.06]) },
      { k: 0.022, f: egg([0.455, -0.06, 0.048], [0.035, 0.033, 0.021]) }, { k: 0.022, f: egg([0.445, -0.13, 0], [0.036, 0.016, 0.036]) }, ...eyeO.features,
      { cut: true, k: 0.008, f: egg([0.468, -0.053, 0.056], [0.022, 0.0095, 0.02], 0.5) }, slit(mouthO, 0.35, 0.6, { half: 0.0024, deep: 0.013 }),
    ],
  },
  fore: [
    [0.67, 0.9, 0.42, 0.94, 0.07, 0.135], [0.64, 0.79, 0.405, 0.82, 0.085, 0.147], [0.6, 0.69, 0.42, 0.715, 0.07, 0.154], [0.575, 0.6, 0.45, 0.61, 0.056, 0.156], [0.56, 0.5, 0.465, 0.5, 0.046, 0.153], [0.561, 0.44, 0.46, 0.44, 0.048, 0.15], [0.566, 0.396, 0.456, 0.396, 0.051, 0.15], [0.558, 0.355, 0.46, 0.355, 0.044, 0.15],
    [0.544, 0.305, 0.468, 0.305, 0.034], [0.54, 0.22, 0.465, 0.22, 0.031], [0.544, 0.16, 0.46, 0.16, 0.035], [0.553, 0.125, 0.45, 0.122, 0.042], [0.559, 0.09, 0.473, 0.08, 0.038], [0.576, 0.062, 0.481, 0.05, 0.045], [0.592, 0.025, 0.488, 0.018, 0.051], [0.602, -0.02, 0.491, -0.02, 0.053],
  ].map(legRow(0.15)),
  hind: [
    [-0.3, 1.09, -0.66, 1.11, 0.06, 0.11], [-0.25, 0.92, -0.725, 0.99, 0.11, 0.135], [-0.255, 0.78, -0.695, 0.87, 0.105, 0.15], [-0.325, 0.675, -0.645, 0.775, 0.078, 0.16], [-0.42, 0.595, -0.64, 0.665, 0.057, 0.161], [-0.52, 0.54, -0.668, 0.597, 0.047, 0.158], [-0.57, 0.495, -0.705, 0.54, 0.047, 0.155], [-0.592, 0.435, -0.71, 0.45, 0.046, 0.155],
    [-0.604, 0.355, -0.695, 0.355, 0.038], [-0.61, 0.25, -0.69, 0.25, 0.034], [-0.608, 0.165, -0.692, 0.165, 0.037], [-0.597, 0.125, -0.699, 0.122, 0.043], [-0.59, 0.09, -0.673, 0.08, 0.039], [-0.572, 0.062, -0.668, 0.05, 0.046], [-0.555, 0.025, -0.66, 0.018, 0.051], [-0.545, -0.02, -0.657, -0.02, 0.053],
  ].map(legRow(0.155)),
  tail: [[-0.68, 1.275, -0.665, 1.225, 0.026], [-0.76, 1.24, -0.735, 1.21, 0.025], [-0.813, 1.13, -0.778, 1.12, 0.021], [-0.822, 0.95, -0.79, 0.95, 0.016], [-0.822, 0.75, -0.797, 0.75, 0.013], [-0.82, 0.58, -0.8, 0.58, 0.012]],
  ear: { at: [0.985, 1.21, 0.092], axis: [-0.22, -0.12, 1], open: [0.75, -0.45, 0.2], length: 0.185, width: [0.02, 0.041, 0.05, 0.043, 0.025, 0.003], depth: 0.55, thick: 0.006 },
}
oxSpec.more = (c) => [
  ...muscles({ k: 0.11, shoulder: [[0.48, 1.13, 0.34, 1.09, 0.035, 0.12], [0.58, 1.02, 0.36, 0.95, 0.05, 0.145], [0.645, 0.88, 0.4, 0.83, 0.055, 0.15], [0.64, 0.79, 0.45, 0.76, 0.05, 0.15]], breast: [[0.67, 0.76, 0.06], [0.08, 0.1, 0.07]], hip: [[-0.3, 1.2, 0.185], [0.06, 0.05, 0.05]] })(c),
  // the fold of skin under throat and breast
  { name: 'dewlap', chart: 'neck', owns: () => false, field: loft(rows([[0.62, 0.7, 0.63, 0.56, 0.02], [0.72, 0.76, 0.73, 0.575, 0.017], [0.82, 0.85, 0.835, 0.66, 0.014], [0.91, 0.93, 0.93, 0.78, 0.012], [0.985, 0.99, 1.0, 0.9, 0.011]])), k: 0.035, bones: (x, f) => { const a = smooth(0.62, 0.74, f), b = smooth(0.8, 0.95, f); return { chest: 1 - a, neck1: a * (1 - b), neck2: b } } },
]
export function ox() {
  const Q = quadruped(oxSpec), { toHead } = Q
  const finish = (x, f, y, d) => { d = f > 0 ? cloven(d, x, f, y, 0.15, 0.6, 0.075, 0.075, 0.0035, 0.008) : cloven(d, x, f, y, 0.155, -0.547, 0.075, 0.075, 0.0035, 0.008); return max(d, 0.0005 - y) }
  const base = hex('#978a77'), pale = hex('#b8ac98'), shade = hex('#4d443c'), black = hex('#2a2522'), skin = hex('#332c2a'), hoof = hex('#37312c')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), [n1, n2, n3] = tones(x, f, y, 0.7), leg = R.fore + R.hind, [s, v] = toHead(f, y)
    let c = mix3(base, pale, clamp(0.35 + n1 * 0.7)), rough = 0.78, hair = 1, amp = 1
    const front = smooth(0.15, 0.62, f) * (R.trunk + R.neck + R.fore * 0.8) * smooth(0.45, 0.75, y) + R.hind * smooth(0.9, 0.7, y) * smooth(0.5, 0.62, y) * 0.5
    c = mix3(c, shade, clamp(front * (0.62 + n1 * 0.6) + 0.45 * R.neck * smooth(1.1, 1.24, y)))
    c = mix3(c, pale, R.trunk * smooth(0.72, 0.55, y + n1 * 0.08) * 0.6 + leg * Q.inner(x, f, y) * 0.5)
    c = mix3(c, shade, leg * smooth(0.42, 0.3, y) * 0.45 * smooth(-0.1, 0.35, n1 + 0.2))
    c = scale3(c, 1 + n2 * 0.09 + n3 * 0.04)
    if (part === 'ear') { const inside = label.endsWith('+'); c = inside ? mix3(pale, hex('#a4806c'), 0.35) : c; const l = clamp((x - 0.09) / 0.19); return { c: mix3(c, black, smooth(0.6, 0.95, l) * 0.7), rough: 0.8, hair: inside ? 2 : 1.2, amp: 1.3 } }
    c = mix3(c, black, R.tail * smooth(0.85, 0.65, y) * 0.85)
    if (R.head > 0.01) {
      const k = R.head, side = smooth(0.035, 0.055, x)
      c = mix3(c, shade, k * (0.45 * smooth(0.12, 0.3, s) * (1 - smooth(0.34, 0.37, s)) + 0.5 * headArea(s, v, 0.19, -0.05, 0.035, 0.075) * side))
      const ring = smooth(0.375, 0.4, s - v * 0.12), dark = smooth(0.415, 0.432, s - v * 0.1 + n2 * 0.01) * smooth(-0.128, -0.116, v)
      c = mix3(c, scale3(pale, 1.12), ring * 0.9 * k); c = mix3(c, skin, dark * k); amp *= 1 - dark * k; rough = mix(rough, 0.3, dark * k)
      const lids = headArea(s, v, 0.186, -0.053, 0.029, 0.04, 1.35) * side, line = 0.8 * smooth(0.005, 0.0014, abs(v - mouthO(s))) * smooth(0.35, 0.38, s)
      c = mix3(c, skin, max(lids * 0.9, line) * k); amp *= 1 - 0.7 * lids * k
      hair = mix(hair, 0.55, k)
    }
    let h = R.trunk * ribs(f, y, { a: -0.3, b: 0.36, low: 0.66, high: 1.16 })
    if (R.neck > 0.4 && y < 1.1) h = 0.0022 * sin((f * 0.85 - y * 0.5) * 95 + n1 * 3) * smooth(1.08, 0.85, y) * R.neck // folds of the throat
    const q = hoofed({ c, rough, hair: mix(hair, 0.75, leg), amp, h }, x, f, y, f > 0 ? 0.06 + (f - 0.54) * 0.12 : 0.06 + (f + 0.61) * 0.12, hoof, hex('#6e6252'))
    q.c = mix3(q.c, DUST, smooth(0.25, 0, y) * 0.45)
    return q
  }
  const at = Q.fromHead, dock = curve([[-0.8, 0.98], [-0.81, 0.8], [-0.81, 0.62], [-0.81, 0.5]])
  const extras = (g, l) => {
    if (l > 2) return
    const p = (s, v, x) => [...at(s, v), x]
    horn(g, [p(0.02, -0.01, 0.06), p(0.0, 0.012, 0.13), p(0.02, 0.06, 0.2), p(0.055, 0.14, 0.245), p(0.05, 0.22, 0.24), p(0.015, 0.29, 0.215)], 0.031, { seg: [10, 7, 4][l], n: [16, 8, 4][l], tint: [205, 192, 165], tip: [48, 40, 36], rings: 0.012 })
    if (l > 1) return
    plumeTail(g, dock, () => 0.013, l ? [[0.68, 0.32, 0.04]] : [[0.5, 0.26, 0.028], [0.72, 0.3, 0.042], [0.92, 0.24, 0.045]], { tint: 0x3c3430, seg: l ? 5 : 7, nv: l ? 2 : 4, tiles: 1.2, bones: (q) => { const a = smooth(0.85, 0.6, q[1]); return { tail2: 1 - a, tail3: a } } })
    // curls on the poll, tuft of the sheath
    g.use(F.lock, 0xb9aa92, 'coat').on('head')
    for (const o of l ? [0] : [-0.03, 0, 0.03]) g.fringe(4, 2, (t) => [...at(0.005 + abs(o) * 0.2, 0.026), (t - 0.5) * 0.12], (t, w) => { const [a, b] = [at(0.09 * w + 0.01, 0.022 + 0.014 * sin(w * 3))[0] - at(0, 0)[0], at(0.09 * w + 0.01, 0.022 + 0.014 * sin(w * 3))[1] - at(0, 0)[1]]; return [a - (at(0.005, 0.026)[0] - at(0, 0)[0]), b - (at(0.005, 0.026)[1] - at(0, 0)[1]), o * w] }, { tiles: 0.6, normal: () => [0.8, 0.6, 0] })
    if (!l) skirt(g.use(F.lock, 0xa89a84, 'coat').on({ loin: 1 }) && g, (t) => [-0.14 + (t - 0.5) * 0.05, 0.585, 0], () => 0.09, { tint: 0xa89a84, nu: 2, tiles: 0.25, bones: { loin: 1 } })
  }
  return {
    id: 'ox', rig: 'ox', sk: Q.sk, parts: Q.parts, finish, height: 1.28, cell: 0.0045, box: [[0.36, -0.88, -0.01], [0.36, 1.38, 1.36]], material: 'ox', soft: 0.024, spread: 0.014,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.03 && f > 0.95 ? (hypot(s - 0.186, v + 0.05) < 0.055 && x > 0.05 ? 45 : s > 0.38 ? 11 : 6) : y < 0.5 ? 3 : 1 },
    paint, flow: lay(Q, { haunch: -0.2, shoulder: 0.4, size: 1.3 }), extras, hair: { fine: 0.095, lock: 0.055, relief: 0.12, L: 7 }, mouthPoint: at(0.487, -0.1), eye: { ...eyeO.ball, kind: 1, frame: at, turn: oxSpec.head.turn },
    roles: ['ox'], dyes: { coat: ['#ffffff', '#f6ecdc', '#ffffff', '#ddd6cc', '#d8c2a8', '#a58a70'] }, more: { scale: [0.98, 1.02] }, Q,
  }
}

// ---- goat, 0.68 m, long hair, sabre horns; and the fat-tailed sheep on a similar frame -----------------------------------------------------------------
const mouthG = (s) => -0.047 - 0.008 * smooth(0.21, 0.15, s)
const eyeG = eye({ s: 0.083, v: -0.0215, x: 0.0415, r: 0.0128, ahead: 0.32, up: 0.08, tilt: -0.05, open: [1, 0.66], lid: 0.17 })
const small = { // legs shared by goat and sheep
  fore: [
    [0.35, 0.5, 0.205, 0.52, 0.034, 0.066], [0.335, 0.44, 0.2, 0.455, 0.04, 0.072], [0.305, 0.38, 0.205, 0.39, 0.034, 0.077], [0.29, 0.32, 0.225, 0.325, 0.0265, 0.078], [0.282, 0.26, 0.232, 0.26, 0.021, 0.077], [0.281, 0.235, 0.229, 0.235, 0.0215, 0.076], [0.284, 0.213, 0.226, 0.213, 0.023], [0.28, 0.19, 0.23, 0.19, 0.02],
    [0.273, 0.16, 0.234, 0.16, 0.0158], [0.27, 0.115, 0.233, 0.115, 0.0143], [0.272, 0.085, 0.23, 0.085, 0.0155], [0.277, 0.068, 0.225, 0.067, 0.019], [0.28, 0.05, 0.238, 0.044, 0.0165], [0.29, 0.034, 0.242, 0.027, 0.02], [0.299, 0.013, 0.246, 0.009, 0.0225], [0.304, -0.015, 0.247, -0.015, 0.0235],
  ].map(legRow(0.075)),
  hind: [
    [-0.125, 0.58, -0.325, 0.59, 0.03, 0.055], [-0.105, 0.49, -0.355, 0.53, 0.052, 0.066], [-0.11, 0.42, -0.345, 0.47, 0.052, 0.074], [-0.145, 0.365, -0.32, 0.42, 0.038, 0.078], [-0.2, 0.325, -0.315, 0.36, 0.0275, 0.078], [-0.26, 0.296, -0.33, 0.322, 0.021, 0.076], [-0.292, 0.272, -0.36, 0.297, 0.021], [-0.303, 0.24, -0.363, 0.245, 0.0205],
    [-0.312, 0.195, -0.353, 0.197, 0.0168], [-0.316, 0.135, -0.352, 0.135, 0.0145], [-0.316, 0.09, -0.353, 0.09, 0.0155], [-0.31, 0.07, -0.358, 0.067, 0.019], [-0.306, 0.051, -0.344, 0.045, 0.0165], [-0.297, 0.034, -0.341, 0.027, 0.02], [-0.287, 0.013, -0.338, 0.009, 0.0225], [-0.279, -0.015, -0.336, -0.015, 0.0235],
  ].map(legRow(0.075)),
  feet: { F: { toe: 0.301, heel: 0.247 }, H: { toe: -0.282, heel: -0.336, couple: 1 } },
}
const goatSpec = {
  size: 0.58, k: { hind: 0.06, fore: 0.045, neck: 0.07 }, ...small,
  joints: {
    hips: [-0.21, 0.6], loin: [-0.08, 0.61], chest: [0.08, 0.58], neck1: [0.29, 0.58], neck2: [0.365, 0.67], neck3: [0.425, 0.76], head: [0.475, 0.835], jaw: [0.495, 0.79], ear: [0.465, 0.865, 0.038],
    tail1: [-0.345, 0.635], tail2: [-0.39, 0.655], tail3: [-0.42, 0.69], scapula: [0.22, 0.61, 0.05], humerus: [0.32, 0.465, 0.075], radius: [0.25, 0.38, 0.078], 'cannon-fore': [0.255, 0.213, 0.075], 'foot-fore': [0.25, 0.07, 0.075],
    femur: [-0.25, 0.54, 0.06], tibia: [-0.155, 0.41, 0.08], 'cannon-hind': [-0.325, 0.265, 0.075], 'foot-hind': [-0.333, 0.07, 0.075],
  },
  ends: { head: [0.62, 0.7], jaw: [0.59, 0.69], ear: [0.42, 0.83, 0.15], tail3: [-0.435, 0.74], 'foot-fore': [0.295, 0, 0.075], 'foot-hind': [-0.29, 0, 0.075] },
  spine: { at: [-0.12, 0.03], width: [0.08, 0.09] },
  trunk: [
    [-0.365, 0.6, -0.355, 0.5, 0.045], [-0.33, 0.662, -0.32, 0.455, 0.08], [-0.24, 0.688, -0.235, 0.41, 0.105, 0, 0.5, 1.9, 2], [-0.1, 0.672, -0.1, 0.365, 0.125, 0, 0.45, 1.8, 2], [0.05, 0.662, 0.05, 0.335, 0.137, 0, 0.45, 1.8, 2], [0.16, 0.67, 0.16, 0.335, 0.124, 0, 0.45, 1.75, 2.1], [0.25, 0.682, 0.26, 0.355, 0.1, 0, 0.45, 1.75, 2], [0.32, 0.64, 0.335, 0.39, 0.08], [0.355, 0.58, 0.37, 0.45, 0.05],
  ],
  neck: [[0.24, 0.682, 0.345, 0.47, 0.068], [0.305, 0.725, 0.4, 0.56, 0.055], [0.365, 0.79, 0.445, 0.65, 0.046], [0.42, 0.853, 0.485, 0.73, 0.042], [0.458, 0.885, 0.502, 0.765, 0.041]],
  head: {
    at: [0.475, 0.89], turn: -42 * DEG, mouth: mouthG, jaw: [0.06],
    rows: [[-0.01, -0.01, -0.075, 0.03], [0.02, 0.004, -0.1, 0.043], [0.055, 0.009, -0.109, 0.047], [0.09, 0.005, -0.104, 0.0445], [0.13, -0.003, -0.087, 0.035], [0.17, -0.007, -0.072, 0.0285], [0.205, -0.011, -0.063, 0.0272], [0.228, -0.02, -0.057, 0.0225]],
    features: [{ k: 0.02, f: egg([0.055, -0.07, 0.029], [0.04, 0.034, 0.015]) }, { k: 0.014, f: egg([0.08, -0.015, 0.036], [0.023, 0.015, 0.013]) }, { k: 0.01, f: egg([0.21, -0.024, 0.018], [0.015, 0.012, 0.009]) }, ...eyeG.features, { cut: true, k: 0.0035, f: egg([0.2165, -0.022, 0.023], [0.0105, 0.0032, 0.009], 0.55) }, slit(mouthG, 0.165, 0.3, { half: 0.0012, deep: 0.006, k: 0.0025 })],
  },
  tail: [[-0.3225, 0.653, -0.3375, 0.622, 0.017], [-0.353, 0.672, -0.379, 0.642, 0.019], [-0.377, 0.697, -0.407, 0.679, 0.017], [-0.398, 0.732, -0.418, 0.724, 0.01]],
  ear: { at: [0.466, 0.862, 0.037], axis: [-0.32, -0.22, 1], open: [0.8, -0.35, 0.25], length: 0.125, width: [0.012, 0.0215, 0.0255, 0.022, 0.0125, 0.0015], depth: 0.6, thick: 0.0036 },
  more: muscles({ k: 0.05, shoulder: [[0.24, 0.6, 0.165, 0.58, 0.018, 0.058], [0.29, 0.54, 0.18, 0.51, 0.025, 0.068], [0.325, 0.47, 0.2, 0.45, 0.027, 0.072], [0.32, 0.42, 0.225, 0.41, 0.024, 0.074]], breast: [[0.325, 0.45, 0.03], [0.035, 0.045, 0.032]], hip: [[-0.15, 0.63, 0.075], [0.03, 0.025, 0.02]] }),
}
export function goat() {
  const Q = quadruped(goatSpec), { toHead } = Q
  const finish = (x, f, y, d) => { d = f > 0 ? cloven(d, x, f, y, 0.075, 0.303, 0.042, 0.042, 0.0018, 0.004) : cloven(d, x, f, y, 0.075, -0.28, 0.042, 0.042, 0.0018, 0.004); return max(d, 0.0003 - y) }
  const fawn = hex('#9c8263'), pale = hex('#bcab8e'), dark = hex('#2e2620'), skin = hex('#4b3f39'), hoof = hex('#39322c')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), [n1, n2, n3] = tones(x, f, y, 1.6), leg = R.fore + R.hind, [s, v] = toHead(f, y)
    let c = mix3(fawn, pale, clamp(0.3 + n1 * 0.8)), rough = 0.72, hair = 2.2, amp = 1.35
    c = mix3(c, dark, smooth(0.016, 0.006, x + n1 * 0.006) * (R.trunk + R.neck) * smooth(0.6, 0.66, y) * 0.85) // stripe along the back
    c = mix3(c, dark, smooth(0.03, 0.012, abs(f - 0.245 + (y - 0.55) * 0.15) + n1 * 0.01) * (R.trunk + R.fore) * smooth(0.48, 0.56, y) * 0.5) // and down the shoulder
    c = mix3(c, pale, R.trunk * smooth(0.43, 0.37, y + n1 * 0.05) * 0.8)
    c = mix3(c, dark, leg * smooth(0.3, 0.2, y + n1 * 0.03) * (1 - 0.75 * Q.inner(x, f, y)) * 0.8)
    c = scale3(c, 1 + n2 * 0.12 + n3 * 0.05)
    if (part === 'ear') { const i = label.endsWith('+'); return { c: i ? mix3(pale, hex('#a3806c'), 0.45) : mix3(c, dark, 0.35), rough: 0.8, hair: 1, amp: 1 } }
    if (R.head > 0.01) {
      const k = R.head, side = smooth(0.016, 0.026, x)
      const stripe = smooth(0.012, 0.005, abs(v + 0.018 + (s - 0.08) * 0.14)) * smooth(0.075, 0.095, s) * smooth(0.215, 0.19, s) * side, front = smooth(0.02, 0.012, x) * smooth(-0.02, -0.005, v) * smooth(0.02, 0.06, s)
      c = mix3(c, pale, k * 0.35 * smooth(-0.01, -0.03, v)); c = mix3(c, dark, k * clamp(front * 0.75 + smooth(0.0, 0.02, s) * smooth(-0.075, -0.1, v) * 0.6)); c = mix3(c, scale3(dark, 1.4), stripe * 0.75 * k)
      const nose = smooth(0.213, 0.224, s + 0.3 * abs(v + 0.032)), lids = headArea(s, v, 0.0835, -0.022, 0.0145, 0.0195, 1.35) * side, line = 0.8 * smooth(0.0026, 0.0008, abs(v - mouthG(s))) * smooth(0.165, 0.18, s)
      const bare = max(nose * 0.75, lids * 0.9, line) * k; c = mix3(c, skin, bare); amp *= 1 - bare * 0.7; rough = mix(rough, 0.5, nose * k); hair = mix(hair, 0.7, k)
    }
    const q = hoofed({ c, rough, hair: mix(hair, 0.8, leg * smooth(0.35, 0.25, y)), amp, h: 0 }, x, f, y, f > 0 ? 0.034 + (f - 0.27) * 0.12 : 0.034 + (f + 0.31) * 0.12, hoof, hex('#7a6c5a'))
    q.c = mix3(q.c, DUST, smooth(0.16, 0, y) * 0.35)
    return q
  }
  const at = Q.fromHead
  const extras = (g, l, { field }) => {
    if (l > 2) return
    const p = (s, v, x) => [...at(s, v), x]
    horn(g, [p(0.034, 0.0, 0.018), p(0.008, 0.03, 0.024), p(-0.045, 0.05, 0.038), p(-0.11, 0.035, 0.056), p(-0.165, -0.015, 0.074), p(-0.19, -0.075, 0.084)], 0.019, { seg: [9, 6, 4][l], n: [18, 8, 4][l], tint: [128, 112, 96], tip: [44, 38, 34], flat: 0.7, rings: 0.05 })
    if (l > 1) return
    // beard
    g.use(F.lock, 0xb59c7c, 'coat').on({ head: 0.3, jaw: 0.7 })
    for (const o of l ? [0] : [-0.006, 0.006]) g.fringe(2, 3, (t) => [...at(0.135 + 0.055 * t, -0.072 + 0.014 * t), o], (t, w) => [-0.012 * w + (0.5 - t) * 0.03 * w, -(0.115 - 0.05 * abs(t - 0.4)) * w, o * w], { tiles: 0.5, normal: () => [0.3, 0.2, o < 0 ? -0.9 : 0.9] })
    g.use(F.lock, 0xb59c7c, 'coat').on({ head: 0.3, jaw: 0.7 })
    g.fringe(2, 2, (t) => [...at(0.17, -0.066), (t - 0.5) * 0.026], (t, w) => [0.008 * w, -0.1 * w, (0.5 - t) * 0.02 * w], { tiles: 0.35, normal: () => [0.9, 0.1, 0.1] })
    // long hair: three rows on the flanks, one on the haunch, breeches; roots a little under the skin
    const B = (q) => { const f = q[0], a = smooth(-0.2, -0.06, f), b = smooth(-0.03, 0.1, f); return { hips: 1 - a, loin: a * (1 - b), chest: b } }
    for (const s of [1, -1]) {
      for (const [y0, L, c0, a, b, n] of l ? [[0.45, 0.12, 0xe6cfa8, 0.19, -0.2, 6]] : [[0.5, 0.12, 0xdcc096, 0.17, -0.22, 13], [0.435, 0.12, 0xead5b0, 0.2, -0.19, 13]])
        skirt(g, (t) => { const f = mix(a, b, t), y = y0 + 0.014 * noise(t * 9, y0 * 40, 1) - 0.03 * smooth(0.2, 0, t) - 0.03 * smooth(0.8, 1, t); return [f, y, s * (beside(field, f, y, 0.02, 0.2) - 0.006)] }, (t) => L * (1 + 0.25 * noise(t * 13, y0 * 30, 2)) * smooth(-0.15, 0.15, t) * smooth(1.15, 0.85, t), { tint: c0, nu: n, nv: l ? 1 : 3, tiles: 2.6, shift: y0 * 7, bones: B, out: (t, w) => { const f = mix(a, b, t), y = y0 - 0.02 - L * w; return [-0.035 * w, 0, s * (0.012 * smooth(0, 0.25, w) - max(0, beside(field, f, y0, 0.02, 0.2) - beside(field, f, max(y, 0.36), 0.02, 0.2)) * 0.55)] }, normal: (p, t, w) => { const n = gradient(field, abs(p[2]), p[1] < 0.37 ? 0.37 : p[1], -p[0], 0.02); return [-n[2], n[1] + 0.1, s * abs(n[0]) + s * 0.15].map((q) => q / 1.1) } })
    }
    // the hair of the back parts at the top
    brush(g, curve([[-0.3, 0.672], [-0.1, 0.668], [0.1, 0.66], [0.24, 0.675], [0.32, 0.732], [0.41, 0.84]]), () => [-0.75, 0.65], () => 0.04, { tint: 0x4a3e35, nu: l ? 5 : 12, tiles: 4, bones: (q) => ({ ...(q[0] < 0.2 ? B(q) : { chest: 1 - smooth(0.2, 0.33, q[0]), neck2: smooth(0.2, 0.33, q[0]) }) }), rowsN: l ? 2 : 3, half: 0.004, lean: 0.55 })
    g.use(F.lock, 0x6a5a4c, 'coat').on('tail3'); for (const a of l ? [1.57] : [0.5, 1.57, 2.6]) g.fringe(2, 2, (t) => [-0.385 - (t - 0.5) * 0.03 * cos(a), 0.69 - (t - 0.5) * 0.03 * cos(a), (t - 0.5) * 0.034 * sin(a)], (t, w) => [-0.05 * w - 0.02 * w * w, 0.075 * w, (t - 0.5) * 0.02 * w], { tiles: 0.4, normal: () => [-0.8, 0.5, 0] })
  }
  return {
    id: 'goat', rig: 'goat', sk: Q.sk, parts: Q.parts, finish, height: 0.68, cell: 0.0024, box: [[0.17, -0.46, -0.008], [0.17, 0.68, 0.93]], material: 'goat', soft: 0.013, spread: 0.007, fine: 0.6, detail: 0.001,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.02 && f > 0.45 ? (hypot(s - 0.083, v + 0.021) < 0.028 && x > 0.02 ? 45 : s > 0.17 ? 12 : 7) : y < 0.25 ? 3 : 1 },
    paint, flow: lay(Q, { haunch: -0.1, shoulder: 0.2, size: 0.6 }), extras, hair: { fine: 0.13, lock: 0.1, relief: 0.13, L: 12 }, ao: [[0.006, 0.5], [0.018, 0.6], [0.054, 0.55], [0.12, 0.4]], mouthPoint: at(0.228, -0.045), eye: { ...eyeG.ball, kind: 2, frame: at, turn: goatSpec.head.turn },
    roles: ['goat'], dyes: { coat: ['#ffffff', '#ffffff', '#ece0d0', '#e4e0d8', '#bca48c', '#7e6554', '#4a403a'] }, Q,
  }
}

const eyeS = eye({ s: 0.083, v: -0.026, x: 0.0415, r: 0.0122, ahead: 0.3, up: 0.06, tilt: -0.05, open: [1, 0.62], lid: 0.17 }), mouthS = (s) => -0.055 - 0.008 * smooth(0.2, 0.14, s)
const sheepSpec = {
  ...goatSpec, k: { hind: 0.07, fore: 0.05, neck: 0.09 },
  joints: { ...goatSpec.joints, neck1: [0.29, 0.56], neck2: [0.375, 0.63], neck3: [0.44, 0.7], head: [0.49, 0.76], jaw: [0.51, 0.715], ear: [0.49, 0.785, 0.042], tail1: [-0.335, 0.62], tail2: [-0.395, 0.52], tail3: [-0.4, 0.42] },
  ends: { ...goatSpec.ends, head: [0.63, 0.63], jaw: [0.6, 0.62], ear: [0.46, 0.73, 0.14], tail3: [-0.385, 0.33] },
  trunk: [
    [-0.37, 0.6, -0.355, 0.46, 0.06], [-0.33, 0.672, -0.315, 0.42, 0.105], [-0.23, 0.705, -0.225, 0.36, 0.14], [-0.09, 0.704, -0.09, 0.315, 0.162], [0.06, 0.695, 0.06, 0.292, 0.17], [0.18, 0.698, 0.18, 0.3, 0.155], [0.28, 0.69, 0.295, 0.325, 0.125], [0.345, 0.64, 0.365, 0.375, 0.096], [0.38, 0.57, 0.4, 0.44, 0.06],
  ],
  neck: [[0.24, 0.695, 0.36, 0.42, 0.105], [0.32, 0.725, 0.42, 0.5, 0.09], [0.39, 0.768, 0.47, 0.59, 0.076], [0.445, 0.806, 0.515, 0.655, 0.064], [0.485, 0.818, 0.53, 0.695, 0.052]],
  head: {
    at: [0.492, 0.818], turn: -40 * DEG, mouth: mouthS, jaw: [0.06],
    rows: [[-0.01, -0.008, -0.08, 0.034], [0.02, 0.006, -0.105, 0.046], [0.055, 0.012, -0.112, 0.0485], [0.09, 0.012, -0.108, 0.0455], [0.13, 0.008, -0.094, 0.037], [0.17, -0.002, -0.08, 0.031], [0.2, -0.015, -0.071, 0.029], [0.222, -0.029, -0.064, 0.0235]],
    features: [{ k: 0.02, f: egg([0.055, -0.074, 0.03], [0.04, 0.034, 0.015]) }, { k: 0.014, f: egg([0.08, -0.019, 0.036], [0.023, 0.014, 0.012]) }, { k: 0.01, f: egg([0.203, -0.033, 0.019], [0.015, 0.011, 0.009]) }, ...eyeS.features, { cut: true, k: 0.0035, f: egg([0.2105, -0.031, 0.0245], [0.01, 0.003, 0.009], 0.6) }, slit(mouthS, 0.16, 0.3, { half: 0.0012, deep: 0.006, k: 0.0025 })],
  },
  // two broad cushions of fat with a thin tip between them
  tail: [[-0.35, 0.66, -0.3, 0.57, 0.05], [-0.425, 0.635, -0.325, 0.52, 0.08], [-0.468, 0.555, -0.34, 0.46, 0.1], [-0.466, 0.46, -0.345, 0.4, 0.1], [-0.435, 0.385, -0.35, 0.355, 0.07], [-0.4, 0.33, -0.37, 0.325, 0.024]],
  ear: { at: [0.488, 0.792, 0.042], axis: [-0.2, -0.45, 0.9], open: [0.85, -0.2, 0.2], length: 0.115, width: [0.012, 0.022, 0.027, 0.024, 0.0145, 0.002], depth: 0.5, thick: 0.004 },
}
export function sheep() {
  const Q = quadruped(sheepSpec), { toHead } = Q
  const fleeceAt = (x, f, y) => { const [s, v] = toHead(f, y); return smooth(0.24, 0.36, y) * (f > 0.4 ? 1 - smooth(-0.005, 0.03, s) * smooth(-0.138, -0.108, v) : 1) }
  const finish = (x, f, y, d) => {
    d = f > 0 ? cloven(d, x, f, y, 0.075, 0.303, 0.042, 0.042, 0.0018, 0.004) : cloven(d, x, f, y, 0.075, -0.28, 0.042, 0.042, 0.0018, 0.004)
    if (d < 0.05 && y > 0.24) { const m = fleeceAt(x, f, y); if (m) { d -= m * (0.005 + 0.0055 * noise(x * 26, f * 26, y * 26) + 0.0018 * noise(x * 60, f * 60, y * 60)); if (f < -0.36 && y < 0.54) d = smax(d, -max(x - 0.002, f + 0.44), 0.02) } }
    return max(d, 0.0003 - y)
  }
  const wool = hex('#b5ab97'), deep = hex('#857b69'), black = hex('#2a2320'), pale = hex('#b9ad96'), skin = hex('#3a302c'), hoof = hex('#39322c')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), [n1, n2, n3] = tones(x, f, y, 1.6), [s, v] = toHead(f, y), m = clamp(fleeceAt(x, f, y) * (1 - R.ear)), leg = R.fore + R.hind
    // fleece: locks with crimp, dirty in the hollows
    const lock = noise(x * 60, f * 60, y * 60), crimp = noise(x * 170, f * 170, y * 170)
    let c = mix3(deep, wool, clamp(0.72 + lock * 0.45 + n1 * 0.35)), rough = 0.92, hair = 1.1, amp = 1.2, h = m * (0.0011 * lock + 0.0007 * crimp)
    c = mix3(c, hex('#85785f'), smooth(0.42, 0.3, y + n1 * 0.05) * 0.45 * m)
    // bare parts: pale with black nose, rings round the eyes, ears and feet
    let b = scale3(mix3(pale, wool, 0.4), 1 + n2 * 0.08)
    b = mix3(b, black, leg * smooth(0.12, 0.05, y + n1 * 0.05) * 0.8 + smooth(0.45, 0.6, noise(x * 45, f * 45, y * 45 + 9)) * leg * 0.7)
    if (part === 'ear') return { c: mix3(b, black, clamp(0.55 + n1 * 1.2)), rough: 0.8, hair: 0.8, amp: 1, h: 0 }
    if (R.head > 0.01) {
      const k = R.head, side = smooth(0.016, 0.026, x)
      b = mix3(b, black, k * clamp(headArea(s, v, 0.084, -0.027, 0.021, 0.031, 1.1) * side + smooth(0.155, 0.185, s + n2 * 0.02 + v * 0.2) + smooth(0.55, 0.75, noise(s * 70, v * 70, x * 70)) * 0.6))
      const line = 0.7 * smooth(0.0026, 0.0008, abs(v - mouthS(s))) * smooth(0.16, 0.175, s) * k; b = mix3(b, skin, line)
      rough = mix(rough, 0.6, k * smooth(0.19, 0.21, s))
    }
    c = mix3(b, c, m); amp = mix(0.8, amp, m)
    const q = hoofed({ c, rough: mix(0.8, rough, m), hair: mix(0.6, hair, m), amp, h }, x, f, y, f > 0 ? 0.034 + (f - 0.27) * 0.12 : 0.034 + (f + 0.31) * 0.12, hoof, hex('#7a6c5a'))
    q.c = mix3(q.c, DUST, smooth(0.16, 0, y) * 0.35)
    return q
  }
  const L0 = lay(Q, { haunch: -0.1, shoulder: 0.2, size: 0.6 })
  return {
    id: 'sheep', rig: 'sheep', sk: Q.sk, parts: Q.parts, finish, height: 0.7, cell: 0.0026, box: [[0.2, -0.52, -0.008], [0.2, 0.68, 0.87]], material: 'sheep', soft: 0.014, spread: 0.008, fine: 0.6, detail: 0.001,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > 0.0 && f > 0.48 ? (hypot(s - 0.083, v + 0.026) < 0.028 && x > 0.02 ? 45 : s > 0.17 ? 12 : 7) : y < 0.25 ? 3 : 1 },
    paint, flow: (x, f, y, l) => { const a = L0(x, f, y, l), k = 2.2 * fleeceAt(x, f, y); return [a[0] + k * noise(x * 90, f * 90, y * 90), a[1] + k * noise(x * 90 + 9, f * 90, y * 90), a[2] + k * noise(x * 90, f * 90 + 7, y * 90)] },
    extras: (g, l) => { if (l < 2) { const at = Q.fromHead; g.use(F.lock, 0xcbbd9f, 'coat').on('head'); for (const o of l ? [0] : [-0.012, 0.012]) g.fringe(3, 2, (t) => [...at(0.005 + abs(o) * 0.5, 0.006), (t - 0.5) * 0.06], (t, w) => { const a = at(0.005, 0.006), b = at(0.005 + 0.045 * w, 0.006 + 0.016 * sin(w * 2.6)); return [b[0] - a[0], b[1] - a[1], o * w] }, { tiles: 0.4, shift: o * 9, normal: () => [0.6, 0.8, 0] }) } },
    hair: { fine: 0.12, lock: 0.12, relief: 0.24, L: 5 }, ao: [[0.006, 0.6], [0.018, 0.6], [0.054, 0.55], [0.12, 0.4]], mouthPoint: Q.fromHead(0.222, -0.052), eye: { ...eyeS.ball, kind: 2, frame: Q.fromHead, turn: sheepSpec.head.turn },
    roles: ['sheep'], dyes: { coat: ['#ffffff', '#fbf5ea', '#ebe4d8', '#e0dad2', '#82705f', '#574a42'] }, Q,
  }
}

// ---- pig, 0.66 m: the lean, long-legged, bristly kind of the Middle Ages, with a straight snout and a ridge of bristles ---------------------------------
const mouthP = (s) => -0.14 - 0.02 * smooth(0.28, 0.17, s)
const eyeP = eye({ s: 0.112, v: -0.05, x: 0.0755, r: 0.0135, ahead: 0.45, up: 0.1, tilt: -0.15, open: [1.05, 0.8], lid: 0.16, brow: 0.6 })
const pigSpec = {
  size: 0.72, k: { hind: 0.075, fore: 0.055, neck: 0.1, head: 0.05 },
  joints: {
    hips: [-0.26, 0.55], loin: [-0.1, 0.56], chest: [0.1, 0.52], neck1: [0.29, 0.5], neck2: [0.36, 0.51], neck3: [0.42, 0.52], head: [0.475, 0.53], jaw: [0.5, 0.455], ear: [0.5, 0.595, 0.062], tail1: [-0.42, 0.515], tail2: [-0.475, 0.44], tail3: [-0.48, 0.35],
    scapula: [0.24, 0.55, 0.07], humerus: [0.335, 0.375, 0.095], radius: [0.262, 0.3, 0.1], 'cannon-fore': [0.27, 0.16, 0.095], 'foot-fore': [0.265, 0.065, 0.095], femur: [-0.3, 0.48, 0.08], tibia: [-0.18, 0.335, 0.1], 'cannon-hind': [-0.37, 0.21, 0.095], 'foot-hind': [-0.378, 0.065, 0.095],
  },
  ends: { head: [0.78, 0.33], jaw: [0.72, 0.33], ear: [0.55, 0.73, 0.12], tail3: [-0.475, 0.27], 'foot-fore': [0.31, 0, 0.095], 'foot-hind': [-0.33, 0, 0.095] },
  feet: { F: { toe: 0.314, heel: 0.252 }, H: { toe: -0.325, heel: -0.388, couple: 1, min: -30 } }, spine: { at: [-0.15, 0.04], width: [0.1, 0.1] },
  trunk: [
    [-0.44, 0.5, -0.43, 0.39, 0.065], [-0.4, 0.565, -0.39, 0.325, 0.112], [-0.3, 0.618, -0.29, 0.27, 0.145], [-0.12, 0.638, -0.12, 0.24, 0.16], [0.05, 0.655, 0.05, 0.228, 0.165, 0, 0.5, 1.9, 2], [0.2, 0.66, 0.2, 0.225, 0.155, 0, 0.48, 1.75, 2], [0.32, 0.64, 0.33, 0.25, 0.135, 0, 0.48, 1.75, 2], [0.405, 0.6, 0.415, 0.3, 0.11],
  ],
  neck: [[0.27, 0.652, 0.33, 0.26, 0.138, 0, 0.48, 1.8, 2], [0.36, 0.638, 0.405, 0.3, 0.122], [0.44, 0.622, 0.465, 0.345, 0.108], [0.51, 0.605, 0.515, 0.385, 0.096]],
  head: {
    at: [0.5, 0.6], turn: -33 * DEG, mouth: mouthP, jaw: [0.12], caps: [0.45, 0.04],
    rows: [[-0.02, -0.01, -0.2, 0.082], [0.03, 0.007, -0.222, 0.092], [0.08, 0.003, -0.216, 0.087], [0.125, -0.016, -0.2, 0.074], [0.175, -0.038, -0.183, 0.06], [0.22, -0.052, -0.168, 0.051], [0.26, -0.058, -0.156, 0.047], [0.288, -0.061, -0.151, 0.0455]],
    features: [
      { k: 0.04, f: egg([0.07, -0.14, 0.06], [0.07, 0.06, 0.03]) }, { k: 0.02, f: egg([0.11, -0.04, 0.056], [0.032, 0.018, 0.018]) },
      { k: 0.008, f: (x, s, v) => { const r = hypot(x, (v + 0.105) * 1.05); return max(r - 0.049, abs(s - 0.296) - 0.0075) } }, { cut: true, k: 0.004, f: egg([0.307, -0.104, 0.0175], [0.016, 0.011, 0.0088]) }, ...eyeP.features, slit(mouthP, 0.16, 0.288, { half: 0.0018, deep: 0.01, k: 0.004 }),
    ],
  },
  fore: [
    [0.37, 0.43, 0.2, 0.45, 0.05, 0.08], [0.35, 0.36, 0.195, 0.37, 0.055, 0.088], [0.315, 0.3, 0.21, 0.31, 0.045, 0.095], [0.3, 0.24, 0.232, 0.245, 0.034, 0.098], [0.297, 0.19, 0.236, 0.19, 0.0275, 0.096], [0.299, 0.16, 0.232, 0.16, 0.0285], [0.294, 0.135, 0.236, 0.135, 0.0255], [0.288, 0.1, 0.238, 0.1, 0.0215],
    [0.289, 0.07, 0.236, 0.07, 0.0235], [0.3, 0.045, 0.245, 0.04, 0.0225], [0.312, 0.018, 0.25, 0.012, 0.026], [0.317, -0.015, 0.252, -0.015, 0.027],
  ].map(legRow(0.095)),
  hind: [
    [-0.14, 0.52, -0.4, 0.53, 0.045, 0.07], [-0.11, 0.42, -0.43, 0.46, 0.07, 0.082], [-0.12, 0.34, -0.42, 0.4, 0.066, 0.092], [-0.17, 0.285, -0.385, 0.34, 0.048, 0.098], [-0.25, 0.25, -0.37, 0.285, 0.0345, 0.098], [-0.31, 0.23, -0.39, 0.255, 0.027, 0.096], [-0.345, 0.205, -0.412, 0.225, 0.027], [-0.352, 0.17, -0.41, 0.175, 0.0255],
    [-0.353, 0.12, -0.403, 0.12, 0.022], [-0.353, 0.075, -0.405, 0.073, 0.024], [-0.342, 0.046, -0.397, 0.04, 0.0225], [-0.33, 0.018, -0.392, 0.012, 0.026], [-0.324, -0.015, -0.39, -0.015, 0.027],
  ].map(legRow(0.095)),
  tail: [[-0.415, 0.535, -0.405, 0.505, 0.014], [-0.458, 0.508, -0.443, 0.495, 0.011], [-0.483, 0.44, -0.468, 0.44, 0.0085], [-0.487, 0.36, -0.475, 0.36, 0.0062], [-0.483, 0.3, -0.475, 0.3, 0.005]],
  ear: { at: [0.505, 0.6, 0.066], axis: [0.32, 0.8, 0.42], open: [0.9, -0.35, 0.25], length: 0.15, width: [0.028, 0.046, 0.05, 0.04, 0.022, 0.002], depth: 0.5, thick: 0.0042 },
  more: (c) => [...muscles({ k: 0.065, shoulder: [[0.26, 0.55, 0.16, 0.53, 0.025, 0.09], [0.32, 0.47, 0.17, 0.43, 0.034, 0.1], [0.35, 0.39, 0.19, 0.36, 0.034, 0.1]], breast: [[0.36, 0.35, 0.05], [0.04, 0.05, 0.045]] })(c)],
}
export function pig() {
  const Q = quadruped(pigSpec), { toHead } = Q
  const finish = (x, f, y, d) => { d = f > 0 ? cloven(d, x, f, y, 0.095, 0.316, 0.05, 0.05, 0.002, 0.005) : cloven(d, x, f, y, 0.095, -0.325, 0.05, 0.05, 0.002, 0.005); return max(d, 0.0003 - y) }
  const coat = hex('#66574c'), rust = hex('#735843'), dark = hex('#2e2825'), pale = hex('#8f7d6a'), mud = hex('#857359'), wet = hex('#54463a'), skin = hex('#7c6355'), snout = hex('#7a5b51'), hoof = hex('#3d3530')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), [n1, n2, n3] = tones(x, f, y, 1.4), [s, v] = toHead(f, y), leg = R.fore + R.hind
    let c = mix3(coat, rust, clamp(0.35 + n1 * 1.4)), rough = 0.9, hair = 1.9, amp = 1.7, h = 0
    c = mix3(c, pale, smooth(0.12, 0.45, noise(x * 5 + 9, f * 4.5, y * 6)) * (R.trunk + leg) * 0.4)
    c = mix3(c, dark, clamp(smooth(0.52, 0.64, y) * (R.trunk + R.neck) * 0.75 + leg * smooth(0.22, 0.1, y) * 0.6 + smooth(0.25, 0.5, noise(x * 7, f * 7 + 3, y * 7)) * 0.55 * R.trunk))
    c = mix3(c, skin, clamp(R.trunk * smooth(0.36, 0.26, y + n1 * 0.05) * 0.65 + leg * Q.inner(x, f, y) * 0.5))
    c = scale3(c, 1 + n2 * 0.24 + n3 * 0.12)
    if (part === 'ear') return { c: label.endsWith('+') ? mix3(skin, dark, 0.35) : mix3(c, dark, 0.4), rough: 0.75, hair: 1, amp: 0.9, h: 0 }
    if (R.head > 0.01) {
      const k = R.head, disc = smooth(0.282, 0.29, s), side = smooth(0.03, 0.045, x), lids = headArea(s, v, 0.1125, -0.05, 0.013, 0.019, 1.3) * side, line = 0.7 * smooth(0.004, 0.0012, abs(v - mouthP(s))) * smooth(0.16, 0.18, s)
      c = mix3(c, dark, 0.35 * k * smooth(0.1, 0.25, s)); c = mix3(c, snout, disc * k); c = mix3(c, hex('#4b3a34'), max(lids, line) * k)
      amp *= 1 - max(disc, lids * 0.7) * k; rough = mix(rough, 0.42, disc * k); hair = mix(hair, 0.9, k)
      h = 0.0007 * sin(s * 300 + v * 60 + n1 * 9 + 4 * noise(x * 40, s * 20, v * 20)) * smooth(0.13, 0.2, s) * smooth(0.28, 0.265, s) * smooth(-0.11, -0.07, v) * k // wrinkles across the snout
    }
    h += 0.0022 * sin((f * 0.9 + y * 0.35) * 80 + n1 * 5) * R.neck * smooth(0.56, 0.42, y)
    const q = hoofed({ c, rough, hair, amp, h }, x, f, y, 0.036, hoof, hex('#7a6a5a'))
    // dirt of the street: wet and dark at the feet, dried in crusts on belly, legs, hams and snout
    const crust = noise(x * 26 + 3, f * 26, y * 30) * 0.6 + n2 * 0.7, dried = clamp(smooth(0.0, 0.26, crust + smooth(0.42, 0.18, y) * 0.75 - 0.2) * smooth(0.5, 0.36, y + n1 * 0.14) * (R.trunk * 0.9 + leg)), soaked = smooth(0.13, 0.05, y + n1 * 0.06) * 0.7
    q.c = mix3(mix3(q.c, wet, soaked), scale3(mud, 1 + n3 * 0.15), dried * 0.8)
    q.amp *= 1 - 0.5 * dried; q.rough = mix(q.rough, 0.96, dried); q.h += dried * 0.0014
    return q
  }
  const ridge = curve([[-0.34, 0.6], [-0.12, 0.632], [0.05, 0.65], [0.2, 0.654], [0.33, 0.636], [0.44, 0.618], [0.5, 0.602]])
  return {
    id: 'pig', rig: 'pig', sk: Q.sk, parts: Q.parts, finish, height: 0.66, cell: 0.0026, box: [[0.2, -0.51, -0.008], [0.2, 0.83, 0.77]], material: 'pig', soft: 0.015, spread: 0.008, fine: 0.7, detail: 0.001,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > 0.0 && f > 0.5 ? (hypot(s - 0.112, v + 0.05) < 0.03 && x > 0.03 ? 45 : s > 0.25 ? 14 : 6) : y < 0.2 ? 3 : 1 },
    paint, flow: lay(Q, { haunch: -0.12, shoulder: 0.25, size: 0.7, face: [0.1, -0.9, 0.35] }), hair: { fine: 0.2, lock: 0.15, relief: 0.2, L: 9 }, ao: [[0.006, 0.5], [0.018, 0.6], [0.054, 0.55], [0.12, 0.4]],
    extras: (g, l, { field }) => {
      if (l > 1) return
      const B = (q) => { const f = q[0], a = smooth(-0.24, -0.06, f), b = smooth(-0.04, 0.12, f), c = smooth(0.26, 0.42, f); return { hips: 1 - a, loin: a * (1 - b), chest: b * (1 - c), neck2: c } }
      brush(g, ridge, () => [-0.72, 0.7], (t) => 0.07 * smooth(0, 0.4, t) * mix(1, 0.8, t) + 0.024, { tint: 0x3b2f28, nu: l ? 7 : 18, tiles: 5, bones: B, rowsN: 3, half: 0.009, lean: 0.45 })
      // bristles lying on neck, shoulder and flank
      for (const s of [1, -1]) for (const [k, y0, y1, a, b, len] of [[0, 0.6, 0.575, -0.36, 0.46, 0.045], [1, 0.565, 0.53, -0.34, 0.44, 0.045], [2, 0.52, 0.48, -0.26, 0.42, 0.04], [3, 0.455, 0.42, -0.2, 0.4, 0.036]]) {
        if (l && k % 2) continue
        const root = (t) => { const f = mix(a, b, t), y = mix(y0, y1, smooth(0.55, 1, t)) + 0.012 * sin(t * 31 + k * 2); return [f, y, s * (beside(field, f, y) - 0.0015)] }
        g.use(F.lock, [0x5c4a3e, 0x66523f, 0x66513f, 0x6b5643][k], 'coat').on(B)
        g.fringe(l ? 6 : 16, 1, root, (t, v) => [-len * 0.85 * v, -len * 0.5 * v, s * 0.009 * v], { tiles: 4.2, shift: k * 0.31 + (s > 0 ? 0 : 0.17), v0: 0.13, normal: (p) => [-0.1, k ? 0.35 : 0.8, s] })
      }
      // dewclaws
      if (!l) for (const [f, b] of [[0.24, 'foot-fore'], [-0.402, 'foot-hind']]) for (const s of [1, -1]) for (const o of [-0.0135, 0.0135]) { g.use(F.horn, 0x3d3530).on({ [`${b}.${s > 0 ? 'R' : 'L'}`]: 1 }); g.lathe([f + 0.004, 0.056, (0.095 + o) * s], [-0.45, -1, 0], [[0.0065, 0], [0.0075, 0.008], [0.005, 0.02], [0.0005, 0.026]], { seg: 5 }) }
      g.use(F.lock, 0x54473e, 'coat').on('tail3')
      for (const a of l ? [0] : [0, 1.57]) g.fringe(1, 2, (t) => [-0.479 + (t - 0.5) * 0.012 * cos(a), 0.325, (t - 0.5) * 0.012 * sin(a)], (t, w) => [(t - 0.5) * 0.03 * w * cos(a), -0.075 * w, (t - 0.5) * 0.03 * w * sin(a)], { tiles: 0.15 })
    },
    mouthPoint: Q.fromHead(0.303, -0.145), eye: { ...eyeP.ball, kind: 7, frame: Q.fromHead, turn: pigSpec.head.turn }, roles: ['pig'], dyes: { coat: ['#ffffff', '#fff0e6', '#e8c4a4', '#f4dcc8', '#c9b6aa', '#a39088'] }, Q,
  }
}

// ---- dromedary, 1.85 m at the shoulder ---------------------------------------------------------------------------------------------------------------------
const mouthC = (s) => -0.088 - 0.012 * smooth(0.42, 0.32, s)
const eyeC = eye({ s: 0.16, v: -0.036, x: 0.0685, r: 0.0235, ahead: 0.4, up: 0.08, tilt: -0.08, open: [1, 0.6], lid: 0.2 })
const camelSpec = {
  size: 1.45, k: { hind: 0.15, fore: 0.1, neck: 0.15, head: 0.05 },
  joints: {
    hips: [-0.42, 1.58], loin: [0, 1.6], chest: [0.28, 1.5], neck1: [0.7, 1.4], neck2: [1.02, 1.37], neck3: [1.26, 1.66], head: [1.36, 2.01], jaw: [1.4, 1.95], ear: [1.335, 2.13, 0.06], tail1: [-0.71, 1.5], tail2: [-0.785, 1.32], tail3: [-0.79, 1.12],
    scapula: [0.48, 1.58, 0.1], humerus: [0.64, 1.21, 0.16], radius: [0.46, 1.05, 0.17], 'cannon-fore': [0.48, 0.58, 0.16], 'foot-fore': [0.475, 0.2, 0.16], femur: [-0.5, 1.4, 0.12], tibia: [-0.3, 1.06, 0.16], 'cannon-hind': [-0.64, 0.7, 0.16], 'foot-hind': [-0.65, 0.2, 0.16],
  },
  ends: { head: [1.78, 1.92], jaw: [1.72, 1.88], ear: [1.29, 2.21, 0.11], tail3: [-0.785, 0.95], 'foot-fore': [0.6, 0, 0.16], 'foot-hind': [-0.53, 0, 0.16] },
  feet: { F: { toe: 0.61, heel: 0.425 }, H: { toe: -0.52, heel: -0.7, couple: 0.94, min: -20 } }, spine: { at: [-0.22, 0.12], width: [0.15, 0.17] },
  trunk: [
    [-0.72, 1.45, -0.7, 1.29, 0.075], [-0.66, 1.58, -0.63, 1.2, 0.14], [-0.5, 1.71, -0.48, 1.14, 0.185], [-0.28, 1.79, -0.28, 1.09, 0.225, 0, 0.45, 1.8, 2], [-0.05, 1.83, -0.05, 0.99, 0.285, 0, 0.42, 1.8, 2], [0.2, 1.83, 0.2, 0.88, 0.3, 0, 0.42, 1.75, 2], [0.4, 1.81, 0.42, 0.86, 0.25, 0, 0.42, 1.7, 2], [0.56, 1.74, 0.6, 0.93, 0.19], [0.68, 1.6, 0.73, 1.08, 0.14], [0.75, 1.46, 0.79, 1.2, 0.09],
  ],
  neck: [[0.55, 1.65, 0.65, 1.17, 0.13], [0.76, 1.545, 0.79, 1.195, 0.108], [0.95, 1.525, 1.01, 1.22, 0.092], [1.095, 1.59, 1.215, 1.335, 0.082], [1.185, 1.74, 1.35, 1.545, 0.074], [1.23, 1.915, 1.415, 1.77, 0.068], [1.27, 2.06, 1.425, 1.92, 0.065], [1.325, 2.135, 1.44, 1.985, 0.062]],
  head: {
    at: [1.335, 2.145], turn: -19 * DEG, mouth: mouthC, jaw: [0.14],
    rows: [[-0.015, -0.02, -0.14, 0.05], [0.04, 0.008, -0.168, 0.068], [0.1, 0.014, -0.175, 0.076], [0.16, 0.008, -0.163, 0.074], [0.23, -0.01, -0.142, 0.058], [0.3, -0.022, -0.128, 0.048], [0.37, -0.024, -0.12, 0.045], [0.42, -0.028, -0.12, 0.046], [0.452, -0.044, -0.115, 0.039]],
    features: [
      { k: 0.035, f: egg([0.09, -0.11, 0.045], [0.07, 0.055, 0.025]) }, { k: 0.028, f: egg([0.155, -0.012, 0.055], [0.05, 0.026, 0.026]) }, { k: 0.02, f: egg([0.41, -0.05, 0.03], [0.04, 0.028, 0.02]) }, { k: 0.016, f: egg([0.425, -0.12, 0], [0.034, 0.018, 0.03]) }, ...eyeC.features,
      { cut: true, k: 0.006, f: egg([0.405, -0.038, 0.047], [0.026, 0.005, 0.016], 0.5) }, { cut: true, k: 0.008, f: (x, s, v) => max(x - 0.0014, 0.435 - s, abs(v + 0.066) - 0.02) }, slit(mouthC, 0.32, 0.6, { half: 0.0026, deep: 0.013 }),
    ],
  },
  fore: [
    [0.7, 1.31, 0.42, 1.37, 0.07, 0.13], [0.65, 1.15, 0.4, 1.2, 0.082, 0.15], [0.58, 1.0, 0.4, 1.04, 0.068, 0.166], [0.555, 0.86, 0.425, 0.88, 0.054, 0.168], [0.54, 0.72, 0.435, 0.72, 0.045, 0.165], [0.545, 0.63, 0.425, 0.63, 0.052, 0.162], [0.55, 0.575, 0.42, 0.575, 0.056], [0.54, 0.51, 0.425, 0.51, 0.047], [0.52, 0.44, 0.44, 0.44, 0.0355], [0.512, 0.32, 0.438, 0.32, 0.032],
    [0.52, 0.23, 0.435, 0.23, 0.037], [0.53, 0.18, 0.425, 0.18, 0.042], [0.55, 0.12, 0.44, 0.1, 0.043], [0.59, 0.065, 0.43, 0.038, 0.062, 0.162], [0.625, 0.03, 0.42, 0.014, 0.08, 0.164], [0.628, -0.03, 0.42, -0.03, 0.081, 0.164],
  ].map(legRow(0.16)),
  hind: [
    [-0.3, 1.48, -0.66, 1.52, 0.06, 0.1], [-0.24, 1.29, -0.72, 1.39, 0.1, 0.12], [-0.24, 1.12, -0.66, 1.24, 0.1, 0.14], [-0.3, 1.0, -0.6, 1.1, 0.075, 0.155], [-0.42, 0.88, -0.61, 0.95, 0.054, 0.16], [-0.52, 0.79, -0.65, 0.85, 0.046, 0.16], [-0.57, 0.72, -0.715, 0.775, 0.049], [-0.59, 0.63, -0.715, 0.65, 0.048], [-0.61, 0.5, -0.695, 0.5, 0.038], [-0.615, 0.34, -0.69, 0.34, 0.033],
    [-0.61, 0.23, -0.69, 0.23, 0.037], [-0.595, 0.18, -0.7, 0.18, 0.042], [-0.575, 0.12, -0.685, 0.1, 0.043], [-0.54, 0.063, -0.695, 0.037, 0.059, 0.162], [-0.508, 0.03, -0.705, 0.014, 0.074, 0.164], [-0.505, -0.03, -0.705, -0.03, 0.075, 0.164],
  ].map(legRow(0.16)),
  tail: [[-0.685, 1.53, -0.67, 1.48, 0.022], [-0.755, 1.49, -0.73, 1.46, 0.02], [-0.797, 1.36, -0.77, 1.36, 0.016], [-0.805, 1.2, -0.78, 1.2, 0.014], [-0.8, 1.05, -0.782, 1.05, 0.012]],
  ear: { at: [1.335, 2.125, 0.058], axis: [-0.4, 0.8, 0.5], open: [0.8, 0.1, 0.55], length: 0.105, width: [0.017, 0.028, 0.031, 0.027, 0.018, 0.003], depth: 0.7, thick: 0.006 },
  more: (c) => [...muscles({ k: 0.12, shoulder: [[0.5, 1.6, 0.36, 1.56, 0.035, 0.12], [0.6, 1.42, 0.37, 1.36, 0.05, 0.14], [0.66, 1.26, 0.4, 1.2, 0.052, 0.15], [0.63, 1.15, 0.44, 1.12, 0.045, 0.155]], breast: [[0.66, 1.16, 0.05], [0.07, 0.1, 0.06]] })(c),
    { name: 'hump', chart: 'trunk', owns: () => false, field: egg([-0.06, 1.86, 0], [0.31, 0.27, 0.125]), k: 0.17, bones: () => ({ loin: 1 }) }, { name: 'callus', chart: 'trunk', owns: () => false, field: egg([0.44, 0.87, 0], [0.1, 0.05, 0.075]), k: 0.05, bones: () => ({ chest: 1 }) }],
}
export function camel() {
  const Q = quadruped(camelSpec), { toHead } = Q
  const finish = (x, f, y, d) => { d = f > 0 ? cloven(d, x, f, y, 0.164, 0.628, 0.06, 0.06, 0.004, 0.012) : cloven(d, x, f, y, 0.164, -0.505, 0.06, 0.06, 0.004, 0.012); return max(d, 0.0006 - y) }
  const sand = hex('#8a7762'), pale = hex('#a89880'), dark = hex('#573f2c'), horny = hex('#5a4a3e'), skin = hex('#4b3c32')
  const paint = (x, f, y, label) => {
    const part = label.replace(/[+-]$/, ''), R = Q.regions(x, f, y), [n1, n2, n3] = tones(x, f, y, 0.6), [s, v] = toHead(f, y), leg = R.fore + R.hind
    let c = mix3(sand, pale, clamp(0.35 + n1 * 0.9)), rough = 0.85, hair = 1.4, amp = 1.2, h = 0
    const woolly = clamp((smooth(1.75, 2.0, y) * R.trunk * smooth(0.35, 0.25, abs(f + 0.05))) + R.neck * smooth(0.02, -0.06, (f - 1.05) * -0.75 + (y - 1.45) * 0.62) + R.trunk * smooth(1.45, 1.65, y) * smooth(0.25, 0.4, f))
    c = mix3(c, dark, woolly * clamp(0.5 + n1)); h += woolly * 0.004 * noise(x * 40, f * 40, y * 40); amp += woolly * 0.6
    c = mix3(c, pale, clamp(leg * Q.inner(x, f, y) * 0.5 + R.trunk * smooth(1.1, 0.95, y) * 0.5))
    c = scale3(c, 1 + n2 * 0.1 + n3 * 0.04)
    // callosities on knee, elbow, stifle and breast
    const pad = max(smooth(0.06, 0.035, hypot(f - 0.54, y - 0.575)) * R.fore, smooth(0.05, 0.03, hypot(f - 0.41, y - 1.05, x - 0.2)), smooth(0.055, 0.035, hypot(f + 0.27, y - 1.05)) * R.hind, smooth(0.91, 0.87, y) * smooth(0.13, 0.09, hypot(f - 0.44, x)))
    c = mix3(c, horny, pad * 0.9); amp *= 1 - pad * 0.8
    if (part === 'ear') return { c: label.endsWith('+') ? mix3(pale, skin, 0.35) : mix3(c, dark, 0.3), rough: 0.85, hair: 1.5, amp: 1.3, h: 0 }
    if (R.head > 0.01) {
      const k = R.head, side = smooth(0.03, 0.045, x), lids = headArea(s, v, 0.161, -0.037, 0.026, 0.038, 1.35) * side, nose = smooth(0.028, 0.01, abs(v + 0.038 + (s - 0.405) * -0.5) * 2 + abs(s - 0.405) * 0.6) * smooth(0.02, 0.035, x), line = smooth(0.0055, 0.0016, abs(v - mouthC(s))) * smooth(0.32, 0.35, s)
      c = mix3(c, pale, 0.4 * k * smooth(0.25, 0.4, s)); c = mix3(c, skin, k * clamp(max(lids * 0.85, nose * 0.8, line * 0.8, smooth(0.0035, 0.001, x) * smooth(0.43, 0.44, s) * 0.8))); hair = mix(hair, 0.8, k)
    }
    const nail = smooth(0.045, 0.03, y) * smooth(0.0, 0.012, f - (f > 0 ? 0.612 : -0.522)), sole = smooth(0.014, 0.008, y)
    c = mix3(c, mix3(horny, hex('#8a7866'), 0.4), max(nail * 0.9, sole * 0.7)); amp *= 1 - nail
    c = mix3(c, DUST, smooth(0.35, 0, y) * 0.35)
    return { c, rough, hair, amp, h }
  }
  const at = Q.fromHead, hump = curve([[-0.33, 1.87], [-0.2, 2.03], [-0.06, 2.1], [0.08, 2.06], [0.22, 1.94]]), throat = curve([[0.72, 1.19], [0.86, 1.185], [1.0, 1.215], [1.17, 1.3], [1.32, 1.5], [1.4, 1.74], [1.43, 1.93]]), nape = curve([[0.62, 1.63], [0.8, 1.535], [0.98, 1.53], [1.11, 1.61], [1.19, 1.76], [1.235, 1.93], [1.29, 2.09]])
  const nb = (q) => { const f = q[0], a = smooth(0.6, 0.85, f), b = smooth(0.92, 1.15, f), c = smooth(1.55, 1.8, q[1]) * b, d = smooth(1.88, 2.02, q[1]) * b; return { chest: 1 - a, neck1: a * (1 - b), neck2: b * (1 - c), neck3: c * (1 - d), head: d } }
  return {
    id: 'camel', rig: 'camel', sk: Q.sk, parts: Q.parts, finish, height: 1.95, cell: 0.0055, box: [[0.34, -0.87, -0.012], [0.34, 1.85, 2.28]], material: 'camel', soft: 0.028, spread: 0.016, fine: 1.2, detail: 0.002,
    importance: (x, f, y) => { const [s, v] = toHead(f, y); return s > -0.03 && y > 1.8 ? (hypot(s - 0.16, v + 0.036) < 0.05 && x > 0.04 ? 45 : s > 0.36 ? 12 : 7) : y < 0.2 ? 4 : y < 0.8 ? 2 : 1 },
    paint, flow: lay(Q, { haunch: -0.2, shoulder: 0.4, size: 1.5, face: [0.12, -0.85, 0.4] }), hair: { fine: 0.11, lock: 0.055, relief: 0.12, L: 9 }, mouthPoint: at(0.45, -0.1), eye: { ...eyeC.ball, kind: 1, frame: at, turn: camelSpec.head.turn },
    extras: (g, l) => {
      if (l > 1) return
      const nu = l ? 6 : 14
      for (const o of l ? [0] : [-0.02, 0, 0.02]) skirt(g, (t) => { const p = throat(t); return [p[0], p[1] + 0.012, o] }, (t) => (0.13 + 0.05 * sin(t * 7)) * smooth(0, 0.12, t) * smooth(1.15, 0.8, t), { tint: 0x685546, nu, nv: 2, tiles: 3.2, shift: o * 20, bones: nb, out: (t, v) => [0.045 * v * t, 0, o * v], normal: () => [0.3, 0.3, o < 0 ? -0.9 : 0.9] })
      brush(g, nape, (t) => [-0.55 - 0.3 * t, 0.7], () => 0.05, { tint: 0x725f4b, nu, tiles: 5, bones: nb, rowsN: l ? 2 : 3, half: 0.012, lean: 0.7 })
      brush(g, hump, (t) => [mix(-0.8, 0.3, t), 0.6], (t) => 0.075 * smooth(0, 0.2, t) * smooth(1, 0.8, t) + 0.02, { tint: 0x725f4b, nu, tiles: 4, bones: { loin: 1 }, rowsN: l ? 2 : 3, half: 0.02, lean: 0.9 })
      g.use(F.lock, 0x685546, 'coat').on('head'); g.fringe(l ? 2 : 5, 2, (t) => [...at(0.02, 0.0), (t - 0.5) * 0.09], (t, v) => { const a = at(0.02, 0), b = at(0.02 + 0.075 * v, 0.004 + 0.03 * sin(v * 2.4)); return [b[0] - a[0], b[1] - a[1], 0] }, { tiles: 0.6, normal: () => [0.4, 0.9, 0] })
      plumeTail(g, curve([[-0.78, 1.3], [-0.792, 1.2], [-0.791, 1.05], [-0.79, 1.0]]), () => 0.012, l ? [[0.6, 0.3, 0.03]] : [[0.3, 0.2, 0.024], [0.6, 0.26, 0.034], [0.85, 0.2, 0.034]], { tint: 0x564438, seg: l ? 5 : 6, nv: l ? 2 : 3, tiles: 1, bones: { tail3: 1 } })
    },
    roles: ['camel'], dyes: { coat: ['#ffffff', '#f2e8da', '#faf0e2', '#d8c8b4', '#c0ae9c'] }, Q,
  }
}
