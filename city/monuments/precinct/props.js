// Furniture of the patriarchal palace and the hospital of Sampson: book cupboards, desks, beds, jar shelves, braziers.
// Forms follow Byzantine pictures and typika (the Pantokrator typikon of 1136 lists beds, blankets, braziers and lamps for a ward).
// Everything stands on y = 0; things for a wall have it at z = 0 and stick out towards +Z.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, lerp, max, min, random, round, sin } from '../../kit/geom.js'
import { prof } from '../../kit/parts.js'
import { mixHex, shade } from '../palace/lib.js'

const WOOD = [M.timber, 0xf4d2a6], DARK = [M.timber, 0xd2aa80]
export const LEATHER = [0xa8433a, 0x8a5a3c, 0x4c7a60, 0xb9804c, 0x56648c, 0xc7a066, 0x7c3c4c]

/** A closed codex lying flat: wooden boards in leather, clasps, edges of parchment. w × d, thickness t. */
export function codex(g, w, d, t, tint, lod = 0) {
  if (lod) return void g.use(M.cloth, tint).box(0, 0, 0, w, t, d, { skip: 'bottom' })
  g.use(M.cloth, shade(tint, 0.95)).box(0, 0, 0, w, t * 0.14, d).box(0, t * 0.86, 0, w, t * 0.14, d)
  g.box(-w / 2 + 0.012, t * 0.1, 0, 0.024, t * 0.8, d, { skip: 'top bottom' })
  for (const s of [-1, 0, 1]) g.box(-w / 2 + 0.004, t * 0.02, s * d * 0.3, 0.03, t * 0.96, 0.014)
  g.use(M.plaster, 0xe6d6b4).box(0.004, t * 0.14, 0, w - 0.03, t * 0.72, d - 0.02, { skip: 'top bottom' })
  g.use(M.bronze, 0xf2dcae)
  for (const s of [-1, 1]) g.box(w / 2 - 0.01, t * 0.1, s * d * 0.28, 0.026, t * 0.84, 0.016)
}
/** Rolled document. */
const roll = (g, r, len, lod = 0) => { g.use(M.plaster, 0xeadcb8).cyl(0, 0, 0, r, len, { seg: lod ? 6 : 10 }); if (!lod) g.use(M.cloth, 0x8a2a30).lathe([[r + 0.002, len * 0.45], [r + 0.002, len * 0.52]], { seg: 10 }) }

