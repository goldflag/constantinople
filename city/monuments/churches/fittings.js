// Loose equipment of the churches and their courts: book stands, icons, candle trays, curtains, carpets, benches, chests, vessels, tools.
// Every function returns the name of a shared piece for L.put. Origin on the floor in the middle; fronts look towards +Z unless said otherwise.
// Models: book illustrations and ivories of the 9th–11th centuries, treasury of San Marco, the furniture found at Serce Limani and Yenikapi.
// None of these pieces stood where they are shown; that they stood somewhere like this is known from inventories and rule books.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, lerp, max, min, random, round, sin, smooth } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as L from './lib.js'
import * as A from './paint.js'
import { amphora, basket } from '../fabric/props.js'

// hull: [w, h, d, z] of the box that stops a walker; without it people walk through or over the thing.
const near = (far = 42, plain = 0, hull = null) => ({ interior: true, far, plain, coarse: false, hull, solid: !!hull })
/** Like L.piece, but thin boards and bars get sharp edges: rounded ones weigh four times as much and nobody sees them. */
const piece = (m, name, o, build) => L.piece(m, name, o, (g) => {
  const box = g.box
  if (g.solid) { g.collider(() => box.call(g, 0, 0, o.hull[3] ?? 0, ...o.hull.slice(0, 3))); g.solid = false }
  g.box = (x, y, z, w, h, d, q = {}) => box.call(g, x, y, z, w, h, d, min(w, h, d) < 0.065 ? { ...q, bevel: 0 } : q)
  build(g)
  delete g.box
})
const hex = (c) => c.toString(16)

/** Turned wooden or metal post: list of [radius, height]. */
const turned = (g, list, seg = 12) => g.lathe(list, { seg, crease: 0.7 })

/** Open codex lying on a slope or a table: w wide when open. Pages carry two columns of writing. */
export function codex(g, w = 0.52, d = 0.36, tint = 0x7d2b26) {
  g.use(M.planks, tint).box(0, 0, 0, w + 0.02, 0.012, d + 0.02, { bevel: 0.003 })
  for (const s of [-1, 1]) {
    const page = (u) => 0.012 + 0.035 * sin(PI * min(1, u * 1.25) ** 0.6) * (1 - u * 0.55) + 0.006
    g.use(M.plaster, 0xf1e6cd)
    g.surf(8, 1, (u, v) => [s * u * (w / 2), page(u), (0.5 - v) * d], { flip: s < 0 })
    g.surf(8, 1, (u, v) => [s * u * (w / 2), lerp(0.012, page(u), v), d / 2], { flip: s < 0 })
    g.use(M.plaster, 0x5b4632)
    for (const c of [0.18, 0.62]) for (let i = 0; i < 9; i++) {
      const u0 = c, u1 = c + 0.3 - (i % 4 === 3 ? 0.09 : 0), z = d * (0.34 - i * 0.083)
      g.surf(3, 1, (u, v) => { const q = lerp(u0, u1, u); return [s * q * (w / 2), page(q) + 0.0016, z - v * d * 0.026] }, { flip: s < 0 })
    }
    if (s < 0) g.use(M.plaster, 0xa93226).surf(2, 1, (u, v) => { const q = lerp(0.42, 0.48, u); return [s * q * (w / 2), page(q) + 0.0018, d * 0.36 - v * 0.05] }, { flip: true })
  }
}
/** Closed codex with metal corners. */
const book = (g, x, y, z, w, h, d, tint, gold = false) => {
  g.use(M.plaster, 0xe9dcc0).box(x, y + 0.008, z, w - 0.014, h - 0.016, d - 0.014, { bevel: 0 })
  g.use(gold ? M.gilt : M.planks, tint).box(x, y, z, w, 0.01, d, { bevel: 0.002 }).box(x, y + h - 0.01, z, w, 0.01, d, { bevel: 0.002 }).box(x - w / 2 + 0.004, y, z, 0.01, h, d, { bevel: 0.002 })
}

/** Desk for reading the gospel, draped, with the open book on it. */
export const lectern = (m, tint = 0x7a2436) => piece(m, 'fit-lectern-' + hex(tint), near(42, 0, [0.6, 1.3, 0.5]), (g) => {
  g.use(M.planks, 0x7a5a40)
  for (const q of [0, PI / 2]) g.at(0, 0, 0, q + PI / 4, () => g.prismY([[-0.3, 0], [-0.3, 0.05], [-0.07, 0.12], [0.07, 0.12], [0.3, 0.05], [0.3, 0], [0.22, 0], [0.18, 0.03], [-0.18, 0.03], [-0.22, 0]], 0.06))
  turned(g, [[0.05, 0.1], [0.045, 0.2], [0.07, 0.24], [0.045, 0.28], [0.038, 0.6], [0.065, 0.66], [0.038, 0.72], [0.045, 1.0], [0.08, 1.04]])
  g.at(0, 1.12, 0, 0, () => {
    g.use(M.planks, 0x7a5a40).box(0, -0.03, 0, 0.62, 0.03, 0.46, { bevel: 0.006 }).box(0, -0.03, 0.235, 0.62, 0.075, 0.02, { bevel: 0.004 })
    g.use(M.cloth, tint).surf(6, 3, (u, v) => [(u - 0.5) * 0.66, 0.004, 0.235 - v * 0.47])
    g.at(0, 0.008, 0.01, 0, () => codex(g))
  }, { pitch: 0.55 })
  // The cloth hangs down behind and in front in soft folds.
  for (const [z, y, h, f] of [[0.215, 0.985, 0.42, false], [-0.205, 1.23, 0.62, true]]) {
    const hang = (v0, v1, c, mat = M.cloth) => g.use(mat, c).surf(18, 3, (u, v) => { const q = lerp(v0, v1, v); return [(u - 0.5) * 0.66, y - h * (1 - q), z + (f ? -1 : 1) * (0.012 + 0.014 * (1 - q) * (1 + sin(u * 23)))] }, { flip: f })
    hang(0, 0.06, 0xd8b25e)
    hang(0.06, 0.14, tint)
    hang(0.14, 0.2, 0xd8b25e)
    hang(0.2, 1, tint)
  }
})

