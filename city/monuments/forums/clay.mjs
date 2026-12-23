// Animals and the Tetrarchs modelled as distance fields, written as meshes for carve.mjs. node monuments/forums/clay.mjs <dir> [name…]
import { writeFileSync } from 'node:fs'
import { Geom, abs, clamp, cos, max, min, pow, sin } from '../../kit/geom.js'
import { M } from '../../kit/materials.js'
import { egg, join, lion, rod, sculpt, smin } from './sculpt.js'
const [dir, ...only] = process.argv.slice(2), ridge = (t) => pow(abs(sin(t)), 0.75), both = (f) => (x, y, z) => f(abs(x), y, z)
const chain = (k, p, r) => join(k, ...p.slice(1).map((q, i) => rod(p[i], q, r[i], r[i + 1])))
// Bronze elephant about 3.2 m high, one forefoot a little forward, trunk curled at the end
const body = join(0.25, egg([0, 1.98, -0.12], [0.76, 0.84, 1.22]), egg([0, 1.86, 0.66], [0.64, 0.8, 0.55]), egg([0, 1.96, -0.86], [0.7, 0.8, 0.56]), rod([0, 2.5, 0.35], [0, 2.52, -0.55], 0.3, 0.27), rod([0, 2.15, 0.55], [0, 2.5, 1.08], 0.62, 0.47))
const foot = (x, z) => egg([x, 0.09, z + 0.03], [0.245, 0.15, 0.265])
const legs = join(0.09,
  rod([0.4, 1.7, 0.62], [0.42, 0.9, 0.86], 0.32, 0.215), rod([0.42, 0.9, 0.86], [0.42, 0.14, 0.84], 0.21, 0.19), foot(0.42, 0.84),
  rod([-0.4, 1.7, 0.6], [-0.42, 0.9, 0.52], 0.32, 0.215), rod([-0.42, 0.9, 0.52], [-0.42, 0.14, 0.46], 0.21, 0.19), foot(-0.42, 0.46),
  rod([0.38, 1.62, -0.86], [0.42, 1.02, -0.84], 0.4, 0.25), rod([0.42, 1.02, -0.84], [0.42, 0.5, -1.02], 0.24, 0.18), rod([0.42, 0.5, -1.02], [0.42, 0.14, -0.98], 0.18, 0.185), foot(0.42, -0.98),
  rod([-0.38, 1.62, -0.86], [-0.42, 1.02, -0.62], 0.4, 0.25), rod([-0.42, 1.02, -0.62], [-0.42, 0.5, -0.76], 0.24, 0.18), rod([-0.42, 0.5, -0.76], [-0.42, 0.14, -0.7], 0.18, 0.185), foot(-0.42, -0.7))