/** Book cupboard (armarion): doors folded open, books lying flat on four shelves. */
export function armarium(g, lod = 0, { w = 1.7, h = 1.78, d = 0.46, seed = 3, doors = true } = {}) {
  const r = random(seed), t = 0.045, b = lod ? 0 : 0.008
  g.use(...WOOD)
  for (const s of [-1, 1]) g.box((s * (w - t)) / 2, 0, d / 2 + 0.02, t, h, d, { bevel: b })
  g.box(0, h - t, d / 2 + 0.02, w + 0.02, t, d + 0.02, { bevel: b }).box(0, 0.06, d / 2 + 0.02, w - 2 * t, t, d - 0.02)
  g.use(M.planks, 0xb89570).quad([-w / 2, 0.06, 0.03], [w / 2, 0.06, 0.03], [w / 2, h, 0.03], [-w / 2, h, 0.03])
  // Pediment with a small cross
  g.use(...WOOD).at(0, h, d / 2 + 0.02, () => g.prismY([[-w / 2 - 0.04, 0], [w / 2 + 0.04, 0], [0, 0.24]], d))
  if (!lod) g.use(M.gilt, 0xf4dcaa).box(0, h + 0.05, d + 0.025, 0.018, 0.13, 0.012).box(0, h + 0.11, d + 0.025, 0.08, 0.018, 0.012)
  const n = 4, gap = (h - 0.12) / n
  for (let k = 0; k < n; k++) {
    const y = 0.06 + t + k * gap
    if (k) g.use(...WOOD).box(0, y - t, d / 2 + 0.02, w - 2 * t, t, d - 0.04, { bevel: b })
    let x = -w / 2 + t + 0.05
    while (x < w / 2 - 0.3) {
      const kind = r()
      if (kind < 0.16) { // a pile of rolls
        for (let i = 0; i < (lod ? 2 : 6); i++) g.at(x + 0.05 + (i % 3) * 0.075 + (i > 2 ? 0.037 : 0), y + 0.036 + (i > 2 ? 0.062 : 0), 0.09, 0, () => roll(g, lod ? 0.05 : 0.034, 0.3, lod), { pitch: PI / 2 })
        x += 0.3
        continue
      }
      const bw = 0.2 + r() * 0.08, bd = 0.28 + r() * 0.08, stack = 1 + Math.floor(r() * 3.4)
      let yy = y
      for (let i = 0; i < stack; i++) {
        const th = 0.055 + r() * 0.05
        if (yy + th > y + gap - 0.09) break
        // Mostly with the back outwards, some with the clasps
        const back = r() < 0.7
        g.at(x + bw / 2 + (r() - 0.5) * 0.02, yy, 0.06 + bd / 2 + r() * 0.05, (back ? PI / 2 : 0) + (r() - 0.5) * 0.12, () => codex(g, back ? bd : bw, back ? bw : bd, th, LEATHER[Math.floor(r() * LEATHER.length)], lod))
        yy += th + 0.002
      }
      x += bw + 0.035 + r() * 0.05
    }
  }
  if (doors) for (const s of [-1, 1]) g.at((s * w) / 2, 0.06, d + 0.03, s * 1.95, () => {
    g.use(...WOOD).box((-s * w) / 4, 0, 0, w / 2 - 0.01, h - 0.1, 0.03, { bevel: b })
    if (lod) return
    g.use(M.timber, 0xe0b88c)
    for (const y of [0.1, 0.92]) for (const f of [-1, 1]) g.box((-s * w) / 4, y, f * 0.016, w / 2 - 0.2, 0.62, 0.012, { bevel: 0.005 })
  })
}
/** Reading desk on a turned column with an open book. */
export function lectern(g, lod = 0, { h = 1.18, tint = 0xf0cda0, cloth = 0 } = {}) {
  const seg = lod ? 7 : 18
  g.use(M.timber, tint)
  for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i * PI) / 2 + PI / 4, () => g.prismY([[0.03, 0.03], [0.3, 0], [0.34, 0.05], [0.05, 0.16]], 0.05))
  g.lathe([[0.05, 0.04], [0.05, 0.2], [0.075, 0.24], [0.04, 0.3], [0.034, h * 0.6], [0.06, h * 0.66], [0.036, h * 0.72], [0.04, h - 0.16], [0.09, h - 0.08]], { seg })
  g.at(0, h - 0.04, 0, 0, () => {
    g.box(0, -0.02, 0, 0.62, 0.035, 0.5, { bevel: lod ? 0 : 0.008 }).box(0, 0.015, 0.235, 0.62, 0.035, 0.03)
    if (cloth) g.use(M.cloth, cloth).box(0, 0.012, -0.01, 0.52, 0.01, 0.46)
    // Two halves of an open codex, the pages bulging towards the spine.
    g.use(M.cloth, 0x6a2a24).box(0, 0.02, 0, 0.5, 0.014, 0.36)
    for (const s of [-1, 1]) {
      g.use(M.plaster, 0xefe2c4).surf(lod ? 2 : 8, 1, (u, v) => { const x = s > 0 ? u : 1 - u; return [s * (0.004 + x * 0.232), 0.036 + 0.045 * Math.sqrt(max(0, x)) * (1 - 0.55 * x) * 1.6, (0.5 - v) * 0.33] })
      if (!lod) { g.use(M.plaster, 0x4c3a28); for (let i = 0; i < 11; i++) { const z = -0.12 + i * 0.022; g.quad([s * 0.125 - 0.08, 0.0775, z + 0.0035], [s * 0.125 + 0.08, 0.0775, z + 0.0035], [s * 0.125 + 0.08, 0.0775, z - 0.0035], [s * 0.125 - 0.08, 0.0775, z - 0.0035]) } }
    }
  }, { pitch: 0.42 })
}
/** Writing table with parchment, inkwells and a box of pens; the writer sits on the +Z side. */
export function desk(g, lod = 0) {
  const b = lod ? 0 : 0.01
  g.use(...WOOD).box(0, 0.7, 0, 1.3, 0.05, 0.66, { bevel: b })
  for (const s of [-1, 1]) { g.box(s * 0.56, 0, 0, 0.06, 0.7, 0.54, { bevel: b }); g.box(s * 0.56, 0, 0, 0.09, 0.06, 0.62, { bevel: b }) }
  g.box(0, 0.24, -0.18, 1.08, 0.08, 0.04, { bevel: b })
  if (lod) return
  g.use(M.plaster, 0xefe2c4)
  for (const [x, z, a] of [[-0.12, 0.08, 0.06], [-0.1, 0.06, -0.05], [0.36, -0.1, 0.35]]) g.at(x, 0.752, z, a, () => g.box(0, 0, 0, 0.27, 0.004, 0.35))
  g.use(M.plaster, 0x4c3a28)
  for (let i = 0; i < 9; i++) g.at(-0.1, 0.7575, 0.06, -0.05, () => g.quad([-0.1, 0, -0.12 + i * 0.024 + 0.0035], [0.1 - (i % 4) * 0.015, 0, -0.12 + i * 0.024 + 0.0035], [0.1 - (i % 4) * 0.015, 0, -0.12 + i * 0.024 - 0.0035], [-0.1, 0, -0.12 + i * 0.024 - 0.0035]))
  g.use(M.bronze, 0xf0d8a8).lathe([[0.03, 0], [0.036, 0.01], [0.034, 0.05], [0.02, 0.06], [0.02, 0.066]], { x: 0.16, y: 0.75, z: 0.16, seg: 12 }).lathe([[0.03, 0], [0.036, 0.01], [0.034, 0.05], [0.02, 0.06], [0.02, 0.066]], { x: 0.24, y: 0.75, z: 0.16, seg: 12 })
  g.use(M.timber, 0x7a5636).box(0.2, 0.75, 0.02, 0.26, 0.035, 0.06, { bevel: 0.004 })
  g.use(M.reed, 0xe0c890)
  for (let i = 0; i < 3; i++) g.at(0.12 + i * 0.03, 0.795, 0.03 + i * 0.012, 1.4 + i * 0.1, () => g.tube([[0, 0, 0], [0, 0, 0.2]], 0.004, { seg: 5 }))
  g.at(-0.46, 0.75, -0.1, 0.1, () => { codex(g, 0.24, 0.32, 0.08, 0x7c2f28); g.at(0.01, 0.082, 0, -0.2, () => codex(g, 0.2, 0.28, 0.06, 0x2f4a3c)) })
}
/** Low-backed writer's chair. */
export function chair(g, lod = 0) {
  const b = lod ? 0 : 0.01
  g.use(...DARK)
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * 0.23, 0, q * 0.21, 0.05, q < 0 ? 0.92 : 0.45, 0.05, { bevel: b })
  g.box(0, 0.42, 0, 0.52, 0.04, 0.48, { bevel: b })
  for (const y of [0.6, 0.78]) g.box(0, y, -0.21, 0.44, 0.09, 0.025, { bevel: b })
  g.use(M.cloth, 0x8a3a34).box(0, 0.46, 0.01, 0.46, 0.05, 0.42, { bevel: lod ? 0 : 0.02 })
}
export function chest(g, lod = 0) {
  const b = lod ? 0 : 0.012
  g.use(M.planks, 0xd6ae84).box(0, 0.05, 0, 1.1, 0.42, 0.5, { bevel: b }).box(0, 0.47, 0, 1.14, 0.09, 0.54, { bevel: b })
  g.use(M.iron, 0xb0a090)
  for (const x of [-0.42, 0, 0.42]) { g.box(x, 0.05, 0, 0.045, 0.43, 0.512); g.box(x, 0.47, 0, 0.045, 0.1, 0.552) }
  if (!lod) g.box(0, 0.36, 0.26, 0.13, 0.15, 0.014, { bevel: 0.004 })
  for (const s of [-1, 1]) g.use(...DARK).box(s * 0.45, 0, 0, 0.09, 0.05, 0.5)
}
/** Long wooden bench with a cloth. */
export function bench(g, lod = 0, len = 2.4, cloth = 0x7a3a3c) {
  const b = lod ? 0 : 0.01
  g.use(...WOOD).box(0, 0.4, 0, len, 0.05, 0.4, { bevel: b })
  for (const s of [-1, 1]) g.box(s * (len / 2 - 0.22), 0, 0, 0.06, 0.4, 0.34, { bevel: b })
  g.box(0, 0.2, 0, len - 0.4, 0.07, 0.035)
  if (cloth) {
    g.use(M.cloth, cloth).box(0, 0.45, 0, len - 0.16, 0.05, 0.41, { bevel: lod ? 0 : 0.02 })
    g.quad([-len / 2 + 0.08, 0.24, 0.212], [len / 2 - 0.08, 0.24, 0.212], [len / 2 - 0.08, 0.47, 0.208], [-len / 2 + 0.08, 0.47, 0.208])
  }
}
/** Bed: turned posts, boards, mattress of straw, blanket and pillow. Head at −Z. The blanket takes the tint of the instance. */
export function bed(g, lod = 0) {
  const b = lod ? 0 : 0.01, w = 0.92, l = 1.95
  g.use(...WOOD)
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    const h = q < 0 ? 0.98 : 0.62
    if (lod) g.box((s * w) / 2, 0, (q * l) / 2, 0.06, h, 0.06, { skip: 'bottom' })
    else g.lathe([[0.03, 0], [0.036, 0.04], [0.026, 0.1], [0.036, 0.26], [0.036, 0.42], [0.024, 0.48], [0.034, 0.54], [0.03, h - 0.1], [0.042, h - 0.05], [0.02, h]], { x: (s * w) / 2, z: (q * l) / 2, seg: 10 })
  }
  for (const s of [-1, 1]) g.box((s * w) / 2, 0.3, 0, 0.035, 0.12, l - 0.05, { bevel: b })
  g.box(0, 0.3, l / 2, w - 0.05, 0.22, 0.03, { bevel: b }).box(0, 0.3, -l / 2, w - 0.05, 0.56, 0.03, { bevel: b })
  g.use(M.cloth, 0xe6dcc6).box(0, 0.34, 0, w - 0.05, 0.16, l - 0.06, { bevel: lod ? 0 : 0.05 })
  g.use(M.cloth, 0xf2ead8)
  if (lod) g.box(0, 0.5, -l / 2 + 0.26, 0.62, 0.1, 0.34)
  else g.at(0, 0.49, -l / 2 + 0.27, 0.04, () => g.box(0, 0, 0, 0.64, 0.13, 0.36, { bevel: 0.055 }))
}
export function blanket(g, lod = 0, fold = 0) {
  // Woven blanket with a striped hem, falling over both sides of the bed; fold = turned back at the head.
  const w = 0.92, l = 1.95, z0 = -l / 2 + 0.56 + fold, z1 = l / 2 - 0.05, n = lod ? 4 : 18, m = lod ? 3 : 14
  const f = (u, v) => {
    const x = (u - 0.5) * 1.34, a = abs(x), e = w / 2 + 0.0, y = a < e ? 0.515 + 0.012 * sin(v * 21 + x * 5) + 0.02 * (1 - (a / e) ** 4) : 0.515 - (a - e) * 1.0, q = a < e ? x : Math.sign(x) * (e + 0.036 + 0.008 * sin(v * 26))
    return [q, y, lerp(z1, z0, v)]
  }
  g.use(M.cloth, 0xffffff).surf(n, m, f, { uv: (u, v) => [u * 1.34, v * 1.4] })
  if (lod) return
  for (const k of [0.04, 0.09, 0.9]) g.use(M.cloth, 0xcfc0a0).surf(n, 1, (u, v) => { const p = f(u, k + v * 0.022); return [p[0] * 1.004, p[1] + 0.003, p[2]] })
  g.use(M.cloth, 0xf2ead8).surf(n, 2, (u, v) => { const p = f(u, 0.985 + v * 0.06); return [p[0] * 1.006, p[1] + 0.012 * (1 - v), p[2]] })
}
/** Tripod brazier with glowing coals. */
export function brazier(g, lod = 0) {
  const seg = lod ? 9 : 24
  g.use(M.bronze, 0xe8d0a0)
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; g.tube([[0.3 * sin(a), 0, 0.3 * cos(a)], [0.25 * sin(a), 0.03, 0.25 * cos(a)], [0.17 * sin(a), 0.22, 0.17 * cos(a)], [0.27 * sin(a), 0.42, 0.27 * cos(a)]], 0.02, { seg: lod ? 4 : 7 }) }
  g.lathe([[0.06, 0.36], [0.2, 0.39], [0.31, 0.47], [0.35, 0.56], [0.37, 0.57], [0.37, 0.59], [0.33, 0.585], [0.29, 0.5], [0, 0.48]], { seg })
  const r = random(5)
  for (let i = 0; i < (lod ? 5 : 26); i++) {
    const a = i * 2.4, q = 0.27 * Math.sqrt((i + 0.4) / 26), hot = r()
    g.use(hot > 0.7 ? M.flame : M.wetstone, hot > 0.7 ? 0xc03a10 : 0x5a5450).at(q * sin(a), 0.5 + r() * 0.05 * (1 - q * 2), q * cos(a), r() * 3, () => g.box(0, 0, 0, 0.05 + r() * 0.03, 0.04, 0.04 + r() * 0.03, { bevel: lod ? 0 : 0.01 }))
  }
}
/** Shelves with drug jars, flasks and boxes, 1.6 m wide. */
export function jarShelf(g, lod = 0, { w = 1.6, seed = 8 } = {}) {
  const r = random(seed), h = 1.95, d = 0.32, b = lod ? 0 : 0.006
  g.use(...WOOD)
  for (const s of [-1, 1]) g.box((s * w) / 2, 0, d / 2, 0.04, h, d, { bevel: b })
  g.use(M.planks, 0xb89570).quad([-w / 2, 0.05, 0.012], [w / 2, 0.05, 0.012], [w / 2, h, 0.012], [-w / 2, h, 0.012])
  for (let k = 0; k < 5; k++) {
    const y = 0.08 + k * 0.44
    g.use(...WOOD).box(0, y - 0.035, d / 2, w - 0.04, 0.035, d, { bevel: b })
    if (k === 4) break
    let x = -w / 2 + 0.1
    while (x < w / 2 - 0.09) {
      const q = r(), z = d / 2 + (r() - 0.5) * 0.05, seg = lod ? 6 : 11
      if (q < 0.4) { // glazed or plain jar with a parchment cover
        const R = 0.05 + r() * 0.03, H = 0.15 + r() * 0.12, tint = [0xf4e6cc, 0xd09a78, 0xc9d2a4, 0xe2c48c][Math.floor(r() * 4)]
        g.use(M.terracotta, tint).lathe([[R * 0.75, 0], [R, H * 0.2], [R * 0.96, H * 0.72], [R * 0.72, H * 0.86], [R * 0.8, H]], { x, y, z, seg })
        g.use(M.cloth, 0xe9dcc0).lathe([[R * 0.84, H * 0.93], [R * 0.82, H + 0.006], [0, H + 0.014]], { x, y, z, seg })
        x += R * 2 + 0.03
      } else if (q < 0.65) { // glass flask
        const R = 0.045 + r() * 0.02
        g.use(M.marble, [0xb9d8c4, 0xa9c8d8, 0xd9d3a0][Math.floor(r() * 3)]).lathe([[0.01, 0], [R, 0.02], [R, 0.07], [0.016, 0.12], [0.014, 0.18], [0.024, 0.19]], { x, y, z, seg })
        x += R * 2 + 0.03
      } else if (q < 0.8) { // box
        const a = 0.12 + r() * 0.08
        g.use(M.planks, 0xc0956a).box(x + a / 2 - 0.04, y, z, a, 0.09 + r() * 0.06, 0.2, { bevel: b })
        x += a + 0.03
      } else if (q < 0.92) { // bronze mortar or bowl
        g.use(M.bronze, 0xf0d8a8).lathe([[0.04, 0], [0.05, 0.02], [0.055, 0.1], [0.075, 0.12], [0.065, 0.12], [0.045, 0.04], [0, 0.035]], { x, y, z, seg })
        x += 0.17
      } else x += 0.1
    }
  }
}
/** Table with jugs, bowls and rolled bandages. */
export function tray(g, lod = 0) {
  const b = lod ? 0 : 0.01, seg = lod ? 7 : 16
  g.use(...WOOD).box(0, 0.72, 0, 1.5, 0.05, 0.7, { bevel: b })
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * 0.68, 0, q * 0.28, 0.07, 0.72, 0.07, { bevel: b })
  g.box(0, 0.6, 0.28, 1.3, 0.09, 0.03).box(0, 0.6, -0.28, 1.3, 0.09, 0.03)
  g.use(M.cloth, 0xf0e8d6).box(-0.28, 0.77, 0, 0.72, 0.006, 0.7)
  g.use(M.terracotta, 0xe6b48c).lathe([[0.07, 0], [0.12, 0.08], [0.11, 0.18], [0.05, 0.25], [0.06, 0.3]], { x: 0.5, y: 0.77, z: -0.08, seg })
  g.use(M.silver, 0xf0e8da).lathe([[0.05, 0], [0.06, 0.01], [0.17, 0.06], [0.18, 0.075], [0.16, 0.07], [0, 0.02]], { x: -0.4, y: 0.776, z: 0.06, seg })
  g.use(M.cloth, 0xf7f2e4)
  for (let i = 0; i < (lod ? 2 : 5); i++) g.at(0.02 + (i % 3) * 0.075, 0.776 + (i > 2 ? 0.05 : 0) + 0.028, -0.2, 0, () => g.cyl(0, 0, 0, 0.028, 0.11, { seg: 9 }), { pitch: PI / 2 })
  if (lod) return
  g.use(M.bronze, 0xf0d8a8).tube([[0.1, 0.785, 0.12], [0.22, 0.79, 0.2]], 0.004, { seg: 5 }).tube([[0.14, 0.785, 0.1], [0.28, 0.79, 0.16]], 0.004, { seg: 5 })
  g.use(M.terracotta, 0xf2e2c4).lathe([[0.03, 0], [0.07, 0.04], [0.075, 0.06], [0.065, 0.055], [0, 0.02]], { x: 0.3, y: 0.77, z: 0.16, seg: 14 })
}
/** Wall lamp: a glass bowl in a bronze bracket. */
export function wallLamp(g, lod = 0) {
  const seg = lod ? 6 : 12
  g.use(M.bronze, 0xe8cf9e).box(0, -0.1, 0.012, 0.09, 0.24, 0.02, { bevel: lod ? 0 : 0.006 }).tube([[0, 0, 0.02], [0, 0.03, 0.12], [0, 0.0, 0.24]], 0.01, { seg: 5 })
  g.lathe([[0.062, 0], [0.074, 0.012], [0.062, 0.02], [0.056, 0.008], [0.062, 0]], { z: 0.3, seg })
  g.use(M.marble, 0xffe9c0).lathe([[0.005, -0.12], [0.032, -0.09], [0.045, -0.02], [0.06, 0.05]], { z: 0.3, seg })
  g.use(M.flame, 0xffb45a).lathe([[0, 0.0], [0.013, 0.03], [0.009, 0.06], [0, 0.1]], { z: 0.3, seg: lod ? 4 : 8 })
}

