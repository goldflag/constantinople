// The marble skin of the interior as it was really hung and laid. Slabs were sawn from one block, opened like a book and fixed with
// cramps in front of the brick: every piece sits a little deeper or shallower than its neighbour and never quite in one plane, the saw took
// a finger's breadth out of each pair, so the veins do not quite meet. Joints are dark with four hundred and sixty years of lamp soot, the
// foot of the wall is brown from brooms and wet mops, a slab in ten is cracked or has a new corner. The floor is worn along the ways people
// take. Condition is conjecture; the stones, their order and the notched white fillets follow the walls that are still in place.
import { M } from '../../kit/materials.js'
import { ShapeUtils, Vector2 } from 'three'
import { PI, abs, atan2, ceil, clamp, cos, floor, hypot, lerp, max, min, pow, round, sin, smooth, sqrt } from './math.js'
import { bar, opus, topOf } from './lib.js'

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
/** Point, tangents and normal of a surface. */
const basis = (P, u, v) => {
  const e = 1e-3, p = P(u, v, 0), t = norm(sub(P(u + e, v, 0), p)), s = norm(sub(P(u, v + e, 0), p))
  return { t, s, n: norm(cross(t, s)) }
}

// Stones by the names Paul the Silentiary and the "Narratio" give them, as far as the walls still show them.
export const STONES = {
  white: [M.marble, 0xefe7d8], pro: [M.proconnesian, 0xf3efe8], grey: [M.proconnesian, 0xd9dbdb], verde: [M.verde, 0xeef4ea], por: [M.porphyry, 0xece0dc],
  gia: [M.marble, 0xe6cb9c], num: [M.giallo, 0xe8f2ff], ros: [M.rosso, 0xd2dcd6], phry: [M.proconnesian, 0xe4cdd2], blk: [M.blackmarble, 0xffffff], lime: [M.limestone, 0xd2cec4],
}
const rgbOf = (hex, k = 1) => [((hex >> 16) & 255) * k, ((hex >> 8) & 255) * k, (hex & 255) * k]
/** Material and basic colour of a stone; r varies it from slab to slab, a little darker, warmer or cooler. */
function take(g, name, r, k = 0.13) {
  const [id, tint] = STONES[name] ?? STONES.white, s = 1 - k + r() * k * 1.5, w = (r() - 0.5) * 0.05
  g.use(id)
  const c = rgbOf(tint, s)
  return [c[0] * (1 + w), c[1], c[2] * (1 - w)]
}
const put = (g, c, k) => { g.rgb = [clamp(round(c[0] * k[0]), 0, 255), clamp(round(c[1] * k[1]), 0, 255), clamp(round(c[2] * k[2]), 0, 255)] }
/** Dirt at the foot of a wall: h metres above the floor. */
const soil = (h) => { const q = smooth(-0.02, 0.75, h); return [lerp(0.72, 1, q), lerp(0.65, 1, q), lerp(0.56, 1, q)] }
const DARK = [0.3, 0.27, 0.23]

/**
 * One slab: a face of nu × nv fields with a softened edge that runs back into the joint. deep(u, v) is how far it stands out,
 * tone(u, v) a colour factor per channel, uv(u, v) the texture, edge the width of the softened arris, joint half the gap.
 */
