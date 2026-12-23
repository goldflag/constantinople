// Birds of the yards and streets: hen, cock, goose, pigeon. One plan with tables; feathers are painted in overlapping rows, wing and tail feathers are real blades.
import { PI, TAU, DEG, abs, min, max, sin, cos, hypot, sqrt, atan2, floor, clamp, mix, smooth, smin, smax, egg, rod, noise, fbm, loft, rng } from './animals-core.mjs'
import { rows, eye, slit } from './animals-quad.mjs'
import { chain } from './animals-body.mjs'
import { skeleton, BIRD } from './animals-rig.mjs'
import { hex, mix3, scale3 } from './animals-paint.mjs'
import { F } from '../../kit/figures/materials.js'

/** Overlapping rows of feathers: s along the body (towards the tail), w across (metres), size of one feather. Returns { e: distance to the edge 0–1, m: across −1..1, l: along 0 root … 1 tip, id }. */
export function plume(s, w, size, wide = 0.8) {
  let best = null
  const r0 = floor(s / (size * 0.5))
  for (let k = 0; k <= 3; k++) { // the feather lying on top is the one that begins furthest forward … rows further forward cover those behind
    const r = r0 - k, a = s - r * size * 0.5, W = size * wide, off = (r & 1) * 0.5, c = floor(w / W - off + 0.5), b = (w / W - off - c) * 2, l = a / (size * 1.55)
    if (l < 0 || l > 1) continue
    const half = sqrt(max(0, 1 - max(0, (l - 0.35) / 0.65) ** 2)) * 1.12
    if (abs(b) > half) continue
    const e = min((half - abs(b)) * 0.8, (1 - l) * 1.6), h = noise(r * 12.7 + 0.5, c * 7.3 + 0.5, 3.5)
    if (!best || k > best.k) best = { e: clamp(e), m: b, l, id: h, k }
  }
  return best ?? { e: 0, m: 0, l: 0.5, id: 0, k: 0 }
}

/**
 * p: joints as in BIRD, body, neck rows; head { at, turn, rows, features }; leg { drum rows, shank radius, toes: [[angle°, length]…], hallux, web }; wing rows (folded, lying on the side);
 * tail { n, length, width, spread, lift }, colours by paint.
 */
export function bird(p) {
  const J = p.joints, sk = skeleton('bird', J, p.ends), S = p.size ?? 1
  sk.feet = p.feet
  const t = (field, j) => { const [f, y, x = 0] = J[j]; return field.param(x, f, y).t }, parts = []
  const body = loft(rows(p.body), { caps: p.caps ?? [0.5, 0.7] })
  parts.push({ name: 'body', chart: 'body', field: body, bones: (x, f) => { const q = smooth(J.tail[0] + 0.03 * S, J.tail[0] - 0.02 * S, f); return { body: 1 - q, tail: q } }, density: 1 })
  const neck = loft(rows(p.neck), { caps: [0.4, 0.4] }), nt = ['neck1', 'neck2', 'neck3', 'neck4', 'head'].map((j) => t(neck, j)), nc = chain(['body', 'neck1', 'neck2', 'neck3', 'neck4', 'head'], nt, 0.1)
  parts.push({ name: 'neck', chart: 'neck', field: neck, k: p.kNeck ?? 0.035 * S, bones: (x, f, y) => nc(neck.param(x, f, y).t), density: 1.15 })
  const Hd = p.head, hl = loft(Hd.rows.map(([s, a, b, w]) => ({ t: [s, a], b: [s, b], w, c: 0.5, e: 2 })), { caps: [0.5, 0.6] }), C = cos(Hd.turn), D = sin(Hd.turn)
  const toHead = (f, y) => { const a = f - Hd.at[0], b = y - Hd.at[1]; return [a * C + b * D, b * C - a * D] }, fromHead = (s, v) => [Hd.at[0] + s * C - v * D, Hd.at[1] + s * D + v * C]
  const hf = (x, s, v) => { let d = hl(x, s, v); for (const q of Hd.features) d = q.cut ? smax(d, -q.f(x, s, v, d), q.k) : smin(d, q.f(x, s, v, d), q.k); return d }
  const headField = Object.assign((x, f, y) => { const [s, v] = toHead(f, y); return hypot(max(s - Hd.reach, -s - 0.03 * S, 0), max(abs(v) - 0.06 * S, 0)) > max(0.02, 0.014 * S) ? max(0.013 * S, 0.012, hypot(f - Hd.at[0], y - Hd.at[1], x) - Hd.reach) : hf(x, s, v) }, { param: (x, f, y) => hl.param(x, ...toHead(f, y)) })
  parts.push({ name: 'head', chart: 'head', field: headField, k: 0.012 * S, soft: 0.005 * S, density: 1.7, bones: (x, f, y) => { const [s, v] = toHead(f, y), j = smooth(0.0008, -0.0008, v - Hd.mouth(s)) * smooth(Hd.gape, Hd.gape + 0.008 * S, s); return { head: 1 - j, beak: j } } })
  const wing = loft(rows(p.wing), { caps: [0.5, 0.35] }), wt = ['wing1', 'wing2', 'wing3'].map((j) => t(wing, j)), wc = chain(['wing1', 'wing2', 'wing3'], [wt[1], wt[2]], 0.12)
  parts.push({ name: 'wing', chart: 'wing', field: wing, k: 0.006 * S, soft: 0.004 * S, bones: (x, f, y) => wc(wing.param(x, f, y).t), density: 1, side: (x, f, y) => wing.param(x, f, y).a > 0 })
  // drumstick, bare shank, toes
  const L = p.leg, K = J.tibia, A = J.tarsus, G = J.toes, drum = loft(rows(L.drum), { caps: [0.4, 0.4] })
  parts.push({ name: 'drum', chart: 'drum', field: drum, k: 0.02 * S, soft: 0.006 * S, bones: (x, f, y) => { const q = smooth(K[1] + 0.02 * S, K[1] - 0.02 * S, y); return { femur: (1 - q) * 0.6, body: (1 - q) * 0.4, tibia: q } }, density: 0.7 })
  const toe = (deg, len, r) => { const a = deg * DEG, e = [G[0] + cos(a) * len, 0.002 * S, G[2] + sin(a) * len], m = [G[0] + cos(a) * len * 0.45, r * 1.25, G[2] + sin(a) * len * 0.45]; const q = [rod([G[0], G[1] * 0.75, G[2]], m, r * 1.15, r * 1.05), rod(m, [e[0], r * 0.9, e[2]], r * 1.05, r * 0.72), rod([e[0], r * 0.8, e[2]], [G[0] + cos(a) * (len + r * 2.4), r * 0.25, G[2] + sin(a) * (len + r * 2.4)], r * 0.6, r * 0.2)]; return (x, f, y) => min(q[0](x, f, y), q[1](x, f, y), q[2](x, f, y)) }
  const toes = L.toes.map(([a, l]) => toe(a, l, L.r * 0.82)), shank = rod(A, [G[0], G[1], G[2]], L.r * 1.05, L.r * 0.95, 0.85), ankle = egg([A[0], A[1], A[2]], [L.r * 1.7, L.r * 1.7, L.r * 1.25])
  const spur = L.spur ? rod([mix(A[0], G[0], 0.6), mix(A[1], G[1], 0.6), G[2] - L.r], [mix(A[0], G[0], 0.6) - 0.012, mix(A[1], G[1], 0.6) + 0.003, G[2] - L.r * 2.4], L.r * 0.5, L.r * 0.12) : null
  const web = L.web ? (x, f, y) => { const a = atan2(x - G[2], f - G[0]), r = hypot(x - G[2], f - G[0]), l = L.toes[0][1] * (0.86 - 0.1 * abs(cos(a * 3.3))); return max(r - l, abs(a) - L.web * DEG, abs(y - L.r * 0.55) - 0.0011) } : null
  const foot = (x, f, y) => { if (hypot(x - G[2], f - G[0]) > 0.12 * S + 0.02 || y > A[1] + 0.03) return hypot(max(hypot(x - G[2], f - G[0]) - 0.1 * S, 0), max(y - A[1], 0)) + 0.01; let d = smin(shank(x, f, y), ankle(x, f, y), 0.006 * S); for (const q of toes) d = smin(d, q(x, f, y), 0.004 * S); if (web) d = smin(d, web(x, f, y), 0.003 * S); if (spur) d = min(d, spur(x, f, y)); return d }
  parts.push({ name: 'foot', chart: 'foot', field: foot, k: 0.005 * S, soft: 0.003 * S, bones: (x, f, y) => { const q = smooth(G[1] * 1.35, G[1] * 0.6, y), a = smooth(A[1] - 0.004 * S, A[1] + 0.006 * S, y); return { toes: q, tarsus: (1 - q) * (1 - a), tibia: (1 - q) * a } }, density: 0.8,
    side: (x) => x > G[2], uv: (x, f, y, n) => { const q = smooth(G[1] * 1.4, G[1] * 0.9, y); return y > G[1] ? [A[1] - y, (f - G[0]) * 1.2 + 0.02] : [A[1] - G[1] + 0.01 + hypot(f - G[0], x - G[2]), 0.02 + atan2(f - G[0], abs(x - G[2]) + 0.002) * 0.02] } })
  return { sk, parts, toHead, fromHead, body, neck, wing, drum, head: headField }
}
/** One feather as a bent blade: root, direction, up (its upper side), length, width; bones. */
export function blade(g, o, dir, up, len, wide, { curl = 0, seg = 4, tint = 0xffffff, both = true, twist = 0 } = {}) {
  const l = hypot(...dir), d = dir.map((q) => q / l), k = up[0] * d[0] + up[1] * d[1] + up[2] * d[2]
  let u = up.map((q, i) => q - d[i] * k); const ul = hypot(...u); u = u.map((q) => q / ul)
  const s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
  g.use(F.feather, tint, 'coat')
  g.sheet(2, seg, (a, b) => { const w = (a - 0.5) * 2, W = wide * 0.5 * (b < 0.12 ? mix(0.35, 1, b / 0.12) : sqrt(max(0.0, 1 - max(0, (b - 0.72) / 0.29) ** 2))), z = len * b, c = curl * len * b * b - abs(w) * W * 0.28; return [0, 1, 2].map((i) => o[i] + d[i] * z + s[i] * w * W + u[i] * c) }, { both, uv: (a, b) => [a * 0.98 + 0.01, b * 0.98 + 0.01] })
}