const big = { shadow: 1, interior: true, solid: 'box' }, small = { shadow: 1, interior: true }
const PIECES = {
  armarium0: [13, 70, (g, l) => armarium(g, l), { ...big, solidScale: 0.8 }],
  armarium1: [13, 70, (g, l) => armarium(g, l, { seed: 10, doors: false }), { ...big, solidScale: 0.8 }],
  lectern: [12, 60, lectern, { ...big, solidScale: 0.6 }],
  desk: [12, 60, desk, big],
  chair: [12, 60, chair, big],
  chest: [14, 60, chest, big],
  'bench-cloth': [14, 70, bench, big],
  'bench-plain': [14, 70, (g, l) => bench(g, l, 2.4, 0), big],
  bed: [12, 60, bed, big],
  blanket: [12, 60, blanket, small],
  'blanket-back': [12, 60, (g, l) => blanket(g, l, 0.42), small],
  brazier: [12, 60, brazier, { ...big, solid: 'cylinder' }],
  jars0: [11, 60, (g, l) => jarShelf(g, l), big],
  jars1: [11, 60, (g, l) => jarShelf(g, l, { seed: 21 }), big],
  tray: [12, 60, tray, big],
  'wall-lamp': [12, 80, wallLamp, { shadow: false, interior: true }],
}
/** Registers the named pieces of furniture as prototypes of the model. */
export function furniture(m, names) {
  for (const n of names) if (!m.protos.has(n)) { const [near, far, fn, o] = PIECES[n]; m.proto(n, [{ far: near, build: (g) => fn(g, 0) }, { far, build: (g) => fn(g, 1) }], { ...o }) }
}

