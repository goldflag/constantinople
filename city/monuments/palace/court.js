// Furniture, hangings and court gear for the halls of the palace, each piece once, with a light version for the distance.
//
// Sources: thrones, footstools, cushions and hangings on ivories and mosaics of the 6th–11th century (San Vitale, the ivory of Romanos,
// the menologion of Basil II); curtains on rings, drawn or knotted between columns (Sant'Apollinare Nuovo, De Ceremoniis passim);
// couches, turned legs and folding stools in book pictures; candelabra and braziers of bronze in museums; labara, flammoula, spears and
// shields kept in the palace churches and halls (De Ceremoniis II.40). The exact places of single pieces are conjecture.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, lerp, max, min, random, round, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { mixHex, shade } from './lib.js'

const TAU = 2 * PI, smooth = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }
export const PURPLE = 0x6a2348, CRIMSON = 0x8e2430, BLUE = 0x2f4a7c, GREEN = 0x3f6a4a, OCHRE = 0xb98a3c, HEM = 0xd8ac5a
const gilt = [M.gilt, 0xf2dcb0], bronze = [M.bronze, 0xd6ae74], wood = [M.timber, 0xc89c6c]

/**
 * Cloth hanging in folds from x = a to x = b, y = h down to the floor, in the plane z = 0, seen from both sides.
 * back: false leaves out the side turned away. mode: 'straight', 'tied' (drawn to a and held by a band) or 'knot' (gathered into a knot in its middle).
 */
export function velum(g, a, b, h, { tint = PURPLE, hem = HEM, mode = 'straight', tie = 0.42, folds = 0, y0 = 0.025, lod = 0, rod = true, spots = 0, seed = 1, deep = 1, back = true } = {}) {
  const w = b - a, n = folds || max(3, round(abs(w) / 0.23)), nu = n * [7, 5, 3][lod], sides = back ? [false, true] : [false], r = random(seed), f1 = r() * 6, f2 = r() * 6, f3 = r.range(0.4, 0.9), vt = 1 - tie
  const end = mode === 'knot' ? h * 0.2 : y0
  const at = (u, v, d = 0) => {
    let k = 1, mid = 0
    if (mode === 'tied') k = v < vt ? lerp(1, 0.17, Math.pow(v / vt, 1.8)) : lerp(0.17, 0.34, smooth((v - vt) / tie))
    else if (mode === 'knot') { mid = 0.5; k = v < 0.52 ? lerp(1, 0.1, Math.pow(v / 0.52, 1.5)) : v < 0.6 ? 0.1 : lerp(0.1, 0.34, smooth((v - 0.6) / 0.4)) }
    const q = u + 0.012 * sin(u * TAU * 2.3 + f1), amp = deep * (0.024 + 0.026 * smooth(v * 3)) * (0.75 + 0.35 / (0.35 + k))
    const s = sin(TAU * n * q + 0.7 * sin(v * 2.2 + f2) * v), z = amp * (s + 0.22 * sin(2 * TAU * n * q + f3)) + 0.02 * sin(TAU * u * 1.4 + f1 + v * 2) * v
    // the lower edge is never quite level, and gathered cloth falls in arcs from its outer edge
    const pull = mode === 'straight' ? 0 : 0.1 * sin(PI * min(1, v / vt)) * abs(u - mid) * h * 0.5
    return [a + (mid + (u - mid) * k) * w, h + (end - h) * v - pull + (v > 0.98 ? 0.012 * sin(TAU * n * q + 1) : 0), z + d]
  }
  const strip = (v0, v1, rows, mat, color) => { for (const flip of sides) g.use(mat, color).surf(nu, rows, (u, v) => at(u, lerp(v0, v1, v)), { flip: w > 0 ? !flip : flip, uv: (u, v) => [u * abs(w) * 1.6, lerp(v0, v1, v) * h] }) }
  const R = mode === 'straight' ? [7, 5, 3][lod] : [13, 8, 4][lod]
  strip(0, 0.02, 1, M.cloth, hem)
  strip(0.02, 0.87, R, M.cloth, tint)
  strip(0.87, 0.895, 1, M.cloth, hem)
  strip(0.895, 0.965, 1, M.cloth, shade(tint, 0.82))
  strip(0.965, 1, 1, M.cloth, hem)
  // woven gold roundels
  if (spots && lod === 0) for (let i = 0; i < spots; i++) for (let j = 0; j < round((h * spots) / abs(w) / 1.1); j++) {
    const nj = round((h * spots) / abs(w) / 1.1), u = (i + (j % 2 ? 0.75 : 0.25)) / spots, v = 0.06 + (0.78 * (j + 0.5)) / nj, e = 0.045
    if (u > 0.97) continue
    for (const flip of sides) g.use(M.cloth, HEM).surf(6, 1, (p, q) => { const t = p * TAU, o = at(u + (q * e * sin(t)) / abs(w), v + (q * e * cos(t)) / h, flip ? -0.006 : 0.006); return o }, { flip: w > 0 ? flip : !flip })
  }
  if (mode === 'tied') { const y = h * tie + 0.02, x = a + w * 0.085, q = abs(w) * 0.1; g.use(...gilt).tube(Array.from({ length: 13 }, (_, i) => { const t = (i * TAU) / 12; return [x + q * cos(t), y - 0.03 * cos(t), 0.09 * deep * sin(t)] }), 0.022, { seg: 5, caps: false }); if (lod === 0) for (const e of [-1, 1]) g.tube([[x + w * 0.03 * e, y - 0.02, 0.1 * deep], [x + w * 0.035 * e, y - 0.3, 0.11 * deep]], 0.014, { seg: 5, end: 0.026 }) }
  if (mode === 'knot') g.use(M.cloth, shade(tint, 1.12)).ball(a + w / 2, h + (end - h) * 0.56, 0.01, 0.085 + abs(w) * 0.03, { seg: lod ? 8 : 16 })
  if (rod) {
    const c = [M.bronze, 0xcfa56a]
    g.use(...c).tube([[a, h + 0.045, 0], [b, h + 0.045, 0]], 0.017, { seg: lod ? 4 : 7 })
    if (lod === 0) for (let i = 0; i <= n; i++) { const x = lerp(a, b, (i + 0.25) / (n + 0.5)); g.tube(Array.from({ length: 9 }, (_, k) => [x, h + 0.03 + 0.032 * cos((k * TAU) / 8), 0.032 * sin((k * TAU) / 8)]), 0.0055, { seg: 4, caps: false }) }
  }
}