export function leaf(g, P, x0, y0, x1, y1, { nu = 1, nv = 1, deep, tone, uv, color, edge = 0.007, joint = 0.0015, back = 0.014, dark = DARK, jolt = 0, bare = false } = {}) {
  // The rim runs back a little under the neighbour, so that no light comes through the joint.
  const a = -0.0015, b = joint + edge, r = g.rand
  if (bare) { // far from every eye: the face alone, a little over its neighbour
    const c = basis(P, (x0 + x1) / 2, (y0 + y1) / 2), e = 0.004, id = [], n = P.flat ? c.n : null
    for (const v of [y0 - e, y1 + e]) for (let i = 0; i <= nu; i++) { const u = lerp(x0 - e, x1 + e, i / nu); put(g, color, tone(u, v)), id.push(g.vertex(P(u, v, deep(u, v)), n ?? basis(P, u, v).n, ...uv(u, v))) }
    for (let i = 0; i < nu; i++) g.face(id[i], id[i + 1], id[nu + 2 + i]), g.face(id[i], id[nu + 2 + i], id[nu + 1 + i])
    return
  }
  if (x1 - x0 < b * 2.5 || y1 - y0 < b * 2.5) return
  const U = (i, e) => lerp(x0 + e, x1 - e, i / nu), V = (j, e) => lerp(y0 + e, y1 - e, j / nv), q = 0.02
  const point = (u, v, side, sink) => {
    const f = basis(P, u, v), d = deep(u, v), du = (deep(u + q, v) - deep(u - q, v)) / (2 * q), dv = (deep(u, v + q) - deep(u, v - q)) / (2 * q)
    const tu = -du + side[0] * 0.8 + (jolt ? (r() - 0.5) * jolt : 0), tv = -dv + side[1] * 0.8 + (jolt ? (r() - 0.5) * jolt : 0)
    const n = norm([0, 1, 2].map((c) => f.n[c] + f.t[c] * tu + f.s[c] * tv)), k = tone(u, v)
    put(g, color, sink ? k.map((c, i) => c * dark[i]) : k)
    return g.vertex(P(u, v, sink ? d - back : d), n, ...uv(u, v))
  }
  const I = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) I.push(point(U(i, b), V(j, b), [0, 0], false))
  const at = (i, j) => I[j * (nu + 1) + i], quad = (p, s, t, w) => (g.face(p, s, t), g.face(p, t, w))
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1))
  // The rim, once round.
  const ring = [], inner = []
  for (let i = 0; i < nu; i++) ring.push([U(i, a), y0 + a, [0, -1]]), inner.push(at(i, 0))
  for (let j = 0; j < nv; j++) ring.push([x1 - a, V(j, a), [1, 0]]), inner.push(at(nu, j))
  for (let i = nu; i > 0; i--) ring.push([U(i, a), y1 - a, [0, 1]]), inner.push(at(i, nv))
  for (let j = nv; j > 0; j--) ring.push([x0 + a, V(j, a), [-1, 0]]), inner.push(at(0, j))
  const O = ring.map(([u, v, s]) => point(u, v, s, true))
  for (let k = 0; k < O.length; k++) { const l = (k + 1) % O.length; quad(O[k], O[l], inner[l], inner[k]) }
}
/** Rectangles that remain of a slab when openings are cut out. */
export function clip(rect, holes) {
  let rects = [rect]
  for (const h of holes) {
    const a = h.x - h.w / 2, b = h.x + h.w / 2, c = h.y, e = topOf(h)
    rects = rects.flatMap((r) => {
      if (b <= r[0] || a >= r[2] || e <= r[1] || c >= r[3]) return [r]
      const out = [], l = max(a, r[0]), q = min(b, r[2])
      if (a > r[0]) out.push([r[0], r[1], a, r[3]])
      if (b < r[2]) out.push([b, r[1], r[2], r[3]])
      if (c > r[1]) out.push([l, r[1], q, c])
      if (e < r[3]) out.push([l, e, q, r[3]])
      return out
    })
  }
  return rects.filter((r) => r[2] - r[0] > 0.03 && r[3] - r[1] > 0.03)
}
/** Narrow strip through 2D points, in one piece; w tapers to end. */
function strip(g, P, pts, w, end, d) {
  const n = pts.length, L = []
  for (let i = 0; i < n; i++) {
    const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, q = lerp(w, end, i / (n - 1)) / 2
    const nx = (-(b[1] - a[1]) / l) * q, ny = ((b[0] - a[0]) / l) * q, f = basis(P, pts[i][0], pts[i][1]), D = typeof d === 'function' ? d(pts[i][0], pts[i][1]) : d
    for (const s of [-1, 1]) { const u = pts[i][0] + s * nx, v = pts[i][1] + s * ny; L.push(g.vertex(P(u, v, D), f.n, u, v)) }
  }
  for (let i = 0; i + 1 < n; i++) { const [a, b, c, e] = [L[2 * i], L[2 * i + 2], L[2 * i + 3], L[2 * i + 1]]; g.face(a, b, c), g.face(a, c, e) }
}
/** Jagged line from p to q. */
const jag = (p, q, n, a, r) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, k = i && i < n ? (r() - 0.5) * 2 * a : 0, l = hypot(q[0] - p[0], q[1] - p[1]) || 1
  return [lerp(p[0], q[0], t) - ((q[1] - p[1]) / l) * k, lerp(p[1], q[1], t) + ((q[0] - p[0]) / l) * k]
})
/** A hairline crack across a slab, or an old one closed with mortar. */
function crack(g, P, [x0, y0, x1, y1], d, r, { wide = 0.0035, mended = 0.35 } = {}) {
  const w = x1 - x0, h = y1 - y0, e = 0.006, up = r() < 0.5
  const p = up ? [x0 + w * lerp(0.15, 0.85, r()), y0 + e] : [x0 + e, y0 + h * lerp(0.15, 0.85, r())]
  const q = up ? [clamp(p[0] + (r() - 0.5) * min(w, h) * 0.9, x0 + e, x1 - e), r() < 0.6 ? y1 - e : y0 + h * lerp(0.4, 0.8, r())] : [r() < 0.6 ? x1 - e : x0 + w * lerp(0.4, 0.8, r()), clamp(p[1] + (r() - 0.5) * h * 0.8, y0 + e, y1 - e)]
  const L = hypot(q[0] - p[0], q[1] - p[1]), n = clamp(round(L / 0.16), 3, 9), line = jag(p, q, n, min(0.035, L * 0.05), r), D = (u, v) => d(u, v) + 0.0012
  if (r() < mended) g.use(M.plaster, 0xc9bda6, 0.72 + r() * 0.2), strip(g, P, line, wide * 2.6, wide * 1.4, D)
  else g.use(M.limestone, 0x4d443a, 0.8), strip(g, P, line, wide, wide * 0.25, D)
}
/** A corner or a piece of the edge set in again with other marble, edged with mortar. */
function mend(g, P, [x0, y0, x1, y1], d, r, name) {
  const s = r() < 0.5, t = r() < 0.6, w = min(x1 - x0, 0.7) * lerp(0.2, 0.55, r()), h = min(y1 - y0, 0.6) * lerp(0.2, 0.55, r()), e = 0.004
  const X = (k) => (s ? x0 + e + k * w : x1 - e - k * w), Y = (k) => (t ? y0 + e + k * h : y1 - e - k * h)
  let p = [[0, 0], [1, 0], [lerp(0.7, 1, r()), lerp(0.4, 0.75, r())], [lerp(0.3, 0.65, r()), 1], [0, 1]].map(([a, b]) => [X(a), Y(b)])
  if (s !== t) p.reverse()
  const c = [0, 1].map((k) => p.reduce((a, q) => a + q[k], 0) / p.length), D = d(c[0], c[1]) + 0.0012
  g.use(M.plaster, 0xb9ab92, 0.62)
  const lay = (k, dd, off) => {
    const id = p.map(([u, v]) => { const a = c[0] + (u - c[0]) * k, b = c[1] + (v - c[1]) * k; return g.vertex(P(a, b, dd), basis(P, a, b).n, a + off[0], b + off[1]) })
    for (let i = 1; i + 1 < id.length; i++) g.face(id[0], id[i], id[i + 1])
  }
  lay(1, D, [0, 0])
  const col = take(g, name, r)
  put(g, col, [0.93, 0.93, 0.93])
  lay(1 - 0.012 / hypot(w, h), D + 0.0012, [r() * 30, r() * 30])
}