// ---------------------------------------------------------------- painted timber ceiling and walls

/** Boards and beams painted in red, blue and ochre, seen from below: beams along X every `beams` metres, underside of the boards at y. */
export function paintedCeiling(g, x0, z0, x1, z1, y, { beams = 1.4, deep = 0.28, thick = 0.24, field = 0x4d6680, ground = 0x8c4334, panel = 1.5 } = {}) {
  const w = x1 - x0, d = z1 - z0, n = max(1, round(d / beams)), s = d / n, k = max(1, round(w / panel)), p = w / k, cx = (x0 + x1) / 2
  g.use(M.fresco, 0xcfa468).quad([x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1])
  const flat = (a, b, c, e, h, mat, t) => g.use(mat, t).quad([a, y - h, e], [a, y - h, b], [c, y - h, b], [c, y - h, e])
  for (let i = 0; i < n; i++) {
    const a = z0 + i * s + thick / 2 + 0.05, b = z0 + (i + 1) * s - thick / 2 - 0.05
    for (let j = 0; j < k; j++) {
      const u = x0 + j * p + 0.07, v = x0 + (j + 1) * p - 0.07, m = (u + v) / 2, q = (a + b) / 2, r = min(b - a, v - u) * 0.36, odd = (i + j) % 2
      flat(u, a, v, b, 0.002, M.fresco, ground)
      flat(u + 0.06, a + 0.06, v - 0.06, b - 0.06, 0.004, M.fresco, 0xe8d8b4)
      flat(u + 0.085, a + 0.085, v - 0.085, b - 0.085, 0.006, M.fresco, odd ? field : 0x54704e)
      // Rosette of eight petals
      const dot = (x, z, rx, rz, a1, h, t) => { const c = Array.from({ length: 8 }, (_, e) => { const f = (-e / 8) * TAU, X = rx * cos(f), Z = rz * sin(f); return [x + X * cos(a1) - Z * sin(a1), y - h, z + X * sin(a1) + Z * cos(a1)] }); g.use(M.fresco, t).poly(c.reverse()) }
      for (let e = 0; e < 8; e++) { const f = (e * TAU) / 8; dot(m + cos(f) * r * 0.58, q + sin(f) * r * 0.58, r * 0.34, r * 0.15, f, 0.008, e % 2 ? 0xd8a64e : 0xf0e2c0) }
      dot(m, q, r * 0.22, r * 0.22, 0, 0.01, ground)
      dot(m, q, r * 0.11, r * 0.11, 0, 0.012, 0xe8c26a)
    }
  }
  for (let i = 0; i <= n; i++) {
    const z = z0 + i * s
    g.use(M.timber, 0xf0ceA4).box(cx, y - deep, z, w, deep, thick, { bevel: 0.012, skip: 'top left right' })
    flat(x0, z - thick / 2 + 0.03, x1, z + thick / 2 - 0.03, deep + 0.002, M.fresco, ground)
    flat(x0, z - thick / 2 + 0.05, x1, z + thick / 2 - 0.05, deep + 0.004, M.fresco, 0xe0bd74)
    const c = max(2, round(w / 0.42)), t = w / c
    for (let j = 0; j < c; j++) { const x = x0 + (j + 0.5) * t, h = thick / 2 - 0.055; g.use(M.fresco, j % 2 ? 0x3f5f6e : 0x8c3a2e).quad([x - t * 0.42, y - deep - 0.006, z], [x, y - deep - 0.006, z - h], [x + t * 0.42, y - deep - 0.006, z], [x, y - deep - 0.006, z + h]) }
  }
}
/** Marble door case round an opening { x, w, h } standing on y = 0, in the plane z, seen from +Z: moulded jambs and lintel, optionally a cornice. */
export function doorcase(g, o, z = 0.02, { t = 0.3, mat = M.marble, tint = 0xf0e9da, hood = false, out = 0.15 } = {}) {
  g.at(o.x, 0, z, () => {
    const sec = [[0, 0], [0.55, 0], [0.55, 0.28], [0.72, 0.34], [0.72, 0.66], [1, 0.76], [1, 1], [0, 1]].map(([a, b]) => [a * out, b * t]), w = o.w / 2, line = [[-w, 0], [-w, o.h], [w, o.h], [w, 0]]
    const at = (k, [a, b]) => [line[k][0] + (k < 2 ? -b : b), line[k][1] + (k === 1 || k === 2 ? b : 0), a]
    g.use(mat, tint)
    for (let k = 0; k < 3; k++) for (let i = 0; i < sec.length - 1; i++) g.quad(at(k, sec[i]), at(k + 1, sec[i]), at(k + 1, sec[i + 1]), at(k, sec[i + 1]))
    if (!hood) return
    const e = w + t
    g.use(M.carved, tint).quad([-e, o.h + t, 0.05], [e, o.h + t, 0.05], [e, o.h + t + 0.16, 0.05], [-e, o.h + t + 0.16, 0.05])
    g.use(mat, tint).sweep(prof('cornice', 0.28, 0.3), [[-e, 0], [e, 0]], { y: o.h + t + 0.16 })
  })
}
/** Outline of a door or window { x, y, w, h, arch } as a hole. */
export function outline({ x, y, w, h, arch = 0 }, n = 12) {
  const a = w / 2, y0 = max(y, 0.001)
  return [[x - a, y0], [x + a, y0], [x + a, y + h], ...(arch ? Array.from({ length: n - 1 }, (_, i) => { const t = ((i + 1) * PI) / n; return [x + a * cos(t), y + h + a * arch * sin(t)] }) : []), [x - a, y + h]]
}
/** Painted wall of a plain room: red dado, thin border lines, pale fields. Local XY plane facing +Z, holes left free by drawing only between them. */
export function paintedWall(g, len, h, holes = [], { dado = 1.05, foot = 0x9c4a3a, field = 0xefe3cc, line = 0x8c3a2e, z = 0.008, mat = M.fresco, ground = null } = {}) {
  // ground: also lay the plaster itself, with the openings cut out (over a wall whose own skin should not show).
  if (ground) g.use(...ground).shape([[0, 0], [len, 0], [len, h], [0, h]], holes.map((o) => outline(o)), (u, v) => [u, v, z - 0.004])
  const cuts = holes.filter((o) => o.y < dado).map((o) => [o.x - o.w / 2 - 0.02, o.x + o.w / 2 + 0.02]).sort((a, b) => a[0] - b[0])
  let x = 0
  for (const [a, b] of [...cuts, [len, len]]) {
    if (a > x + 0.02) {
      g.use(mat, foot).quad([x, 0, z], [a, 0, z], [a, dado, z], [x, dado, z])
      g.use(mat, 0xf0e2c4).quad([x, dado, z], [a, dado, z], [a, dado + 0.035, z], [x, dado + 0.035, z])
      g.use(mat, 0x4a5f4c).quad([x, dado + 0.035, z], [a, dado + 0.035, z], [a, dado + 0.1, z], [x, dado + 0.1, z])
      const n = max(1, round((a - x) / 0.95)), w = (a - x) / n
      for (let i = 0; i < n; i++) { const p = x + i * w + 0.09, q = x + (i + 1) * w - 0.09; if (q - p < 0.25) continue; g.use(mat, i % 2 ? 0xb8705a : 0xc9a46a); g.quad([p, 0.14, z + 0.002], [q, 0.14, z + 0.002], [q, dado - 0.14, z + 0.002], [p, dado - 0.14, z + 0.002]) }
    }
    x = max(x, b)
  }
  // Border under the ceiling
  g.use(mat, line).quad([0, h - 0.34, z], [len, h - 0.34, z], [len, h - 0.3, z], [0, h - 0.3, z])
  g.use(mat, mixHex(field, 0xc99a4a, 0.55)).quad([0, h - 0.27, z], [len, h - 0.27, z], [len, h - 0.06, z], [0, h - 0.06, z])
  const n = max(2, round(len / 0.36)), w = len / n
  for (let i = 0; i < n; i++) { const c = (i + 0.5) * w; g.use(mat, i % 2 ? 0x3f5f6e : line).poly([[c - w * 0.36, h - 0.165, z + 0.002], [c, h - 0.245, z + 0.002], [c + w * 0.36, h - 0.165, z + 0.002], [c, h - 0.085, z + 0.002]]) }
}