/** Stuffed cushion lying on y: soft edges, slightly sunk in the middle, with corded seams. */
export function cushion(g, x, y, z, w, h, d, { tint = PURPLE, cord = HEM, lod = 0, sink = 0.12 } = {}) {
  const nx = lod ? 6 : 10, nz = lod ? 5 : 8, edge = (t) => Math.pow(max(0, 1 - Math.pow(abs(2 * t - 1), 4)), 0.42)
  const half = (dir) => (u, v) => { const e = edge(u) * edge(v), c = 1 - sink * sin(PI * u) * sin(PI * v) * (dir > 0 ? 1 : 0.4), q = 1 - 0.05 * sin(PI * v), p = 1 - 0.05 * sin(PI * u); return [x + (u - 0.5) * w * q, y + h / 2 + (dir * h * e * c) / 2, z + (v - 0.5) * d * p] }
  g.use(M.cloth, tint).surf(nx, nz, half(1), { flip: true }).surf(nx, nz, half(-1))
  if (lod) return
  const ring = [[0, 0], [1, 0], [1, 1], [0, 1]], pts = []
  ring.forEach(([u, v], i) => { const [p, q] = ring[(i + 1) % 4]; for (let k = 0; k < 6; k++) pts.push(half(1)(lerp(u, p, k / 6), lerp(v, q, k / 6))) })
  g.use(M.cloth, cord).tube(pts, 0.011, { seg: 5, closed: true })
}
/** Round bolster along X with embroidered ends. */
export function bolster(g, x, y, z, len, r, { tint = CRIMSON, band = HEM, lod = 0 } = {}) {
  g.at(x + len / 2, y + r, z, 0, () => {
    const s = { seg: lod ? 8 : 18 }
    g.use(M.cloth, tint).lathe([[r * 0.93, 0.05], [r, 0.12], [r, len * 0.12]], s).lathe([[r * 1.01, len * 0.18], [r * 0.97, len / 2], [r * 1.01, len * 0.82]], s).lathe([[r, len * 0.88], [r, len - 0.12], [r * 0.93, len - 0.05]], s)
    g.use(M.cloth, band).lathe([[r, len * 0.12], [r * 1.02, len * 0.15], [r * 1.01, len * 0.18]], s).lathe([[r * 1.01, len * 0.82], [r * 1.02, len * 0.85], [r, len * 0.88]], s)
    g.lathe([[0, 0.012], [r * 0.4, 0], [r * 0.8, 0.015], [r * 0.93, 0.05]], s).lathe([[r * 0.93, len - 0.05], [r * 0.8, len - 0.015], [r * 0.4, len], [0, len - 0.012]], s)
  }, { roll: PI / 2 })
}
const POST = [[0.8, 0], [1.2, 0.015], [1.25, 0.05], [0.95, 0.075], [0.7, 0.1], [0.62, 0.2], [0.8, 0.3], [1.12, 0.36], [1.18, 0.4], [0.95, 0.43], [0.95, 0.46], [1.18, 0.49], [1.12, 0.53], [0.78, 0.6], [0.64, 0.76], [0.74, 0.88], [1.12, 0.92], [1.12, 0.96], [0.8, 1]]
/** Turned post with beads and hollows, its lower end at x, y, z. */
export const post = (g, x, y, z, h, r, lod = 0) => g.lathe((lod ? POST.filter((_, i) => i % 3 === 0 || i === POST.length - 1) : POST).map(([a, b]) => [a * r, b * h]), { x, y, z, seg: lod ? 7 : 10 })
const gem = (g, x, y, z, r, mat, tint) => g.at(x, y, z, 0, () => { g.use(...gilt).lathe([[r * 1.3, 0], [r * 1.3, 0.008], [r, 0.012]], { seg: 8 }).use(mat, tint).lathe([[r, 0.008], [r * 0.85, 0.018], [r * 0.45, 0.026], [0, 0.028]], { seg: 8 }) }, { pitch: PI / 2 })
const GEMS = [[M.rosso, 0xd8606a], [M.verde, 0x9fe0b0], [M.porphyry, 0xe8a0b0], [M.blackmarble, 0x6f8fd8]]

/**
 * Throne of gilded wood, its front towards +Z: turned posts, jewelled front, round-headed back with a cross, two cushions and a
 * bolster, and a footstool in front. Stands on y = 0.
 */