/** Panel icon in a frame on a draped stand, with a lamp before it. kind: 'mother' | 'christ' | 'bishop' | 'warrior' … */
export const icon = (m, kind = 'mother', tint = 0x6d2733) => piece(m, `fit-icon-${kind}-${hex(tint)}`, near(42, 0, [0.66, 1.7, 0.42]), (g) => {
  g.use(M.planks, 0x6f5038)
  for (const s of [-1, 1]) g.box(s * 0.25, 0, 0.0, 0.07, 1.08, 0.07, { bevel: 0.008 }).box(s * 0.25, 0, 0, 0.08, 0.07, 0.42, { bevel: 0.01 })
  g.box(0, 0.24, 0, 0.46, 0.05, 0.05, { bevel: 0.006 }).box(0, 1.06, 0.02, 0.66, 0.045, 0.3, { bevel: 0.01 })
  // Cloth over the stand.
  const drop = (a, b, c) => g.use(M.cloth, c).surf(20, 2, (u, v) => { const y = lerp(a, b, v), k = (1.1 - y) * 0.03; return [(u - 0.5) * 0.6, y, 0.176 + k * (1 + sin(u * 25))] })
  drop(0.42, 0.46, 0xd9b566); drop(0.46, 0.55, tint); drop(0.55, 0.58, 0xd9b566); drop(0.58, 1.108, tint)
  g.use(M.cloth, tint).quad([-0.3, 1.109, 0.176], [0.3, 1.109, 0.176], [0.3, 1.109, -0.12], [-0.3, 1.109, -0.12])
  g.at(0, 1.11, 0.02, 0, () => {
    const w = 0.44, h = 0.6
    g.use(M.planks, 0x6d4f39).box(0, 0, -0.02, w + 0.07, h + 0.07, 0.03, { bevel: 0.006 })
    g.use(M.gilt, 0xe9c98a)
    for (const [x, y, a, b] of [[0, 0, w + 0.07, 0.035], [0, h + 0.035, w + 0.07, 0.035], [-w / 2 - 0.0175, 0.035, 0.035, h], [w / 2 + 0.0175, 0.035, 0.035, h]]) g.box(x, y, 0.002, a, b, 0.024, { bevel: 0.005 })
    const c = new A.Painter(g, { q: 0.55, lift: 0.001, step: 0.0005, mat: M.plaster, gold: M.gilt })
    c.at(0, 0.035, 1, () => {
      c.rect(-w / 2, 0, w, h, 'gold')
      if (kind === 'christ') c.at(0, h * 0.46, 0.27, () => A.pantokrator(c))
      else c.at(0, 0.02, h * 0.92, () => A.saint(c, { kind, ground: 0, age: kind === 'bishop' ? 0.8 : 0.1, beard: kind === 'bishop' ? 'long' : 'round', mantle: { mother: 0x4a2740, bishop: 0x8d5a48, warrior: 0x9b3a35 }[kind] ?? 0xb5654a }))
      c.line([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0.012, 0x9a3226, { closed: true })
    })
  }, { pitch: -0.16 })
})

/** Tray of sand on a tripod with thin wax tapers burning at different heights. */
export const tapers = (m, n = 15) => piece(m, 'fit-tapers-' + n, near(42, 0, [0.5, 1.1, 0.5]), (g) => {
  const r = random(n)
  g.use(M.bronze, 0xc59c62)
  for (let i = 0; i < 3; i++) g.at(0, 0, 0, (i * TAU) / 3, () => g.tube([[0, 0.72, 0.05], [0, 0.45, 0.08], [0, 0.2, 0.16], [0, 0.05, 0.24], [0, 0.015, 0.28]], 0.013, { seg: 6 }).ball(0, 0.02, 0.28, 0.022, { seg: 8 }))
  turned(g, [[0.03, 0.5], [0.05, 0.62], [0.04, 0.7], [0.12, 0.78], [0.26, 0.84], [0.28, 0.93], [0.27, 0.935], [0.25, 0.86], [0, 0.86]], 24)
  g.use(M.gravel, 0xe8dcc0).lathe([[0.262, 0.9], [0, 0.915]], { seg: 20 })
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.5, q = 0.22 * Math.sqrt((i + 0.4) / n), h = 0.08 + 0.24 * r(), x = q * sin(a), z = q * cos(a), dx = (r() - 0.5) * 0.02, dz = (r() - 0.5) * 0.02
    g.use(M.marble, 0xe9c98f).tube([[x, 0.89, z], [x + dx, 0.9 + h, z + dz]], 0.0055, { seg: 5 })
    if (r() < 0.8) g.use(M.flame, 0xffb45a).lathe([[0, 0], [0.007, 0.014], [0.005, 0.03], [0, 0.048]], { x: x + dx, y: 0.902 + h, z: z + dz, seg: 5 })
  }
})
/** Tall standing candelabrum with one thick candle. */
export const greatCandle = (m) => piece(m, 'fit-great-candle', near(50, 0, [0.5, 1.8, 0.5]), (g) => {
  g.use(M.bronze, 0xcfa368)
  for (let i = 0; i < 3; i++) g.at(0, 0, 0, (i * TAU) / 3, () => g.tube([[0, 0.3, 0.04], [0, 0.22, 0.13], [0, 0.08, 0.2], [0, 0.03, 0.28]], 0.028, { seg: 7 }).ball(0, 0.035, 0.285, 0.042, { seg: 10 }))
  turned(g, [[0.04, 0.16], [0.09, 0.26], [0.05, 0.34], [0.04, 0.42], [0.075, 0.5], [0.04, 0.58], [0.034, 0.95], [0.07, 1.02], [0.075, 1.06], [0.036, 1.12], [0.032, 1.4], [0.06, 1.46], [0.21, 1.53], [0.22, 1.56], [0.2, 1.56], [0.06, 1.52]], 20)
  g.use(M.marble, 0xf0dcb0).lathe([[0.05, 1.52], [0.048, 2.05], [0.04, 2.075], [0.012, 2.06], [0, 2.06]], { seg: 14 })
  g.use(M.marble, 0xead4a6).tube([[0.05, 2.03, 0.01], [0.054, 1.9, 0.012], [0.054, 1.84, 0.012]], 0.006, { seg: 5 }).tube([[-0.02, 2.05, 0.046], [-0.022, 1.96, 0.05]], 0.007, { seg: 5 })
  g.use(M.flame, 0xffb45a).lathe([[0, 2.06], [0.013, 2.085], [0.01, 2.13], [0, 2.18]], { seg: 8 })
})
/** Processional cross on its pole in a stone block. */
export const processional = (m, fan = false) => piece(m, 'fit-processional' + (fan ? '-fan' : ''), near(60, 0, [0.34, 1.8, 0.34]), (g) => {
  g.use(M.marble, 0xe6dccb).box(0, 0, 0, 0.34, 0.26, 0.34, { bevel: 0.025 })
  g.use(M.planks, 0x6e4b34).tube([[0, 0.24, 0], [0, 2.15, 0]], 0.019, { seg: 8 })
  g.use(M.silver, 0xf1e6cf)
  turned(g, [[0.02, 2.08], [0.035, 2.12], [0.028, 2.16], [0.05, 2.2], [0.028, 2.24], [0.022, 2.28]], 12)
  if (!fan) {
    const arm = [[-0.022, 0.02], [-0.05, 0.3], [0.05, 0.3], [0.022, 0.02]]
    g.at(0, 2.5, 0, 0, () => {
      for (const [q, k] of [[0, 1], [PI / 2, 0.8], [-PI / 2, 0.8], [PI, 0.85]]) g.at(0, 0, 0, 0, () => { g.use(M.silver, 0xf1e6cf).prismY(arm.map(([x, y]) => [x, y * k]), 0.018); for (const s of [-1, 1]) g.ball(s * 0.052, 0.3 * k + 0.008, 0, 0.014, { seg: 5 }) }, { roll: q })
      g.use(M.gilt).at(0, 0, 0.01, 0, () => g.lathe([[0.05, 0], [0.045, 0.012], [0, 0.014]], { seg: 16 }), { pitch: PI / 2 })
    })
  } else g.at(0, 2.5, 0, 0, () => { // liturgical fan: disc with a seraph
    g.at(0, 0, 0, 0, () => g.use(M.silver, 0xf1e6cf).lathe([[0.22, -0.006], [0.22, 0.006], [0, 0.009]], { seg: 28 }).lathe([[0, -0.009], [0.22, -0.006]], { seg: 28 }), { pitch: PI / 2 })
    g.use(M.gilt)
    for (let i = 0; i < 12; i++) g.at(0.22 * sin((i / 12) * TAU), 0.22 * cos((i / 12) * TAU), 0, 0, () => g.ball(0, 0, 0, 0.018, { seg: 5 }))
    const c = new A.Painter(g, { q: 0.5, lift: 0.012, step: 0.0004, mat: M.plaster, gold: M.gilt })
    c.at(0, -0.01, 0.3, () => A.seraph(c, { fine: false }))
  })
})