const skull = join(0.13, egg([0, 2.62, 1.26], [0.41, 0.5, 0.45]), both(egg([0.16, 2.98, 1.2], [0.23, 0.22, 0.26])), egg([0, 2.32, 1.36], [0.33, 0.33, 0.36]), both(rod([0.15, 2.5, 1.62], [0.2, 2.15, 1.72], 0.13, 0.1)))
const trunk = chain(0.1, [[0, 2.6, 1.5], [0, 2.2, 1.86], [0, 1.65, 2.03], [0, 1.1, 2.04], [0, 0.72, 2.12], [0, 0.5, 2.32], [0, 0.56, 2.56], [0, 0.72, 2.64]], [0.28, 0.225, 0.175, 0.135, 0.115, 0.1, 0.085, 0.07])
const lip = rod([0, 2.06, 1.6], [0, 1.88, 1.82], 0.11, 0.04), tail = chain(0.04, [[0, 2.36, -1.34], [0.02, 1.9, -1.52], [0.05, 1.2, -1.5]], [0.08, 0.05, 0.03]), tuft = egg([0.06, 1.05, -1.48], [0.05, 0.17, 0.045])
const tusk = both(chain(0.03, [[0.2, 2.16, 1.68], [0.27, 1.88, 2.06], [0.29, 1.8, 2.42], [0.25, 1.9, 2.74]], [0.078, 0.07, 0.052, 0.014]))
const ear = (x, y, z) => { const X = abs(x) - 0.4, Y = y - 2.5, Z = z - 1.1, u = X * 0.62 - Z * 0.78, n = X * 0.78 + Z * 0.62 - 0.03 * sin(u * 11) - 0.05 * sin(Y * 4), q = u - 0.34 + 0.12 * Y * Y, r = 0.42 - 0.16 * clamp(-Y - 0.1, 0, 1); const k = Math.hypot(q / r, (Y + 0.06) / 0.56); return max((k - 1) * 0.4, abs(n) - 0.026 - 0.02 * max(0, 1 - k)) }
const elephant = (x, y, z) => {
  let d = smin(body(x, y, z), legs(x, y, z), 0.16)
  d = smin(d, skull(x, y, z), 0.16); d = smin(d, trunk(x, y, z) + (z > 1.5 ? 0.012 * (1 - ridge(y * 24 + z * 9)) : 0), 0.1); d = smin(d, lip(x, y, z), 0.06)
  d = smin(d, tail(x, y, z), 0.05); d = smin(d, tuft(x, y, z) - 0.01 * ridge(x * 60 + z * 40), 0.03); d = smin(d, ear(x, y, z), 0.05)
  const X = abs(x)
  d = smin(d, egg([0.33, 2.66, 1.55], [0.05, 0.035, 0.06])(X, y, z), 0.02); d = smin(d, rod([0.24, 2.78, 1.6], [0.38, 2.72, 1.42], 0.04, 0.03)(X, y, z), 0.05); d = max(d, -egg([0.36, 2.655, 1.585], [0.02, 0.012, 0.03])(X, y, z))
  // folds of the hide on legs, flanks and neck; nails
  d += 0.007 * (1 - ridge(y * 19 + x * 6 + 2 * sin(z * 5))) * (y < 1.5 ? 1 : 0.35) + 0.004 * sin(x * 23) * sin(y * 21) * sin(z * 19)
  return d
}
const strap = (x, y, z) => min(max(abs(z - 0.28 - 0.1 * (2 - y)) - 0.055, 1.0 - y), max(abs(z + 0.66 - 0.05 * (2 - y)) - 0.055, 1.05 - y), max(abs(y - 1.95 - 0.1 * cos(z * 3)) - 0.045, z - 0.3, -z - 0.66))
const cloth = (x, y, z) => max(abs(z + 0.19) - 0.42, 1.72 - y + 0.05 * abs(sin(z * 15)))
// One pair of the Tetrarchs, 1.3 m high, after the porphyry groups now at San Marco: squat bodies, large heads with staring eyes and flat caps,
// cuirass and cloak pinned on the right shoulder. The bearded elder lays his right hand on the shoulder of the younger, whose right arm goes
// round his back; both grip swords with eagle heads.
const ruler = ({ beard = false, right }) => {
  const groove = (d, t, w, h) => d + h * max(0, 1 - abs(t) / w)
  const torso = join(0.05, egg([0, 0.8, 0], [0.158, 0.21, 0.112]), egg([0, 0.89, -0.005], [0.17, 0.085, 0.098]), rod([-0.145, 0.915, -0.005], [0.145, 0.915, -0.005], 0.056, 0.056), egg([0, 0.68, 0.005], [0.142, 0.1, 0.112]))
  const neck = rod([0, 0.93, 0], [0, 1.03, 0.012], 0.062, 0.058), head = join(0.03, egg([0, 1.115, 0], [0.091, 0.105, 0.1]), egg([0, 1.055, 0.03], [0.072, 0.068, 0.07]))
  const face = [both(egg([0.037, 1.112, 0.083], [0.0195, 0.0135, 0.0135])), both(rod([0.014, 1.138, 0.1], [0.066, 1.142, 0.076], 0.0085, 0.006)), rod([0, 1.128, 0.098], [0, 1.083, 0.117], 0.0095, 0.0135), both(egg([0.012, 1.08, 0.108], [0.0085, 0.0075, 0.009])), egg([0, 1.055, 0.099], [0.026, 0.0065, 0.009]), egg([0, 1.043, 0.098], [0.021, 0.0068, 0.009]), both(egg([0.094, 1.1, 0], [0.012, 0.03, 0.019]))]
  const cap = (x, y, z) => { const r = Math.hypot(x, (z - 0.002) * 0.95), k = 0.099 + 0.09 * clamp(y - 1.165, 0, 0.12); return max(r - k, abs(y - 1.203) - 0.039, -(max(r - k + 0.014, 1.234 - y))) * 0.9 - 0.005 }
  const leg = both(join(0.03, rod([0.072, 0.46, 0], [0.078, 0.3, 0.012], 0.064, 0.05), rod([0.078, 0.3, 0.008], [0.08, 0.09, -0.004], 0.052, 0.038), egg([0.079, 0.29, 0.035], [0.034, 0.036, 0.028]), egg([0.086, 0.034, 0.05], [0.044, 0.04, 0.1]), egg([0.08, 0.05, -0.02], [0.038, 0.05, 0.045])))
  const boot = both((x, y, z) => max(rod([0.078, 0.3, 0.008], [0.08, 0.09, -0.004], 0.058, 0.044)(x, y, z), abs(y - 0.205) - 0.014))
  const skirt = (y0, y1, a0, a1, n, h, ph) => (x, y, z) => { const t = clamp((y1 - y) / (y1 - y0), 0, 1), k = a0 + (a1 - a0) * t, r = Math.hypot(x, z * 1.32), a = Math.atan2(x, z); return max((r - k - h * t * (1 - ridge((a * n) / 2 + ph)) + h) * 0.8, y0 - y, y - y1) - 0.003 }
  const straps = skirt(0.455, 0.66, 0.148, 0.193, 26, 0.012, 0), tunic = skirt(0.375, 0.6, 0.14, 0.186, 34, 0.011, 0.4)
  const belt = (x, y, z) => max(abs(Math.hypot(x, z * 1.27) - 0.151) - 0.008, abs(y - 0.665) - 0.02), buckle = both(egg([0.0, 0.665, 0.124], [0.024, 0.024, 0.014]))
  // cloak: hangs down the back, round the left shoulder and over the left arm
  const back = (x, y, z) => { const t = clamp((0.95 - y) / 0.75, 0, 1), w = 0.165 + 0.065 * t, c = -0.098 - 0.03 * t + 0.35 * x * x + 0.013 * sin(x * 58 + 2 * t) * t; return max(abs(z - c) - 0.02, abs(x) - w, 0.2 + 0.05 * sin(x * 9) - y, y - 0.955) * 0.75 - 0.005 }
  const drape = (x, y, z) => { const t = torso(x, y, z), e = 0.955 - y + 0.9 * (0.02 - x); return max(abs(t - 0.017 - 0.006 * sin(x * 70 + y * 52)) - 0.009, -0.05 - z, 0.62 * (x < 0.02 ? 0.02 - x : 0) + (x < 0.02 ? e - 0.13 + 0.6 * (0.02 - x) : -1), 0.56 + 0.7 * (0.17 - x) - y) * 0.7 - 0.004 }
  const fall = (x, y, z) => { const t = clamp((0.9 - y) / 0.55, 0, 1), c = 0.202 + 0.014 * t + 0.01 * sin(z * 62 + y * 8); return max(abs(x - c) - 0.017, abs(z + 0.02 - 0.02 * t) - 0.085 - 0.02 * t, 0.36 + 0.4 * abs(z) - y, y - 0.9) * 0.75 - 0.006 }
  const pin = egg([-0.128, 0.945, 0.058], [0.026, 0.026, 0.02])
  const lefty = join(0.02, rod([0.165, 0.905, 0], [0.205, 0.735, 0.03], 0.056, 0.05), rod([0.205, 0.735, 0.03], [0.166, 0.655, 0.146], 0.046, 0.03)), fist = join(0.012, egg([0.158, 0.644, 0.162], [0.031, 0.034, 0.027]))
  const sword = join(0.006, rod([0.161, 0.6, 0.146], [0.215, 0.24, 0.07], 0.025, 0.021), egg([0.216, 0.235, 0.069], [0.027, 0.018, 0.025]), rod([0.128, 0.603, 0.16], [0.192, 0.607, 0.15], 0.011, 0.011), rod([0.16, 0.6, 0.15], [0.146, 0.712, 0.172], 0.0135, 0.0125)), eagle = join(0.008, egg([0.144, 0.724, 0.176], [0.0175, 0.019, 0.023]), rod([0.144, 0.728, 0.194], [0.143, 0.713, 0.213], 0.009, 0.004))
  const arm = join(0.02, rod([-0.165, 0.905, 0], right.elbow, 0.057, 0.05), rod(right.elbow, right.wrist, 0.047, 0.031)), hand = right.hand && egg(right.hand, [0.047, 0.023, 0.03])
  return (x, y, z) => {
    let d = torso(x, y, z)
    d = smin(d, neck(x, y, z), 0.03)
    let h = head(x, y, z)
    if (beard && z > -0.01) { const m = clamp((1.085 - y) / 0.02, 0, 1) * clamp((z - 0.0) / 0.03, 0, 1) * (Math.hypot(x * 0.8, y - 1.049) < 0.021 ? 0 : 1); h -= m * (0.006 + 0.0022 * sin(x * 330) * sin(y * 300 + x * 60)) }
    for (const [i, f] of face.entries()) h = smin(h, f(x, y, z), i === 0 ? 0.004 : i === 2 ? 0.009 : 0.006)
    h = max(h, -egg([0.037, 1.112, 0.0985], [0.005, 0.005, 0.005])(abs(x), y, z)) // pupils
    if (z > 0.05) { h = groove(h, y - 1.152 - 0.12 * abs(x), 0.004, 0.0035); h = groove(h, y - 1.049, 0.0028, 0.005 * (abs(x) < 0.03 ? 1 : 0)) }
    d = smin(d, h, 0.008); d = min(d, cap(x, y, z))
    d = min(d, leg(x, y, z), boot(x, y, z), straps(x, y, z), tunic(x, y, z), belt(x, y, z), buckle(x, y, z))
    d = smin(d, back(x, y, z), 0.012); d = smin(d, drape(x, y, z), 0.006); d = smin(d, fall(x, y, z), 0.01); d = smin(d, pin(x, y, z), 0.004)
    const cuff = (q, y2, z2) => 0.0035 * (1 - ridge((y2 * 40 + z2 * 30 + q * 25)))
    d = smin(d, arm(x, y, z) + cuff(x, y, z), 0.012); if (hand) d = smin(d, hand(x, y, z) + 0.003 * (1 - ridge(z * 210)), 0.008)
    d = smin(d, lefty(x, y, z) + cuff(-x, y, z), 0.012); d = min(d, sword(x, y, z), eagle(x, y, z)); d = smin(d, fist(x, y, z) + 0.0035 * (1 - ridge(y * 190)), 0.004)
    return d
  }
}
const place = (f, X, yaw) => { const c = cos(yaw), s = sin(yaw); return (x, y, z) => { const u = x - X; return f(u * c - z * s, y, u * s + z * c) } }
const elder = place(ruler({ beard: true, right: { elbow: [-0.175, 0.735, 0.105], wrist: [0.075, 0.832, 0.182], hand: [0.128, 0.868, 0.178] } }), -0.178, 0.3)
const younger = place(ruler({ right: { elbow: [-0.24, 0.8, -0.1], wrist: [-0.36, 0.85, -0.12] } }), 0.178, -0.24)
const list = {
  tetrarchs: [(x, y, z) => min(elder(x, y, z), younger(x, y, z)), [-0.52, -0.012, -0.26], [0.52, 1.31, 0.32], 0.0068],
  elephant: [elephant, [-1.2, -0.06, -1.7], [1.2, 3.3, 2.85], 0.036],
  'elephant-gilt': [(x, y, z) => { const b = min(smin(body(x, y, z), legs(x, y, z), 0.16), body(x, y, z) - 0.01); return max(b - 0.024, min(strap(x, y, z), cloth(x, y, z)), -(b + 0.015), 1.22 - y) }, [-1, 1.1, -1.4], [1, 3, 1.4], 0.026],
  'elephant-ivory': [tusk, [-0.42, 1.6, 1.5], [0.42, 2.4, 2.85], 0.022],
  'r-lion': [lion({ sit: false }), [-0.5, -0.03, -1.0], [0.5, 1.45, 1.0], 0.016],
}
for (const [name, [f, lo, hi, cell]] of Object.entries(list)) {
  if (only.length && !only.includes(name)) continue
  const g = new Geom(); let v = '', t = '', n = 0
  g.vertex = (p) => { v += `v ${p[0].toFixed(4)} ${p[1].toFixed(4)} ${p[2].toFixed(4)}\n`; return n++ }; g.face = (a, b, c) => { t += `f ${a + 1} ${b + 1} ${c + 1}\n` }
  sculpt(g.use(M.bronze, 0xffffff), f, lo, hi, cell); writeFileSync(`${dir}/${name}.obj`, v + t); console.log(name, n)
}