export function throne(g, lod = 0, { w = 1.3, d = 0.78, cloth = PURPLE, stool = true, cross = true } = {}) {
  const X = w / 2, Z = d / 2, seat = 0.5, bev = lod ? 0 : 0.012
  g.use(...gilt)
  for (const s of [-1, 1]) {
    post(g, s * X, 0, Z, 1.02, 0.062, lod), g.ball(s * X, 1.085, Z, 0.068, { seg: lod ? 8 : 14 })
    post(g, s * X, 0, -Z, 1.72, 0.066, lod), g.lathe([[0.02, 0], [0.066, 0.05], [0.074, 0.1], [0.05, 0.16], [0.018, 0.2], [0, 0.26]], { x: s * X, y: 1.72, z: -Z, seg: lod ? 7 : 14 })
    // arm: a rail with a panel of small columns under it
    g.box(s * X, 0.94, 0, 0.085, 0.07, d - 0.1, { bevel: bev }).box(s * X, 0.56, 0, 0.05, 0.05, d - 0.1, { bevel: bev })
    if (!lod) for (let i = -2; i <= 2; i++) g.lathe([[0.022, 0], [0.013, 0.05], [0.018, 0.16], [0.013, 0.28], [0.024, 0.33]], { x: s * X, y: 0.61, z: i * 0.12, seg: 8 })
    g.box(s * X, 0.1, 0, 0.055, 0.4, d - 0.1, { bevel: bev })
  }
  g.box(0, seat - 0.09, 0, w - 0.06, 0.09, d, { bevel: bev }).box(0, 0.1, Z - 0.05, w - 0.1, 0.32, 0.05, { bevel: bev }).box(0, 0.1, -Z + 0.03, w - 0.1, 0.34, 0.05, { bevel: bev }).box(0, 0.055, Z - 0.03, w - 0.08, 0.06, 0.09, { bevel: bev })
  if (!lod) {
    for (let i = 0; i < 7; i++) gem(g, (i - 3) * (w - 0.3) * 0.155, 0.265, Z - 0.025, i % 2 ? 0.032 : 0.044, ...GEMS[i % 4])
    for (let i = 0; i < 15; i++) for (const y of [0.17, 0.36]) g.use(M.marble, 0xfffaf0).ball((i - 7) * (w - 0.24) * 0.068, y, Z - 0.022, 0.011, { seg: 5, rows: 3 })
    for (let i = 0; i < 9; i++) gem(g, (i - 4) * (w - 0.16) * 0.115, seat - 0.045, Z, i % 2 ? 0.02 : 0.026, ...GEMS[(i + 1) % 4])
  }
  // back
  const arc = (r, y, n = lod ? 8 : 18) => Array.from({ length: n + 1 }, (_, i) => [r * cos((PI * i) / n), y + r * 0.72 * sin((PI * i) / n)]), B = X - 0.07, inner = [[-B + 0.09, 0.72], [B - 0.09, 0.72], ...arc(B - 0.09, 1.52)]
  g.use(...gilt).shape([[-B, seat], [B, seat], ...arc(B, 1.52)], [inner], (a, b) => [a, b, -Z + 0.045]).shape([[-B, seat], [B, seat], ...arc(B, 1.52)], [], (a, b) => [a, b, -Z - 0.045], true)
  { const p = [[-B, seat], ...arc(B, 1.52).reverse(), [B, seat]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; g.quad([a[0], a[1], -Z + 0.045], [b[0], b[1], -Z + 0.045], [b[0], b[1], -Z - 0.045], [a[0], a[1], -Z - 0.045]) } }
  for (let i = 0; i < inner.length; i++) { const a = inner[i], b = inner[(i + 1) % inner.length]; g.quad([a[0], a[1], -Z + 0.045], [a[0], a[1], -Z + 0.015], [b[0], b[1], -Z + 0.015], [b[0], b[1], -Z + 0.045]) }
  g.use(M.cloth, cloth).surf(lod ? 6 : 14, lod ? 4 : 9, (u, v) => { const x = lerp(-B + 0.09, B - 0.09, u), top = 1.52 + (B - 0.09) * 0.72 * Math.sqrt(max(0, 1 - (x / (B - 0.09)) ** 2)), y = lerp(0.72, top, v); return [x, y, -Z + 0.016 + 0.035 * sin(PI * u) * sin(PI * v)] })
  g.use(...gilt)
  if (!lod) { arc(B - 0.045, 1.52, 14).forEach(([x, y], i) => (i % 2 ? gem(g, x, y, -Z + 0.045, 0.021, ...GEMS[(i >> 1) % 4]) : g.use(M.marble, 0xfffaf0).ball(x, y, -Z + 0.052, 0.014, { seg: 5, rows: 3 }))); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.use(M.marble, 0xfffaf0).ball(s * (B - 0.045), 0.8 + i * 0.125, -Z + 0.052, 0.014, { seg: 5, rows: 3 }) }
  if (cross) g.at(0, 1.52 + B * 0.72 - 0.01, -Z, 0, () => { g.use(...gilt).lathe([[0.05, 0], [0.028, 0.04], [0.045, 0.07], [0, 0.1]], { seg: 10 }); g.at(0, 0.08, 0, 0, () => P.cross(g, 0.3)) })
  cushion(g, 0, seat - 0.005, 0.02, w - 0.14, 0.13, d - 0.12, { tint: cloth, lod })
  bolster(g, 0, seat + 0.1, -Z + 0.17, w - 0.2, 0.1, { tint: mixHex(cloth, 0xb0402c, 0.6), lod })
  if (stool) g.at(0, 0, Z + 0.42, 0, () => footstool(g, lod, { cloth }))
}
/** Low footstool with a cushion, 0.9 m wide. */
export function footstool(g, lod = 0, { w = 0.86, d = 0.4, cloth = CRIMSON } = {}) {
  g.use(...gilt).box(0, 0.05, 0, w, 0.13, d, { bevel: lod ? 0 : 0.016 }).box(0, 0.165, 0, w + 0.05, 0.03, d + 0.05, { bevel: lod ? 0 : 0.01 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.ball(x * (w / 2 - 0.05), 0.034, z * (d / 2 - 0.05), 0.036, { seg: lod ? 6 : 10 })
  if (!lod) for (let i = 0; i < 5; i++) gem(g, (i - 2) * w * 0.19, 0.115, d / 2, 0.026, ...GEMS[i % 4])
  cushion(g, 0, 0.19, 0, w - 0.04, 0.07, d - 0.02, { tint: cloth, lod })
}
/** Bench with turned legs and a long cushion, its cover falling a little over the front. */
export function settle(g, lod = 0, { len = 2.3, d = 0.52, cloth = BLUE } = {}) {
  g.use(...wood).box(0, 0.36, 0, len, 0.075, d, { bevel: lod ? 0 : 0.014 })
  for (const x of [-1, 1]) { for (const z of [-1, 1]) post(g, x * (len / 2 - 0.1), 0, z * (d / 2 - 0.07), 0.365, 0.042, lod); g.box(x * (len / 2 - 0.1), 0.12, 0, 0.045, 0.05, d - 0.2) }
  g.box(0, 0.13, 0, len - 0.24, 0.045, 0.045)
  cushion(g, 0, 0.43, 0, len - 0.04, 0.12, d + 0.01, { tint: cloth, lod })
  g.use(M.cloth, mixHex(cloth, 0xffffff, 0.08))
  for (const s of [-1, 1]) for (const flip of [false, true]) g.surf(lod ? 8 : 24, 2, (u, v) => [(u - 0.5) * (len - 0.12), 0.46 - v * 0.19, s * (d / 2 + 0.012 + v * 0.012 + 0.008 * sin(u * len * 20) * v)], { flip: s > 0 ? !flip : flip })
}
/** Folding stool of bronze with a leather seat. */
export function faldstool(g, lod = 0, { cloth = CRIMSON } = {}) {
  g.use(...bronze)
  for (const z of [-0.2, 0.2]) for (const s of [-1, 1]) g.tube([[-s * 0.3, 0.03, z], [-s * 0.16, 0.14, z], [s * 0.16, 0.36, z], [s * 0.27, 0.5, z]], 0.019, { seg: lod ? 5 : 8 })
  for (const s of [-1, 1]) g.tube([[s * 0.3, 0.02, -0.22], [s * 0.3, 0.02, 0.22]], 0.02, { seg: 6 }).tube([[s * 0.27, 0.5, -0.25], [s * 0.27, 0.5, 0.25]], 0.022, { seg: 7 })
  g.lathe([[0.03, -0.24], [0.03, 0.24]], { y: 0, seg: 8 })
  for (const flip of [false, true]) g.use(M.cloth, cloth).surf(8, 2, (u, v) => [lerp(-0.27, 0.27, u), 0.5 - 0.07 * sin(PI * u), lerp(-0.21, 0.21, v)], { flip: !flip })
  cushion(g, 0, 0.44, 0, 0.42, 0.08, 0.38, { tint: cloth, lod })
}
/** Dining or resting couch, head end at −X: turned legs, curved headboard, mattress, cushions and a woven cover. */
export function couch(g, lod = 0, { len = 2.15, d = 0.95, cloth = CRIMSON } = {}) {
  const w = [M.timber, 0xb98858]
  g.use(...w).box(0, 0.32, d / 2 - 0.05, len, 0.1, 0.07, { bevel: lod ? 0 : 0.012 }).box(0, 0.32, -d / 2 + 0.05, len, 0.1, 0.07, { bevel: lod ? 0 : 0.012 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) post(g, x * (len / 2 - 0.08), 0, z * (d / 2 - 0.05), 0.44, 0.052, lod)
  // headboard, curled at its top like the fulcra of antique couches
  g.surf(lod ? 6 : 12, 1, (u, v) => { const t = u * 1.25 * PI; return [-len / 2 + 0.06 - 0.12 * sin(t * 0.9) , 0.4 + 0.46 * u, lerp(-d / 2 + 0.02, d / 2 - 0.02, v)] }).surf(lod ? 6 : 12, 1, (u, v) => { const t = u * 1.25 * PI; return [-len / 2 + 0.02 - 0.12 * sin(t * 0.9), 0.4 + 0.46 * u, lerp(-d / 2 + 0.02, d / 2 - 0.02, v)] }, { flip: true })
  g.use(...bronze); for (const z of [-1, 1]) g.tube(Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * 1.25 * PI; return [-len / 2 + 0.04 - 0.12 * sin(t * 0.9), 0.4 + 0.046 * i, z * (d / 2 - 0.03)] }), 0.028, { seg: lod ? 5 : 8 })
  cushion(g, 0.02, 0.41, 0, len - 0.1, 0.17, d - 0.06, { tint: mixHex(cloth, 0xffffff, 0.12), lod, sink: 0.08 })
  bolster(g, -len / 2 + 0.26, 0.55, 0, 0.01 + d - 0.1, 0.11, { tint: shade(cloth, 0.8), lod })
  for (const flip of [false, true]) g.use(M.cloth, cloth).surf(lod ? 10 : 44, 3, (u, v) => [lerp(-len / 2 + 0.5, len / 2 - 0.06, u), 0.56 - v * 0.36, d / 2 - 0.015 + 0.03 * Math.sqrt(v) + 0.014 * v * sin(u * len * 17 + 1)], { flip: !flip })
  g.use(M.cloth, HEM).surf(lod ? 10 : 44, 1, (u, v) => [lerp(-len / 2 + 0.5, len / 2 - 0.06, u), 0.23 - v * 0.03, d / 2 + 0.012 + 0.013 * sin(u * len * 17 + 1)], { flip: true })
}
/** Tall bronze candelabrum on three paws, with a pricket candle. Flame at y = h + 0.33. */
export function candelabrum(g, lod = 0, { h = 1.45, flame = true, mat = bronze } = {}) {
  g.use(...mat)
  for (let i = 0; i < 3; i++) g.at(0, 0, 0, (i * TAU) / 3, () => { g.tube([[0, 0.24, 0.02], [0, 0.23, 0.1], [0, 0.13, 0.17], [0, 0.05, 0.19], [0, 0.03, 0.24]], 0.02, { seg: lod ? 5 : 8, end: 0.026 }); if (!lod) g.ball(0, 0.026, 0.25, 0.03, { seg: 10 }) })
  const k = [[0.05, 0.2], [0.075, 0.23], [0.075, 0.26], [0.04, 0.29], [0.026, 0.36], [0.03, 0.5], [0.055, 0.54], [0.055, 0.58], [0.028, 0.62], [0.022, 0.8], [0.026, 0.98], [0.05, 1.02], [0.05, 1.05], [0.024, 1.09], [0.022, 1.25], [0.034, 1.36], [0.06, 1.4], [0.15, 1.43], [0.158, 1.455], [0.14, 1.452], [0.02, 1.44], [0, 1.44]]
  g.lathe((lod ? k.filter((_, i) => i % 3 === 0 || i > 16) : k).map(([a, b]) => [a, (b * h) / 1.45]), { seg: lod ? 8 : 18 })
  g.use(M.marble, 0xfff0cf).lathe([[0.03, h - 0.01], [0.027, h + 0.24], [0.018, h + 0.27], [0, h + 0.262]], { seg: lod ? 6 : 12 })
  if (flame) g.use(M.flame, 0xffb45a).lathe([[0, h + 0.265], [0.013, h + 0.295], [0.009, h + 0.33], [0, h + 0.38]], { seg: 6 })
}
/** Brazier: a bronze pan of coals on lion legs. */
export function brazier(g, lod = 0) {
  g.use(...bronze).lathe([[0, 0.42], [0.24, 0.43], [0.35, 0.5], [0.38, 0.6], [0.41, 0.62], [0.41, 0.64], [0.36, 0.63], [0.31, 0.53], [0, 0.52]], { seg: lod ? 12 : 28 })
  for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i * PI) / 2 + PI / 4, () => { g.tube([[0, 0.55, 0.36], [0, 0.42, 0.4], [0, 0.22, 0.34], [0, 0.08, 0.38], [0, 0.03, 0.42]], 0.026, { seg: lod ? 5 : 8 }); if (!lod) g.ball(0, 0.028, 0.43, 0.034, { seg: 10 }) })
  if (!lod) for (const s of [-1, 1]) g.tube(Array.from({ length: 9 }, (_, i) => [s * (0.4 + 0.07 * sin((i * PI) / 8)), 0.56, 0.09 * cos((i * PI) / 8)]), 0.011, { seg: 6 })
  const r = random(5), n = lod ? 12 : 36
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.31 * Math.sqrt((i + 0.5) / n), hot = r() < 0.16; g.use(hot ? M.flame : M.rubble, hot ? 0x2c0d04 : 0x3a332e).at(q * cos(a), 0.525 + r.range(0, 0.03), q * sin(a), r() * 6, () => g.box(0, 0, 0, 0.075, 0.05, 0.055, { skip: 'bottom' }), { pitch: r.range(-0.4, 0.4) }) }
}
/** Clothes or treasure chest with a rounded lid and straps. */
export function chest(g, lod = 0, { w = 1.25, d = 0.6, h = 0.5, tint = 0xa8794e } = {}) {
  const lid = (u) => [h + 0.2 * sin(PI * u), -d / 2 * cos(PI * u)]
  g.use(M.planks, tint).box(0, 0.08, 0, w, h - 0.08, d, { bevel: lod ? 0 : 0.012 })
  g.surf(1, lod ? 5 : 10, (u, v) => { const [y, z] = lid(v); return [(u - 0.5) * (w + 0.03), y + 0.01, z * 1.03] }, { flip: true })
  for (const s of [-1, 1]) g.shape(Array.from({ length: 11 }, (_, i) => { const [y, z] = lid(i / 10); return [z * 1.03, y + 0.01] }), [], (a, b) => [(s * (w + 0.03)) / 2, b, a], s > 0)
  g.use(M.timber, shade(tint, 0.75)); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05), 0.1, 0.1, 0.1, { bevel: lod ? 0 : 0.012 })
  g.use(M.iron, 0x9a8a78)
  for (const x of lod ? [-0.36, 0.36] : [-0.42, -0.14, 0.14, 0.42]) {
    g.box(x * w, 0.085, d / 2, 0.055, h - 0.09, 0.014).surf(1, lod ? 5 : 10, (u, v) => { const [y, z] = lid(v); return [x * w + (u - 0.5) * 0.055, y + 0.018, z * 1.05] }, { flip: true })
    if (!lod) for (let i = 0; i < 4; i++) g.ball(x * w, 0.14 + i * 0.1, d / 2 + 0.008, 0.013, { seg: 6 })
  }
  if (!lod) g.use(...bronze).box(0, h - 0.16, d / 2 + 0.004, 0.16, 0.17, 0.018, { bevel: 0.006 }).use(M.iron, 0x3a322c).box(0, h - 0.11, d / 2 + 0.014, 0.018, 0.045, 0.004)
}
/** Woven carpet flat on the floor, w along X: border, gold line and a field of lozenges. Every colour is its own piece, nothing lies twice. */
export function carpet(g, w, d, { field = 0x7c2230, other = 0x2c3f66, edge = 0x3a2320, line = HEM, cell = 0.5, lod = 0, y = 0.014 } = {}) {
  const X = w / 2, Z = d / 2, q = (a, b, c, e) => g.quad([a, y, e], [c, y, e], [c, y, b], [a, y, b])
  const frame = (o, i, color) => { g.use(M.cloth, color); q(-X + o, -Z + o, X - o, -Z + i), q(-X + o, Z - i, X - o, Z - o), q(-X + o, -Z + i, -X + i, Z - i), q(X - i, -Z + i, X - o, Z - i) }
  frame(0, 0.07, edge), frame(0.07, 0.11, line), frame(0.11, 0.3, shade(other, 1.1)), frame(0.3, 0.34, line)
  g.use(M.cloth, edge)
  for (const [a, b] of [[[-X, Z], [X, Z]], [[X, Z], [X, -Z]], [[X, -Z], [-X, -Z]], [[-X, -Z], [-X, Z]]]) g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], y, b[1]], [a[0], y, a[1]])
  const x0 = -X + 0.34, z0 = -Z + 0.34, nx = max(1, round((w - 0.68) / cell)), nz = max(1, round((d - 0.68) / cell)), cx = (w - 0.68) / nx, cz = (d - 0.68) / nz
  if (lod) { g.use(M.cloth, mixHex(field, other, 0.3)); q(x0, z0, X - 0.34, Z - 0.34); return }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = x0 + (i + 0.5) * cx, b = z0 + (j + 0.5) * cz, h = cx / 2, k = cz / 2, m = 0.62, t = (p, s) => [a + p * h, y, b + s * k], tri = (p0, p1, p2) => g.poly([p0, p1, p2])
    g.use(M.cloth, field); for (const [s, u] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const p = [t(s, u), t(s, 0), t(0, u)]; tri(...(s * u > 0 ? p : [p[0], p[2], p[1]])) }
    // lozenge: gold rim, inner colour
    const R = [t(0, 1), t(1, 0), t(0, -1), t(-1, 0)], I = [t(0, m), t(m, 0), t(0, -m), t(-m, 0)]
    g.use(M.cloth, line); for (let e = 0; e < 4; e++) g.poly([R[e], R[(e + 1) % 4], I[(e + 1) % 4], I[e]])
    g.use(M.cloth, (i + j) % 2 ? other : mixHex(field, 0xe0c090, 0.35)).poly(I)
  }
  // fringe on the short sides
  g.use(M.cloth, 0xe0cfa4); for (const s of [-1, 1]) for (let i = 0; i < d / 0.035; i++) { const z = -Z + 0.0175 + i * 0.035; g.quad(...(s > 0 ? [[X, 0.008, z + 0.01], [X + 0.075, 0.005, z + 0.004], [X + 0.075, 0.005, z - 0.004], [X, 0.008, z - 0.01]] : [[-X, 0.008, z - 0.01], [-X - 0.075, 0.005, z - 0.004], [-X - 0.075, 0.005, z + 0.004], [-X, 0.008, z + 0.01]])) }
}
/** Labarum or war banner in a marble foot. kind 0: square cloth from a crossbar with three tongues; 1: pennon with tails on a lance. */
export function standard(g, lod = 0, { kind = 0, h = 3.3, tint = PURPLE } = {}) {
  const s = lod ? 6 : 12
  g.use(M.marble, 0xece2d0).lathe([[0.24, 0], [0.24, 0.08], [0.18, 0.12], [0.19, 0.2], [0.09, 0.24], [0.045, 0.24]], { seg: lod ? 10 : 24 })
  g.use(M.timber, 0x9a5a3a).cyl(0, 0.02, 0, 0.022, h - 0.02, { seg: s })
  g.use(...gilt)
  if (!lod) for (const y of [0.9, 1.7, 2.45]) g.lathe([[0.024, 0], [0.034, 0.02], [0.034, 0.04], [0.024, 0.06]], { y, seg: 10 })
  if (kind === 0) {
    g.tube([[-0.42, h - 0.32, 0.03], [0.42, h - 0.32, 0.03]], 0.017, { seg: 7 }); for (const q of [-1, 1]) g.ball(q * 0.44, h - 0.32, 0.03, 0.032, { seg: s })
    g.lathe([[0.03, 0], [0.05, 0.03], [0.03, 0.07]], { y: h - 0.02, seg: s }); g.at(0, h + 0.04, 0, 0, () => P.cross(g, 0.34))
    const wave = (u, v) => [(u - 0.5) * 0.76, h - 0.34 - v * 0.74, 0.045 + 0.03 * sin(u * 9 + 1) * v + 0.02 * v]
    for (const f of [false, true]) { g.use(M.cloth, tint).surf(lod ? 6 : 16, 5, (u, v) => wave(lerp(0.09, 0.91, u), lerp(0.09, 0.91, v)), { flip: !f }); g.use(M.cloth, HEM); for (const [a, b, c, e] of [[0, 0, 1, 0.09], [0, 0.91, 1, 1], [0, 0.09, 0.09, 0.91], [0.91, 0.09, 1, 0.91]]) g.surf(lod ? 3 : 8, 3, (u, v) => wave(lerp(a, c, u), lerp(b, e, v)), { flip: !f }) }
    for (const q of [-0.26, 0, 0.26]) for (const f of [false, true]) g.use(M.cloth, tint).surf(3, 3, (u, v) => { const p = wave(0.5 + q + (u - 0.5) * 0.17 * (1 - v * 0.3), 1); return [p[0], p[1] - v * 0.36, p[2] + 0.02 * v * sin(q * 20)] }, { flip: !f })
    if (!lod) for (const f of [1, -1]) g.at(0, h - 0.71, 0.062 + f * 0.012, 0, () => { g.use(M.cloth, 0xf0d488); g.box(0, -0.2, 0, 0.05, 0.4, 0.006).box(0, 0.02, 0, 0.27, 0.05, 0.006) })
  } else {
    g.use(M.iron, 0xb0b4b8).lathe([[0.022, 0], [0.028, 0.04], [0.016, 0.07], [0.04, 0.16], [0, 0.36]], { y: h, seg: 6 })
    for (const f of [false, true]) for (const [y0, y1, c, l] of [[0.0, 0.2, tint, 0.95], [0.2, 0.26, HEM, 0.86], [0.26, 0.46, mixHex(tint, 0xe8dcc0, 0.7), 0.78], [0.46, 0.52, HEM, 0.86], [0.52, 0.72, tint, 0.95]]) g.use(M.cloth, c).surf(lod ? 5 : 14, 2, (u, v) => { const y = lerp(y0, y1, v); return [0.02 + u * l * 0.5, h - 0.12 - y - u * u * 0.5, 0.05 * sin(u * 8 + y * 3) * u] }, { flip: !f })
  }
}
/** Rack of six spears with three shields leaning on it, 1.9 m long; its back at z = 0. */
export function armsRack(g, lod = 0, { shields = [0x7c2620, 0x2f4a7c, 0x7c2620] } = {}) {
  g.use(...wood); for (const x of [-0.9, 0.9]) g.box(x, 0, 0.1, 0.08, 1.35, 0.08, { bevel: lod ? 0 : 0.01 }).box(x, 0, 0.18, 0.08, 0.07, 0.5, { bevel: lod ? 0 : 0.01 })
  g.box(0, 1.2, 0.1, 1.9, 0.08, 0.09, { bevel: lod ? 0 : 0.01 }).box(0, 0.14, 0.24, 1.9, 0.05, 0.16)
  for (let i = 0; i < 6; i++) { const x = -0.72 + i * 0.29; g.use(M.timber, 0xa87848).tube([[x, 0.18, 0.24], [x + 0.01, 2.2, 0.06]], 0.0145, { seg: lod ? 5 : 8 }); g.use(M.iron, 0xc0c4c8).at(x + 0.01, 2.19, 0.06, 0, () => g.lathe([[0.017, 0], [0.02, 0.05], [0.013, 0.08], [0.034, 0.17], [0, 0.36]], { seg: 4 })) }
  shields.forEach((c, i) => g.at((i - 1) * 0.62, 0.55, 0.44, 0, () => shield(g, lod, c, i), { pitch: PI / 2 - 0.24 }))
}
/** Round shield, painted, with rim and boss, its outside towards +Y; 0.8 m across. */
export function shield(g, lod = 0, tint = 0x7c2620, k = 0) {
  const s = lod ? 14 : 36, r = 0.4, dome = (q) => 0.09 * (1 - (q / r) ** 2)
  g.use(M.timber, tint).lathe([[r * 0.92, dome(r * 0.92)], [r * 0.7, dome(r * 0.7)], [r * 0.45, dome(r * 0.45)], [0.09, dome(0.09)]], { seg: s }).use(...bronze).lathe([[r, -0.012], [r * 1.015, 0], [r, 0.012], [r * 0.92, dome(r * 0.92) + 0.004]], { seg: s }).lathe([[0.095, dome(0.09)], [0.085, dome(0.09) + 0.02], [0.05, 0.13], [0, 0.145]], { seg: s })
  g.use(M.timber, 0x8a6a48).lathe([[0, 0.06], [r * 0.6, 0.03], [r, -0.012]], { seg: s })
  if (!lod) for (let i = 0; i < 8; i++) g.use(M.timber, 0xe2c070).at(0, 0, 0, (i * TAU) / 8 + k * 0.2, () => g.surf(1, 3, (u, v) => { const q = lerp(0.12, 0.33, v), w = 0.045 * (1 - v) + 0.002; return [(u - 0.5) * 2 * w, dome(q) + 0.004, q] }, { flip: true }))
}
/** Silver and gilt vessels for a table top at y: plates, cups, a ewer, bread and a dish of fruit, scattered over w × d. */
export function service(g, y, w, d, { n = 5, lod = 0, seed = 3 } = {}) {
  const r = random(seed), s = lod ? 9 : 20
  for (let i = 0; i < n; i++) {
    const x = lerp(-w / 2, w / 2, (i + 0.5) / n) + r.range(-0.04, 0.04), z = (i % 2 ? 0.22 : -0.2) * d + r.range(-0.03, 0.03)
    g.use(M.silver, 0xf4efe4).lathe([[0.08, 0], [0.08, 0.012], [0.13, 0.02], [0.175, 0.042], [0.172, 0.05], [0.128, 0.03], [0.1, 0.022], [0, 0.022]], { x, y, z, seg: s })
    g.use(...gilt).lathe([[0.034, 0], [0.032, 0.008], [0.009, 0.02], [0.009, 0.06], [0.036, 0.08], [0.044, 0.125], [0.04, 0.125], [0.03, 0.085], [0, 0.078]], { x: x + 0.21, y, z: z + 0.06, seg: lod ? 7 : 14 })
    if (i % 2 === 0) g.use(M.terracotta, 0xd8a868).at(x, y + 0.022, z, r() * 6, () => g.lathe([[0.04, 0], [0.066, 0.02], [0.05, 0.045], [0, 0.055]], { seg: lod ? 7 : 12 }))
  }
  g.use(M.silver).lathe([[0.05, 0], [0.05, 0.01], [0.022, 0.03], [0.07, 0.11], [0.074, 0.16], [0.03, 0.24], [0.026, 0.29], [0.042, 0.325], [0.036, 0.322], [0, 0.29]], { x: 0, y, z: 0.02, seg: s }).tube([[0.03, y + 0.3, 0.02], [0.1, y + 0.29, 0.02], [0.115, y + 0.2, 0.02], [0.072, y + 0.14, 0.02]], 0.008, { seg: 6 })
  g.use(M.silver).lathe([[0.06, 0], [0.03, 0.03], [0.03, 0.06], [0.17, 0.1], [0.18, 0.115], [0.15, 0.108], [0, 0.085]], { x: -w * 0.22, y, z: 0.03, seg: s })
  for (let i = 0; i < (lod ? 7 : 19); i++) { const a = i * 2.4, q = 0.125 * Math.sqrt(i / 19); g.use(M.cloth, [0x7a3a5a, 0xc05a2c, 0x8f9a3c, 0xb03a34][i % 4]).ball(-w * 0.22 + q * cos(a), y + 0.135 + 0.045 * (1 - i / 19), 0.03 + q * sin(a), 0.032, { seg: 7 }) }
}
/** Portable organ, 1.5 m wide, keys towards +Z: carved chest, two rows of pipes in a frame, and two bellows behind. */
export function organ(g, lod = 0) {
  const b = lod ? 0 : 0.012
  g.use(...wood).box(0, 0.08, 0, 1.44, 0.72, 0.62, { bevel: b }).use(M.timber, 0x9a6e44).box(0, 0, 0, 1.54, 0.09, 0.72, { bevel: b }).box(0, 0.8, 0, 1.54, 0.06, 0.7, { bevel: b })
  if (!lod) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.345; g.use(...gilt).box(x, 0.16, 0.312, 0.29, 0.54, 0.012, { bevel: 0.004 }).use(M.timber, 0x7a2a24).box(x, 0.2, 0.32, 0.22, 0.46, 0.008); gem(g, x, 0.43, 0.324, 0.05, ...GEMS[i]) }
  g.use(M.marble, 0xf6ecd4); for (let i = 0; i < (lod ? 1 : 15); i++) g.box(lod ? 0 : (i - 7) * 0.082, 0.74, 0.37, lod ? 1.2 : 0.072, 0.035, 0.14, { bevel: lod ? 0 : 0.005 })
  for (const row of [0, 1]) for (let i = 0; i < (lod ? 9 : 15); i++) { const n = lod ? 9 : 15, x = lerp(-0.62, 0.62, i / (n - 1)), h = lerp(1.35, 0.5, Math.pow(i / (n - 1), 0.75)) * (row ? 1.08 : 1), z = 0.08 - row * 0.15, q = lerp(0.034, 0.018, i / (n - 1)); g.use(M.bronze, 0xe8c890).lathe([[0.012, 0], [q, 0.09], [q, h], [q * 0.8, h]], { x, y: 0.86, z, seg: lod ? 5 : 10 }); if (!lod) g.use(M.iron, 0x1c1814).box(x, 0.965, z + q * 0.93, q * 1.1, 0.02, 0.008) }
  g.use(M.timber, 0x9a6e44); for (const s of [-1, 1]) g.box(s * 0.72, 0.86, 0, 0.06, s < 0 ? 1.3 : 0.62, 0.3, { bevel: b }); g.at(0, 1.62, 0.09, 0, () => g.box(0, 0, 0, 1.52, 0.055, 0.03, { bevel: b }), { roll: -0.42 })
  for (const s of [-1, 1]) g.at(s * 0.36, 0.3, -0.3, 0, () => { g.use(M.timber, 0x9a6e44).box(0, 0, -0.42, 0.5, 0.04, 0.86, { bevel: b }); g.at(0, 0.05, 0, 0, () => g.box(0, 0.02, -0.42, 0.5, 0.04, 0.86, { bevel: b }), { pitch: s > 0 ? 0.34 : 0.14 }); const k = s > 0 ? 0.31 : 0.14; g.use(M.cloth, 0x8a5a3c); for (const e of [-1, 1]) g.poly((e > 0 ? (p) => p : (p) => p.reverse())([[e * 0.24, 0.04, 0], [e * 0.24, 0.04, -0.84], [e * 0.24, 0.06 + k, -0.8], [e * 0.24, 0.07, 0]])); g.quad([0.24, 0.04, -0.84], [-0.24, 0.04, -0.84], [-0.24, 0.06 + k, -0.8], [0.24, 0.06 + k, -0.8]) })
}
/** Tub of terracotta with earth for a small tree: rim at 0.62 m. Trees themselves come through m.extra. */
export function tub(g, lod = 0, { r = 0.42, tint = 0xf0d0b4 } = {}) {
  const s = lod ? 10 : 28
  g.use(M.terracotta, tint).lathe([[r * 0.66, 0], [r * 0.72, 0.04], [r * 0.7, 0.07], [r * 0.86, 0.34], [r * 0.93, 0.36], [r * 0.93, 0.4], [r * 0.9, 0.42], [r * 0.97, 0.54], [r * 1.08, 0.56], [r * 1.08, 0.62], [r * 0.95, 0.62], [r * 0.92, 0.55]], { seg: s }).use(M.soil, 0xffffff).lathe([[r * 0.93, 0.555], [r * 0.5, 0.575], [0, 0.58]], { seg: s })
}
/** Tall marble crater with two handles on a square plinth. */
export function crater(g, lod = 0, { h = 1.25, mat = M.marble, tint = 0xf4ecdc } = {}) {
  const s = lod ? 12 : 32, k = h / 1.25
  g.use(mat, tint).box(0, 0, 0, 0.5 * k, 0.1 * k, 0.5 * k, { bevel: lod ? 0 : 0.012 }).lathe([[0.2, 0.1], [0.21, 0.14], [0.12, 0.18], [0.09, 0.26], [0.13, 0.3], [0.28, 0.4], [0.33, 0.52], [0.31, 0.6], [0.27, 0.68], [0.28, 0.9], [0.36, 1.1], [0.42, 1.16], [0.42, 1.2], [0.36, 1.2], [0.26, 1.0], [0, 0.94]].map(([a, b]) => [a * k, b * k]), { seg: s })
  if (!lod) { for (const q of [-1, 1]) g.tube([[0.31, 0.5], [0.44, 0.56], [0.5, 0.72], [0.46, 0.92], [0.37, 1.02]].map(([a, b]) => [q * a * k, b * k, 0]), 0.026 * k, { seg: 8 }); for (let i = 0; i < 26; i++) g.at(0, 0, 0, (i * TAU) / 26, () => g.box(0, 0.4 * k, 0.285 * k, 0.03 * k, 0.13 * k, 0.05 * k, { bevel: 0.012 * k })) }
}