/** Votive crown of sheet gold hanging on three chains; y = 0 is the ring, chains go up `drop`. */
export const votive = (m, drop = 2) => piece(m, 'fit-votive-' + drop.toFixed(2), near(), (g) => {
  g.use(M.gilt, 0xf3d79c)
  g.lathe([[0.16, 0], [0.165, 0.005], [0.163, 0.05], [0.168, 0.06], [0.168, 0.075], [0.155, 0.075], [0.155, 0], [0.16, 0]], { seg: 28, crease: 0.5 })
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.use([M.verde, M.porphyry, M.window][i % 3], 0xffffff).ball(0.166 * sin(a), 0.028, 0.166 * cos(a), 0.012, { seg: 4 }); g.use(M.gilt, 0xf3d79c).tube([[0.16 * sin(a), 0, 0.16 * cos(a)], [0.16 * sin(a), -0.07, 0.16 * cos(a)]], 0.002, { seg: 3, caps: false }).ball(0.16 * sin(a), -0.08, 0.16 * cos(a), 0.01, { seg: 4 }) }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.tube([[0.16 * sin(a), 0.07, 0.16 * cos(a)], [0, 0.5, 0]], 0.003, { seg: 3, caps: false }) }
  g.tube([[0, 0.5, 0], [0, drop, 0]], 0.004, { seg: 3, caps: false }).tube([[0, 0.5, 0], [0, -0.06, 0]], 0.0025, { seg: 3, caps: false })
  g.at(0, -0.22, 0, 0, () => { for (const [w, h, y] of [[0.022, 0.17, 0], [0.12, 0.022, 0.09]]) g.box(0, y, 0, w, h, 0.012, { bevel: 0.003 }) })
})

/**
 * Hangs a curtain w wide from a rod at height h down to y0, in the frame of g with the rod along X. open: 0 drawn shut, 1 one half gathered to
 * each side, 2 all gathered to the left. One cloth 1.2 × 2.4 m per colour serves for all sizes.
 */
export function curtain(m, g, w, h, { tint = 0x7d2f35, trim = 0xd9b566, open = 0, y0 = 0.03, x = 0, z = 0 } = {}) {
  const half = open === 1, W = 1.2, H = 2.4, name = `fit-curtain-${hex(tint)}-${open ? 1 : 0}`
  piece(m, name, near(60), (q) => {
    // From x = 0 to W, y = 0 to H. Tied back: gathered towards x = 0 at a third of the height.
    const n = open ? 9 : 6, k = (t) => (open ? lerp(0.42, 0.26, smooth(0, 0.36, t)) * (1 - smooth(0.36, 1, t)) + smooth(0.36, 1, t) : 1)
    const at = (u, t) => { const c = k(t), a = lerp(0.055, 0.03, c) * (0.55 + 0.45 * (1 - t)); return [W * c * u + 0.012 * sin(t * 5 + u * 9), H * t, a * sin(u * n * TAU) + 0.012 * sin(u * 7 + t * 3)] }
    const band = (a, b, c, rows) => q.use(M.cloth, c).surf(n * 5, rows, (u, v) => at(u, lerp(a, b, v))).surf(n * 3, rows > 1 ? rows / 2 : 1, (u, v) => { const p = at(u, lerp(a, b, v)); return [p[0], p[1], p[2] - 0.006] }, { flip: true })
    band(0, 0.03, trim, 1); band(0.03, 0.065, tint, 1); band(0.065, 0.085, trim, 1); band(0.085, 1, tint, open ? 10 : 4)
    if (open) q.use(M.cloth, trim).lathe([[W * 0.15, -0.03], [W * 0.15 + 0.006, 0], [W * 0.15, 0.03]], { x: W * 0.13, y: H * 0.36, seg: 10 })
  })
  const rod = piece(m, 'fit-rod', near(40), (q) => { q.use(M.bronze, 0xb8925c).tube([[-0.5, 0, 0], [0.5, 0, 0]], 0.012, { seg: 5 }); for (let i = 0; i < 6; i++) q.box((i + 0.5) / 6 - 0.5, -0.035, 0, 0.006, 0.05, 0.03, { bevel: 0 }) })
  const sy = (h - 0.04 - y0) / H
  L.put(m, g, rod, x, h, z, 0, { scale: [w + 0.06, 1, 1] })
  if (half) for (const s of [-1, 1]) L.put(m, g, name, x - (s * w) / 2, y0, z, s > 0 ? 0 : PI, { scale: [w / 2 / W, sy, 1] })
  else L.put(m, g, name, x - w / 2, y0, z, 0, { scale: [w / W, sy, 1] })
}

/** Woven carpet, w × l, with fringes at the short ends and worked borders. */
export const carpet = (m, w, l, a = 0x7c2a2c, b = 0x2f4660) => piece(m, `fit-carpet-${w.toFixed(1)}-${l.toFixed(1)}-${hex(a)}`, { ...near(60, 130), shadow: false }, (g) => {
  const wave = (x, z) => 0.012 + 0.003 * sin(x * 5 + z * 3) + 0.002 * sin(z * 7)
  const flat = (x0, z0, x1, z1, c, k) => g.use(M.cloth, c).surf(max(1, round((x1 - x0) / 0.5)), max(1, round((z1 - z0) / 0.5)), (u, v) => { const x = lerp(x0, x1, u), z = lerp(z1, z0, v); return [x, wave(x, z) + k * 0.0035, z] })
  const W = w / 2, D = l / 2
  flat(-W, -D, W, D, a, 0)
  if (g.level) return
  flat(-W + 0.08, -D + 0.08, W - 0.08, D - 0.08, 0xd9bd84, 1)
  flat(-W + 0.12, -D + 0.12, W - 0.12, D - 0.12, b, 2)
  flat(-W + 0.27, -D + 0.27, W - 0.27, D - 0.27, 0xd9bd84, 3)
  flat(-W + 0.3, -D + 0.3, W - 0.3, D - 0.3, a, 4)
  // Roundels down the middle, small crosses in the border.
  const n = max(1, round((l - 0.7) / (w * 0.75))), step = (l - 0.7) / n, R = min(step, w - 0.7) * 0.42
  const disc = (x, z, r, c, k, seg = 24) => g.use(M.cloth, c).lathe([[r, 0], [0, 0.0002]], { x, y: wave(x, z) + k * 0.0035, z, seg })
  for (let i = 0; i < n; i++) { const z = -D + 0.35 + (i + 0.5) * step; disc(0, z, R, 0xd9bd84, 5); disc(0, z, R * 0.9, b, 6); disc(0, z, R * 0.5, 0xd9bd84, 7, 8); disc(0, z, R * 0.42, a, 8, 8) }
  const cross = (x, z) => g.use(M.cloth, 0xd9bd84).box(x, wave(x, z) + 0.0075, z, 0.1, 0.002, 0.028, { bevel: 0, skip: 'bottom' }).box(x, wave(x, z) + 0.0075, z, 0.028, 0.0025, 0.1, { bevel: 0, skip: 'bottom' })
  for (const s of [-1, 1]) { const k = max(2, round(l / 0.42)); for (let i = 0; i < k; i++) cross(s * (W - 0.195), lerp(-D + 0.2, D - 0.2, i / (k - 1))); const q = max(1, round(w / 0.42) - 1); for (let i = 1; i < q; i++) cross(lerp(-W + 0.2, W - 0.2, i / q), s * (D - 0.195)) }
  g.use(M.cloth, 0xe0cda2)
  for (const s of [-1, 1]) for (let i = 0; i < w / 0.045; i++) { const x = -W + 0.02 + i * 0.045; g.quad([x, 0.013, s * D], [x + 0.014, 0.013, s * D], [x + 0.02, 0.006, s * (D + 0.075)], [x + 0.004, 0.006, s * (D + 0.075)].map((c) => c)) }
})
/** Reed mat for kneeling and sitting. */
export const mat = (m, w = 0.9, l = 1.8) => piece(m, `fit-mat-${w}-${l}`, { ...near(), shadow: false }, (g) => {
  g.use(M.reed, 0xd9c59a).surf(4, 8, (u, v) => [(u - 0.5) * w, 0.012 + 0.006 * sin(u * 5 + v * 4), (0.5 - v) * l])
  g.use(M.reed, 0xa98c5c)
  for (const s of [-1, 1]) g.tube([[(s * w) / 2, 0.012, -l / 2], [(s * w) / 2, 0.014, 0], [(s * w) / 2, 0.012, l / 2]], 0.012, { seg: 5 }).tube([[-w / 2, 0.012, (s * l) / 2], [w / 2, 0.012, (s * l) / 2]], 0.012, { seg: 5 })
})