// ---- hen ------------------------------------------------------------------------------------------------------------------------
const mouthH = (s) => -0.0068 - 0.1 * max(0, s - 0.02)
const henEye = eye({ s: 0.0045, v: 0.0008, x: 0.0105, r: 0.0042, ahead: 0.25, up: 0.05, open: [0.98, 0.86], lid: 0.12, brow: 0 })
const henSpec = (cock) => ({
  size: 1,
  joints: { body: [0, 0.215], neck1: [0.085, 0.245], neck2: [0.108, 0.29], neck3: [0.112, 0.33], neck4: [0.112, 0.36], head: [0.114, 0.383], beak: [0.128, 0.378], tail: [-0.095, 0.245], wing1: [0.075, 0.255, 0.055], wing2: [0.02, 0.245, 0.064], wing3: [-0.05, 0.235, 0.055],
    femur: [0.0, 0.2, 0.03], tibia: [0.047, 0.152, 0.042], tarsus: [-0.022, 0.088, 0.036], toes: [0.008, 0.0125, 0.036] },
  ends: { head: [0.16, 0.378], beak: [0.155, 0.372], tail: [-0.2, 0.32], wing3: [-0.11, 0.225, 0.04], toes: [0.05, 0.003, 0.036] },
  feet: { H: { toe: 0.064, heel: -0.012, couple: 0.55, min: -60 } },
  body: [[-0.132, 0.288, -0.118, 0.238, 0.022], [-0.1, 0.292, -0.092, 0.185, 0.047], [-0.045, 0.281, -0.045, 0.143, 0.068], [0.015, 0.28, 0.02, 0.128, 0.0745], [0.065, 0.285, 0.075, 0.139, 0.066], [0.098, 0.285, 0.115, 0.17, 0.05], [0.115, 0.265, 0.13, 0.205, 0.032]],
  neck: [[0.04, 0.275, 0.128, 0.185, 0.05], [0.066, 0.312, 0.138, 0.245, 0.0385], [0.081, 0.345, 0.137, 0.295, 0.029], [0.09, 0.372, 0.135, 0.335, 0.0225], [0.096, 0.393, 0.133, 0.362, 0.0178], [0.104, 0.402, 0.131, 0.374, 0.0155]],
  head: { at: [0.118, 0.386], turn: -6 * DEG, reach: 0.075, gape: 0.012, mouth: mouthH,
    rows: [[-0.016, 0.009, -0.011, 0.0115], [-0.006, 0.0155, -0.0155, 0.0152], [0.006, 0.0135, -0.0145, 0.0142], [0.0155, 0.0065, -0.0125, 0.0092], [0.022, 0.003, -0.0118, 0.0064], [0.031, 0.0002, -0.0105, 0.0043], [0.0395, -0.0045, -0.0095, 0.0018]],
    features: [
      ...henEye.features,
      { k: 0.002, f: egg([-0.0075, -0.0045, 0.0142], [0.0042, 0.0052, 0.0016]) }, // ear lobe
      { k: 0.0015, f: (x, s, v) => { const c = cock ? 1.55 : 0.95, t = clamp((s + 0.017) / 0.036), top = 0.0135 + c * (0.013 * sin(PI * clamp(t * 1.08)) + 0.006 * abs(sin(PI * t * 4.5 + 0.3))); return max(abs(x) - 0.0016, v - top, 0.008 - v, -0.021 * (cock ? 1.25 : 1) - s, s - 0.019 - 0.25 * (0.012 - v)) } }, // comb
      { k: 0.002, f: (x, s, v) => { const c = cock ? 1.7 : 1; return egg([0.012, -0.0155 - 0.0085 * c, 0.0042], [0.0058 * sqrt(c), 0.0105 * c, 0.0022])(x, s, v) } }, // wattles
      slit(mouthH, 0.012, 0.06, { half: 0.0004, deep: 0.003, k: 0.0008 }), { cut: true, k: 0.0006, f: egg([0.0235, -0.0008, 0.0062], [0.0022, 0.0008, 0.0016]) },
    ] },
  leg: { r: 0.0056, spur: cock, drum: [[0.052, 0.205, -0.028, 0.2, 0.026, 0.036], [0.052, 0.165, -0.026, 0.16, 0.0235, 0.04], [0.026, 0.13, -0.022, 0.125, 0.0165, 0.039], [0.0, 0.1, -0.024, 0.096, 0.0095, 0.037], [-0.012, 0.089, -0.028, 0.086, 0.0065, 0.036]], toes: [[0, 0.046], [38, 0.037], [-34, 0.039], [172, 0.017]] },
  wing: [[0.092, 0.268, 0.086, 0.215, 0.012, 0.052], [0.045, 0.275, 0.036, 0.186, 0.0135, 0.064], [-0.01, 0.268, -0.022, 0.183, 0.0135, 0.0645], [-0.065, 0.258, -0.077, 0.198, 0.011, 0.052], [-0.118, 0.25, -0.122, 0.222, 0.006, 0.034]],
})
export function hen({ id = 'hen', cock = false } = {}) {
  const spec = henSpec(cock), Q = bird(spec), { toHead } = Q, J = spec.joints
  const finish = (x, f, y, d) => max(d, 0.0003 - y)
  const brown = hex(cock ? '#6e2c14' : '#75523a'), light = hex(cock ? '#b06c26' : '#a98a62'), dark = hex(cock ? '#14181a' : '#33231a'), green = hex('#12302a'), red = hex('#a31f1a'), horn = hex('#8f7a55'), leg = hex('#a08a5a')
  const featherAt = (label, x, f, y) => {
    const q = label === 'neck' ? Q.neck.param(x, f, y) : label === 'wing' ? Q.wing.param(x, f, y) : label === 'drum' ? Q.drum.param(x, f, y) : Q.body.param(x, f, y), a = q.a * q.r
    if (label === 'neck') return plume(1 - q.s, a, cock ? 0.021 : 0.015, 0.42)
    if (label === 'wing') return plume(q.s, a, 0.021, 0.85)
    if (label === 'drum') return plume(q.s, a, 0.011, 0.8)
    return plume(1 - q.s, a, 0.0185, 0.95)
  }
  const paint = (x, f, y, lab) => {
    const b = lab.replace(/[+-]$/, ''), n = fbm(x * 60, f * 60, y * 60, 3)
    let c = brown, rough = 0.62, hair = 0.8, amp = 0.8, h = 0
    if (b === 'body' || b === 'neck' || b === 'wing' || b === 'drum') {
      const p = featherAt(b, x, f, y), shaft = smooth(0.09, 0.03, abs(p.m)), rim = smooth(0.3, 0.12, p.e)
      if (cock) {
        c = b === 'neck' ? mix3(light, brown, 0.35 + 0.4 * p.id) : b === 'wing' ? (Q.wing.param(x, f, y).t < 0.5 ? brown : mix3(dark, green, 0.6)) : f < 0.03 && y > 0.235 ? mix3(brown, light, 0.45) : mix3(dark, green, 0.35 + 0.3 * p.id)
        c = mix3(c, dark, b === 'neck' ? shaft * 0.7 : 0); rough = 0.42
      } else {
        // partridge pattern: light shaft, dark pencilling inside a pale rim; breast salmon, hackle striped
        c = mix3(brown, light, 0.3 + 0.35 * p.id + 0.3 * n)
        const pencil = smooth(0.1, 0.7, sin(p.e * 24)) * 0.45
        if (b === 'neck') c = mix3(mix3(light, hex('#c4a26c'), 0.4), dark, smooth(0.5, 0.15, abs(p.m)) * 0.75)
        else if (b === 'body' && y < 0.23) c = mix3(c, hex('#b8875a'), 0.65)
        else c = mix3(c, dark, pencil * (b === 'wing' ? 0.9 : 0.7))
        c = mix3(c, hex('#e0c491'), shaft * 0.35)
      }
      c = scale3(c, mix(0.55, 1.05, smooth(0.02, 0.3, p.e)) * (0.9 + 0.12 * p.id) * mix(0.8, 1.06, p.l))
      if (!cock) c = mix3(c, scale3(light, 1.15), rim * smooth(0.02, 0.1, p.e) * 0.35)
      h = 0.0009 * p.l * smooth(0, 0.12, p.e) + 0.0002 * shaft; amp = 0.55
      if (b === 'body' && y < 0.17 && f < 0.02) c = mix3(c, hex('#c9b08c'), cock ? 0 : 0.5)
    } else if (b === 'head') {
      const [s, v] = toHead(f, y), beak = smooth(0.0145, 0.0175, s + max(0, v) * 0.4) * smooth(-0.0165, -0.0125, v), comb = smooth(0.0125, 0.0145, v - 0.12 * max(0, -s)) * smooth(0.004, 0.0025, x) + smooth(-0.0155, -0.0165, v) * smooth(0.003, 0.006, s), face = smooth(0.0165, 0.0125, hypot(s - 0.004, v + 0.001))
      const p = plume(0.05 - s, atan2(x, v) * 0.014, 0.007, 0.6)
      c = scale3(mix3(cock ? light : light, brown, 0.45 + 0.3 * p.id), mix(0.7, 1.05, p.e)); h = 0.0003 * p.l
      const skin = clamp(max(face * 0.95, comb))
      c = mix3(c, scale3(red, 0.85 + 0.35 * n + 0.15 * noise(x * 900, s * 900, v * 900)), skin); rough = mix(rough, 0.55, skin); amp = 1 - skin
      h = mix(h, 0.00025 * noise(x * 700, s * 700, v * 700), skin)
      if (hypot(s + 0.0075, v + 0.0045) < 0.0065 && x > 0.0125) c = mix3(c, hex('#c9b7a0'), smooth(0.0062, 0.0045, hypot(s + 0.0075, (v + 0.0045) * 0.85)))
      c = mix3(c, mix3(horn, hex('#5a4630'), smooth(0.02, 0.034, s) * 0.6), beak); rough = mix(rough, 0.35, beak); amp *= 1 - beak
      c = mix3(c, hex('#2a120c'), smooth(0.0007, 0.0002, abs(v - mouthH(s))) * smooth(0.012, 0.015, s) * 0.8)
    } else if (b === 'foot') {
      // scutes: rows of scales down the shank and along the toes
      const [G, A] = [J.toes, J.tarsus], d = y > G[1] ? A[1] - y : A[1] - G[1] + hypot(f - G[0], x - G[2]), k = d / 0.0042, e = abs(k - floor(k) - 0.5) * 2, claw = y < G[1] * 1.2 ? smooth(0.0445, 0.047, hypot(f - G[0], x - G[2])) : 0
      c = scale3(mix3(leg, hex('#7a6a48'), 0.4 * n + 0.3), mix(1.06, 0.68, smooth(0.75, 1, e))); h = 0.0003 * sqrt(max(0, 1 - e * e)); rough = 0.55; amp = 0; c = mix3(c, hex('#4a3d2a'), claw); c = mix3(c, hex('#8a7356'), smooth(0.01, 0, y) * 0.4)
    }
    return { c, rough, hair, amp, h }
  }
  const flow = (x, f, y, l) => { const b = l.replace(/[+-]$/, ''); return b === 'neck' ? [0.05, -0.35, -1] : b === 'head' ? [0.1, -1, -0.2] : b === 'drum' ? [0, -0.4, -1] : b === 'foot' ? [0, 0, -1] : [0.05, -1, 0.08] }
  const back = mix3(dark, brown, 0.3)
  const extras = (g, l) => {
    if (l > 1) { if (l === 2) for (let i = 0; i < 3; i++) for (const s of [1, -1]) { if (i === 0 && s < 0) continue; g.on('tail'); blade(g, [-0.095, 0.265, i * 0.006 * s], [-1, cock ? 1.1 : 0.62 + 0.1 * i, (i * 0.22) * s], [0.3, 1, i * 0.4 * s], cock ? 0.2 : 0.125, 0.05, { seg: 1, tint: cock ? 0x14221e : 0x755a42 }) } return }
    // tail: pairs of blades, folded roof-like; the cock has long sickles
    const T = (a) => a.map((v) => Math.round(v))
    for (let i = l ? 1 : 0; i < 7; i += l ? 2 : 1) for (const s of i ? [1, -1] : [1]) {
      const a = i / 6; g.on('tail')
      blade(g, [-0.09 - 0.01 * a, 0.272 - 0.03 * a, 0.004 * i * s], [-1, (cock ? 1.0 : 0.78) - 0.42 * a, 0.12 * i * s * 0.6], [0.35, 1, (0.25 + 0.9 * a) * s], (cock ? 0.15 : 0.122) - 0.018 * a, l ? 0.05 : 0.036, { seg: l ? 2 : 3, tint: cock ? 0x131d1b : T([128 - 24 * a, 98 - 16 * a, 72]) })
    }
    if (cock) for (let i = 0; i < (l ? 3 : 7); i++) for (const s of [1, -1]) { const L = 0.27 - 0.026 * i; g.on('tail'); sickle(g, [-0.092 + 0.004 * i, 0.28 - 0.004 * i, (0.004 + 0.0045 * i) * s], L, 0.026 - 0.0012 * i, 0.16 * (i + 0.6) * s, l ? 4 : 7) }
    // folded flight feathers under the wing's edge
    for (let i = 0; i < (l ? 2 : 5); i++) for (const s of [1, -1]) { g.on({ ['wing3.' + (s > 0 ? 'R' : 'L')]: 1 }); blade(g, [-0.045 - 0.004 * i, 0.226 - 0.0055 * i, (0.0625 - 0.001 * i) * s], [-1, 0.06 - 0.03 * i, -0.24 * s], [0, 0.35, s], 0.092 - 0.006 * i, 0.018, { seg: 2, tint: cock ? 0x2a1a14 : T([132, 104, 76]) }) }
  }
  const sickle = (g, o, L, wide, side, seg) => { g.use(F.feather, 0x12201c, 'coat'); const at = (t) => { const a = 1.25 - 2.3 * t; return [o[0] - L * (0.62 * t + 0.12 * sin(t * PI)), o[1] + L * (0.95 * t - 0.98 * t * t + 0.12 * sin(t * PI)), o[2] + side * L * t * 0.5] }; g.sheet(2, seg, (a, b) => { const p = at(b), q = at(b + 0.01), d = [q[0] - p[0], q[1] - p[1]], l = hypot(...d), w = (a - 0.5) * wide * sqrt(max(0, 1 - (max(0, b - 0.55) / 0.46) ** 2)); return [p[0] - (d[1] / l) * w, p[1] + (d[0] / l) * w, p[2] + (0.5 - abs(a - 0.5)) * 0.004 * sign1(side)] }, { both: true }) }
  const sign1 = (v) => (v < 0 ? -1 : 1)
  return {
    id, rig: 'hen', sk: Q.sk, parts: Q.parts, finish, height: cock ? 0.45 : 0.4, cell: 0.0011, box: [[0.085, -0.16, -0.003], [0.085, 0.185, 0.45]], material: id, soft: 0.004, spread: 0.0025, fine: 0.25, detail: 0.0005, tris: [7000, 2100, 480, 100],
    importance: (x, f, y) => (f > 0.09 && y > 0.355 ? (y > 0.398 ? 26 : 14) : y < 0.09 ? 9 : 1), stretch: 3e-4, paint, flow, extras,
    hair: { fine: 0.1, lock: 0.05, relief: 0.14, L: 7 }, ao: [[0.003, 0.5], [0.009, 0.55], [0.027, 0.5], [0.06, 0.4]], eye: { ...henEye.ball, kind: 5, frame: Q.fromHead, turn: spec.head.turn },
    beakTip: Q.fromHead(0.0405, -0.0075), roles: [id], dyes: { coat: cock ? ['#ffffff'] : ['#ffffff', '#e8d6c0', '#cfa984', '#fff2df', '#9a8068', '#d8d4cc'] }, Q,
  }
}
// ---- goose, grey with pale feather rims, like the greylag it comes from ------------------------------------------------------------------------------------
const mouthO = (s) => -0.0088 - 0.05 * max(0, s - 0.04)
const gooseEye = eye({ s: 0.007, v: 0.0065, x: 0.0205, r: 0.006, ahead: 0.25, up: 0.05, open: [0.98, 0.84], lid: 0.12, brow: 0 })
const gooseSpec = {
  size: 1.9, kNeck: 0.06,
  joints: { body: [0, 0.34], neck1: [0.17, 0.385], neck2: [0.228, 0.465], neck3: [0.24, 0.555], neck4: [0.247, 0.635], head: [0.257, 0.695], beak: [0.29, 0.692], tail: [-0.2, 0.36], wing1: [0.14, 0.4, 0.09], wing2: [0.02, 0.39, 0.108], wing3: [-0.12, 0.37, 0.09],
    femur: [0.01, 0.3, 0.055], tibia: [0.062, 0.22, 0.075], tarsus: [-0.02, 0.122, 0.066], toes: [0.015, 0.018, 0.063] },
  ends: { head: [0.35, 0.69], beak: [0.34, 0.685], tail: [-0.33, 0.4], wing3: [-0.27, 0.36, 0.05], toes: [0.09, 0.004, 0.063] },
  feet: { H: { toe: 0.118, heel: -0.008, couple: 0.55, min: -60 } },
  body: [[-0.27, 0.412, -0.25, 0.352, 0.035], [-0.2, 0.43, -0.185, 0.265, 0.082], [-0.08, 0.438, -0.08, 0.205, 0.112], [0.04, 0.44, 0.05, 0.19, 0.12], [0.13, 0.445, 0.15, 0.21, 0.106], [0.19, 0.438, 0.22, 0.255, 0.08], [0.225, 0.41, 0.255, 0.31, 0.05]],
  neck: [[0.1, 0.44, 0.235, 0.29, 0.075], [0.158, 0.475, 0.26, 0.37, 0.055], [0.194, 0.53, 0.27, 0.45, 0.04], [0.209, 0.6, 0.272, 0.55, 0.0325], [0.22, 0.67, 0.28, 0.63, 0.028], [0.234, 0.712, 0.287, 0.668, 0.0265]],
  head: { at: [0.262, 0.703], turn: -8 * DEG, reach: 0.135, gape: 0.03, mouth: mouthO,
    rows: [[-0.028, 0.018, -0.02, 0.02], [-0.01, 0.029, -0.027, 0.0262], [0.012, 0.027, -0.0265, 0.0245], [0.03, 0.019, -0.0225, 0.019], [0.046, 0.0115, -0.0198, 0.0155], [0.065, 0.0035, -0.0175, 0.0135], [0.082, -0.0025, -0.0155, 0.0118], [0.091, -0.007, -0.0125, 0.0075]],
    features: [...gooseEye.features, slit(mouthO, 0.03, 0.12, { half: 0.0007, deep: 0.005, k: 0.0013 }), { cut: true, k: 0.001, f: egg([0.052, 0.0, 0.0145], [0.0055, 0.0017, 0.003]) }] },
  leg: { r: 0.0082, web: 38, drum: [[0.075, 0.3, -0.045, 0.3, 0.045, 0.062], [0.07, 0.24, -0.035, 0.24, 0.038, 0.07], [0.04, 0.19, -0.03, 0.185, 0.026, 0.07], [0.006, 0.15, -0.032, 0.145, 0.0165, 0.067], [-0.009, 0.127, -0.033, 0.122, 0.0112, 0.066]], toes: [[0, 0.082], [33, 0.07], [-31, 0.07], [172, 0.018]] },
  wing: [[0.17, 0.418, 0.16, 0.33, 0.02, 0.085], [0.09, 0.43, 0.075, 0.29, 0.022, 0.106], [-0.02, 0.427, -0.04, 0.29, 0.022, 0.107], [-0.13, 0.415, -0.15, 0.31, 0.018, 0.088], [-0.23, 0.402, -0.24, 0.352, 0.011, 0.054], [-0.29, 0.392, -0.295, 0.368, 0.005, 0.03]],
}
/** Painted feathers for the plain-coloured birds: tone per part, pale or dark rim, shaft; returns { c, h, p }. */
const vane = (p, c, { rim = null, rimW = 0.3, shaft = 0.12, deep = 0.0009, dark = 0.6 }) => {
  let q = scale3(c, mix(dark, 1.04, smooth(0.02, 0.28, p.e)) * (0.92 + 0.16 * p.id) * mix(0.84, 1.05, p.l))
  if (rim) q = mix3(q, rim, smooth(rimW, rimW * 0.35, p.e) * smooth(0.0, 0.08, p.e) * smooth(0.45, 0.8, p.l))
  const m = smooth(0.09, 0.03, abs(p.m)); return { c: scale3(q, 1 + shaft * m), h: deep * p.l * smooth(0, 0.12, p.e) + deep * 0.2 * m }
}
const plumage = (Q, sizes) => (label, x, f, y) => {
  const q = label === 'neck' ? Q.neck.param(x, f, y) : label === 'wing' ? Q.wing.param(x, f, y) : label === 'drum' ? Q.drum.param(x, f, y) : Q.body.param(x, f, y), a = q.a * q.r, [n, w, d, b] = sizes
  return { ...plume(label === 'neck' || label === 'body' ? 4 - q.s : q.s, a, label === 'neck' ? n : label === 'wing' ? w * mix(0.75, 1.35, q.t) : label === 'drum' ? d : b, label === 'neck' ? 0.5 : 0.92), t: q.t }
}
const birdFlow = (x, f, y, l) => { const b = l.replace(/[+-]$/, ''); return b === 'neck' ? [0.05, -0.3, -1] : b === 'head' ? [0.1, -1, -0.2] : b === 'drum' ? [0, -0.4, -1] : b === 'foot' ? [0, 0, -1] : [0.05, -1, 0.05] }
const scutes = (J, x, f, y, size, base, dark, reach) => { const G = J.toes, A = J.tarsus, d = y > G[1] ? A[1] - y : A[1] - G[1] + hypot(f - G[0], x - G[2]), k = d / size, e = abs(k - floor(k) - 0.5) * 2, claw = y < G[1] * 1.3 ? smooth(reach, reach * 1.06, hypot(f - G[0], x - G[2])) : 0; return { c: mix3(mix3(scale3(base, mix(1.04, 0.74, smooth(0.75, 1, e))), dark, claw), hex('#8a7356'), smooth(G[1], 0, y) * 0.35), rough: 0.5, hair: 0.5, amp: 0, h: size * 0.06 * sqrt(max(0, 1 - e * e)) } }
export function goose() {
  const Q = bird(gooseSpec), { toHead } = Q, J = gooseSpec.joints, featherAt = plumage(Q, [0.02, 0.042, 0.02, 0.034])
  const grey = hex('#6d645a'), brown = hex('#5a5047'), pale = hex('#bdb3a4'), white = hex('#cfc9bf'), bill = hex('#c0703c'), leg = hex('#b8735a'), nail = hex('#d8cdbd')
  const paint = (x, f, y, lab) => {
    const b = lab.replace(/[+-]$/, ''), n = fbm(x * 30, f * 30, y * 30, 3)
    if (b === 'foot') return scutes(J, x, f, y, 0.0062, leg, hex('#4a3a30'), 0.08)
    if (b === 'head') {
      const [s, v] = toHead(f, y), beak = smooth(0.028, 0.032, s + 0.35 * max(0, v - 0.004) - 0.2 * max(0, -v - 0.012)), tip = smooth(0.083, 0.087, s), line = smooth(0.0012, 0.0004, abs(v - mouthO(s))) * smooth(0.03, 0.034, s), lids = smooth(0.0088, 0.0068, hypot(s - 0.007, v - 0.0065)) * smooth(0.012, 0.018, x)
      let c = scale3(mix3(brown, grey, 0.4 + n), 1); c = mix3(c, white, smooth(0.0, 0.004, abs(s - 0.029) < 0.004 ? 0.004 : 0) * 0 + smooth(0.0045, 0.002, abs(s + 0.35 * max(0, v - 0.004) - 0.026)) * 0.5)
      c = mix3(c, mix3(bill, nail, tip), beak); c = mix3(c, hex('#c06a3a'), lids * 0.9); c = mix3(c, hex('#4a2618'), line * 0.8)
      return { c, rough: mix(0.75, 0.38, beak), hair: 0.5, amp: 0.8 * (1 - max(beak, lids)), h: 0 }
    }
    const p = featherAt(b, x, f, y); let q
    const up = smooth(-0.02, 0.05, (f - 0.1675) * 0.743 + (y - 0.365) * 0.669 + n * 0.015), plain = mix3(mix3(grey, pale, 0.35 + 0.3 * n), mix3(grey, brown, 0.5 + 0.4 * n), up)
    if (b === 'neck') { const a = Q.neck.param(x, f, y), groove = 0.5 + 0.5 * sin(a.a * 26 + a.s * 30), k = up * smooth(0.4, 0.5, y), v = vane(p, plain, { rim: pale, rimW: 0.3, deep: 0.0011, dark: 0.75 }); q = { c: mix3(v.c, scale3(plain, mix(0.78, 1.06, groove)), k), h: mix(v.h, 0.0012 * groove, k) } }
    else if (b === 'wing') q = vane(p, mix3(mix3(grey, brown, clamp(0.35 + n)), hex('#3f3831'), smooth(0.72, 0.9, p.t)), { rim: pale, rimW: 0.26, deep: 0.0016 })
    else { const belly = smooth(0.29, 0.23, y + n * 0.05) * smooth(0.12, -0.05, f) + smooth(-0.17, -0.22, f) * smooth(0.42, 0.38, y); q = vane(p, mix3(plain, white, clamp(b === 'drum' ? 0.55 + belly : belly)), { rim: pale, rimW: 0.3, deep: 0.0012, dark: 0.72 }) }
    return { c: q.c, rough: 0.68, hair: 0.8, amp: 0.55, h: q.h }
  }
  const extras = (g, l) => {
    if (l > 1) return
    for (let i = l ? 1 : 0; i < 6; i += l ? 2 : 1) for (const s of i ? [1, -1] : [1]) { g.on('tail'); blade(g, [-0.215 - 0.004 * i, 0.392 - 0.006 * i, 0.011 * i * s], [-1, 0.18 - 0.02 * i, 0.13 * i * s], [0.15, 1, 0.12 * i * s], 0.125 - 0.007 * i, 0.044, { seg: 2, tint: i % 2 ? 0x8c8378 : 0xc9c1b4 }) }
    for (let i = 0; i < (l ? 2 : 5); i++) for (const s of [1, -1]) { g.on({ ['wing3.' + (s > 0 ? 'R' : 'L')]: 1 }); blade(g, [-0.14 - 0.012 * i, 0.372 - 0.011 * i, (0.083 - 0.004 * i) * s], [-1, 0.12 - 0.02 * i, -0.34 * s], [0, 0.4, s], 0.19 - 0.013 * i, 0.034, { seg: 2, tint: 0x5e554b }) }
  }
  return {
    id: 'goose', rig: 'goose', sk: Q.sk, parts: Q.parts, finish: (x, f, y, d) => max(d, 0.0004 - y), height: 0.73, cell: 0.0021, box: [[0.145, -0.32, -0.006], [0.145, 0.38, 0.76]], material: 'goose', soft: 0.007, spread: 0.004, fine: 0.45, detail: 0.0009, tris: [7000, 2100, 480, 110],
    importance: (x, f, y) => (y > 0.66 ? 9 : y < 0.12 ? 5 : 1), stretch: 1e-4, paint, flow: birdFlow, extras, hair: { fine: 0.08, lock: 0.04, relief: 0.1, L: 7 }, ao: [[0.005, 0.5], [0.016, 0.55], [0.048, 0.5], [0.11, 0.4]], eye: { ...gooseEye.ball, kind: 6, frame: Q.fromHead, turn: gooseSpec.head.turn },
    beakTip: Q.fromHead(0.093, -0.011), roles: ['goose'], dyes: { coat: ['#ffffff', '#fff6ea', '#e6dccf', '#f4f0ea'] }, Q,
  }
}