/** Drain of a paved court: a marble slab with a pierced rosette, let in flush. */
export function drain(g, lod = 0) {
  g.use(M.marble, 0xd9cfbd).box(0, -0.05, 0, 0.8, 0.065, 0.8, { bevel: lod ? 0 : 0.008, skip: 'bottom' }).use(M.wetstone, 0x2a2622)
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; g.at(0.2 * sin(a), 0.017, 0.2 * cos(a), a, () => g.poly([[-0.01, 0, -0.1], [-0.055, 0, 0.03], [0, 0, 0.1], [0.055, 0, 0.03], [0.01, 0, -0.1]])) }
  g.at(0, 0.017, 0, 0, () => g.poly(Array.from({ length: 10 }, (_, i) => [0.045 * sin((i * TAU) / 10), 0, 0.045 * cos((i * TAU) / 10)])))
}
/** Well with a drum of marble worn by ropes, an iron gallows with its pulley and a bucket. */
export function wellhead(g, lod = 0) {
  const s = lod ? 14 : 40
  g.use(M.marble, 0xdcd2c0).lathe([[1.05, 0], [1.05, 0.16], [1.02, 0.18], [0.68, 0.18]], { seg: s, crease: 0.3 }).lathe([[0.7, 0], [0.7, 0.06], [0.63, 0.12], [0.61, 0.62], [0.68, 0.7], [0.7, 0.8], [0.68, 0.83], [0.48, 0.83], [0.46, 0.8], [0.46, 0.1]], { y: 0.18, seg: s, crease: 0.5 })
  g.use(M.wetstone, 0x15120f).lathe([[0.47, 0], [0, 0]], { y: 0.36, seg: 16 })
  if (!lod) for (let i = 0; i < 8; i++) g.at(0, 0.62, 0, (i * TAU) / 8, () => { g.use(M.marble, 0xe9e0cf).box(0, -0.22, 0.618, 0.035, 0.36, 0.03, { bevel: 0.008 }).box(0, -0.02, 0.622, 0.24, 0.035, 0.028, { bevel: 0.008 }) })
  g.use(M.iron, 0x857b70); for (const q of [-1, 1]) g.tube([[q * 0.58, 0.98, 0], [q * 0.58, 2.1, 0], [q * 0.44, 2.36, 0], [0, 2.46, 0]], 0.024, { seg: lod ? 5 : 8 })
  g.use(M.timber, 0x94704c).at(0, 2.27, -0.04, 0, () => g.lathe([[0, 0], [0.12, 0], [0.12, 0.02], [0.09, 0.04], [0.12, 0.06], [0.12, 0.08], [0, 0.08]], { seg: lod ? 8 : 18 }), { pitch: PI / 2 })
  g.use(M.cloth, 0xc9ae80).tube([[0.1, 2.28, 0], [0.1, 1.3, 0]], 0.011, { seg: 5 }).tube([[-0.1, 2.28, 0], [-0.13, 1.25, 0.02], [-0.5, 1.03, 0.1], [-0.72, 0.6, 0.14], [-0.82, 0.21, 0.2]], 0.011, { seg: 5 })
  g.at(0.1, 1.0, 0, () => { g.use(M.planks, 0xb08a60).lathe([[0, 0], [0.12, 0], [0.15, 0.27], [0.135, 0.27], [0.11, 0.03], [0, 0.03]], { seg: lod ? 9 : 18 }).use(M.iron, 0x7a7066); for (const y of [0.05, 0.2]) g.lathe([[0.125 + y * 0.11, 0], [0.13 + y * 0.11, 0.02]], { y, seg: lod ? 9 : 18 }); g.tube([[-0.14, 0.26, 0], [-0.1, 0.33, 0], [0, 0.36, 0], [0.1, 0.33, 0], [0.14, 0.26, 0]], 0.008, { seg: 4 }) })
}
/** Three water jars in a wooden stand, 1.5 m long. */
export function jars(g, lod = 0) {
  const s = lod ? 9 : 22
  g.use(...wood); for (const z of [-0.2, 0.2]) g.box(0, 0.42, z, 1.6, 0.07, 0.07, { bevel: lod ? 0 : 0.008 }); for (const x of [-0.76, 0.76]) for (const z of [-0.2, 0.2]) g.box(x, 0, z, 0.07, 0.5, 0.07); for (const x of [-0.76, -0.26, 0.26, 0.76]) g.box(x, 0.42, 0, 0.06, 0.06, 0.36)
  for (const [i, x] of [-0.51, 0, 0.51].entries()) g.at(x, 0.0, 0, i * 1.7, () => { g.use(M.terracotta, [0xe8c8a4, 0xd8b490, 0xf0d4b4][i]).lathe([[0, 0], [0.05, 0.02], [0.17, 0.3], [0.2, 0.5], [0.16, 0.7], [0.07, 0.8], [0.065, 0.92], [0.09, 0.96], [0.075, 0.96], [0.05, 0.9]], { seg: s }); if (!lod) for (const q of [-1, 1]) g.tube([[q * 0.066, 0.88, 0], [q * 0.17, 0.86, 0], [q * 0.18, 0.7, 0], [q * 0.155, 0.66, 0]], 0.016, { seg: 6 }) })
}
/** Plain table on trestles, 1.8 m long, with a game board, dice and cups when set = 1. */
export function trestle(g, lod = 0, { set = 0 } = {}) {
  const b = lod ? 0 : 0.01
  g.use(M.planks, 0xc09a6c).box(0, 0.7, -0.2, 1.8, 0.05, 0.38, { bevel: b }).box(0, 0.7, 0.2, 1.8, 0.05, 0.38, { bevel: b }).use(...wood)
  for (const x of [-0.62, 0.62]) { g.box(x, 0.62, 0, 0.09, 0.08, 0.76, { bevel: b }); for (const z of [-1, 1]) g.tube([[x, 0.64, z * 0.14], [x, 0, z * 0.34]], 0.036, { seg: 6 }); g.box(x, 0.25, 0, 0.05, 0.06, 0.46) }
  g.box(0, 0.26, 0, 1.24, 0.06, 0.05)
  if (!set || lod) return
  g.use(M.timber, 0x7a4a2c).box(0.2, 0.75, 0, 0.5, 0.025, 0.32, { bevel: 0.006 }); for (let i = 0; i < 24; i++) g.use(M.marble, i % 2 ? 0xf0e4cc : 0x8a3a30).box(0.2 - 0.215 + (i % 12) * 0.039, 0.775, i < 12 ? -0.09 : 0.09, 0.026, 0.001, 0.1)
  const r = random(5); for (let i = 0; i < 14; i++) g.use(M.marble, i % 2 ? 0xf6efdc : 0x2a2420).cyl(0.2 - 0.215 + r.int(12) * 0.039, 0.776, (r.int(2) * 2 - 1) * 0.1, 0.014, 0.009, { seg: 10 })
  g.use(M.terracotta, 0xd89a70); for (const [x, z] of [[-0.35, 0.12], [-0.2, -0.16], [0.62, 0.1]]) g.lathe([[0, 0], [0.03, 0], [0.042, 0.09], [0.038, 0.09], [0.028, 0.012]], { x, y: 0.75, z, seg: 14 }); g.lathe([[0, 0], [0.06, 0], [0.09, 0.1], [0.07, 0.19], [0.035, 0.23], [0.045, 0.27], [0.035, 0.27]], { x: -0.55, y: 0.75, z: -0.05, seg: 18 })
}