/** Plank bench on splayed legs. */
export const bench = (m, l = 2.2, tint = 0x9a7550) => piece(m, 'fit-bench-' + l, { ...near(42, 0, [l, 0.45, 0.34]), interior: false }, (g) => {
  g.use(M.planks, tint)
  g.box(0, 0.4, 0, l, 0.055, 0.32, { bevel: 0.014 })
  g.use(M.timber, 0xc9a981)
  for (const x of [-l / 2 + 0.22, l / 2 - 0.22, ...(l > 2.4 ? [0] : [])]) for (const s of [-1, 1]) g.tube([[x, 0.41, s * 0.1], [x * 1.02, 0, s * 0.17]], 0.026, { seg: 7 })
  for (const s of [-1, 1]) g.box(0, 0.14, s * 0.145, l - 0.5, 0.045, 0.03, { bevel: 0.006 })
})
/** Folding stool with a leather seat. */
export const stool = (m) => piece(m, 'fit-stool', near(42, 0, [0.44, 0.46, 0.4]), (g) => {
  g.use(M.planks, 0x8b6647)
  for (const z of [-0.17, 0.17]) for (const s of [-1, 1]) g.tube([[s * 0.21, 0.02, z + s * 0.012], [0, 0.24, z + s * 0.012], [-s * 0.21, 0.46, z + s * 0.012]], 0.016, { seg: 7 })
  for (const s of [-1, 1]) g.tube([[s * 0.21, 0.02, -0.2], [s * 0.21, 0.02, 0.2]], 0.017, { seg: 7 }).tube([[s * 0.21, 0.46, -0.2], [s * 0.21, 0.46, 0.2]], 0.017, { seg: 7 })
  g.use(M.cloth, 0x6e3f2a).surf(8, 2, (u, v) => { const x = (u - 0.5) * 0.44; return [x, 0.475 - 0.07 * (1 - (x / 0.22) ** 2), (0.5 - v) * 0.34] }).surf(8, 2, (u, v) => { const x = (u - 0.5) * 0.44; return [x, 0.468 - 0.07 * (1 - (x / 0.22) ** 2), (0.5 - v) * 0.34] }, { flip: true })
})
/** Iron-bound chest for vestments and vessels. */
export const chest = (m, tint = 0x8a6242) => piece(m, 'fit-chest-' + hex(tint), near(42, 0, [1.15, 0.68, 0.56]), (g) => {
  const w = 1.15, d = 0.56, h = 0.44
  g.use(M.planks, tint).box(0, 0.06, 0, w, h, d, { bevel: 0.012 })
  g.surf(1, 8, (u, v) => { const a = PI * v; return [(u - 0.5) * w, 0.51 + 0.17 * sin(a), (d / 2 + 0.005) * cos(a)] })
  for (const s of [-1, 1]) g.shape(Array.from({ length: 9 }, (_, i) => [-(d / 2 + 0.005) * cos((i / 8) * PI) * -s, 0.51 + 0.17 * sin((i / 8) * PI)]), [], (a, b) => [(s * w) / 2, b, -a * s], false)
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05), 0.09, 0.07, 0.09, { bevel: 0.01 })
  g.use(M.iron, 0x8d8378)
  for (const x of [-0.42, 0, 0.42]) { g.box(x, 0.06, d / 2 + 0.004, 0.05, h, 0.008, { bevel: 0 }).surf(1, 8, (u, v) => { const a = PI * v; return [x + (u - 0.5) * 0.05, 0.514 + 0.174 * sin(a), (d / 2 + 0.011) * cos(a)] }); for (const y of [0.14, 0.32]) g.ball(x, y, d / 2 + 0.01, 0.011, { seg: 6 }) }
  g.box(0, 0.38, d / 2 + 0.012, 0.13, 0.15, 0.014, { bevel: 0.004 })
  g.use(M.bronze).at(0, 0.38, d / 2 + 0.03, 0, () => g.arch(0, 0, 0, 0.026, 0.01, 0.01, { seg: 10, start: PI }))
})
/** Tripod with a basin, ewer beside it and a towel: hands were washed before the liturgy and at the door. */
export const ewer = (m) => piece(m, 'fit-ewer', near(42, 0, [0.55, 0.9, 0.55]), (g) => {
  g.use(M.planks, 0x7f5d42)
  for (let i = 0; i < 3; i++) g.at(0, 0, 0, (i * TAU) / 3, () => g.tube([[0, 0.72, 0.17], [0, 0.4, 0.2], [0, 0, 0.27]], 0.018, { seg: 7 }))
  g.lathe([[0.2, 0.36], [0.205, 0.4], [0.18, 0.4], [0.18, 0.36], [0.2, 0.36]], { seg: 16 })
  g.use(M.bronze, 0xd0a468).lathe([[0.1, 0.7], [0.24, 0.76], [0.29, 0.83], [0.31, 0.835], [0.3, 0.845], [0.27, 0.83], [0.22, 0.775], [0, 0.755]], { seg: 28, crease: 0.9 })
  g.use(M.window, 0x8fa39a).lathe([[0.25, 0.8], [0, 0.801]], { seg: 20 })
  g.at(0.02, 0.8, -0.05, 0.6, () => {
    g.use(M.bronze, 0xd6ac72).lathe([[0.05, 0], [0.055, 0.02], [0.04, 0.035], [0.085, 0.1], [0.08, 0.17], [0.036, 0.23], [0.03, 0.28], [0.046, 0.31], [0.04, 0.312], [0.02, 0.27]], { seg: 18, crease: 0.9 })
    g.tube([[0.035, 0.29, 0], [0.1, 0.27, 0], [0.105, 0.18, 0], [0.078, 0.13, 0]], 0.008, { seg: 6 }).tube([[-0.07, 0.12, 0], [-0.13, 0.2, 0], [-0.15, 0.28, 0]], 0.011, { seg: 6, end: 0.007 })
  })
  const c = 0xe9dfc8
  g.use(M.cloth, c).surf(8, 6, (u, v) => { const t = v * 2 - 1; return [0.19 + 0.03 * cos(u * 9), 0.42 - 0.3 * abs(t) ** 1.2, (u - 0.5) * 0.24 + t * 0.004 + 0.02 * t] }).surf(8, 6, (u, v) => { const t = v * 2 - 1; return [0.19 + 0.03 * cos(u * 9) + 0.02, 0.42 - 0.3 * abs(t) ** 1.2, (u - 0.5) * 0.24] }, { flip: true })
})
/** Table of preparation: white cloth, chalice, paten, covered bread, small loaves. */
export const offering = (m, tint = 0xe8dcc2) => piece(m, 'fit-offering', near(42, 0, [1.12, 0.95, 0.64]), (g) => {
  const w = 1.1, d = 0.62, h = 0.94
  g.use(M.marble, 0xe6dccb).box(0, 0, 0, 0.42, 0.1, 0.42, { bevel: 0.02 }).lathe([[0.15, 0.1], [0.11, 0.16], [0.1, 0.7], [0.15, 0.78]], { seg: 16 })
  g.box(0, 0.78, 0, w, 0.09, d, { bevel: 0.015 })
  g.use(M.cloth, tint).box(0, 0.872, 0, w + 0.03, 0.012, d + 0.03, { bevel: 0.004 })
  const skirt = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l; for (const [a, b, c] of [[0.3, 0.33, 0x8c2f2b], [0.33, 0.36, tint], [0.36, 0.875, tint]]) g.use(M.cloth, c).surf(round(l * 13), 1, (u, v) => { const y = lerp(a, b, v), o = 0.012 * (1 - (y - 0.3) / 0.6) * (1 + sin(u * l * 27)); return [lerp(x0, x1, u) - nx * o, y, lerp(z0, z1, u) - nz * o] }) }
  const W = w / 2 + 0.017, D = d / 2 + 0.017
  skirt(-W, D, W, D); skirt(W, D, W, -D); skirt(W, -D, -W, -D); skirt(-W, -D, -W, D)
  g.at(-0.22, h - 0.054, 0.02, 0, () => { g.use(M.gilt, 0xf0d6a0).lathe([[0.075, 0], [0.07, 0.012], [0.02, 0.035], [0.022, 0.06], [0.034, 0.075], [0.02, 0.09], [0.06, 0.12], [0.078, 0.18], [0.074, 0.18], [0.055, 0.125], [0, 0.11]], { seg: 20, crease: 0.8 }); g.use(M.porphyry, 0x7a2030).lathe([[0.066, 0.155], [0, 0.156]], { seg: 16 }) })
  g.at(0.14, h - 0.054, 0.02, 0, () => { g.use(M.silver).lathe([[0.1, 0.002], [0.17, 0.014], [0.18, 0.022], [0.165, 0.02], [0.1, 0.01], [0, 0.009]], { seg: 28 }); g.use(M.plaster, 0xd1a468).lathe([[0.06, 0.012], [0.068, 0.03], [0.055, 0.05], [0, 0.055]], { seg: 14 }) })
  g.use(M.plaster, 0xc9965a)
  for (const [x, z, r] of [[0.4, -0.12, 0.075], [0.42, 0.08, 0.07], [0.36, -0.02, 0.072]]) g.lathe([[r * 0.8, 0], [r, r * 0.4], [r * 0.8, r * 0.75], [0, r * 0.85]], { x, y: h - 0.05 + (z === -0.02 ? 0.05 : 0), z, seg: 12 })
})
/** Low cupboard with sloping shelves on which the codices lie flat; one leaf stands open. */
export const bookcase = (m) => piece(m, 'fit-bookcase', near(42, 0, [1.2, 1.7, 0.46]), (g) => {
  const w = 1.15, h = 1.65, d = 0.42, r = random(12)
  g.use(M.planks, 0x7b573c)
  g.box(0, 0.12, -d / 2 + 0.015, w, h - 0.12, 0.03, { bevel: 0 })
  for (const s of [-1, 1]) g.box(s * (w / 2 - 0.02), 0, 0, 0.045, h, d, { bevel: 0.006 })
  for (const y of [0.1, 0.62, 1.12]) g.box(0, y, 0, w - 0.06, 0.03, d - 0.03, { bevel: 0.004 })
  g.box(0, h - 0.02, 0.0, w + 0.1, 0.05, d + 0.08, { bevel: 0.012 })
  g.quad([-w / 2 - 0.02, h + 0.03, d / 2], [w / 2 + 0.02, h + 0.03, d / 2], [w / 2 - 0.12, h + 0.3, 0], [-w / 2 + 0.12, h + 0.3, 0]).quad([w / 2 + 0.02, h + 0.03, -d / 2], [-w / 2 - 0.02, h + 0.03, -d / 2], [-w / 2 + 0.12, h + 0.3, 0], [w / 2 - 0.12, h + 0.3, 0])
  g.tri([-w / 2 - 0.02, h + 0.03, -d / 2], [-w / 2 - 0.02, h + 0.03, d / 2], [-w / 2 + 0.12, h + 0.3, 0]).tri([w / 2 + 0.02, h + 0.03, d / 2], [w / 2 + 0.02, h + 0.03, -d / 2], [w / 2 - 0.12, h + 0.3, 0])
  const B = [0x7d2b26, 0x5a3a28, 0x3f4a52, 0x8a6a3c, 0x6b2f45, 0x4b3a2a]
  for (const y of [0.13, 0.65, 1.15]) for (const x of [-0.3, 0.02, 0.33]) { let q = y; const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const t = 0.06 + 0.05 * r(); if (r() < 0.86) book(g, x + (r() - 0.5) * 0.03, q, 0.02 + (r() - 0.5) * 0.05, 0.25 + 0.03 * r(), t, 0.3, B[Math.floor(r() * 6)]); q += t } }
  for (const [s, a] of [[-1, 1.9], [1, 2.4]]) g.at(s * (w / 2 - 0.01), 0.13, d / 2, s * a * -1 + (s > 0 ? 0 : 0), () => { g.use(M.planks, 0x82603f).box(-s * 0.27, 0, 0, 0.54, h - 0.16, 0.03, { bevel: 0.005 }); for (const y of [0.08, 0.78]) for (const f of [-1, 1]) g.box(-s * 0.27, y, f * 0.012, 0.4, 0.6, 0.02, { bevel: 0.008 }) })
})
/** House-shaped reliquary on a small draped table. */
export const reliquary = (m, tint = 0x4c2f5a) => piece(m, 'fit-reliquary-' + hex(tint), near(42, 0, [0.86, 1.2, 0.54]), (g) => {
  g.use(M.planks, 0x6f5038)
  for (const x of [-0.32, 0.32]) for (const z of [-0.16, 0.16]) g.box(x, 0, z, 0.05, 0.84, 0.05, { bevel: 0.006 })
  g.use(M.cloth, tint).box(0, 0.82, 0, 0.84, 0.03, 0.5, { bevel: 0.006 })
  for (const f of [0, PI]) g.at(0, 0, 0, f, () => { for (const [a, b, c] of [[0.24, 0.28, 0xd9b566], [0.28, 0.83, tint]]) g.use(M.cloth, c).surf(24, 1, (u, v) => { const y = lerp(a, b, v); return [(u - 0.5) * 0.84, y, 0.25 + 0.014 * (0.85 - y) * 1.6 * (1 + sin(u * 38))] }) })
  for (const s of [-1, 1]) g.use(M.cloth, tint).at(s * 0.42, 0, 0, s * PI / 2, () => g.surf(14, 1, (u, v) => { const y = lerp(0.24, 0.83, v); return [(u - 0.5) * 0.5, y, 0.012 * (0.85 - y) * 1.6 * (1 + sin(u * 24))] }))
  g.at(0, 0.85, 0, 0, () => {
    g.use(M.gilt, 0xf0d29a).box(0, 0, 0, 0.44, 0.04, 0.26, { bevel: 0.008 }).box(0, 0.04, 0, 0.4, 0.19, 0.22, { bevel: 0.006 }).box(0, 0.23, 0, 0.43, 0.02, 0.25, { bevel: 0.006 })
    g.quad([-0.21, 0.25, 0.12], [0.21, 0.25, 0.12], [0.21, 0.36, 0], [-0.21, 0.36, 0]).quad([0.21, 0.25, -0.12], [-0.21, 0.25, -0.12], [-0.21, 0.36, 0], [0.21, 0.36, 0]).tri([0.21, 0.25, 0.12], [0.21, 0.25, -0.12], [0.21, 0.36, 0]).tri([-0.21, 0.25, -0.12], [-0.21, 0.25, 0.12], [-0.21, 0.36, 0])
    for (const s of [-1, 0, 1]) { g.use(M.gilt, 0xe4bf7e).at(s * 0.125, 0.06, 0.111, 0, () => g.arch(0, 0.09, 0, 0.038, 0.009, 0.01, { seg: 10 }).box(-0.042, 0, 0, 0.009, 0.09, 0.01, { bevel: 0 }).box(0.042, 0, 0, 0.009, 0.09, 0.01, { bevel: 0 })); g.use(M.window, s ? 0x5f86b8 : 0xb85a4a).quad([s * 0.125 - 0.034, 0.062, 0.1115], [s * 0.125 + 0.034, 0.062, 0.1115], [s * 0.125 + 0.034, 0.165, 0.1115], [s * 0.125 - 0.034, 0.165, 0.1115]) }
    g.at(0, 0.36, 0, 0, () => P.cross(g, 0.14))
  })
})
/** Oil and water jars by a wall, with a dipper and a rag. */
export const jars = (m) => piece(m, 'fit-jars', { ...near(42, 0, [1.2, 0.8, 0.6, 0.05]), interior: false }, (g) => {
  g.use(M.terracotta, 0xd2a07c).lathe([[0.14, 0], [0.2, 0.08], [0.29, 0.34], [0.28, 0.55], [0.17, 0.72], [0.18, 0.78], [0.21, 0.8], [0.2, 0.82], [0.16, 0.8], [0.15, 0.72]], { seg: 22, crease: 0.9 })
  g.use(M.planks, 0xa9875f).lathe([[0.2, 0.822], [0.2, 0.84], [0, 0.842]], { seg: 18 }).box(0, 0.84, 0, 0.05, 0.03, 0.2, { bevel: 0.006 })
  g.at(0.5, 0, 0.06, 0.4, () => g.use(M.terracotta, 0xc98f6c).lathe([[0.1, 0], [0.16, 0.1], [0.19, 0.26], [0.14, 0.42], [0.07, 0.48], [0.08, 0.54], [0.06, 0.54], [0.05, 0.47]], { seg: 18, crease: 0.9 }).tube([[0.06, 0.5, 0], [0.15, 0.48, 0], [0.17, 0.36, 0]], 0.014, { seg: 6 }))
  g.at(-0.44, 0, 0.1, 1, () => amphora(g, 0, 0.52, 0xd0a184))
  g.at(0.28, 0, 0.36, 0, () => g.use(M.terracotta, 0xb87e58).lathe([[0.05, 0], [0.1, 0.05], [0.115, 0.1], [0.1, 0.1], [0.05, 0.03], [0, 0.025]], { seg: 14 }))
})
/** Broom, bucket and basket left behind a door. Things lean on a wall at z = 0. */
export const cleaning = (m) => piece(m, 'fit-cleaning', { ...near(), interior: false }, (g) => {
  g.use(M.planks, 0xb09470).tube([[0.02, 0.32, 0.2], [0, 1.5, 0.03]], 0.014, { seg: 6 })
  g.use(M.reed, 0xb99a63)
  for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 0.02 + 0.09 * ((i % 5) / 4); g.tube([[0.02 + 0.012 * sin(a), 0.36, 0.19], [0.03 + q * sin(a), 0.005, 0.24 + q * 0.6 * cos(a)]], 0.008, { seg: 3, caps: false }) }
  g.use(M.reed, 0x8f7142).lathe([[0.034, 0.27], [0.036, 0.33]], { x: 0.022, z: 0.2, seg: 8 })
  g.at(0.4, 0, 0.22, 0, () => {
    g.use(M.planks, 0xa58a68).lathe([[0.13, 0], [0.165, 0.28], [0.15, 0.28], [0.12, 0.03], [0, 0.03]], { seg: 16, crease: 0.6 })
    g.use(M.iron, 0x8d8378).lathe([[0.138, 0], [0.142, 0.03]], { y: 0.03, seg: 16 }).lathe([[0.16, 0], [0.165, 0.03]], { y: 0.22, seg: 16 }).tube([[-0.16, 0.27, 0], [-0.15, 0.36, 0.05], [0, 0.43, 0.09], [0.15, 0.36, 0.05], [0.16, 0.27, 0]], 0.006, { seg: 5 })
    g.use(M.window, 0x7f918b).lathe([[0.15, 0.2], [0, 0.201]], { seg: 14 })
  })
  g.at(-0.38, 0, 0.26, 0, () => basket(g, 1, 0.2, 0.24, 0xc9b184))
})
/** Marble bench against a wall, seat hollowed by use. Origin at the wall. */
export const wallBench = (m, l = 2.4) => piece(m, 'fit-wallbench-' + l, { ...near(70, 200, [l, 0.46, 0.44, 0.23]), interior: false }, (g) => {
  g.use(M.marble, 0xe3d8c5)
  const n = max(2, round(l / 1.2)), w = l / n
  for (let i = 0; i < n; i++) {
    const c = -l / 2 + (i + 0.5) * w
    g.use(M.marble, L.shadeOf(0xe3d8c5, 0.93 + 0.1 * g.rand()))
    if (g.level) { g.box(c, 0, 0.22, w, 0.46, 0.44, { bevel: 0 }); continue }
    g.surf(8, 5, (u, v) => { const x = c + (u - 0.5) * (w - 0.008), z = 0.46 - v * 0.46; return [x, 0.46 - 0.014 * sin(PI * u) * sin(PI * min(1, v * 1.2)), z] })
    g.surf(1, 3, (u, v) => [c + (u - 0.5) * (w - 0.008), lerp(0.36, 0.46, v), 0.46 + 0.012 * sin(PI * v)])
    g.box(c, 0.32, 0.21, w - 0.02, 0.05, 0.44, { bevel: 0.012, skip: 'back' })
  }
  if (!g.level) for (let i = 0; i <= n; i++) { const x = lerp(-l / 2 + 0.12, l / 2 - 0.12, i / n); g.use(M.marble, 0xd9cdb8).box(x, 0, 0.2, 0.2, 0.33, 0.34, { bevel: 0.015 }).box(x, 0, 0.22, 0.24, 0.07, 0.4, { bevel: 0.012 }) }
})
/** Stone channel spout through a wall under the eaves: sticks out towards +Z, water runs off at the tip. */
export const spout = (m) => piece(m, 'fit-spout', { far: 90, plain: 0, coarse: false, solid: false }, (g) => {
  g.use(M.marble, 0xd6cab5)
  g.sweep([[-0.12, 0], [0.12, 0], [0.14, 0.05], [0.13, 0.17], [0.07, 0.17], [0.05, 0.08], [-0.05, 0.08], [-0.07, 0.17], [-0.13, 0.17], [-0.14, 0.05], [-0.12, 0]], [[0, -0.1], [0, 0.62]], {})
})
/** Marble grating over a drain in a court. */
export const drain = (m) => piece(m, 'fit-drain', { ...near(), interior: false, shadow: false }, (g) => {
  const s = 0.34, holes = []
  for (const x of [-0.17, 0, 0.17]) for (const z of [-0.17, 0, 0.17]) holes.push(Array.from({ length: 8 }, (_, i) => [x + 0.052 * cos((i / 8) * TAU), z + 0.052 * sin((i / 8) * TAU)]))
  g.use(M.marble, 0xd8ccb8).shape([[-s, -s], [s, -s], [s, s], [-s, s]], holes, (a, b) => [a, 0.012, -b])
  g.use(M.dirt, 0x2c261f).quad([-s, 0.004, s], [s, 0.004, s], [s, 0.004, -s], [-s, 0.004, -s])
})
/** Iron bracket lamp on a wall at z = 0. */
export const wallLamp = (m) => piece(m, 'fit-walllamp', near(), (g) => {
  g.use(M.iron, 0x7d7368).box(0, -0.06, 0.008, 0.05, 0.16, 0.016, { bevel: 0.004 }).tube([[0, 0.03, 0.01], [0, 0.05, 0.12], [0, 0.03, 0.26], [0, 0, 0.28]], 0.008, { seg: 6 }).tube([[0, -0.03, 0.01], [0, 0, 0.09], [0, 0.044, 0.13]], 0.006, { seg: 5 })
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; g.tube([[0, 0, 0.28], [0.05 * sin(a), -0.17, 0.28 + 0.05 * cos(a)]], 0.002, { seg: 3, caps: false }) }
  g.use(M.bronze, 0xd8b27c).lathe([[0.052, -0.17], [0.056, -0.165], [0.05, -0.16]], { z: 0.28, seg: 12 })
  g.use(M.marble, 0xffe9c0).lathe([[0.004, -0.27], [0.024, -0.245], [0.034, -0.2], [0.05, -0.155]], { z: 0.28, seg: 12 })
  g.use(M.flame, 0xffb45a).lathe([[0, 0], [0.01, 0.022], [0.007, 0.045], [0, 0.07]], { y: -0.18, z: 0.28, seg: 6 })
})
/** Altar gospel book: gilt boards with stones. Lies flat. */
export const gospel = (m) => piece(m, 'fit-gospel', near(), (g) => {
  book(g, 0, 0, 0, 0.3, 0.09, 0.38, 0xf0d29a, true)
  g.use(M.gilt, 0xf6e0b0).box(0, 0.09, 0, 0.05, 0.008, 0.3, { bevel: 0.002 }).box(0, 0.09, -0.03, 0.22, 0.008, 0.05, { bevel: 0.002 })
  for (const [x, z, k] of [[-0.11, -0.15, 0], [0.11, -0.15, 1], [-0.11, 0.15, 1], [0.11, 0.15, 0], [0, -0.03, 2]]) g.use([M.verde, M.porphyry, M.window][k], 0xffffff).ball(x, 0.098, z, 0.014, { seg: 8, sy: 0.6 })
})
/** Fluted fan-shaped lamp glass row on a beam: beam lamps of a chancel, w wide, hanging 0.5 m below y = 0. */
export const lampRow = (m, w = 3, n = 5) => piece(m, `fit-lamprow-${w.toFixed(1)}-${n}`, near(50), (g) => {
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? lerp(-w / 2, w / 2, i / (n - 1)) : 0
    g.use(M.bronze, 0xc9a26a)
    for (let k = 0; k < 3; k++) { const a = (k * TAU) / 3; g.tube([[x, -0.02, 0], [x + 0.05 * sin(a), -0.38, 0.05 * cos(a)]], 0.002, { seg: 3, caps: false }) }
    g.lathe([[0.052, -0.385], [0.057, -0.378], [0.05, -0.37]], { x, seg: 12 }).tube([[x, 0.02, 0], [x, -0.03, 0]], 0.006, { seg: 5 })
    g.use(M.marble, 0xffe9c0).lathe([[0.004, -0.5], [0.024, -0.47], [0.034, -0.42], [0.052, -0.365]], { x, seg: 12 })
    g.use(M.flame, 0xffb45a).lathe([[0, 0], [0.01, 0.022], [0.007, 0.045], [0, 0.07]], { x, y: -0.4, seg: 6 })
  }
})
/**
 * Everything that stands about in and before a chancel in use. The screen stands at z (its door on x = 0, open towards +Z), the raised floor is h high.
 * w: inner width, az: altar, aw: its width, door: width of the opening, top: height of the curtain rod over the raised floor,
 * vault: height of the ceiling above the altar for the votive crown (0: none), lect: distance of the reading desks from the axis.
 */