// ---------------------------------------------------------------- walls

// Notched white fillets at the height of the eye, put in place as repeated pieces: collected here, set by trims().
const runs = []
const PIECE = 0.5
/** Fillet from u = a to b: notched where people can see it, a plain soft-edged strip elsewhere. */
function fillet(g, P, a, b, y, eye) {
  if (eye && b - a > 0.12) {
    const n = max(1, round((b - a) / PIECE))
    for (let i = 0; i < n; i++) {
      const p = g.world(P(lerp(a, b, i / n), y, 0)), q = g.world(P(lerp(a, b, (i + 1) / n), y, 0)), f = basis(P, lerp(a, b, (i + 0.5) / n), y)
      runs.push([p, q, g.dir(f.n)])
    }
    return
  }
  const h = 0.05, d = 0.022, n = P.flat ? 1 : max(1, ceil((b - a) / 0.7)), id = [], shade = 0.9 + g.rand() * 0.1, f = 0.012
  g.use(M.marble, 0xefe7d8, shade)
  const prof = [[0, -0.004, -0.7], [f, d, -0.5], [h - f, d, 0.5], [h, -0.004, 0.7]], ou = g.rand() * 30
  for (let i = 0; i <= n; i++) { const u = lerp(a, b, i / n), k = basis(P, u, y); for (const [v, e, t] of prof) id.push(g.vertex(P(u, y + v, e), norm([0, 1, 2].map((c) => k.n[c] + k.s[c] * t)), u + ou, v)) }
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const p = id[i * 4 + j], q = id[i * 4 + 4 + j], s = id[i * 4 + 5 + j], t = id[i * 4 + 1 + j]; g.face(p, q, s), g.face(p, s, t) }
}
/** Sets the notched fillets. Call once, after all walls. */
export function trims(m) {
  const H = 0.05
  m.proto('t-notch', [
    { far: 9, build: (g) => {
      // Two rows of small blocks that take turns, as on the frames round the great slabs.
      g.use(M.marble, 0xefe7d8)
      g.quad([-0.25, 0.001, 0.012], [0.25, 0.001, 0.012], [0.25, H - 0.001, 0.012], [-0.25, H - 0.001, 0.012])
      for (const [y, h] of [[0, 0.007], [H - 0.007, 0.007]]) g.box(0, y, 0.012, 0.5, h, 0.026, { skip: 'leftrightback' })
      const n = 14, w = 0.5 / n
      for (let i = 0; i < n; i++) g.box(-0.25 + (i + 0.5) * w, i % 2 ? 0.008 : 0.0255, 0.012, w * 0.84, 0.0165, 0.02, { skip: 'back' })
    } },
    { build: (g) => g.use(M.marble, 0xefe7d8, 0.9).box(0, 0, 0.008, 0.5, H, 0.028, { skip: 'leftrightback' }) },
  ], { shadow: false, interior: true })
  for (const [p, q, n] of runs) {
    const l = hypot(q[0] - p[0], q[2] - p[2])
    m.instance('t-notch', (p[0] + q[0]) / 2, p[1], (p[2] + q[2]) / 2, atan2(n[0], n[2]), { scale: [l / PIECE, 1, 1] })
  }
  runs.length = 0
}
/** Raised frame round a rectangle, mitred, in one piece per side. */
function frame(g, P, x0, y0, x1, y1, w, d) {
  const sec = [[0, 0], [0.12, 0.7], [0.3, 1], [0.44, 0.55], [0.62, 0.62], [0.8, 1], [1, 0.1]], n = P.flat ? 1 : max(1, ceil((x1 - x0) / 0.7)), col = rgbOf(STONES.white[1])
  const side = (at, k, along) => {
    const id = []
    for (let i = 0; i <= k; i++) sec.forEach(([a, h], j) => {
      const p = sec[max(0, j - 1)], q = sec[min(sec.length - 1, j + 1)], sl = ((q[1] - p[1]) * d) / ((q[0] - p[0]) * w), [u, v] = at(i / k, a * w), f = basis(P, u, v)
      const n3 = norm([0, 1, 2].map((c) => f.n[c] - (f.t[c] * along[0] + f.s[c] * along[1]) * clamp(sl, -2, 2)))
      put(g, col, [0.98, 0.98, 0.98].map((c) => c * lerp(0.7, 1, h)))
      id.push(g.vertex(P(u, v, h * d), n3, i / k + a * w, a * w + (i / k) * 0.5))
    })
    for (let i = 0; i < k; i++) for (let j = 0; j + 1 < sec.length; j++) { const m = sec.length, a = id[i * m + j], b = id[(i + 1) * m + j], c = id[(i + 1) * m + j + 1], e = id[i * m + j + 1]; g.face(a, b, c), g.face(a, c, e) }
  }
  g.use(M.marble)
  side((t, a) => [lerp(x0 + a, x1 - a, t), y0 + a], n, [0, 1])
  side((t, a) => [lerp(x1 - a, x0 + a, t), y1 - a], n, [0, -1])
  side((t, a) => [x0 + a, lerp(y1 - a, y0 + a, t)], 1, [1, 0])
  side((t, a) => [x1 - a, lerp(y0 + a, y1 - a, t)], 1, [-1, 0])
}
const OTHER = { ros: ['phry', 'ros'], pro: ['pro', 'pro', 'phry', 'grey'], verde: ['verde'], gia: ['gia', 'gia', 'num'], white: ['white', 'pro'] }
/** Revetment over a surface from u0 to u1; zones and holes as in lib.revet, and the same kinds. */
export function revet(g, P, u0, u1, zones, holes = [], { fine = true, bare = 5.2 } = {}) {
  const W = u1 - u0, r = g.rand
  if (W < 0.03) return
  if (zones[0]?.kind === 'band' && zones[0].d) zones = [{ ...zones[0], y0: zones[0].y0 - 0.1, foot: true }, ...zones.slice(1)]
  const Y0 = zones[0].foot ? zones[0].y0 + 0.1 : zones[0].y0
  // Mortar bed behind the slabs: no light falls through an open joint.
  g.use(M.limestone, 0x3b352d)
  for (const [a, b, c, d] of clip([u0, zones[0].y0, u1, zones[zones.length - 1].y1], holes)) g.surf(P.flat ? 1 : max(1, ceil((c - a) / 0.7)), 1, (s, t) => P(lerp(a, c, s), lerp(b, d, t), -0.01))
  const pick = (name) => { const l = OTHER[name]; return l && r() < 0.24 ? l[floor(r() * l.length)] : name }
  /** Hangs one slab. off/turn/mirror as in lib.slab. */
  const hang = (x0, y0, x1, y1, name, col, off, mirrorU, o = {}) => {
    const { d = 0, turn = false, cut = holes, plain = false } = o, w = x1 - x0, h = y1 - y0, big = w * h > 0.35, eye = y0 - Y0 < 2.6
    const out = d + (plain ? 0.002 : 0.001 + r() * 0.008), a = plain ? 0 : ((r() - 0.5) * 0.009) / max(0.6, w), b = plain ? 0 : ((r() - 0.5) * 0.009) / max(0.6, h), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    const deep = (u, v) => max(d - 0.002, out + a * (u - cx) + b * (v - cy)), age = big ? (r() - 0.5) * 0.12 : 0
    const tone = (u, v) => { const s = soil(v - Y0), k = 1 + age * ((v - cy) / h); return [s[0] * k, s[1] * k, s[2] * k] }
    // The pair is never exact: the saw kerf, and a hand's error in hanging.
    const du = mirrorU ? 0.015 + r() * 0.03 : 0, dv = mirrorU ? (r() - 0.5) * 0.05 : 0
    const uv = (u, v) => { const p = u - x0, q = v - y0, m = mirrorU ? w - p + du : p; return turn ? [q + dv + off[0], m + off[1]] : [m + off[0], q + dv + off[1]] }
    const parts = clip([x0, y0, x1, y1], cut)
    for (const c of parts) {
      g.use(STONES[name][0])
      leaf(g, P, ...c, { nu: P.flat ? 1 : max(1, ceil((c[2] - c[0]) / 0.7)), nv: 1, deep, tone, uv, color: col, edge: eye ? 0.005 + r() * 0.004 : 0.008, joint: 0.001 + r() * 0.0016, jolt: plain ? 0 : 0.012, bare: y0 - Y0 > bare })
    }
    if (!big || plain) return
    const c = parts[floor(r() * parts.length)]
    if (!c || (c[2] - c[0]) * (c[3] - c[1]) < 0.25) return
    if (r() < 0.13) crack(g, P, c, deep, r)
    if (r() < 0.05) mend(g, P, c, deep, r, r() < 0.5 ? name : 'pro')
    // Iron cramps let into the joint where a slab had come loose, with a drop of lead.
    if (eye && y0 - Y0 > 0.2 && r() < 0.07)
      for (const t of [0.18, 0.8]) {
        const v = lerp(c[1], c[3], t), e = c[0] + 0.003, q = deep(e, v) + 0.006, L = 0.035
        if (e - L < u0) continue
        g.use(M.iron, 0x6e655a), bar(g, P, e - L, e + L, v - 0.007, v + 0.007, q - 0.01, q, { back: false })
      }
  }
  for (const z of zones) {
    const off = () => [r() * 37, r() * 41]
    if (z.kind === 'band') {
      const n = max(1, round(W / (z.len ?? 2.3))), cuts = [u0]
      for (let i = 1; i < n; i++) cuts.push(u0 + (W * (i + (r() - 0.5) * 0.3)) / n)
      cuts.push(u1)
      let o = off(), name = pick(z.a)
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) (o = off()), (name = z.a === 'white' ? 'white' : pick(z.a))
        const e = z.d ?? 0, col = take(g, name, r)
        hang(cuts[i] - (i ? 0 : e), z.y0, cuts[i + 1] + (i < n - 1 ? 0 : e), z.y1, name, col, o, i % 2 === 1, { d: e, turn: z.turn, plain: W < 0.3 })
      }
      if (z.d) {
        // Rounded and chipped top edge of the skirting.
        g.use(M.marble, 0xe6dccb)
        let list = [[u0 - z.d, u1 + z.d]]
        for (const h of holes) if (h.y < z.y1 && topOf(h) > z.y1) list = list.flatMap(([s, e]) => (h.x + h.w / 2 <= s || h.x - h.w / 2 >= e ? [[s, e]] : [[s, h.x - h.w / 2], [h.x + h.w / 2, e]].filter(([p, q]) => q - p > 0.01)))
        for (const [s, e] of list) g.surf(P.flat ? 1 : max(1, ceil((e - s) / 0.7)), 2, (a, t) => P(lerp(s, e, a), z.y1 - 0.006 + z.d * 0.62 * sin((t * PI) / 2), (z.d + 0.004) * cos((t * PI) / 2)))
      }
    } else if (z.kind === 'sheets') {
      let n = max(1, round(W / (z.len ?? 0.95)))
      if (n > 1 && n % 2) n++
      // Pairs of different width, two equal halves each.
      const pairs = max(1, n / 2), q = Array.from({ length: ceil(pairs) }, () => 0.8 + r() * 0.4), sum = q.reduce((a, b) => a + b, 0)
      let u = u0
      for (let i = 0; i < q.length; i++) {
        const w = (W * q[i]) / sum, o = off(), name = pick(i % 2 && z.b ? z.b : z.a), one = n === 1
        const c1 = take(g, name, r), c2 = c1.map((c) => c * (0.94 + r() * 0.1))
        hang(u, z.y0, u + (one ? w : w / 2), z.y1, name, c1, o, false)
        if (!one) hang(u + w / 2, z.y0, u + w, z.y1, name, c2, o, true)
        u += w
      }
    } else if (z.kind === 'panels') {
      const n = max(1, round(W / (z.len ?? 2.9))), w = W / n
      for (let i = 0; i < n; i++) {
        const a = u0 + i * w, m = 0.07, x0 = a + m, x1 = a + w - m
        const small = x1 - x0 < 0.35 || holes.some((h) => h.x - h.w / 2 < x1 && h.x + h.w / 2 > x0 && h.y < z.y1 && topOf(h) > z.y0)
        const ground = pick('white')
        hang(a, z.y0, a + w, z.y1, ground, take(g, ground, r), off(), false, { plain: !small })
        if (small) continue
        const fw = min(0.13, (x1 - x0) * 0.12)
        if (fine) frame(g, P, x0, z.y0 + m, x1, z.y1 - m, fw, 0.05)
        const p0 = x0 + fw * 0.95, p1 = x1 - fw * 0.95, q0 = z.y0 + m + fw * 0.95, q1 = z.y1 - m - fw * 0.95, side = z.b && p1 - p0 > 1.4 ? (p1 - p0) * 0.2 : 0
        const A = (i % 2 && z.c) || z.a, o = off(), c = (p0 + p1) / 2, f = { d: 0.009, cut: [] }
        const c1 = take(g, A, r), c2 = c1.map((q) => q * (0.95 + r() * 0.09))
        if (A === 'por') hang(p0 + side, q0, p1 - side, q1, A, c1, o, false, f) // porphyry came in one piece
        else hang(p0 + side, q0, c, q1, A, c1, o, false, f), hang(c, q0, p1 - side, q1, A, c2, o, true, f)
        if (side) {
          const o2 = off(), b = pick(z.b), c3 = take(g, b, r)
          hang(p0, q0, p0 + side - 0.03, q1, b, c3, o2, false, f)
          hang(p1 - side + 0.03, q0, p1, q1, b, c3.map((q) => q * (0.94 + r() * 0.1)), o2, true, f)
          if (fine) g.use(M.marble, 0xefe7d8), [p0 + side - 0.03, p1 - side].forEach((x) => bar(g, P, x, x + 0.03, q0, q1, 0, 0.03, { back: false }))
        }
      }
    } else if (z.kind === 'opus') opus(g, P, u0, u1, z.y0, z.y1, holes, z)
    if (z.fillet !== false) {
      const y = z.y1 - 0.025
      let list = [[u0, u1]]
      for (const q of holes) if (q.y <= y + 0.05 && topOf(q) >= y) list = list.flatMap(([s, e]) => (q.x + q.w / 2 <= s || q.x - q.w / 2 >= e ? [[s, e]] : [[s, q.x - q.w / 2], [q.x + q.w / 2, e]].filter(([p, t]) => t - p > 0.02)))
      const h = z.y1 - Y0
      if (!z.d) for (const [a, b] of list) fillet(g, P, a, b, y, h > 0.6 && h < 2.4)
    }
  }
}

