// The common plan of all four-footed animals: tables of cross-sections in, parts with fields, bones and charts out.
import { PI, DEG, abs, min, max, sin, cos, hypot, sqrt, atan2, clamp, mix, smooth, smin, smax, loft, egg, rod, inFrame, fromFrame } from './animals-core.mjs'
import { chain } from './animals-body.mjs'
import { skeleton } from './animals-rig.mjs'

/** Section rows [front/top f, y, back/bottom f, y, half width, x?, widest?, roundness?] → loft stations. */
export const rows = (r, x0 = 0) => r.map(([tf, ty, bf, by, w, x = x0, c, e, eb]) => ({ t: [tf, ty], b: [bf, by], w, x: x ?? x0, c: c ?? undefined, e: e ?? undefined, eb: eb ?? undefined }))

/** Ear as a bent leaf: base point, axis, opening direction (both [f, y, x]), length, widths along it, depth of the hollow. */
export function ear({ at, axis, open, length, width, depth = 0.6, thick = 0.005, tip = 1, fold = 0 }) {
  const nrm = (v) => { const l = hypot(...v); return v.map((q) => q / l) }
  const a = nrm(axis), k = open[0] * a[0] + open[1] * a[1] + open[2] * a[2], n = nrm(open.map((q, i) => q - a[i] * k)), s = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]]
  const m = width.length - 1, W = (t) => { const q = clamp(t) * m, i = min(Math.floor(q), m - 1), u = q - i; return mix(width[i], width[i + 1], u * u * (3 - 2 * u)) }
  const plain = (x, f, y) => { const p = [f - at[0], y - at[1], x - at[2]]; return [p[0] * a[0] + p[1] * a[1] + p[2] * a[2], p[0] * s[0] + p[1] * s[1] + p[2] * s[2], p[0] * n[0] + p[1] * n[1] + p[2] * n[2]] }
  // a tip that hangs forward: the leaf is bent round a small roll of radius r by the angle th, starting at l0
  const l0 = length * (1 - fold), r = 0.13 * length, th = fold ? 2.25 : 0, E = [l0 + r * sin(th), r - r * cos(th)]
  const local = (x, f, y) => {
    const q = plain(x, f, y)
    if (!fold || (q[0] < l0 && q[2] < r * 0.6)) return q
    const [l, u, w] = q, c = [l - l0, w - r], phi = atan2(c[0], -c[1]), far = (l - E[0]) * cos(th) + (w - E[1]) * sin(th), out = -(l - E[0]) * sin(th) + (w - E[1]) * cos(th)
    if (far > 0) return [l0 + r * th + far, u, out]
    return phi > 0 && phi < th ? [l0 + r * phi, u, r - hypot(c[0], c[1])] : q
  }
  const R = length + 0.03
  const field = (x, f, y) => {
    const far = hypot(f - at[0] - a[0] * length * 0.5, y - at[1] - a[1] * length * 0.5, x - at[2] - a[2] * length * 0.5) - R * 0.62 - max(...width)
    if (far > 0.05) return far
    const [l, u, w] = local(x, f, y), t = l / length, q = max(W(t), 0.002), e = clamp(abs(u) / q, 0, 1.6), D = q * depth * (t < 0.3 ? mix(1.9, 1, t / 0.3) : 1), g = D * e * e - D * 0.4
    const side = (abs(u) - q) * 0.8, body = (abs(w - g) - thick * (1.35 - 0.6 * clamp(t))) / sqrt(1 + (2 * D * e / q) ** 2)
    return smax(smax(body, side, thick), max(l - length, -l - length * 0.06), thick)
  }
  field.local = local
  field.axis = a; field.normal = n; field.len = length
  return field
}

/**
 * spec: joints { hips, loin, chest, neck1…, head, jaw, ear, tail1…3, scapula, humerus, radius, 'cannon-fore', 'foot-fore', femur, tibia, 'cannon-hind', 'foot-hind' },
 * trunk, neck, fore, hind, tail: section rows; head: { at: [f, y], turn (rad), rows: [s, top, bottom, half width] }, more: extra parts.
 */
