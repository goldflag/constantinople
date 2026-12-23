// Movable things: silk hangings, carpets, icons, candle stands, benches, chests, book stands, lamps. The Book of Ceremonies names curtains
// at the doors and at the emperor's enclosure; bronze hooks for them still sit over the royal door. All shapes and patterns are conjecture
// after Byzantine silks, metalwork and pictures of the ninth to eleventh century.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, hypot, lerp, max, min, round, sin, smooth } from './math.js'
import { panel, carpet } from './figures.js'
import { GILT, SILVER, bead, circle, crux, leafy, stud } from './silver.js'

const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
/** Cloth over a grid, seen from both sides, with its own colour at every node. F(u,v) → point, col(u,v) → hex, dim(u,v) → factor. */
function fabric(g, nu, nv, F, col, dim, rows) {
  // rows: heights of the grid lines with the colour of the field below them, else evenly spaced with col(u, v).
  if (rows) nv = rows.length - 1
  const e = 0.004, id = [[], []]
  g.use(M.cloth)
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = rows ? rows[j][0] : j / nv, p = F(u, v), a = F(min(1, u + e), v), b = F(max(0, u - e), v), c = F(u, min(1, v + e)), d = F(u, max(0, v - e))
    const s = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = hypot(...n) || 1
    const k = dim(u, v), q = rgb(rows ? rows[j][1] : col(u, v))
    for (const f of [0, 1]) { const w = f ? 2 - k : k, sh = lerp(0.6, 1.1, min(1, max(0, w - 0.5))); g.rgb = q.map((x) => min(255, round(x * sh))); id[f].push(g.vertex(p, n.map((x) => (f ? -x : x) / l), u * 1.7, v * 3)) }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, c = d + 1
    g.face(id[0][a], id[0][b], id[0][c]), g.face(id[0][a], id[0][c], id[0][d]), g.face(id[1][a], id[1][c], id[1][b]), g.face(id[1][a], id[1][d], id[1][c])
  }
}
/** Dyed silk with woven roundels: ground, inside of the roundels, gold, pale thread. */
const silk = (ground, deep, gold = 0xc79a54, pale = 0xb0805a) => ({ ground, deep, gold, pale })
/** Grid lines of a curtain 3 m high: a gold hem, a dark border between gold lines, then the plain ground. Doubled lines keep the edges sharp. */
const ROWS = ({ ground, deep, gold }, n) => {
  const r = [[0, gold], [0.035, gold], [0.035, deep], [0.235, deep], [0.235, gold], [0.27, gold], [0.27, ground]]
  for (let i = 1; i <= n; i++) r.push([0.27 + (2.73 * i) / n, ground])
  return r.map(([y, c]) => [y / 3, c])
}
/** The woven pattern, laid on the folds: rings with a cross-flower in rows, lozenges in the border. W metres of cloth across, 3 m high. */
function weave(g, F, W, c, dim) {
  const at = (s, y, f, d) => {
    const u = min(1, max(0, s / W)), v = min(1, max(0, y / 3)), e = 0.006, p = F(u, v), a = F(min(1, u + e), v), b = F(max(0, u - e), v), t = F(u, min(1, v + e)), q = F(u, max(0, v - e))
    const k = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], h = [t[0] - q[0], t[1] - q[1], t[2] - q[2]], n = [k[1] * h[2] - k[2] * h[1], k[2] * h[0] - k[0] * h[2], k[0] * h[1] - k[1] * h[0]], l = (hypot(...n) || 1) * (f ? -1 : 1)
    const w = f ? 2 - dim(u, v) : dim(u, v), sh = lerp(0.62, 1.12, min(1, max(0, w - 0.5)))
    return [p.map((x, i) => x + (n[i] / l) * d), n.map((x) => x / l), sh]
  }
  const put = (hex, pts, tris, f, d) => {
    const q = rgb(hex)
    g.use(M.cloth)
    const id = pts.map(([s, y]) => { const [p, n, sh] = at(s, y, f, d); g.rgb = q.map((x) => min(255, round(x * sh))); return g.vertex(p, n, s, y) })
    for (const [i, j, k] of tris) f ? g.face(id[i], id[k], id[j]) : g.face(id[i], id[j], id[k])
  }
  const N = 18, ring = []
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; ring.push([i, j, N + j], [i, N + j, N + i]) }
  const P = 0.36, nx = max(2, round(W / P)), px = W / nx
  for (const f of [0, 1]) {
    for (let j = 0; 0.52 + j * 0.31 < 2.9; j++) for (let i = 0; i < nx + (j % 2); i++) {
      const s = (i + (j % 2 ? 0 : 0.5)) * px, y = 0.52 + j * 0.31, r = 0.115
      if (s < r + 0.01 || s > W - r - 0.01) continue
      put(c.gold, [...circle(s, y, r, N), ...circle(s, y, r * 0.8, N)], ring, f, 0.0035)
      if (f) continue
      for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, p = (u, v) => [s + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)]; put(c.pale, [p(0.008, 0), p(0.052, -0.024), p(0.08, 0), p(0.052, 0.024)], [[0, 1, 2], [0, 2, 3]], f, 0.0045) }
    }
    const m = round(W / 0.17)
    for (let i = 0; i < m; i++) { const s = ((i + 0.5) * W) / m; put(i % 2 ? c.pale : c.gold, [[s, 0.065], [s + 0.05, 0.135], [s, 0.205], [s - 0.05, 0.135]], [[0, 1, 2], [0, 2, 3]], f, 0.0035) }
  }
}
/** Straight hanging 1 m wide and 3 m high. */
function hanging(c, L) {
  const wave = (u) => TAU * 5.5 * u + 0.9 * sin(u * 9.1) + 0.5 * sin(u * 17 + 1)
  const F = (u, v) => { const A = 0.028 + 0.03 * (1 - v) + 0.01 * sin(u * 7), w = wave(u) + 0.35 * sin(v * 2.4 + u * 5) * (1 - v); return [u - 0.5 + 0.012 * cos(w), 3 * v + 0.012 * sin(u * 11) * (1 - v), A * sin(w)] }
  const dim = (u, v) => 1 + 0.45 * sin(wave(u) + 0.35 * sin(v * 2.4 + u * 5) * (1 - v))
  return (g) => { fabric(g, L ? 22 : 66, 3, F, () => c.ground, dim, L ? ROWS(c, 1) : ROWS(c, 14)); if (!L) weave(g, F, 1.5, c, dim) }
}
/** Curtain hung from x = 0…1.3 at the height of 3 m and gathered at x ≈ 0.12, y = 1.25 with a gold band. */
function gathered(c, L) {
  const T = 1.25 / 3, R = (v) => (v > T ? lerp(0.2, 1.3, ((v - T) / (1 - T)) ** 1.55) : lerp(0.46, 0.2, smooth(0, T, v) ** 0.6))
  const w = (u) => TAU * 5 * u + 0.8 * sin(u * 8), F = (u, v) => {
    const r = R(v), k = min(1, r / 0.8), A = lerp(0.055, 0.035, k) * (v > T ? 1 : 1.1), sag = v > T ? 0.24 * u * sin(PI * ((v - T) / (1 - T)) ** 0.8) * u : 0
    return [0.02 + r * u + 0.01 * cos(w(u)), 3 * v - sag, A * sin(w(u)) + (v < T ? 0.03 : 0.03 * (1 - k))]
  }
  const dim = (u) => 1 + 0.45 * sin(w(u))
  return (g) => {
    fabric(g, L ? 20 : 60, 6, F, () => c.ground, dim, L ? ROWS(c, 4) : ROWS(c, 24))
    if (!L) weave(g, F, 1.5, c, dim)
    g.use(...GILT)
    const ring = Array.from({ length: L ? 6 : 14 }, (_, i, a = (i / (L ? 6 : 14)) * TAU) => [0.12 + 0.125 * cos(a), 1.25 + 0.02 * cos(a), 0.03 + 0.085 * sin(a)])
    g.tube(ring, 0.017, { seg: L ? 3 : 6, closed: true })
    if (!L) for (const [x, z] of [[0.13, 0.12], [0.17, 0.115]]) g.tube([[x, 1.24, z], [x + 0.005, 1.08, z + 0.01]], 0.007, { seg: 4 }), g.lathe([[0.004, 0.02], [0.016, 0], [0.022, -0.11], [0, -0.11]], { x: x + 0.005, y: 1.08, z: z + 0.01, seg: 7, flip: true })
  }
}
const PURPLE = silk(0x6f2350, 0x4d173c), RED = silk(0xa02a35, 0x6e1f3a)
/** Wax candle with drips, radius r, from y to y + h, with its flame. */
function candle(g, x, y, z, r, h, L) {
  g.use(M.plaster, 0xf0dcae)
  g.at(x, y, z, 0, () => {
    g.lathe(L ? [[r, 0], [r, h], [0, h]] : [[r * 1.5, 0], [r * 1.15, r * 0.7], [r, r * 2], [r * 0.97, h * 0.7], [r * 1.04, h - r * 0.4], [r * 0.7, h], [0, h - r * 0.3]], { seg: L ? 5 : 10 })
    if (!L) for (let i = 0; i < 4; i++) { const a = i * 1.9 + x * 7, d = h * (0.15 + 0.13 * ((i * 7) % 4)); g.tube([[r * sin(a), h - r * 0.2, r * cos(a)], [r * 1.08 * sin(a), h - d * 0.5, r * 1.08 * cos(a)], [r * 1.05 * sin(a), h - d, r * 1.05 * cos(a)]], r * 0.2, { seg: 4, end: r * 0.26 }) }
    g.use(M.iron, 0x3a332c).box(0, h - r * 0.3, 0, 0.004, r * 0.9 + 0.008, 0.004)
    g.use(M.flame, 0xffb45a).lathe([[0, h + 0.004], [0.009, h + 0.02], [0.007, h + 0.045], [0, h + 0.075]], { seg: L ? 3 : 7 })
  })
}
/** Thin taper in the sand. */
const taper = (g, x, y, z, h) => {
  g.use(M.plaster, 0xe9cf98).lathe([[0.006, 0], [0.005, h], [0, h]], { x, y, z, seg: 5 })
  g.use(M.flame, 0xe08a3a).lathe([[0, h + 0.003], [0.0045, h + 0.012], [0, h + 0.034]], { x, y, z, seg: 4 })
}
/** Tall bronze stand with a drip pan and one great candle: the pan at 1.3 m. */
const stand = (L) => (g) => {
  const s = L ? 7 : 18
  g.use(M.bronze, 0xf2d9ab)
  for (let i = 0; i < 3; i++) g.at(0, 0, 0, (i * TAU) / 3, () => { g.tube([[0, 0.16, 0.03], [0, 0.13, 0.14], [0, 0.05, 0.2], [0, 0.02, 0.25]], 0.018, { seg: L ? 3 : 6 }); if (!L) g.ball(0, 0.025, 0.255, 0.028, { seg: 7 }) })
  g.lathe(L ? [[0.05, 0.12], [0.02, 0.3], [0.03, 1.2], [0.15, 1.3], [0, 1.3]] : [[0.07, 0.12], [0.085, 0.17], [0.03, 0.2], [0.026, 0.3], [0.05, 0.34], [0.05, 0.37], [0.024, 0.41], [0.022, 0.62], [0.042, 0.66], [0.055, 0.7], [0.042, 0.74], [0.022, 0.78], [0.02, 1.02], [0.045, 1.06], [0.03, 1.12], [0.06, 1.18], [0.075, 1.22], [0.17, 1.26], [0.18, 1.3], [0.165, 1.3], [0.05, 1.272], [0, 1.272]], { seg: s })
  if (!L) g.use(M.plaster, 0xe6cf9c).lathe([[0.13, 1.281], [0.07, 1.292], [0, 1.294]], { seg: 9 })
  candle(g, 0, 1.27, 0, 0.036, 0.62, L)
}
/** Tray of sand on three legs with thin tapers at all stages. */
const tray = (L) => (g) => {
  g.use(M.bronze, 0xe8cd9c)
  for (let i = 0; i < 3; i++) g.at(0, 0, 0, (i * TAU) / 3 + 0.4, () => g.tube([[0, 0.86, 0.25], [0, 0.45, 0.19], [0, 0.12, 0.27], [0, 0.015, 0.3]], 0.015, { seg: L ? 3 : 6 }))
  g.lathe([[0.27, 0.84], [0.31, 0.88], [0.32, 0.94], [0.305, 0.94], [0.295, 0.9]], { seg: L ? 9 : 24 })
  if (!L) g.lathe([[0.21, 0.42], [0.225, 0.43], [0.21, 0.44], [0.195, 0.43], [0.21, 0.42]], { seg: 20 })
  g.use(M.sand, 0xe8d8b8).lathe([[0.298, 0.905], [0.2, 0.913], [0, 0.918]], { seg: L ? 9 : 18 })
  for (let i = 0; i < (L ? 6 : 13); i++) { const a = i * 2.399, r = 0.25 * Math.sqrt((i + 0.4) / 13), h = 0.07 + 0.19 * ((i * 0.618) % 1); taper(g, r * sin(a), 0.905, r * cos(a), h) }
}
/** Painted panel in a silver-gilt frame; the lower edge at y = 0, the picture in the plane z = 0. */
const icon = (who, L) => (g) => {
  const W = 0.5, H = 0.66, c = panel(who)
  g.use(M.planks, 0xa98a68).box(0, 0, -0.022, W + 0.1, H + 0.1, 0.03)
  g.at(0, 0.05, 0, 0, () => {
    if (L) { g.use(...GILT).quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, H, 0], [-W / 2, H, 0]); g.use(M.fresco, who === 'christ' ? 0x4d3a5c : 0x3d1f33).poly([[-0.2, 0.02, 0.003], [0.2, 0.02, 0.003], [0.13, 0.28, 0.003], [0, 0.55, 0.003], [-0.13, 0.28, 0.003]]), g.use(M.fresco, 0xcf9f80).poly(circle(0, 0.44, 0.06, 7).map(([x, y]) => [x, y, 0.006])) }
    else { const P = (u, v, d = 0) => [u - W / 2, v, d]; P.flat = true; c.lay(g, P, 0, 0, { d: 0.0008, flat: true, tol: 0.95, least: 7, gilt: M.gilt, paint: M.fresco, shade: 0.03 }) }
  })
  g.use(...GILT)
  for (const s of [-1, 1]) g.box(s * (W / 2 + 0.025), 0, 0.004, 0.05, H + 0.1, 0.034, { bevel: L ? 0 : 0.008 }), g.box(0, s > 0 ? H + 0.05 : 0, 0.004, W, 0.05, 0.034, { bevel: L ? 0 : 0.008 })
  if (L) return
  g.use(...SILVER)
  for (let i = 0; i < 13; i++) for (const s of [0.025, H + 0.075]) stud(g, -W / 2 + ((i + 0.5) * W) / 13, s, 0.021, 0.011)
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) stud(g, s * (W / 2 + 0.025), 0.05 + ((i + 0.5) * H) / 17, 0.021, 0.011)
}
/** Wooden desk with a slope for an icon or a book: ledge at y = 1.02, slope of 25° from the vertical. */
function desk(g, L, silkTint) {
  g.use(M.planks, 0x9c7a58)
  const b = L ? 0 : 0.008
  for (const s of [-1, 1]) {
    g.box(s * 0.27, 0, -0.17, 0.055, 1.42, 0.055, { bevel: b }), g.box(s * 0.27, 0, 0.17, 0.055, 1.02, 0.055, { bevel: b })
    g.box(s * 0.27, 0.1, 0, 0.035, 0.06, 0.3), g.box(s * 0.27, 0.66, 0, 0.035, 0.05, 0.3)
  }
  for (const z of [-0.17, 0.17]) g.box(0, 0.1, z, 0.5, 0.06, 0.035), g.box(0, 0.62, z, 0.5, 0.08, 0.035)
  // Small turned balusters under the rail.
  if (!L) for (let i = 0; i < 4; i++) for (const z of [-0.17, 0.17]) g.lathe([[0.012, 0.16], [0.02, 0.24], [0.012, 0.34], [0.022, 0.42], [0.012, 0.52], [0.016, 0.62]], { x: -0.18 + i * 0.12, z, seg: 7 })
  g.at(0, 1.0, 0.2, 0, () => {
    g.box(0, 0, -0.02, 0.66, 0.74, 0.035, { bevel: b })
    g.use(M.cloth, silkTint).box(0, -0.002, 0.004, 0.5, 0.75, 0.016, { bevel: b })
    g.use(M.planks, 0x86664a).box(0, 0.0, 0.045, 0.62, 0.028, 0.08, { bevel: b })
  }, { pitch: -0.5 })
  g.use(M.cloth, silkTint).quad([-0.25, 0.52, 0.262], [0.25, 0.52, 0.262], [0.25, 1.0, 0.232], [-0.25, 1.0, 0.232])
  g.use(...GILT).box(0, 0.515, 0.262, 0.5, 0.03, 0.008)
}
const bookStand = (L) => (g) => {
  desk(g, L, 0x6d1f33)
  g.at(0, 1.0, 0.2, 0, () => {
    // Open Gospel book with two blocks of leaves and lines of writing.
    g.use(M.cloth, 0x6a2420).box(0, 0.03, 0.02, 0.56, 0.38, 0.014)
    for (const s of [-1, 1]) {
      g.use(M.plaster, 0xf3e6c8).surf(L ? 2 : 6, 1, (u, v) => { const x = s > 0 ? u : 1 - u; return [s * x * 0.265, lerp(0.04, 0.4, v), 0.03 + 0.03 * Math.sqrt(max(0, x * (1.25 - x)))] })
      if (L) continue
      g.use(M.fresco, 0x3a2620)
      for (let c = 0; c < 2; c++) for (let i = 0; i < 11; i++) { const x = 0.045 + c * 0.105, w = 0.085 - (i % 4 === 3 ? 0.03 : 0), z = (q) => 0.0315 + 0.03 * Math.sqrt(max(0, (q / 0.265) * (1.25 - q / 0.265))), y = 0.36 - i * 0.026, a = s > 0 ? x : -x - w, b = a + w; g.quad([a, y, z(abs(a))], [b, y, z(abs(b))], [b, y + 0.009, z(abs(b))], [a, y + 0.009, z(abs(a))]) }
      g.use(M.fresco, 0x9c3326).box(s * 0.06, 0.375, 0.056, 0.02, 0.022, 0.002)
    }
  }, { pitch: -0.5 })
}
/** Oak bench 2.2 m long with panelled ends and worn edges. */
const bench = (L) => (g) => {
  const b = L ? 0 : 0.016
  g.use(M.planks, 0xa3805c)
  for (const s of [-1, 1]) g.box(s * 0.98, 0, 0, 0.07, 0.45, 0.4, { bevel: b }), g.box(s * 0.98, 0.45, -0.185, 0.07, 0.42, 0.05, { bevel: b }), g.ball(s * 0.98, 0.9, -0.185, 0.045, { seg: L ? 5 : 9 })
  g.box(0, 0.42, 0.015, 2.2, 0.045, 0.43, { bevel: b }), g.box(0, 0.12, 0, 1.9, 0.07, 0.05)
  g.box(0, 0.76, -0.19, 1.92, 0.09, 0.035, { bevel: b * 0.6 }), g.box(0, 0.54, -0.19, 1.92, 0.05, 0.03)
  if (L) return g.box(0, 0.58, -0.19, 1.9, 0.18, 0.012)
  for (let i = 0; i < 17; i++) g.lathe([[0.011, 0.58], [0.018, 0.64], [0.01, 0.68], [0.018, 0.71], [0.011, 0.77]], { x: -0.88 + i * 0.11, z: -0.19, seg: 6 })
  for (const s of [-1, 1]) g.at(s * 1.016, 0.24, 0, (s * PI) / 2, () => bead(g, [[-0.13, -0.15], [0.13, -0.15], [0.13, 0.15], [-0.13, 0.15]], 0.02, 0.01, 0, { closed: true }))
}
/** Chest bound with bronze, 1.15 m long. */
const chest = (L) => (g) => {
  g.use(M.planks, 0x8c6646).box(0, 0.06, 0, 1.12, 0.46, 0.54, { bevel: L ? 0 : 0.01 })
  g.surf(1, L ? 3 : 7, (u, v) => { const a = PI * v; return [lerp(-0.57, 0.57, u), 0.53 + 0.13 * sin(a), 0.28 * cos(a)] })
  for (const s of [-1, 1]) g.shape(Array.from({ length: 8 }, (_, i) => [0.28 * cos((PI * i) / 7), 0.53 + 0.13 * sin((PI * i) / 7)]), [], (a, b) => [s * 0.57, b, -s * a], false)
  for (const [x, z] of [[-0.5, 0.2], [0.5, 0.2], [-0.5, -0.2], [0.5, -0.2]]) g.box(x, 0, z, 0.1, 0.07, 0.1)
  g.use(M.bronze, 0xf0d7a8)
  for (const x of [-0.42, 0, 0.42]) {
    g.box(x, 0.06, 0, 0.055, 0.46, 0.556, { skip: 'topbottom' })
    g.surf(1, L ? 3 : 7, (u, v) => { const a = PI * v; return [x + (u - 0.5) * 0.055, 0.532 + 0.138 * sin(a), 0.288 * cos(a)] })
    if (!L) for (const y of [0.12, 0.22, 0.32, 0.42]) stud(g, x, y, 0.278, 0.012)
  }
  if (!L) g.box(0, 0.4, 0.285, 0.13, 0.15, 0.012, { bevel: 0.004 }), g.tube(circle(0, 0.42, 0.035, 10).map(([x, y]) => [x, y, 0.297]), 0.006, { seg: 4, closed: true })
}
/** Glass bowl with oil and a floating wick on three chains; the flame at y = 0. */
const bowl = (L, drop) => (g) => {
  g.use(M.silver, 0xd8d0c0)
  if (!L) g.lathe([[0.062, 0.028], [0.068, 0.033], [0.062, 0.038], [0.056, 0.033], [0.062, 0.028]], { seg: 14 })
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; g.tube([[0.062 * sin(a), 0.03, 0.062 * cos(a)], [0, 0.36, 0]], 0.0042, { seg: 3, caps: false }) }
  g.tube([[0, 0.36, 0], [0, drop, 0]], 0.004, { seg: 3, caps: false }), g.ball(0, 0.36, 0, 0.014, { seg: L ? 4 : 7 })
  g.use(M.marble, 0xffe9bd).lathe([[0.006, -0.1], [0.016, -0.085], [0.05, -0.04], [0.058, 0.03]], { seg: L ? 5 : 12 })
  g.use(M.marble, 0xd9a648).lathe([[0.053, -0.004], [0, -0.004]], { seg: L ? 5 : 12 })
  g.use(M.flame, 0xffb45a).lathe([[0, -0.002], [0.008, 0.012], [0.006, 0.034], [0, 0.055]], { seg: L ? 3 : 7 })
}
/** The same lamp on a forged arm that stands out from a wall (the plane z = 0); flame at y = 0. */
const arm = (L) => (g) => {
  g.use(M.iron, 0xa89a88).tube([[0, 0.3, 0], [0, 0.4, 0.05], [0, 0.44, 0.2], [0, 0.42, 0.34], [0, 0.37, 0.33]], 0.009, { seg: L ? 3 : 6 })
  if (!L) g.tube([[0, 0.24, 0.005], [0, 0.3, 0.12], [0, 0.43, 0.22]], 0.006, { seg: 4 }), g.box(0, 0.2, 0.006, 0.045, 0.16, 0.012, { bevel: 0.003 })
  g.at(0, 0, 0.33, 0, () => bowl(L, 0.38)(g))
}
/** Gilded throne without a back rest higher than the shoulders: posts with knobs, cushion, footstool; it looks to +Z. */
const seat = (L) => (g) => {
  const b = L ? 0 : 0.012
  g.use(...GILT)
  for (const s of [-1, 1]) {
    for (const [z, h] of [[-0.3, 1.45], [0.3, 0.86]]) g.lathe([[0.05, 0], [0.058, 0.05], [0.036, 0.09], [0.034, 0.24], [0.055, 0.28], [0.036, 0.32], [0.036, h - 0.12], [0.055, h - 0.08], [0.036, h - 0.04], [0.05, h], [0.036, h + 0.05], [0, h + 0.07]], { x: s * 0.42, z, seg: L ? 6 : 14 })
    g.box(s * 0.42, 0.76, 0, 0.06, 0.05, 0.56, { bevel: b }), g.box(s * 0.42, 0.14, 0, 0.04, 0.3, 0.56)
  }
  g.box(0, 0.4, 0, 0.84, 0.09, 0.62, { bevel: b }), g.box(0, 0.12, 0.3, 0.8, 0.28, 0.03), g.box(0, 0.86, -0.3, 0.8, 0.5, 0.04, { bevel: b }), g.box(0, 0.5, -0.3, 0.8, 0.36, 0.02)
  if (!L) {
    g.at(0, 0.26, 0.316, 0, () => { bead(g, [[-0.37, -0.11], [0.37, -0.11], [0.37, 0.11], [-0.37, 0.11]], 0.02, 0.012, 0, { closed: true }); for (const x of [-0.24, 0, 0.24]) bead(g, circle(x, 0, 0.075, 14), 0.02, 0.012, 0, { closed: true }), crux(g, 0.05, 0.001, { w0: 0.004, w1: 0.014, h: 0.008 }) })
    g.at(0, 1.11, -0.321, PI, () => { bead(g, [[-0.36, -0.2], [0.36, -0.2], [0.36, 0.2], [-0.36, 0.2]], 0.03, 0.016, 0, { closed: true }); for (const x of [-0.23, 0, 0.23]) bead(g, circle(x, 0, 0.1, 14), 0.02, 0.012, 0, { closed: true }), stud(g, x, 0, 0, 0.03, 0.018) })
    g.at(0, 1.11, -0.279, 0, () => { bead(g, [[-0.36, -0.2], [0.36, -0.2], [0.36, 0.2], [-0.36, 0.2]], 0.024, 0.014, 0, { closed: true }), bead(g, circle(0, 0, 0.13, 18), 0.024, 0.014, 0, { closed: true }), crux(g, 0.1, 0.002, { w0: 0.006, w1: 0.026, h: 0.014 }); for (const s of [-1, 1]) for (let k = -1; k < 2; k++) leafy(g, s * 0.16, 0, 0.001, 0.15, 0.05, (s > 0 ? 0 : PI) + k * 0.7) })
    g.use(M.verde, 0xffffff)
    for (const s of [-1, 1]) for (const y of [0.3, 0.56]) stud(g, s * 0.42, y, 0.334, 0.014)
  }
  g.use(M.cloth, 0x7a2036).box(0, 0.485, 0.02, 0.76, 0.12, 0.58, { bevel: L ? 0 : 0.055 })
  g.use(M.cloth, 0xc79a4a)
  for (const s of [-1, 1]) g.box(s * 0.3, 0.484, 0.02, 0.05, 0.124, 0.584, { bevel: L ? 0 : 0.055 })
  g.use(...GILT).box(0, 0, 0.62, 0.7, 0.13, 0.34, { bevel: b })
  g.use(M.cloth, 0x7a2036).box(0, 0.13, 0.62, 0.62, 0.03, 0.28, { bevel: L ? 0 : 0.014 })
}
/** Oil jars, a funnel and a basket of spare lamp glasses, left where the lamplighter works. */
const jars = (L) => (g) => {
  const s = L ? 7 : 16
  for (const [x, z, k, t] of [[-0.24, 0, 1, 0xd9a585], [0.12, -0.12, 0.92, 0xcf9a78]]) {
    g.use(M.terracotta, t).lathe([[0.02, 0], [0.05, 0.03], [0.13, 0.2], [0.165, 0.36], [0.13, 0.5], [0.055, 0.57], [0.05, 0.66], [0.062, 0.68], [0.05, 0.69], [0.036, 0.6]].map(([a, b]) => [a * k, b * k]), { x, z, seg: s })
    if (!L) for (const e of [-1, 1]) g.tube([[x + e * 0.05 * k, 0.65 * k, z], [x + e * 0.12 * k, 0.63 * k, z], [x + e * 0.125 * k, 0.5 * k, z]], 0.013, { seg: 5 })
  }
  g.use(M.reed, 0xcdb184).lathe([[0.02, 0.005], [0.14, 0.01], [0.17, 0.12], [0.18, 0.2], [0.165, 0.2], [0.15, 0.06], [0, 0.05]], { x: 0.2, z: 0.26, seg: s })
  if (!L) for (let i = 0; i < 6; i++) g.use(M.marble, 0xffeccb).lathe([[0.004, 0], [0.02, 0.03], [0.032, 0.11], [0.044, 0.15]], { x: 0.2 + 0.08 * sin(i * 1.05), y: 0.1, z: 0.26 + 0.08 * cos(i * 1.05), seg: 8 })
}
export function wares(m) {
  const o = { interior: true, shadow: false }, two = (f, far) => [{ far, build: f(0) }, { far: 130, build: f(1) }], p = (n, f, far, opt = {}) => m.proto(n, two(f, far), { ...o, ...opt })
  p('q-hang-purple', (L) => hanging(PURPLE, L), 16, { shadow: 1 })
  p('q-tied-purple', (L) => gathered(PURPLE, L), 16, { shadow: 1 }), p('q-tied-red', (L) => gathered(RED, L), 16, { shadow: 1 })
  p('q-stand', stand, 9), p('q-tray', tray, 9), p('q-bench', bench, 12, { shadow: 1 }), p('q-chest', chest, 10, { shadow: 1 }), p('q-seat', seat, 12, { shadow: 1 }), p('q-jars', jars, 9)
  p('q-christ', (L) => icon('christ', L), 9), p('q-virgin', (L) => icon('virgin', L), 9)
  p('q-desk', (L) => (g) => desk(g, L, 0x7a2036), 9), p('q-book', bookStand, 9)
  p('q-arm', arm, 9), p('q-bowl', (L) => bowl(L, 1.6), 8), p('q-bowl-long', (L) => bowl(L, 5.2), 8)
  m.proto('q-carpet', [{ build: (g) => {
    const w = 1.5, h = 2.4, c = carpet(w, h), P = (u, v, d = 0) => [u - w / 2, d, h / 2 - v]
    c.lay(g, P, 0, 0, { d: 0.011, flat: true, tol: 0.7, least: 2, paint: M.cloth, shade: 0.06 })
    g.use(M.cloth, 0x7a2430).box(0, 0, 0, w, 0.0105, h, { skip: 'topbottom' })
    g.use(M.cloth, 0xd8c39a)
    for (const s of [-1, 1]) for (let i = 0; i < 50; i++) { const x = -w / 2 + ((i + 0.5) * w) / 50, z = s * (h / 2), q = s * (0.05 + 0.012 * sin(i * 3.1)); g.quad(...((e) => (s > 0 ? e : e.reverse()))([[x - 0.008, 0.004, z + q], [x + 0.008, 0.004, z + q], [x + 0.006, 0.009, z], [x - 0.006, 0.009, z]])) }
  } }], o)
}
const box = (g, x, z, yaw, w, h, d, y = 0) => g.collider(() => g.at(x, y, z, yaw, () => g.box(0, 0, 0, w, h, d)))
/** Everything that stands about, with what one bumps into. y: height of the floor. */
export const put = (m) => {
  const at = (n, x, y, z, yaw, o) => m.instance(n, x, y, z, yaw, o)
  return {
    at,
    /** Two gathered curtains in an opening w wide and h high round x,z; yaw as for a wall seen from the front, wide = how far each reaches at the rail. */
    pair(x, y, z, yaw, w, h, { kind = 'red', wide = w / 2, tint } = {}) {
      const c = cos(yaw), s = sin(yaw), q = { scale: [wide / 1.3, h / 3, 1], tint }
      at('q-tied-' + kind, x - (c * w) / 2, y, z + (s * w) / 2, yaw, q), at('q-tied-' + kind, x + (c * w) / 2, y, z - (s * w) / 2, yaw + PI, q)
    },
    stand(x, y, z, k = 1) { at('q-stand', x, y, z, x * 3 + z, { scale: k }), m.lamp(x, y + 1.95 * k, z, 1.6), m.collide((g) => box(g, x, z, 0, 0.3, 1.2, 0.3, y)) },
    tray(x, y, z) { at('q-tray', x, y, z, x + z), m.lamp(x, y + 1.2, z, 2.5), m.collide((g) => box(g, x, z, 0, 0.5, 0.95, 0.5, y)) },
    /** Icon on a wall; lit: with a lamp above it. x, z = point on the wall, yaw = where the wall looks. */
    icon(who, x, y, z, yaw, lit = true) {
      at('q-' + who, x + 0.045 * sin(yaw), y, z + 0.045 * cos(yaw), yaw)
      if (lit) at('q-arm', x, y + 1.0, z, yaw), m.lamp(x + 0.33 * sin(yaw), y + 1.03, z + 0.33 * cos(yaw), 1)
    },
    shrine(who, x, y, z, yaw) { at('q-desk', x, y, z, yaw), at('q-' + who, x + 0.225 * sin(yaw), y + 1.03, z + 0.225 * cos(yaw), yaw, { pitch: -0.5, scale: 0.98 }), m.collide((g) => box(g, x, z, yaw, 0.62, 1.3, 0.5, y)) },
    solid(n, x, y, z, yaw, w, h, d) { at(n, x, y, z, yaw), m.collide((g) => box(g, x, z, yaw, w, h, d, y)) },
    lamp(x, y, z, long = false) { at(long ? 'q-bowl-long' : 'q-bowl', x, y, z, x + z), m.lamp(x, y + 0.02, z, 1) },
  }
}