const PIECES = { throne, footstool, settle, faldstool, couch, candelabrum, brazier, chest, standard, armsRack, tub, crater, organ, drain, wellhead, jars, trestle }
const SIZE = { throne: [1.45, 1.2, 0.9], settle: [2.3, 0.55, 0.55], faldstool: [0.6, 0.5, 0.5], couch: [2.2, 0.7, 1], candelabrum: [0.4, 1.5, 0.4], brazier: [0.85, 0.65, 0.85], chest: [1.25, 0.6, 0.6], standard: [0.45, 1.5, 0.45], armsRack: [1.9, 1.4, 0.75], tub: [0.85, 0.65, 0.85], crater: [0.7, 1.2, 0.7], organ: [1.5, 1.6, 1.2], wellhead: [1.7, 1.2, 1.7], jars: [1.6, 0.95, 0.5], trestle: [1.8, 0.8, 0.76] }
/**
 * Places a piece in a site or a part of one (L = Local). Each kind with the same options is built once per model.
 * near = distance at which the light version takes over, far = where it ends.
 */
export function furnish(L, kind, x, y, z, yaw = 0, { near = 14, far = 90, interior = true, solid = true, light = 0, scale = 1, ...o } = {}) {
  const key = 'court-' + kind + Object.entries(o).map(([k, v]) => '-' + k[0] + (Array.isArray(v) ? v.join('') : typeof v === 'number' && v > 255 ? v.toString(16) : v)).join('')
  if (!L.m.protos.has(key)) L.m.proto(key, [{ far: near, build: (g) => PIECES[kind](g, 0, o) }, { far, build: (g) => PIECES[kind](g, 1, o) }], { interior })
  L.instance(key, x, y, z, yaw, { scale })
  if (solid && SIZE[kind]) L.collide((g) => g.at(x, y, z, yaw, () => g.box(0, 0, 0, SIZE[kind][0] * scale, SIZE[kind][1] * scale, SIZE[kind][2] * scale)))
  if (kind === 'candelabrum') L.lamp(x, y + (o.h ?? 1.45) * scale + 0.33, z, light || 1.4)
  if (kind === 'brazier') L.lamp(x, y + 0.75, z, light || 0.9)
}