/** Courses of large squared blocks under a plinth, down to the lowest ground along the wall, and corner stones at the ends of the plinth. doors: gaps at thresholds only in the top course. */
export function footing(g, len, { y = -0.06, down = 1.2, out = 0.4, h = 0.42, corner = 0, tint = 0xddd0ba } = {}) {
  if (g.level) return
  const solid = g.solid
  g.solid = false
  for (let k = 0, t = y; t > -down; k++, t -= h) {
    const n = max(1, round(len / 1.5)), w = (len + 2 * out) / n, s = k % 2 ? w / 2 : 0
    for (let i = k % 2 ? -1 : 0; i < n; i++) {
      const a = max(-out, -out + s + i * w), b = min(len + out, -out + s + (i + 1) * w), q = 0.86 + 0.2 * abs(sin(i * 12.9 + k * 7.7)), z = out + 0.012 * sin(i * 5 + k * 3)
      g.use(M.ashlar, mixHex(0x6a5d4c, tint, min(1, q)))
      g.quad([a + 0.006, t - h, z], [b - 0.006, t - h, z], [b - 0.006, t - 0.008, z], [a + 0.006, t - 0.008, z]).quad([a, t - 0.008, z], [b, t - 0.008, z], [b, t - 0.008, 0], [a, t - 0.008, 0])
    }
  }
  if (corner) g.use(M.marble, 0xe6dfd0).box(0, y, 0, 2 * out + 0.05, corner, 2 * out + 0.05, { bevel: 0.03, skip: 'bottom' })
  g.solid = solid
}