// ---------------------------------------------------------------- floors

/** Ways people take, as polylines [x, z], and how strongly they have worn the marble. */
export const WAYS = [
  [[[0, 47], [0, 37], [0, 4], [0, -3.2]], 1.5, 1],
  [[[0, 0], [4.4, -5], [4.9, -11], [3.2, -18], [0.4, -25.8]], 1.0, 0.9], [[[0, 0], [-4.4, -5], [-4.9, -11], [-3.2, -18], [-0.4, -25.8]], 1.0, 0.8],
  ...[-1, 1].flatMap((s) => [
    [[[s * 5.75, 37], [s * 4.5, 20], [s * 2, 6]], 1.1, 0.7], [[[s * 19.2, 47], [s * 19.2, 37], [s * 25.4, 24], [s * 25.4, -26]], 1.3, 0.9], [[[s * 26.3, 37], [s * 25.4, 24]], 1, 0.7],
    [[[s * 25.4, 0], [s * 9, 0]], 1.0, 0.7], [[[s * 25.4, -26], [s * 12, -34.2], [s * 8, -34.2]], 0.8, 0.7], [[[s * 10, 16], [s * 18, 24], [s * 25.4, 24]], 0.9, 0.5],
    [[[s * 30, 42.3], [0, 42.3]], 1.4, 0.8], [[[s * 30, 51], [0, 51]], 1.2, 0.6],
  ]),
]
/** 0 where nobody walks, 1 in the middle of a way. */
export function tread(x, z, ways = WAYS) {
  let k = 0
  for (const [line, w, s] of ways)
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l, 0, 1), d = hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t)
      k = max(k, s * Math.exp(-((d / w) ** 2)))
    }
  return k
}
const swell = (x, z) => 0.5 * sin(x * 0.83 + 1.7 * sin(z * 0.31)) + 0.35 * sin(z * 1.07 - x * 0.4 + 2) + 0.15 * sin(x * 2.3 + z * 1.9)
/**
 * Rows of long slabs over [x0,x1]×[z0,z1], as they lie after centuries: hollowed on the ways, settled unevenly, cracked and mended.
 * along: direction of the rows. ways: see WAYS. fields: size of the pieces in which a slab may bend.
 */