export function chancel(m, g, { z, h = 0.18, w = 8, az, aw = 1.5, ad = 0.95, door = 1.4, top = 2.72, cloth = 0x7a2436, veil = 0x5e2140, vault = 0, votY = 2.9, lect = 2.4, icons = 1.15, sides = true, carpets = true, candles = true, open = 1 } = {}) {
  const put = (n, ...a) => L.put(m, g, n, ...a), side = min(w / 2 - 0.55, aw / 2 + 2.6)
  curtain(m, g, door - 0.06, h + top, { tint: veil, open, y0: h + 0.04, z })
  put(gospel(m), -aw * 0.22, h + 1.06, az + ad * 0.16, 0.25)
  if (vault) put(votive(m, vault - h - votY), 0, h + votY, az)
  for (const s of [-1, 1]) {
    put(processional(m, s > 0), s * (aw / 2 + 0.75), h, az + ad / 2 + 0.35)
    const ix = door / 2 + icons
    put(icon(m, s > 0 ? 'christ' : 'mother'), s * ix, 0, z + 0.85)
    put(tapers(m), s * (ix + 0.68), 0, z + 1.2)
    if (candles) put(greatCandle(m), s * (ix + 1.15), 0, z + 0.6)
    if (lect) put(lectern(m, cloth), s * lect, 0, z + 4.2, s * 0.35)
  }
  if (sides) { put(offering(m), -side, h, az + 0.3, PI / 2); put(ewer(m), -side, h, az + 1.35); put(chest(m), side, h, az + 0.9, -PI / 2); put(reliquary(m), side, h, az - 0.6, -PI / 2) }
  if (carpets) { const l = z - az - ad / 2 - 0.7; if (l > 0.9) put(carpet(m, 1.3, min(2.6, l)), 0, h + 0.008, z - 0.3 - min(2.6, l) / 2); put(carpet(m, 1.5, 3.2, 0x2f4660, 0x7c2a2c), 0, 0.008, z + 2.5) }
}

