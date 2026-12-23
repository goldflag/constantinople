// Chased silver and gilding of the sanctuary, and the carved closure slabs. Paul the Silentiary describes silver columns, discs with busts
// and a monogram; the ornament here follows Byzantine silver of the sixth to tenth century and is conjecture in detail.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, TAU, abs, atan2, cos, hypot, lerp, max, min, round, sin } from './math.js'
import { EXEDRA } from './dims.js'

export const SILVER = [M.silver, 0xd6d8da], DULL = [M.silver, 0xa6a7a8], GILT = [M.gilt, 0xf4e3c0]
const nrm = (x, y, z) => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
// Dirt that has settled at the foot of raised work: factor on the colour of the lower edges.
let grime = 1
const low = (g, ...v) => { if (grime === 1) return g.vertex(...v); const c = g.rgb; g.rgb = c.map((x) => (x * grime) | 0); const i = g.vertex(...v); g.rgb = c; return i }
/** Raised line with a rounded back through points [x,y] on the plane z, w wide and h high. */
export function bead(g, pts, w, h, z = 0, { closed = false, end = w } = {}) {
  const n = pts.length, id = []
  for (let i = 0; i < n; i++) {
    const a = closed ? pts[(i + n - 1) % n] : pts[max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, q = lerp(w, end, i / max(1, n - 1)) / 2, [x, y] = pts[i]
    id.push([low(g, [x - nx * q, y - ny * q, z], nrm(-nx, -ny, 0.55), x, y), g.vertex([x, y, z + (h * q * 2) / w], [0, 0, 1], x + w, y), low(g, [x + nx * q, y + ny * q, z], nrm(nx, ny, 0.55), x, y + w)])
  }
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c] = id[i], [d, e, f] = id[(i + 1) % n]; g.face(a, d, e), g.face(a, e, b), g.face(b, e, f), g.face(b, f, c) }
}
/** Small stud: four faces with soft normals. */
export function stud(g, x, y, z, r, h = r * 0.8) {
  const t = g.vertex([x, y, z + h], [0, 0, 1], x, y), o = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => low(g, [x + a * r * 0.8, y + b * r * 0.8, z], nrm(a, b, 0.7), x + a * r, y + b * r))
  for (let i = 0; i < 4; i++) g.face(o[i], o[(i + 1) % 4], t)
}
export const circle = (x, y, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(a0 + (i / n) * TAU), y + r * sin(a0 + (i / n) * TAU)])
/** Leaf with a raised rib, pointing along the angle a. */
export function leafy(g, x, y, z, l, w, a, h = w * 0.35) {
  const id = [[0, 0, 0, 0], [l * 0.4, -w / 2, 0, -1], [l * 0.42, 0, h, 0], [l * 0.4, w / 2, 0, 1], [l, 0, h * 0.3, 0]].map(([u, v, d, k]) => (k ? low(g, [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z + d], nrm(-k * sin(a), k * cos(a), 0.8), u, v) : g.vertex([x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z + d], [0, 0, 1], u, v)))
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3]]) g.face(id[i], id[j], id[k])
}
/** Bust of a saint in a pearled ring, on the plane z = 0 looking to +Z. */
function roundel(g, r, level) {
  g.use(...GILT)
  const dish = (p, seg) => g.at(0, 0, 0, 0, () => g.lathe(p, { seg, crease: 0.5 }), { pitch: PI / 2 })
  if (level) return dish([[r, 0], [r * 0.9, r * 0.14], [0, r * 0.1]], 10)
  dish([[r, 0], [r * 0.97, r * 0.13], [r * 0.86, r * 0.13], [r * 0.82, r * 0.05], [0, r * 0.06]], 22)
  g.use(...SILVER)
  for (const [x, y] of circle(0, 0, r * 0.915, 20)) stud(g, x, y, r * 0.125, r * 0.055)
  g.use(...GILT)
  bead(g, circle(0, r * 0.24, r * 0.36, 16), r * 0.07, r * 0.05, r * 0.06, { closed: true })
  // Shoulders with folds, and the head.
  const body = [[0.66, -0.5, 0.05], [0.56, -0.22, 0.14], [0.2, -0.05, 0.2], [-0.2, -0.05, 0.2], [-0.56, -0.22, 0.14], [-0.66, -0.5, 0.05], [0, -0.76, 0.05]]
  const c = g.vertex([0, -r * 0.42, r * 0.24], [0, 0, 1], 0, 0), id = body.map(([x, y, z]) => g.vertex([x * r, y * r, z * r], nrm(x, y + 0.4, 0.8), x * r, y * r))
  for (let i = 0; i < id.length; i++) g.face(id[i], id[(i + 1) % id.length], c)
  for (const [x0, y0, x1, y1] of [[-0.3, -0.1, -0.1, -0.6], [0.3, -0.1, 0.12, -0.58], [-0.5, -0.24, -0.34, -0.6], [0.5, -0.24, 0.36, -0.58]]) bead(g, [[x0 * r, y0 * r], [x1 * r, y1 * r]], r * 0.06, r * 0.05, r * 0.17)
  g.at(0, r * 0.22, r * 0.12, 0, () => g.ball(0, 0, 0, r * 0.19, { seg: 9, sy: 1.3 }), { scale: [1, 1, 0.8] })
}
/** Cross with flared arms, arm length l, raised with a ridge. */
export function crux(g, l, z = 0.004, { foot = 1, w0 = 0.012, w1 = 0.05, h = 0.022 } = {}) {
  for (let k = 0; k < 4; k++) {
    const t = (k * PI) / 2, L = k === 3 ? l * foot : l, P = (u, v, d) => [u * cos(t) - v * sin(t), u * sin(t) + v * cos(t), z + d]
    const id = [[w0, -w0, 0, -1], [L, -w1, 0, -1], [L, 0, h, 0], [L, w1, 0, 1], [w0, w0, 0, 1], [0, 0, h, 0]].map(([u, v, d, n]) => (n ? low(g, P(u, v, d), nrm(-n * sin(t), n * cos(t), 0.6), u, v) : g.vertex(P(u, v, d), [0, 0, 1], u, v)))
    for (const [i, j, m] of [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 4, 5]]) g.face(id[i], id[j], id[m])
  }
}
/** Chased panel w × h centred on the origin, looking to +Z: two borders with leaves between, a cross in a lozenge, rosettes. */
export function chased(g, w, h, level) {
  const box = (e) => [[-w / 2 + e, -h / 2 + e], [w / 2 - e, -h / 2 + e], [w / 2 - e, h / 2 - e], [-w / 2 + e, h / 2 - e]]
  g.use(...DULL).quad(...box(0).map(([x, y]) => [x, y, 0]))
  g.use(...SILVER)
  const a = min(w / 2 - 0.16, h * 0.9), b = h / 2 - 0.15, loz = [[-a, 0], [0, -b], [a, 0], [0, b]], o = { closed: true }
  bead(g, box(0.03), 0.045, 0.022, 0.001, o)
  if (level) return bead(g, loz, 0.04, 0.02, 0.001, o)
  bead(g, box(0.115), 0.018, 0.012, 0.001, o)
  const nx = max(3, round(w / 0.11)), ny = max(3, round(h / 0.11))
  for (const s of [-1, 1]) {
    for (let i = 0; i < nx; i++) leafy(g, -w / 2 + 0.1 + ((w - 0.2) * (i + 0.2)) / nx, s * (h / 2 - 0.08), 0.001, 0.075, 0.05, i % 2 ? 0.5 : -0.5)
    for (let i = 0; i < ny; i++) leafy(g, s * (w / 2 - 0.08), -h / 2 + 0.1 + ((h - 0.2) * (i + 0.2)) / ny, 0.001, 0.075, 0.05, PI / 2 + (i % 2 ? 0.5 : -0.5))
  }
  bead(g, loz, 0.034, 0.02, 0.001, o)
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = sx * (w / 2 - 0.24), y = sy * (h / 2 - 0.23)
    for (let i = 0; i < 6; i++) leafy(g, x, y, 0.001, 0.07, 0.045, (i / 6) * TAU)
    stud(g, x, y, 0.004, 0.018)
  }
  g.use(...GILT)
  bead(g, circle(0, 0, b * 0.62, 22), 0.045, 0.024, 0.001, o)
  crux(g, b * 0.48)
  for (const s of [-1, 1]) leafy(g, s * 0.03, -b * 0.5, 0.004, b * 0.42, 0.05, s > 0 ? 0.35 : PI - 0.35)
}
/** Column 4.6 m high, radius 0.17, sheathed in silver: spiral ribs below, straight flutes above, gilt collars and capital. */
const shaftSilver = (level) => (g) => {
  const r = 0.17, H = 4.6, cap = 0.46, base = 0.31
  g.use(...SILVER).box(0, 0, 0, 0.5, 0.1, 0.5, { bevel: level ? 0 : 0.012 })
  g.lathe([[0.24, 0.1], [0.25, 0.15], [0.2, 0.185], [0.215, 0.23], [r * 1.04, base]], { seg: level ? 9 : 20 })
  if (level) g.lathe([[r, base], [r * 0.98, 1.7], [r * 0.9, H - cap]], { seg: 9, crease: 1 })
  else {
    const tube = (y0, y1, rows, twist, k) => g.surf(48, rows, (u, v) => { const y = lerp(y0, y1, v), a = u * TAU, q = r * lerp(1, 0.9, (y - base) / (H - cap - base)) * (1 + 0.05 * k * abs(cos(8 * a + twist * y))); return [q * sin(a), y, q * cos(a)] })
    tube(base, 1.72, 7, 7, 1), tube(1.86, H - cap - 0.03, 1, 0, 0.8)
  }
  g.use(...GILT)
  for (const y of [base, 1.72, H - cap - 0.05]) g.lathe([[r * 0.95, y], [r * 1.16, y + 0.02], [r * 1.05, y + 0.05], [r * 1.05, y + 0.08], [r * 1.16, y + 0.11], [r * 0.95, y + 0.135]].slice(0, y < 4 ? 6 : 3), { seg: level ? 9 : 20 })
  if (!level) for (const y of [1.785, base + 0.065]) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.at(r * 1.05 * sin(a), y, r * 1.05 * cos(a), a, () => stud(g, 0, 0, 0, 0.018, 0.012)) }
  g.at(0, H - cap, 0, 0, () => (level ? g.lathe([[r * 0.9, 0], [r * 1.15, cap * 0.45], [r * 1.75, cap * 0.86], [r * 1.75, cap]], { seg: 8 }) : K.capital(g, r * 0.88, cap, 'basket', M.gilt, 1)))
}
/** Marble closure slab 1 m long and 1 m high, carved on both sides; stretched in use. */
const slab = (mat, tint, level) => (g) => {
  const t = 0.085
  g.use(mat, tint).box(0, 0.09, 0, 1, 0.82, t, { skip: 'leftrighttopbottom' })
  g.use(M.marble, 0xefe7d8)
  g.box(0, 0, 0, 1, 0.1, 0.16, { bevel: level ? 0 : 0.012 }), g.box(0, 0.9, 0, 1.03, 0.1, 0.18, { bevel: level ? 0 : 0.016 })
  for (const s of [-1, 1]) g.box(s * 0.462, 0.1, 0, 0.076, 0.8, 0.13, { bevel: level ? 0 : 0.01, skip: 'topbottom' })
  for (const s of [-1, 1]) g.at(0, 0.5, (s * t) / 2, s > 0 ? 0 : PI, () => {
    const w = 0.4, h = 0.38, o = { closed: true }
    g.use(mat, tint)
    bead(g, [[-w, 0], [0, -h], [w, 0], [0, h]], 0.05, 0.022, 0.0005, o)
    if (level) return
    bead(g, [[-w * 0.98, -h * 0.98], [w * 0.98, -h * 0.98], [w * 0.98, h * 0.98], [-w * 0.98, h * 0.98]], 0.03, 0.016, 0.0005, o)
    bead(g, circle(0, 0, 0.17, 20), 0.036, 0.022, 0.0005, o)
    for (let k = 0; k < 4; k++) leafy(g, 0, 0, 0.001, 0.15, 0.075, (k * PI) / 2, 0.02)
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let k = 0; k < 3; k++) leafy(g, sx * 0.34, sy * 0.32, 0.001, 0.12, 0.05, atan2(-sy, -sx) + (k - 1) * 0.55, 0.016)
  })
}
// Carved fields of the gallery parapets. Collected while the walls are built, set as repeated pieces by metalwork().
const FIELDS = [], FW = 2.05, FH = 0.62
function relief(g, kind, level, w = FW) {
  const h = FH, o = { closed: true }, box = (e) => [[-w / 2 + e, -h / 2 + e], [w / 2 - e, -h / 2 + e], [w / 2 - e, h / 2 - e], [-w / 2 + e, h / 2 - e]]
  // The sunk ground: darker than the raised work, for dust and lamp smoke have stayed in it.
  g.use(M.marble, 0xbdb09c).surf(level ? 1 : 8, 1, (u, v) => [lerp(-w / 2 + 0.01, w / 2 - 0.01, u), lerp(-h / 2 + 0.01, h / 2 - 0.01, v), 0])
  if (level > 1) return
  g.use(M.marble, 0xf6f0e4), bead(g, box(0.025), 0.06, 0.034, 0, o)
  if (level) return bead(g, [[-w * 0.4, 0], [0, -h * 0.36], [w * 0.4, 0], [0, h * 0.36]], 0.055, 0.024, 0, o)
  grime = 0.62
  bead(g, box(0.075), 0.02, 0.012, 0, o)
  const X = w / 2 - 0.1, Y = h / 2 - 0.1
  if (kind === 0) {
    bead(g, [[-X, 0], [0, -Y], [X, 0], [0, Y]], 0.06, 0.036, 0, o), bead(g, [[-X * 0.74, 0], [0, -Y * 0.74], [X * 0.74, 0], [0, Y * 0.74]], 0.028, 0.018, 0, o)
    bead(g, circle(0, 0, 0.135, 20), 0.04, 0.03, 0, o), crux(g, 0.095, 0, { w0: 0.009, w1: 0.036, h: 0.026 })
    for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) leafy(g, s * 0.42, 0, 0, 0.13, 0.05, (k * PI) / 2, 0.016); for (const t of [-1, 1]) for (let k = -1; k < 2; k++) leafy(g, s * (X - 0.02), t * (Y - 0.02), 0, 0.2 - abs(k) * 0.05, 0.06, atan2(-t * 0.55, -s) + k * 0.5, 0.018) }
  } else if (kind === 1) {
    bead(g, Array.from({ length: 29 }, (_, i) => [lerp(-X, X, i / 28), 0.075 * sin((i / 28) * TAU * 2.5)]), 0.04, 0.03)
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1, c = lerp(-X, X, (i + 0.5) / 5)
      bead(g, Array.from({ length: 17 }, (_, j) => { const t = j / 16, a = s * (-PI * 0.45 + t * PI * 1.9), q = lerp(0.15, 0.045, t); return [c + q * cos(a), s * 0.01 + q * sin(a)] }), 0.032, 0.026, 0, { end: 0.018 })
      for (let k = 0; k < 5; k++) leafy(g, c, s * 0.01, 0, 0.055, 0.036, (k / 5) * TAU, 0.02)
      for (const [x, y, a] of [[0.13, 0.13, 0.6], [-0.14, 0.12, 2.4], [0.17, -0.1, -0.5]]) leafy(g, c + x, s * y, 0, 0.14, 0.075, s * a, 0.028)
    }
  } else if (kind === 2) {
    for (const x of [-0.62, 0, 0.62]) {
      bead(g, circle(x, 0, Y, 22), 0.05, 0.034, 0, o)
      if (x) for (let k = 0; k < 6; k++) leafy(g, x, 0, 0, Y * 0.8, 0.09, (k * TAU) / 6 + PI / 6, 0.03)
      else crux(g, Y * 0.8, 0, { w0: 0.016, w1: 0.06, h: 0.032 })
    }
    for (const x of [-0.31, 0.31]) bead(g, circle(x, 0, 0.085, 12), 0.034, 0.026, 0, o), stud(g, x, 0, 0, 0.034, 0.028)
    for (const s of [-1, 1]) for (const t of [-1, 1]) leafy(g, s * X, t * Y, 0, 0.15, 0.06, atan2(-t, -s), 0.016)
  } else {
    const n = 8, dx = (2 * X) / n
    for (const s of [-1, 1]) for (let i = -2; i < n; i += 2) {
      const a = -X + i * dx, b = a + 2 * dx, cut = (x) => max(-X, min(X, x)), y = (x) => s * lerp(-Y, Y, (x - a) / (b - a))
      if (cut(b) - cut(a) > 0.05) bead(g, [[cut(a), y(cut(a))], [cut(b), y(cut(b))]], 0.044, s > 0 ? 0.03 : 0.035)
    }
    for (let i = 0; i <= n; i++) { const x = -X + i * dx; if (i % 2 && abs(x) < X - 0.02) stud(g, x, 0, 0.018, 0.036, 0.026); else if (abs(x) < X - 0.02) for (let k = 0; k < 4; k++) leafy(g, x, 0, 0, 0.1, 0.055, (k * PI) / 2, 0.024) }
  }
  grime = 1
}
/** Number of carved fields on a slab of this length. */
export const fields = (l) => max(1, round(l / 2.2))
/** Notes a field for the slab from u0 to u1 on the surface P, centred at the height v and d in front of it. bend: 0 flat, 1 hollow, −1 bulging. */
export function field(g, P, u0, u1, v, d, bend, n3) {
  const n = fields(u1 - u0), w = (u1 - u0) / n
  for (let i = 0; i < n; i++) FIELDS.push([g.world(P(u0 + (i + 0.5) * w, v, d)), g.dir(n3(u0 + (i + 0.5) * w, v)), w, bend])
}
export function metalwork(m) {
  // The fields of an exedra are all about 1.82 m wide, measured on the inner circle; a bent piece must have its true length.
  const wide = (k) => (k ? (1.82 * (EXEDRA.r + (k > 0 ? 0.5 : 0.62))) / EXEDRA.r : FW)
  const bent = (k, R = EXEDRA.r + (k > 0 ? 0.5 : 0.62)) => (g, fn) => (k ? g.warp(([x, y, z]) => [(R - k * z) * sin(x / R), y, k * (R - (R - k * z) * cos(x / R))], 0.3, fn) : fn(g))
  for (const [b, name] of [[0, 'flat'], [1, 'hollow'], [-1, 'bulge']]) for (const k of b ? [0, 1, 2] : [0, 1, 2, 3])
    if (FIELDS.some((f) => f[3] === b)) m.proto(`s-field-${name}-${k}`, [{ far: 13, build: (g) => bent(b)(g, (q) => relief(q, k, 0, wide(b))) }, { far: 45, build: (g) => bent(b)(g, (q) => relief(q, k, 1, wide(b))) }, { build: (g) => bent(b)(g, (q) => relief(q, k, 2, wide(b))) }], { interior: true, shadow: false })
  FIELDS.forEach(([p, n, w, b], i) => m.instance(`s-field-${b > 0 ? 'hollow' : b < 0 ? 'bulge' : 'flat'}-${b ? (i * 7 + (i >> 2)) % 3 : (i * 5 + (i >> 2)) % 4}`, ...p, atan2(n[0], n[2]), { scale: [b ? 1 : w / FW, 1, 1] }))
  FIELDS.length = 0
  const o = { interior: true }, both = (f, far) => [{ far, build: f(0) }, { build: f(1) }]
  m.proto('s-column', both(shaftSilver, 16), o)
  m.proto('s-medal', both((L) => (g) => roundel(g, 0.2, L), 14), { ...o, shadow: false })
  for (const [name, w] of [['s-slab', 2.36], ['s-slab-short', 1.02]])
    m.proto(name, both((L) => (g) => {
      g.use(...SILVER).box(0, 0, 0, w + 0.08, 0.1, 0.18, { bevel: L ? 0 : 0.012 })
      for (const s of [-1, 1]) g.at(0, 0.54, s * 0.05, s > 0 ? 0 : PI, () => chased(g, w, 0.9, L))
      g.use(...GILT).box(0, 0.98, 0, w + 0.1, 0.09, 0.2, { bevel: L ? 0 : 0.016 })
      if (!L) for (const s of [-1, 1]) g.at(0, 1.025, s * 0.1, s > 0 ? 0 : PI, () => { for (let i = 0; i < w / 0.08; i++) stud(g, -w / 2 + (i + 0.5) * 0.08, 0, 0, 0.014, 0.012) })
    }, 14), o)
  // Half a metre of the silver beam: a vine between rows of beads.
  m.proto('s-frieze', [{ far: 24, build: (g) => {
    g.use(...SILVER)
    const w = 0.5, h = 0.38
    for (const y of [0.03, h - 0.03]) for (let i = 0; i < 9; i++) stud(g, -w / 2 + ((i + 0.5) * w) / 9, y, 0, 0.019, 0.013)
    bead(g, Array.from({ length: 9 }, (_, i) => [-w / 2 + (i * w) / 8, h / 2 + 0.075 * sin((i / 8) * TAU)]), 0.024, 0.016)
    for (const s of [-1, 1]) {
      const c = s * w * 0.25, y = h / 2 - s * 0.012
      bead(g, Array.from({ length: 8 }, (_, i) => { const t = i / 7, a = -s * PI * 0.5 + s * t * PI * 1.75, q = lerp(0.095, 0.03, t); return [c + q * cos(a), y + q * sin(a)] }), 0.018, 0.013, 0, { end: 0.008 })
      g.with(...GILT, () => { for (let k = 0; k < 5; k++) leafy(g, c, y, 0.004, 0.045, 0.03, (k / 5) * TAU, 0.012) })
      leafy(g, c + 0.07, y - s * 0.09, 0, 0.09, 0.055, s * 0.3), leafy(g, c - 0.09, y + s * 0.1, 0, 0.09, 0.055, PI - s * 0.4)
    }
  } }], { ...o, shadow: false })
  for (const [n, mat, tint] of [['verde', M.verde, 0xeef4ea], ['ros', M.rosso, 0xd2dcd6], ['por', M.porphyry, 0xece0dc]]) m.proto('closure-' + n, both((L) => slab(mat, tint, L), 12), o)
}
/** Closure slab from a to b (plan) standing on y; h high. mat: verde, ros or por. */
export function closure(m, g, a, b, y, h, { mat = 'verde' } = {}) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), yaw = atan2(-(b[1] - a[1]), b[0] - a[0]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2
  m.instance('closure-' + mat, x, y, z, yaw, { scale: [l, h, 1] })
  g.collider(() => g.at(x, y, z, yaw, () => g.box(0, 0, 0, l, max(h, 0.9), 0.12)))
}
/** Friezes along the plan line a–b at height y, `out` metres in front of it. Seen from the front, a is on the left. */
export function frieze(m, a, b, y, out = 0, k = 1) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(l / 0.5)), yaw = atan2(-(b[1] - a[1]), b[0] - a[0])
  for (let i = 0; i < n; i++) m.instance('s-frieze', lerp(a[0], b[0], (i + 0.5) / n) + sin(yaw) * out, y, lerp(a[1], b[1], (i + 0.5) / n) + cos(yaw) * out, yaw, { scale: [l / n / 0.5, k, 1] })
}