export function flags(g, x0, x1, z0, z1, { y = 0, along = 'x', L = 3.4, W = 1.35, holes = [], mat = 'pro', wear = 1, ways = WAYS, field = 1.3, gap = 1, top = 0.004 } = {}) {
  const r = g.rand, F = (u, v, d = 0) => [u, y + d, -v]
  F.flat = true
  const H = holes.map((h) => ({ x: (h[0] + h[1]) / 2, y: -h[3], w: h[1] - h[0], h: h[3] - h[2] }))
  const A = along === 'x' ? [x0, x1] : [-z1, -z0], B = along === 'x' ? [-z1, -z0] : [x0, x1], rows = max(1, round((B[1] - B[0]) / W))
  const cuts = Array.from({ length: rows + 1 }, (_, j) => lerp(B[0], B[1], (j + (j && j < rows ? (r() - 0.5) * 0.22 : 0)) / rows))
  for (let j = 0; j < rows; j++) {
    const b0 = cuts[j], b1 = cuts[j + 1]
    let a = A[0] - r() * L * 0.7, k = floor(r() * 4), o = [r() * 40, r() * 40]
    while (a < A[1]) {
      let e = a + L * lerp(0.72, 1.2, r())
      if (e < A[0] + 0.7) e = A[0] + 0.7 + r() * L * 0.5
      if (e > A[1] - 0.7) e = A[1] + 0.1
      const p0 = max(a, A[0]), p1 = min(e, A[1])
      if (k++ % 2 === 0) o = [r() * 40, r() * 40]
      const s = r(), name = mat === 'pro' ? (s < 0.045 ? 'white' : s < 0.2 ? 'grey' : 'pro') : mat, col = take(g, name, r, 0.1)
      a = e
      if (p1 - p0 < 0.08) continue
      const q = along === 'x' ? [p0, b0, p1, b1] : [b0, p0, b1, p1], w = q[2] - q[0], h = q[3] - q[1], cx = (q[0] + q[2]) / 2, cy = (q[1] + q[3]) / 2
      const lift = (r() - 0.5) * 0.007 * wear, tu = ((r() - 0.5) * 0.007 * wear) / w, tv = ((r() - 0.5) * 0.006 * wear) / h, mirrorU = k % 2 === 1, turn = (along === 'z') === (r() < 0.93)
      const deep = (u, v) => top + lift + tu * (u - cx) + tv * (v - cy) + (swell(u, v) * 0.0035 - tread(u, -v, ways) * 0.007) * wear
      const tone = (u, v) => { const t = tread(u, -v, ways), n = 0.92 + 0.08 * t; return [n * lerp(0.99, 1.02, t), n, n * lerp(0.965, 0.99, t)] }
      const uv = (u, v) => { const p = mirrorU ? w - (u - q[0]) + 0.02 : u - q[0], t = v - q[1]; return turn ? [t + o[0], p + o[1]] : [p + o[0], t + o[1]] }
      const parts = clip(q, H)
      for (const c of parts) g.use(STONES[name][0]), leaf(g, F, ...c, { nu: max(1, round((c[2] - c[0]) / field)), nv: max(1, round((c[3] - c[1]) / field)), deep, tone, uv, color: col, edge: 0.006 + r() * 0.006, joint: (0.0012 + r() * r() * 0.005) * gap, back: 0.012, dark: [0.34, 0.3, 0.25], jolt: 0.008 * wear })
      const c = parts[0], t = r()
      if (!c || (c[2] - c[0]) * (c[3] - c[1]) < 0.6) continue
      if (t < 0.17) crack(g, F, c, deep, r, { wide: 0.005, mended: 0.4 })
      if (t > 0.1 && t < 0.15) crack(g, F, c, deep, r, { wide: 0.004, mended: 0.2 })
      if (t > 0.93) mend(g, F, c, deep, r, r() < 0.7 ? 'grey' : 'white')
      // A piece let into the edge: square, of whatever marble was at hand.
      if (t > 0.88 && t < 0.93) {
        const pw = 0.18 + r() * 0.3, ph = 0.14 + r() * 0.22, px = lerp(c[0] + 0.05, max(c[0] + 0.06, c[2] - pw - 0.05), r()), py = r() < 0.5 ? c[1] + 0.012 : c[3] - ph - 0.012, D = deep(px + pw / 2, py + ph / 2) + 0.0015, nm = ['white', 'pro', 'verde', 'grey', 'ros'][floor(r() * 5)], cc = take(g, nm, r), of = [r() * 30, r() * 30]
        leaf(g, F, px, py, px + pw, py + ph, { deep: () => D, tone: () => [0.94, 0.93, 0.9], uv: (u, v) => [u + of[0], v + of[1]], color: cc, edge: 0.006, joint: 0, back: 0.0012, dark: [0.4, 0.36, 0.3] })
      }
    }
  }
}
/**
 * Threshold of a door on the line z (centre), w wide, from z0 to z1: one block, hollowed in the middle by feet and rounded on both edges.
 * more: further hollows [[x, z, depth, radius]…].
 */
