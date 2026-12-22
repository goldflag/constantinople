// Things that happen to abandoned buildings: broken wall heads, fallen masonry, rubble heaps, weeds, ivy, robbed marble.
import { PI, TAU, random } from '../../kit/geom.js'
import * as L from './lib.js'
const { M, put } = L
const { sin, cos, max, min, hypot, floor, round, abs } = Math
const lerp = (a, b, t) => a + (b - a) * t
/** Height of a polyline [[x, h]…] at x. */
export const along = (p, x) => { for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1)); return p.at(-1)[1] }
/** Broken wall head: the profile with steps and bites, as a topline for g.wall. */
export function broken(profile, seed = 1, step = 0.42, bite = 0.3) {
  const r = random(seed), len = profile.at(-1)[0], n = max(2, round(len / step)), out = []
  let h = profile[0][1]
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * len, w = along(profile, x) + r.range(-bite, bite) * 0.7
    if (i && i < n && r() < 0.55) out.push([x - 0.03, h + r.range(-0.04, 0.04)])
    h = max(0.15, w)
    out.push([x, h])
  }
  return out
}
/** Wall with a broken head. Windows that the break would cut are left out; those just below it lose their lattice. */
export function wall(m, g, { len, y = 0, t = 1, profile, seed = 1, windows = [], doors = [], mats = {}, step = 0.42, bite = 0.3, core = [M.rubble, 0xe2d3bd] }) {
  const p = profile.map(([x, h]) => [x * len, h]), low = (o) => { let l = 1e9; for (let i = 0; i <= 8; i++) l = min(l, along(p, o.x + (i / 8 - 0.5) * (o.w + 0.5))); return l }
  const list = [...doors, ...windows].filter((o) => low(o) > o.y + o.h + (o.arch ? o.w / 2 : 0) + bite + 0.25), cur = [g.id, g.rgb]
  const top = broken(p, seed, step, bite).map(([x, h]) => [x, y + h])
  g.wall(len, y, 0, t, list.map((o) => ({ ...o, y: o.y + y })), { topline: top, mats })
  // rough core showing along the break
  const s = g.solid
  g.solid = false
  g.use(...core)
  if (!g.level) for (let i = 1; i < top.length; i++) { const [a, b] = top[i - 1], [c, d] = top[i]; if (abs(c - a) > 0.1) g.surf(3, 3, (u, v) => [lerp(a, c, u), lerp(b, d, u) + 0.09 * sin(PI * u) * sin(PI * v) + 0.05 * sin(i * 7 + u * 5 + v * 9), lerp(0.02, -t - 0.02, v)]) }
  g.solid = s
  void cur
  return list
}
/** Lump of fallen masonry (or a boulder): a box worn round with noise. */
export function lump(m, name, [w, h, d], mat, { seed = 1, rough = 0.12, sharp = 4, far = 90 } = {}) {
  return L.piece(m, name, { far, plain: far * 3, coarse: false }, (g) => {
    const r = random(seed), k = Array.from({ length: 9 }, () => [r.range(-3, 3), r.range(-3, 3), r.range(-3, 3), r() * TAU]), a = g.level ? 6 : 12, s = g.solid
    g.use(...mat)
    const at = (e) => {
      const l = (abs(e[0]) ** sharp + abs(e[1]) ** sharp + abs(e[2]) ** sharp) ** (-1 / sharp), f = hypot(...e)
      let n = 0
      for (const [x, y, z, q] of k) n += sin((e[0] * x + e[1] * y + e[2] * z) / f + q) + 0.35 * sin(((e[0] * y + e[1] * z + e[2] * x) / f) * 2.7 + q * 2)
      const o = l * (1 + (n / 9) * rough * 3)
      return [(e[0] * o * w) / 2, (e[1] * o * h) / 2, (e[2] * o * d) / 2]
    }
    g.solid = false
    // six sides, so that the courses of the brickwork stay level
    for (const c of [(u, v) => [u, v, 1], (u, v) => [-u, v, -1], (u, v) => [1, v, -u], (u, v) => [-1, v, u], (u, v) => [u, 1, -v], (u, v) => [u, -1, v]]) g.surf(a / 3, a / 3, (u, v) => at(c(u * 2 - 1, v * 2 - 1)))
    g.solid = s
    if (s && !g.level) g.collider(() => g.box(0, -h * 0.42, 0, w * 0.8, h * 0.84, d * 0.8, { bevel: 0 }))
  })
}
/** Piece of a brick wall lying where it fell: broken outline, faces still coursed. Lies flat at y = 0 … t. */
export function slab(m, name, w, d, t, mat, { seed = 1, face = null, far = 110 } = {}) {
  return L.piece(m, name, { far, plain: far * 3, coarse: false }, (g) => {
    const r = random(seed), n = 11, o = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = 0.78 + r() * 0.28, k = 1 / max(abs(cos(a)), abs(sin(a))); return [(cos(a) * k * q * w) / 2, (sin(a) * k * q * d) / 2] })
    g.at(0, t / 2, 0, 0, () => {
      g.use(...mat).prismY(o, t)
      if (face) g.use(...face).shape(o.map(([x, y]) => [x * 0.86 + 0.05, y * 0.8]), [], (a, b) => [a, b, t / 2 + 0.03])
    }, { pitch: -PI / 2 })
  })
}
/** Tuft of dry or green grass blades. */
export function weeds(m) {
  const tuft = (name, n, h, tints, bend) => L.piece(m, name, { far: 38, plain: 110, coarse: false, solid: false, shadow: false }, (g) => {
    const r = random(n), k = g.level ? round(n / 3) : n
    for (let i = 0; i < k; i++) {
      const a = r() * TAU, q = r() * 0.16, l = h * (0.55 + r() * 0.6), b = bend * (0.4 + r()), w = (g.level ? 0.022 : 0.009) + r() * 0.006, c = cos(a), s = sin(a), x = c * q, z = s * q, dx = -s * w, dz = c * w
      g.use(M.grass, tints[(r() * tints.length) | 0])
      const p = (t, o) => [x + c * b * t * t * l + dx * o * (1 - t), l * t * (1 - 0.18 * b * t), z + s * b * t * t * l + dz * o * (1 - t)]
      for (const [f, e] of [[0, 0.5], [0.5, 1]]) for (const m2 of [1, -1]) e < 1 ? g.quad(p(f, -m2), p(f, m2), p(e, m2), p(e, -m2)) : g.tri(p(f, -m2), p(f, m2), p(1, 0))
    }
  })
  const leafy = L.piece(m, 'weed-leafy', { far: 38, plain: 100, coarse: false, solid: false, shadow: false }, (g) => {
    const r = random(5), n = g.level ? 9 : 26
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, y = r() * 0.42, q = 0.06 + r() * 0.17, w = (g.level ? 0.09 : 0.05) + r() * 0.03, c = cos(a), s = sin(a), t = 0.03 + r() * 0.07
      g.use(M.grass, [0x9fbf78, 0x86a764, 0xb4c486][(r() * 3) | 0])
      const p = [[c * q, y, s * q], [c * (q + w) - s * w * 0.6, y + t, s * (q + w) + c * w * 0.6], [c * (q + 2 * w), y + t * 0.6, s * (q + 2 * w)], [c * (q + w) + s * w * 0.6, y + t, s * (q + w) - c * w * 0.6]]
      g.quad(...p).quad(...p.reverse())
    }
  })
  return [tuft('weed-green', 26, 0.42, [0xa9c17c, 0xbccb8b, 0x93ad69], 0.7), tuft('weed-dry', 30, 0.62, [0xe2cf98, 0xd3bd84, 0xc9c08c], 0.45), tuft('weed-low', 22, 0.2, [0xb4c786, 0xd0c88e], 0.9), leafy]
}
/** Scatter weeds over an area; y(x, z) gives the height or null. */
export function sow(m, g, [x0, z0, x1, z1], n, y, seed = 1, kinds = weeds(m)) {
  const r = random(seed)
  for (let i = 0; i < n; i++) {
    // clumps, as seeds fall
    const cx = lerp(x0, x1, r()), cz = lerp(z0, z1, r()), k = 1 + floor(r() * 5)
    for (let j = 0; j < k; j++) { const x = cx + r.range(-0.7, 0.7), z = cz + r.range(-0.7, 0.7), h = x < x0 || x > x1 || z < z0 || z > z1 ? null : y(x, z); if (h !== null) put(m, g, kinds[(r() * kinds.length) | 0], x, h - 0.02, z, r() * TAU, { scale: 0.7 + r() * 0.7 }) }
  }
}
/** Ivy hanging on a wall face: w wide, from the wall head down h. Local frame of the wall, z = 0 the face. */
export function ivy(m, w = 2.4, h = 2.6, seed = 1) {
  return L.piece(m, `ivy-${seed}`, { far: 60, plain: 170, coarse: false, solid: false, shadow: false }, (g) => {
    const r = random(seed), n = g.level ? 150 : 620, V = Array.from({ length: 8 }, () => [r.range(-0.5, 0.5) * w, r.range(0.45, 1) * h, r.range(-0.25, 0.25)])
    for (let i = 0; i < n; i++) {
      const [vx, vl, vs] = V[(r() * 8) | 0], t = r() ** 0.8, x = vx + vs * t * vl + r.range(-1, 1) * 0.3 * (1 - t * 0.7), y = -t * vl, z = 0.03 + r() * 0.13 * (1 - t * 0.5), s = (g.level ? 0.1 : 0.05) + r() * 0.035, a = r() * TAU, c = cos(a) * s, d = sin(a) * s, k = r.range(-0.6, 0.6) * s
      g.use(M.grass, [0x6f9150, 0x5c7f45, 0x86a45c, 0x4f713f][(r() * 4) | 0])
      g.quad([x - c, y - d, z], [x + d * 0.8, y - c * 0.8, z + k], [x + c, y + d, z + 0.02], [x - d * 0.8, y + c * 0.8, z - k])
    }
  })
}
/** Heap of rubble: height function and a part-ready builder. */
export function heap(cx, cz, rx, rz, h, seed = 1) {
  const r = random(seed), k = Array.from({ length: 7 }, () => [r.range(-1.6, 1.6), r.range(-1.6, 1.6), r() * TAU])
  const y = (x, z) => { const a = (x - cx) / rx, b = (z - cz) / rz, q = hypot(a, b); if (q >= 1) return null; let n = 0; for (const [e, f, p] of k) n += sin(x * e + z * f + p); return max(0, h * (1 - q * q) ** 1.35 * (1 + n * 0.055) + (1 - q) * 0.05 * n + 0.09 * min(1, (1 - q) * 4) * (sin(x * 3.7 + z * 1.9) * sin(z * 4.3 - x) + 0.6 * sin(x * 7.1 + 2) * sin(z * 6.3))) }
  return { cx, cz, rx, rz, h, y, draw: (g, mat = [M.gravel, 0xe9dcc8]) => { g.use(...mat); g.surf(g.level ? 16 : 54, g.level ? 5 : 20, (u, v) => { const q = 1 - v, a = u * TAU, x = cx + cos(a) * rx * q * 0.999, z = cz - sin(a) * rz * q * 0.999; return [x, (y(x, z) ?? 0) - (v < 0.01 ? 0.12 : 0), z] }) } }
}
/** Traces of robbed revetment on a brick wall: mortar bedding, cramp holes, a few slabs left standing. */
export function robbed(g, len, y0, y1, holes = [], seed = 1, { left = 0.12, w = 0.95, h = 1.25 } = {}) {
  if (g.level) return
  const r = random(seed), s = g.solid, hit = (a, b, c, d) => holes.some((o) => c > o.x0 && a < o.x1 && d > o.y0 && b < o.y1)
  g.solid = false
  for (let y = y0; y + h <= y1 + 0.01; y += h) for (let x = 0.05; x + w <= len; x += w) {
    const q = r()
    if (hit(x, y, x + w, y + h)) continue
    if (q < left * (y < y0 + 0.5 ? 2.4 : 0.6)) { g.use([M.proconnesian, M.verde, M.marble][(r() * 3) | 0], 0xe6decf); const c = 0.35 + r() * 0.62, d = 0.35 + r() * 0.62; g.shape([[x + 0.01, y + 0.01], [x + w - 0.01, y + 0.01], [x + w - 0.01, y + h * c], [x + w * r.range(0.3, 0.7), y + h * min(0.98, (c + d) / 2 + r() * 0.15)], [x + 0.01, y + h * d]], [], (a, d) => [a, d, 0.035]); continue }
    if (q < 0.5) { const n = 9, cx = x + w * r.range(0.35, 0.65), cy = y + h * r.range(0.35, 0.65); g.use(M.plaster, 0xd9c9b1).shape(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = 0.6 + r() * 0.4; return [cx + cos(a) * w * 0.44 * k, cy + sin(a) * h * 0.44 * k] }), [], (a, d) => [a, d, 0.008]) }
    g.use(M.iron, 0x3a3029)
    for (const [a, b] of [[x + 0.06, y + 0.2], [x + 0.06, y + h - 0.22]]) g.quad([a, b, 0.013], [a + 0.045, b, 0.013], [a + 0.045, b + 0.05, 0.013], [a, b + 0.05, 0.013])
  }
  g.solid = s
}