/** Gilded throne with turned legs, an arched back, a bolster and a footstool, as in pictures of enthroned rulers. Faces +Z. */
export const throne = (m, tint = 0x6b2147) => piece(m, 'fit-throne-' + hex(tint), near(60, 0, [1.3, 1.5, 0.9]), (g) => {
  const gold = [M.gilt, 0xe8c891], w = 0.62, d = 0.36
  g.use(...gold)
  const leg = [[0.05, 0], [0.065, 0.03], [0.045, 0.08], [0.07, 0.14], [0.045, 0.2], [0.05, 0.3], [0.07, 0.34], [0.05, 0.38], [0.055, 0.46]]
  for (const x of [-w, w]) g.lathe(leg, { x, z: d, seg: 14 }).lathe([...leg, [0.045, 0.6], [0.06, 0.8], [0.04, 0.86], [0.04, 1.3], [0.065, 1.36], [0.04, 1.42], [0.075, 1.5], [0.05, 1.57], [0, 1.6]], { x, z: -d, seg: 14 }).lathe([[0.03, 0.46], [0.045, 0.52], [0.028, 0.6], [0.04, 0.74], [0.055, 0.8], [0, 0.84]], { x, z: d, seg: 12 }).tube([[x, 0.8, d], [x, 0.82, 0], [x, 0.86, -d]], 0.026, { seg: 8 })
  g.box(0, 0.4, 0, 2 * w + 0.04, 0.09, 2 * d + 0.06, { bevel: 0.015 })
  for (let i = -3; i <= 3; i++) g.use(i % 2 ? M.verde : M.porphyry).ball(i * 0.16, 0.445, d + 0.03, 0.024, { seg: 8 })
  g.use(M.cloth, tint).surf(10, 8, (u, v) => { const t = v * PI; return [(u - 0.5) * 2 * (w - 0.05), 0.72 + 0.62 * v + (0.16 * sin(u * PI)) * v, -d + 0.03 + 0.03 * sin(t)] })
  g.use(...gold).tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [(u - 0.5) * 2 * w, 1.36 + 0.2 * sin(u * PI), -d] }), 0.032, { seg: 8 }).tube([[-w, 0.68, -d], [w, 0.68, -d]], 0.022, { seg: 7 })
  g.surf(10, 3, (u, v) => [(u - 0.5) * 2 * (w - 0.03), 0.66 + v * (0.7 + 0.19 * sin(u * PI)), -d - 0.02], { flip: true })
  // Bolster and seat cloth that hangs over the front.
  g.use(M.cloth, 0x9c3a34).surf(20, 10, (u, v) => { const a = v * TAU, q = 0.11 * Math.pow(Math.max(0, 1 - Math.pow(abs(2 * u - 1), 6)), 0.5); return [(u - 0.5) * 1.36, 0.6 + q * cos(a), 0.02 - 1.3 * q * sin(a)] })
  g.use(M.cloth, tint).surf(14, 6, (u, v) => { const x = (u - 0.5) * 1.1, e = v * 0.9; return e < 0.55 ? [x, 0.502, d + 0.05 - (0.55 - e)] : [x, 0.502 - (e - 0.55), d + 0.052 + 0.012 * sin(u * 26) * (e - 0.55) * 3] })
  g.use(...gold).box(0, 0.16, d + 0.056, 1.1, 0.03, 0.01, { bevel: 0 })
  // Footstool.
  g.box(0, 0, d + 0.42, 0.8, 0.14, 0.4, { bevel: 0.02 }); g.use(M.cloth, 0x9c3a34).box(0, 0.14, d + 0.42, 0.74, 0.05, 0.34, { bevel: 0.022 })
})
/** Low round table with a jug, cups and a dish of fruit. */
export const sideTable = (m) => piece(m, 'fit-sidetable', near(42, 0, [0.9, 0.6, 0.9]), (g) => {
  g.use(M.marble, 0xe6dccb).lathe([[0.42, 0.5], [0.45, 0.52], [0.45, 0.545], [0.43, 0.56], [0, 0.56]], { seg: 30 })
  g.use(M.bronze, 0xc9a26a)
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.tube([[0.3 * sin(a), 0.5, 0.3 * cos(a)], [0.36 * sin(a), 0.36, 0.36 * cos(a)], [0.2 * sin(a), 0.2, 0.2 * cos(a)], [0.34 * sin(a), 0.02, 0.34 * cos(a)], [0.42 * sin(a), 0.02, 0.42 * cos(a)]], 0.02, { seg: 7 }) }
  g.use(M.silver, 0xe6e0d4).lathe([[0.05, 0.56], [0.055, 0.57], [0.03, 0.59], [0.09, 0.68], [0.075, 0.75], [0.03, 0.8], [0.042, 0.86], [0.03, 0.86], [0, 0.8]], { x: -0.12, z: -0.1, seg: 16 }).tube([[-0.09, 0.85, -0.1], [-0.01, 0.84, -0.1], [0.0, 0.74, -0.1], [-0.04, 0.7, -0.1]], 0.009, { seg: 6 })
  for (const [x, z] of [[0.14, -0.2], [0.24, 0.05]]) g.lathe([[0.03, 0.56], [0.012, 0.575], [0.012, 0.6], [0.045, 0.64], [0.05, 0.69], [0.044, 0.69], [0.035, 0.63], [0, 0.62]], { x, z, seg: 14 })
  g.use(M.terracotta, 0xd39a72).lathe([[0.06, 0.56], [0.15, 0.6], [0.16, 0.62], [0.14, 0.61], [0, 0.58]], { x: 0.0, z: 0.18, seg: 20 })
  for (let i = 0; i < 9; i++) g.use(M.cloth, [0x8f2f28, 0xb9822f, 0x6f7f35][i % 3]).ball(0.075 * sin(i * 2.4) * (i ? 1 : 0), 0.625 + (i ? 0 : 0.03), 0.18 + 0.075 * cos(i * 2.4) * (i ? 1 : 0), 0.033, { seg: 9 })
})
/** Silk hanging with rows of gold discs, w wide and h high, on a rod; hangs from y = h, in front of a wall. */
export const silk = (m, w, h, tint = 0x5e2140) => piece(m, `fit-silk-${w.toFixed(1)}-${h.toFixed(1)}-${hex(tint)}`, { ...near(90, 0), shadow: false }, (g) => {
  const n = max(2, round(w / 0.55)), z = (u, v) => 0.05 + 0.022 * sin(u * n * TAU) * (0.45 + 0.55 * (1 - v)) + 0.008 * sin(u * n * 15 + v * 4)
  g.use(M.cloth, tint).surf(n * 8, 10, (u, v) => [(u - 0.5) * w, 0.04 + v * (h - 0.04), z(u, v)])
  g.use(M.gilt, 0xe8c891).tube([[-w / 2 - 0.1, h + 0.02, 0.05], [w / 2 + 0.1, h + 0.02, 0.05]], 0.02, { seg: 8 })
  const strip = (y0, y1) => g.use(M.cloth, 0xd9b566).surf(n * 8, 1, (u, v) => { const y = y0 + v * (y1 - y0), t = (y - 0.04) / (h - 0.04); return [(u - 0.5) * w, y, z(u, t) + 0.004] })
  strip(0.08, 0.2); strip(h - 0.22, h - 0.12)
  const c = round(w / 0.62), k = round((h - 0.6) / 0.62)
  for (let i = 0; i < c; i++) for (let j = 0; j < k; j++) {
    const X = (((i + 0.5) / c) - 0.5) * w, Y = 0.3 + (j + 0.5) * ((h - 0.6) / k), ring = (r0, r1) => g.use(M.cloth, 0xd9b566).surf(16, 1, (u, v) => { const a = u * TAU, r = r1 + (r0 - r1) * v, x = X + r * cos(a), y = Y + r * sin(a); return [x, y, z(x / w + 0.5, (y - 0.04) / (h - 0.04)) + 0.004] })
    ring(0.17, 0.21); ring(0.0, 0.05); for (let q = 0; q < 4; q++) { const a = (q * PI) / 2 + PI / 4, x = X + 0.105 * cos(a), y = Y + 0.105 * sin(a); g.surf(8, 1, (u, v) => { const b = u * TAU, r = 0.036 * (1 - v), xx = x + r * cos(b), yy = y + r * sin(b); return [xx, yy, z(xx / w + 0.5, (yy - 0.04) / (h - 0.04)) + 0.004] }) }
  }
})