// ---- pigeon: the blue rock with two bars. On the ground the wings are the folded shell; for flight it has open wings on the bones wing2 and wing3 ------------
const mouthPi = (s) => -0.0028 - 0.08 * max(0, s - 0.018)
const pigeonEye = eye({ s: 0.0026, v: 0.0016, x: 0.0084, r: 0.0031, ahead: 0.25, up: 0.05, open: [0.98, 0.88], lid: 0.12, brow: 0 })
const pigeonSpec = {
  size: 0.55, kNeck: 0.022,
  joints: { body: [0, 0.12], neck1: [0.053, 0.14], neck2: [0.07, 0.16], neck3: [0.077, 0.178], neck4: [0.079, 0.192], head: [0.082, 0.204], beak: [0.096, 0.2025], tail: [-0.07, 0.117], wing1: [0.045, 0.142, 0.03], wing2: [0.036, 0.148, 0.022], wing3: [0.05, 0.149, 0.13],
    femur: [0, 0.1, 0.017], tibia: [0.022, 0.074, 0.022], tarsus: [-0.009, 0.036, 0.02], toes: [0.004, 0.0066, 0.0195] },
  ends: { head: [0.115, 0.2], beak: [0.112, 0.2], tail: [-0.17, 0.105], wing3: [0.0, 0.149, 0.32], toes: [0.027, 0.0015, 0.0195] },
  feet: { H: { toe: 0.033, heel: -0.01, couple: 0.55, min: -60 } },
  body: [[-0.095, 0.127, -0.09, 0.107, 0.014], [-0.06, 0.14, -0.055, 0.087, 0.027], [-0.02, 0.151, -0.02, 0.071, 0.0375], [0.02, 0.157, 0.025, 0.069, 0.041], [0.05, 0.16, 0.06, 0.083, 0.036], [0.068, 0.153, 0.081, 0.105, 0.026]],
  neck: [[0.03, 0.156, 0.085, 0.1, 0.029], [0.044, 0.171, 0.091, 0.13, 0.024], [0.055, 0.187, 0.0935, 0.155, 0.0188], [0.061, 0.2, 0.0945, 0.177, 0.0148], [0.0675, 0.2105, 0.0955, 0.19, 0.0128]],
  head: { at: [0.084, 0.206], turn: -6 * DEG, reach: 0.045, gape: 0.0085, mouth: mouthPi,
    rows: [[-0.011, 0.007, -0.008, 0.0085], [-0.003, 0.0115, -0.0105, 0.0112], [0.006, 0.0095, -0.0095, 0.0102], [0.0125, 0.0045, -0.0076, 0.0063], [0.018, 0.0016, -0.0062, 0.0038], [0.025, 0.0002, -0.0056, 0.0028], [0.031, -0.0033, -0.0055, 0.0014]],
    features: [...pigeonEye.features, { k: 0.001, f: egg([0.0165, 0.0022, 0.0018], [0.0032, 0.0017, 0.0017]) }, slit(mouthPi, 0.0085, 0.05, { half: 0.00025, deep: 0.0016, k: 0.0005 })] },
  leg: { r: 0.0027, drum: [[0.024, 0.1, -0.016, 0.1, 0.014, 0.019], [0.023, 0.08, -0.014, 0.078, 0.0125, 0.021], [0.012, 0.06, -0.013, 0.056, 0.009, 0.021], [-0.001, 0.043, -0.014, 0.04, 0.0052, 0.0205], [-0.006, 0.037, -0.0122, 0.035, 0.0036, 0.02]], toes: [[0, 0.0235], [40, 0.019], [-36, 0.0195], [175, 0.0125]] },
  wing: [[0.06, 0.149, 0.054, 0.112, 0.007, 0.029], [0.03, 0.1545, 0.022, 0.095, 0.008, 0.0385], [-0.015, 0.149, -0.025, 0.095, 0.008, 0.0378], [-0.06, 0.137, -0.07, 0.101, 0.0065, 0.028], [-0.11, 0.124, -0.115, 0.107, 0.004, 0.017], [-0.14, 0.115, -0.143, 0.107, 0.002, 0.01]],
}
export function pigeon() {
  const Q = bird(pigeonSpec), { toHead } = Q, J = pigeonSpec.joints, featherAt = plumage(Q, [0.0085, 0.017, 0.008, 0.0125])
  // the folded wing moves with wing1 alone, the others carry the open wing
  Q.parts.find((p) => p.name === 'wing').bones = () => ({ wing1: 1 })
  const wingField = Q.parts.find((p) => p.name === 'wing').field
  const blue = hex('#7f8790'), light = hex('#a0a7ad'), slate = hex('#4a4f57'), black = hex('#22242a'), green = hex('#31574a'), purple = hex('#5a3f5e'), leg = hex('#a04a44'), bill = hex('#34302f')
  const paint = (x, f, y, lab) => {
    const b = lab.replace(/[+-]$/, ''), n = fbm(x * 90, f * 90, y * 90, 3)
    if (b === 'foot') return scutes(J, x, f, y, 0.0022, leg, hex('#2a2322'), 0.023)
    if (b === 'head') {
      const [s, v] = toHead(f, y), beak = smooth(0.0115, 0.013, s + max(0, v) * 0.3) * smooth(-0.009, -0.007, v), cere = smooth(0.0042, 0.003, hypot(s - 0.0165, v - 0.002)), lids = smooth(0.0044, 0.0034, hypot(s - 0.0026, v - 0.0016)) * smooth(0.005, 0.008, x)
      let c = mix3(slate, blue, 0.3 + n); c = mix3(c, bill, beak); c = mix3(c, hex('#c9c2ba'), cere); c = mix3(c, hex('#8a7a78'), lids * 0.8)
      return { c, rough: mix(0.6, 0.4, beak), hair: 0.5, amp: 0.8 * (1 - max(beak, cere, lids)), h: 0 }
    }
    const p = featherAt(b, x, f, y); let q
    const collar = smooth(-0.006, 0.012, (f - 0.0575) * 0.7 + (y - 0.1275) * 0.71 + n * 0.006), sheen = mix3(mix3(slate, blue, 0.25), mix3(green, purple, smooth(-0.2, 0.3, noise(f * 60, y * 90, x * 40) + (0.158 - y) * 14)), smooth(0.203, 0.19, y) * 0.75)
    // the rim of the folded wing: body feathers beside it take its colour, so that no border shows where the skins meet
    const cover = mix3(light, blue, 0.4 + 0.4 * n), edge = smooth(0.0055, 0.0008, wingField(x, f, y)) * smooth(0.054, 0.034, f + 0.3 * (0.13 - y)) * smooth(0.99, 0.6, featherAt('wing', x, f, y).t)
    if (b === 'neck') q = vane(p, mix3(mix3(mix3(blue, slate, 0.35), sheen, collar), cover, edge), { deep: 0.0004, dark: 0.75 })
    else if (b === 'wing') { const front = smooth(0.034, 0.054, f + 0.3 * (0.13 - y)), bar = max(smooth(0.045, 0.03, abs(p.t - 0.5 - 0.02 * n)), smooth(0.045, 0.03, abs(p.t - 0.66))) * smooth(0.99, 0.9, p.t); q = vane(p, mix3(mix3(cover, mix3(mix3(blue, slate, 0.35 + 0.4 * n), sheen, collar), front), black, clamp(bar * 0.9 + smooth(0.76, 0.84, p.t) * 0.8)), { deep: 0.0005, dark: 0.78 }) }
    else { const back = smooth(0.13, 0.145, y) * smooth(-0.03, -0.055, f); q = vane(p, mix3(mix3(mix3(mix3(blue, slate, 0.35 + 0.4 * n), hex('#b9bcbe'), back * 0.8), sheen, collar), cover, edge), { deep: 0.0004, dark: 0.78 }) }
    return { c: q.c, rough: b === 'neck' ? 0.38 : 0.62, hair: 0.8, amp: 0.45, h: q.h }
  }
  const extras = (g, l) => {
    if (l > 2) return
    if (l < 2) for (let i = l ? 1 : 0; i < 6; i += l ? 2 : 1) for (const s of i ? [1, -1] : [1]) { g.on('tail'); blade(g, [-0.075 - 0.001 * i, 0.126 - 0.0012 * i, 0.0032 * i * s], [-1, -0.14, 0.04 * i * s], [-0.14, 1, 0.08 * i * s], 0.098 - 0.001 * i, 0.019, { seg: 2, tint: 0x868d96 }) }
    // open wing: one sheet for the arm and its coverts, single quills at the hand
    for (const s of [1, -1]) {
      const S = s > 0 ? 'R' : 'L', skin = (p) => { const q = smooth(0.105, 0.15, abs(p[2])); return { ['wing2.' + S]: 1 - q, ['wing3.' + S]: q } }, lead = curve3([[0.052, 0.02], [0.068, 0.08], [0.062, 0.13], [0.05, 0.19], [0.022, 0.25], [-0.012, 0.3]]), trail = curve3([[-0.058, 0.02], [-0.066, 0.08], [-0.06, 0.13], [-0.03, 0.19], [-0.004, 0.25], [-0.014, 0.303]])
      g.use(F.feather, 0x9aa1a9, 'coat').on(skin)
      g.sheet(l ? 4 : 9, l ? 1 : 3, (a, v) => { const p = lead(a), q = trail(a), k = v * (a > 0.45 ? mix(1, 0.62, smooth(0.45, 1, a)) : 1); return [mix(p[0], q[0], k), 0.149 + 0.007 * sin(v * 2.4) * (1 - a * 0.6), mix(p[1], q[1], k) * s] }, { uv: (a, v) => [0.2 + 0.6 * a, 0.15 + 0.7 * v] })
      if (l < 2) for (let i = 0; i < (l ? 5 : 10); i++) { const a = i / (l ? 4 : 9), p = lead(mix(0.5, 0.97, a)), dir = [mix(-1, 0.05, a), 0, mix(0.25, 1, a)]; g.on(skin); blade(g, [p[0] - 0.012, 0.1475 - 0.0002 * i, p[1] * s], [dir[0], dir[1], dir[2] * s], [0, 1, 0], mix(0.1, 0.075, abs(a - 0.5) * 2), l ? 0.026 : 0.017, { seg: 2, tint: i % 2 ? 0x4a4e56 : 0x5a5f68 }) }
      if (l < 2) for (let i = 0; i < (l ? 4 : 9); i++) { const a = i / (l ? 3 : 8), z = mix(0.024, 0.128, a); g.on(skin); blade(g, [0.0, 0.146, z * s], [-1, 0, 0.12 * a * s], [0, 1, 0], 0.07, l ? 0.052 : 0.036, { seg: 1, tint: i % 2 ? 0x8d949c : 0x80878f }) }
    }
  }
  return {
    id: 'pigeon', rig: 'pigeon', sk: Q.sk, parts: Q.parts, finish: (x, f, y, d) => max(d, 0.0002 - y), height: 0.22, cell: 0.00072, box: [[0.05, -0.155, -0.003], [0.05, 0.125, 0.228]], material: 'pigeon', soft: 0.0026, spread: 0.0016, fine: 0.16, detail: 0.0003, tris: [5200, 1700, 420, 96],
    importance: (x, f, y) => (y > 0.19 ? 9 : y < 0.036 ? 5 : 1), stretch: 5e-4, paint, flow: birdFlow, extras, hair: { fine: 0.07, lock: 0.035, relief: 0.08, L: 6 }, ao: [[0.002, 0.5], [0.006, 0.55], [0.018, 0.5], [0.04, 0.4]], eye: { ...pigeonEye.ball, kind: 8, frame: Q.fromHead, turn: pigeonSpec.head.turn },
    beakTip: Q.fromHead(0.032, -0.0048), roles: ['pigeon'], dyes: { coat: ['#ffffff', '#ffffff', '#e8e4e0', '#c9b4a4', '#a8a6a8', '#fffaf2'] }, Q,
  }
}
const curve3 = (pts) => (t) => { const n = pts.length - 1, q = clamp(t) * n, i = min(floor(q), n - 1), u = q - i, a = pts[max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[min(i + 2, n)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)) }
/** The feather texture: vane with barbs, shaft in the middle. */