export function quadruped(spec) {
  const J = spec.joints, k = spec.k ?? {}, sk = skeleton('quad', J, spec.ends)
  sk.feet = spec.feet
  const S = spec.size ?? 1 // for blending widths, 1 = donkey
  const t = (field, j) => { const [f, y, x = 0] = J[j]; return field.param(x, f, y).t }
  const parts = []
  const trunk = loft(rows(spec.trunk), { caps: spec.trunkCaps ?? [0.5, 0.5] })
  const spine = chain(['hips', 'loin', 'chest'], spec.spine.at, spec.spine.width)
  parts.push({ name: 'trunk', chart: 'trunk', field: trunk, bones: (x, f) => spine(f), density: spec.density?.trunk ?? 1 })
  const neck = loft(rows(spec.neck), { caps: [0.4, 0.4] }), nt = ['neck1', 'neck2', 'neck3', 'head'].map((j) => t(neck, j))
  const nc = chain(['chest', 'neck1', 'neck2', 'neck3', 'head'], nt, [0.14, 0.12, 0.12, spec.poll ?? 0.09])
  parts.push({ name: 'neck', chart: 'neck', field: neck, k: k.neck ?? 0.11 * S, bones: (x, f, y) => nc(neck.param(x, f, y).t), density: spec.density?.neck ?? 1, favour: spec.favourNeck ?? 0 })
  // head in its own frame: s from the poll to the lips, v towards the forehead
  const H = spec.head, L = H.rows[H.rows.length - 1][0], hl = loft(H.rows.map(([s, a, b, w, c, e, eb]) => ({ t: [s, a], b: [s, b], w, c: c ?? 0.55, e: e ?? 2.2, eb })), { caps: H.caps ?? [0.45, 0.55] })
  const toHead = (f, y) => { const a = f - H.at[0], b = y - H.at[1], C = cos(H.turn), D = sin(H.turn); return [a * C + b * D, b * C - a * D] }
  const feats = (H.features ?? []).map((q) => ({ ...q })), hs = (x, s, v) => { let d = hl(x, s, v); for (const q of feats) d = q.cut ? smax(d, -q.f(x, s, v, d), q.k) : smin(d, q.f(x, s, v, d), q.k); return d }
  hs.param = hl.param
  const inHead = inFrame(H.at, H.turn, hs), headField = Object.assign((x, f, y) => inHead(x, f, y), { param: (x, f, y) => hl.param(x, ...toHead(f, y)) })
  const mouth = H.mouth ?? (() => -1), jawAt = H.jaw ?? [L * 0.25, -1]
  parts.push({ name: 'head', chart: 'head', field: headField, k: k.head ?? 0.05 * S, density: spec.density?.head ?? 1.6, soft: 0.012 * S, favour: spec.favourHead ?? 0,
    bones: (x, f, y) => { const [s, v] = toHead(f, y), j = smooth(0.012 * S, -0.004 * S, v - mouth(s)) * smooth(jawAt[0], jawAt[0] + L * 0.35, s), b = smooth(L * 0.02, -L * 0.1, s) * (v < 0 ? 0.6 : 0.4); return { head: (1 - j) * (1 - b), jaw: j * (1 - b), neck3: b } } })
  for (const [name, bones, joints, wd] of [['fore', ['scapula', 'humerus', 'radius', 'cannon-fore', 'foot-fore'], ['humerus', 'radius', 'cannon-fore', 'foot-fore'], spec.foreWidth ?? [0.09, 0.07, 0.045, 0.028]], ['hind', ['hips', 'femur', 'tibia', 'cannon-hind', 'foot-hind'], ['femur', 'tibia', 'cannon-hind', 'foot-hind'], spec.hindWidth ?? [0.1, 0.09, 0.045, 0.026]]]) {
    const leg = loft(rows(spec[name], J[joints[1]][2]), { n: 56, caps: [0.3, 0.3] }), ch = chain(bones, joints.map((j) => t(leg, j)), wd)
    parts.push({ name, chart: name, field: leg, k: k[name] ?? 0.055 * S, bones: (x, f, y) => ch(leg.param(x, f, y).t), side: (x, f, y) => { const q = leg.param(x, f, y); return q.a > 0 }, density: spec.density?.leg ?? 1, favour: -0.004 * S })
  }
  if (spec.tail) {
    const tail = loft(rows(spec.tail), { caps: [0.2, 0.9] }), tc = chain(['hips', 'tail1', 'tail2', 'tail3'], ['tail1', 'tail2', 'tail3'].map((j) => t(tail, j)), spec.tailWidth ?? [0.05, 0.14, 0.14])
    parts.push({ name: 'tail', chart: 'tail', field: tail, k: k.tail ?? 0.025 * S, bones: (x, f, y) => tc(tail.param(x, f, y).t), density: spec.density?.tail ?? 0.8, soft: 0.008 * S })
  }
  if (spec.ear) {
    const e = ear(spec.ear)
    parts.push({ name: 'ear', chart: 'ear', from: spec.ear.at, thick: max(...spec.ear.width) * 0.5, field: e, k: k.ear ?? 0.014 * S, soft: 0.007 * S, density: spec.density?.ear ?? 1.2, favour: 0.002, bones: (x, f, y) => { const l = e.local(x, f, y)[0] / e.len, q = smooth(-0.02, 0.18, l); return { ear: q, head: 1 - q } },
      side: (x, f, y) => { const [l, u, w] = e.local(x, f, y), t0 = clamp(l / e.len), W = max(0.004, 1); return w > earMid(spec.ear, t0, u) },
      uv: (x, f, y) => { const [l, u] = e.local(x, f, y); return [l, u * 1.25] } })
  }
  for (const p of spec.more?.({ trunk, neck, head: headField, toHead, J }) ?? []) parts.push(p)
  // which part of the body a place belongs to, with soft borders, for the coat
  const named = parts.filter((p) => p.chart && p.name !== 'mane').map((p) => [p.chart, p.field]), soft = 0.02 * S
  const regions = (x, f, y) => { const o = { trunk: 0, neck: 0, head: 0, fore: 0, hind: 0, tail: 0, ear: 0 }; let m = 1e9, sum = 0; const d = named.map(([, q]) => { const v = q(x, f, y); m = min(m, v); return v }); named.forEach(([n], i) => { const w = Math.exp(-(d[i] - m) / (n === 'ear' || n === 'tail' ? soft * 0.25 : soft)); o[n] += w; sum += w }); for (const n in o) o[n] /= sum; return o }
  // 1 on the inner side of a leg, 0 on the outer
  const legs = ['fore', 'hind'].map((n) => parts.find((p) => p.name === n).field)
  const inner = (x, f, y) => smooth(-0.1, -0.75, sin(legs[f > spec.middle || (spec.middle === undefined && f > 0) ? 0 : 1].param(x, f, y).a))
  return { sk, parts, regions, inner, toHead, fromHead: (s, v) => fromFrame(H.at, H.turn, s, v), trunk, neck, head: headField, headLength: L }
}
const earMid = (o, t, u) => { const m = o.width.length - 1, q = clamp(t) * m, i = min(Math.floor(q), m - 1), W = max(mix(o.width[i], o.width[i + 1], q - i), 0.002), e = clamp(abs(u) / W, 0, 1.6), D = W * (o.depth ?? 0.6) * (t < 0.3 ? mix(1.9, 1, t / 0.3) : 1); return D * e * e - D * 0.4 }