export function threshold(g, x, z0, z1, w, { h = 0.045, name = 'pro', worn = 1, more = [] } = {}) {
  const F = (u, v, d = 0) => [x + u, d, -v], r = g.rand, col = take(g, name, r), o = [r() * 30, r() * 30], c = -(z0 + z1) / 2
  F.flat = true
  const deep = (u, v) => {
    let d = h - worn * 0.026 * Math.exp(-((u / (w * 0.27)) ** 2)) * (1 + 0.25 * sin(v * 5 + u * 3))
    for (const [a, b, e, q] of more) d -= e * Math.exp(-(((u - a) ** 2 + (v + b) ** 2) / q ** 2))
    return max(0.006, d)
  }
  const n = max(1, round((z1 - z0) / 1.1)), tone = (u) => { const t = Math.exp(-((u / (w * 0.3)) ** 2)); return [0.84 + 0.16 * t, 0.82 + 0.17 * t, 0.76 + 0.18 * t] }
  void c
  for (let i = 0; i < n; i++) {
    const a = lerp(-z1, -z0, i / n), b = lerp(-z1, -z0, (i + 1) / n)
    g.use(STONES[name][0])
    leaf(g, F, -w / 2, a, w / 2, b, { nu: 12, nv: 3, deep, tone, uv: (u, v) => [u + o[0], v + o[1]], color: col, edge: 0.018, joint: 0.001, back: h + 0.01, dark: [0.55, 0.52, 0.46] })
  }
}
export { take, put, basis, strip, jag, norm }
void ShapeUtils, Vector2, abs, pow, sqrt, cos