/** x of the skin at a place of the head, for eyes and nostrils. */
export function sideOf(field, s, v, x0 = 0.2) { let lo = 0, hi = x0; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; field(m, s, v) < 0 ? (lo = m) : (hi = m) } return (lo + hi) / 2 }
/**
 * Eye with lids: a ball of radius r at (s, v, x) in the head frame, looking sideways and `ahead` radians forwards, `up` radians upwards.
 * Returns features for the head and the ball for extras.
 */
export function eye({ s, v, x, r, ahead = 0.35, up = 0.1, open = [1, 0.62], tilt = 0, lid = 0.2, brow = 1 }) {
  const n = [sin(ahead) * cos(up), sin(up), cos(ahead) * cos(up)] // s, v, x
  // axes in the plane of the eye: a along the head, b upwards
  let a = [cos(ahead), 0, -sin(ahead)]; const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]].map((q) => -q)
  const C = cos(tilt), D = sin(tilt), A = a.map((q, i) => q * C + b[i] * D), B = b.map((q, i) => q * C - a[i] * D)
  const loc = (X, S, V) => { const p = [S - s, V - v, X - x]; return [p[0] * A[0] + p[1] * A[1] + p[2] * A[2], p[0] * B[0] + p[1] * B[1] + p[2] * B[2], p[0] * n[0] + p[1] * n[1] + p[2] * n[2]] }
  const lids = { k: r * 0.75, f: (X, S, V) => hypot(X - x, S - s, V - v) - r * (1 + lid) }
  const over = { k: r * 0.6, f: (X, S, V) => { const [p, q, w] = loc(X, S, V); const c = hypot(max(abs(p) - r * 0.75, 0), q - r * (0.92 - 0.25 * (p / r) ** 2 * 0.5), w - r * 0.55); return c - r * 0.3 * brow } }
  const slit = { cut: true, k: r * 0.16, f: (X, S, V) => { const [p, q, w] = loc(X, S, V), e = p / (r * open[0]), h = r * open[1] * max(1 - e * e, 0) ** 0.75, m = q + r * 0.06 * (1 - e * e); return max(abs(m) - h, abs(p) - r * open[0], -w + r * 0.1) * 0.9 } }
  return { features: brow ? [lids, over, slit] : [lids, slit], ball: { s, v, x, r, n, A, B } }
}
/** Mouth line as a feature: v = line(s) between s0 and s1, cut `deep` into the skin. */
export const slit = (line, s0, s1, { half = 0.0022, deep = 0.01, k = 0.005 } = {}) => ({ cut: true, k: k * 1.8, f: (x, s, v, d) => max(abs(v - line(s)) - half * smooth(0, 0.02, s - s0 + 0.004), s0 - s, s - s1, -deep * 0.45 - d) })
