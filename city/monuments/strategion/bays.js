// Porticoes of the Strategion, bay by bay: some still open, some walled up as shops and stores, one with its roof fallen in.
// Bay frame: x along the portico, z = 0 the line of the columns, +Z the court, y = 0 the floor of the court. Levels 0 near … 3 skyline.
import { M } from '../../kit/materials.js'
import { PI, lerp, max, random } from '../../kit/geom.js'
import { BEAM, PAINT, WOOD, beam, decking, doorFill, facade, hanging, pantiles, windowFill } from '../fabric/parts.js'
import { basket, barrel } from '../fabric/props.js'
import { skins } from '../fabric/house.js'
import { jar } from '../walls/goods.js'

export const W = 3.6, D = 6.4, T = 0.8, FLOOR = 0.3 // width of a bay, clear depth, back wall, height of the portico floor
export const EAVE = 5.08, OUT = 0.72, SLOPE = 0.3, BEAMY = 4.7 // the tiles start OUT before the columns at height EAVE; underside of the architrave
export const roofY = (z) => EAVE + (OUT - z) * SLOPE
const X = W / 2, WALL = roofY(-D) - 0.06

/** Floor, steps, back wall and roof: the same for all. */
export function shell(g, L, { roof = true, seed = 1, x0 = -X, x1 = X, dado = seed % 3, deep = 0.6 } = {}) {
  const r = random(seed), w = x1 - x0, c = (x0 + x1) / 2, top = roof ? WALL : 5.6, ao = roof ? deep : 0.95
  // Steps and stylobate, worn hollow; the floor behind them
  if (L > 2) g.use(M.marblefloor, 0xcfc5b4).box(c, 0, -D / 2 + 0.2, w, FLOOR, D + 1.1, { skip: 'bottom back' })
  else {
    g.use(M.proconnesian, 0xcfc8ba, 0.92)
    for (let i = 0, n = L ? 1 : 2; i < n; i++) g.box(x0 + ((i + 0.5) * w) / n, 0, 0.02 + (r() - 0.5) * 0.02, w / n - (L ? 0 : 0.01), FLOOR + (r() - 0.5) * 0.01, 1, { bevel: L ? 0 : 0.03, skip: 'bottom' })
    g.use(M.limestone, 0xc8beac, 0.92).box(c, 0, 0.68, w - (L ? 0 : 0.012), FLOOR / 2, 0.36, { bevel: L ? 0 : 0.03, skip: 'bottom back' })
    g.use(M.opusfloor, 0xc9bda8, roof ? 0.86 : 0.95, ao).quad([x0, FLOOR - 0.008, -0.46], [x1, FLOOR - 0.008, -0.46], [x1, FLOOR - 0.008, -D], [x0, FLOOR - 0.008, -D])
  }
  // Back wall: marble dado with panels gone, faded plaster above; rubble outside
  const back = (a, b, m, t, s) => g.use(m, t, s, ao).quad([x0, a, -D], [x1, a, -D], [x1, b, -D], [x0, b, -D])
  if (L > 1) back(FLOOR, top, M.plasterWorn, 0xd8c8ae, 0.9)
  else {
    back(FLOOR, 1.75, M.rubble, 0xcabda8, 0.85); back(1.75, top, M.plasterWorn, [0xddc9a8, 0xd9bfa0, 0xd3c8b2][dado], 0.95)
    for (let i = 0; i < 4; i++) if (r() < 0.55) g.use([M.proconnesian, M.verde, M.marble][(i + seed) % 3], 0xdcd4c6, 0.9, ao).box(x0 + ((i + 0.5) * w) / 4, FLOOR, -D + 0.02, w / 4 - 0.02, 1.2, 0.05, { bevel: L ? 0 : 0.008, skip: 'back bottom' })
    g.use(M.marble, 0xcfc6b6, 0.88, ao).box(c, 1.7, -D + 0.05, w, 0.12, 0.12, { bevel: L ? 0 : 0.015, skip: 'back' })
  }
  g.use(M.limestone, 0xcfc5b4, 0.95).box(c, top + 0.12, -D - T / 2, w, 0.16, T + 0.2, { bevel: 0 })
  if (!roof) return
  // Architrave on the columns, timbers, tiles
  g.use(M.marble, 0xd9d0bf, 0.92)
  if (L > 2) g.box(c, BEAMY, 0, w, 0.5, 0.6)
  else g.box(c, BEAMY, 0, w, 0.24, 0.62, { bevel: L ? 0 : 0.015, skip: 'back' }).box(c, BEAMY + 0.24, 0, w, 0.22, 0.7, { bevel: L ? 0 : 0.015, skip: 'back' })
  const y = (z) => roofY(z) - 0.12
  if (L < 3) {
    g.use(M.planks, 0x8f7c66, 0.72, 0.5).quad([x0, y(-D), -D], [x1, y(-D), -D], [x1, y(OUT), OUT], [x0, y(OUT), OUT])
    if (!L) for (let i = 0; i < 6; i++) { g.use(M.timber, r.pick(BEAM), 0.66, 0.6); const a = x0 + ((i + 0.5) * w) / 6; beam(g, [a, y(-D) - 0.09, -D], [a, y(OUT) - 0.09, OUT - 0.04], 0.12, 0.16, { skip: 't' }) }
    if (L < 2) { g.use(M.timber, BEAM[1], 0.7, 0.6); beam(g, [x0, BEAMY + 0.15, -D * 0.02], [x0, BEAMY + 0.15, -D], 0.22, 0.26); beam(g, [x0, y(-D / 2) - 0.32, -D / 2], [x1, y(-D / 2) - 0.32, -D / 2], 0.18, 0.2) }
  }
  pantiles(g, [x0, EAVE, OUT], [x1, EAVE, OUT], [x1, WALL + 0.04, -D - 0.1], [x0, WALL + 0.04, -D - 0.1], { level: L, top: true, shade: 0.94 })
}
const at = (g, fn) => g.at(-X, 0, 0.16, 0, fn)
/** Wall between two bays, under the slope of the roof. Both faces. */
export function party(g, L, x = 0, tint = 0xddd0ba, shade = 0.86, ao = 0.7) {
  const o = [[0, FLOOR], [D, FLOOR], [D, roofY(-D) - 0.14], [0, roofY(0) - 0.14]]
  for (const s of [-1, 1]) g.use(L < 2 ? M.plasterWorn : M.plaster, tint, shade, ao).shape(o, [], (a, b) => [x + s * 0.16, b, -a], s < 0)
  g.use(M.rubble, 0xd2c6b2, 0.95).quad([x - 0.16, FLOOR, 0], [x + 0.16, FLOOR, 0], [x + 0.16, roofY(0) - 0.14, 0], [x - 0.16, roofY(0) - 0.14, 0])
}
const O = (x, y, w, h, o = {}) => ({ x, y: y + FLOOR, w, h, v: 0.4, ...o })
/** Rough wall between the columns with its doors and windows. */
function infill(g, L, skin, openings, fill) {
  at(g, () => {
    facade(g, L, W, FLOOR, BEAMY, L > 2 ? [] : openings, { base: 0.4, ...skin })
    if (L < 3) openings.forEach((o, i) => fill(o, i))
  })
}
export const KINDS = {
  open: (g, L) => shell(g, L, { seed: 4 }),
  open2: (g, L) => {
    shell(g, L, { seed: 11 })
    if (L < 2) hanging(g, L, 0.3, 4.55, -0.05, 2.5, 1.5, 0xb6603f)
  },
  // The roof has come down: beams, tiles, weeds
  ruin: (g, L) => {
    shell(g, L, { seed: 17, roof: false })
    const r = random(5)
    if (L > 1) return g.use(M.rubble, 0xc0a890, 0.9).box(0, FLOOR, -3.6, 3, 0.5, 3.4)
    g.use(M.dirt, 0xb7a183, 0.95).surf(L ? 8 : 16, L ? 3 : 6, (u, v) => { const a = u * 2 * PI; return [Math.cos(a) * 1.75 * v, FLOOR + 0.62 * (1 - v * v) + (v > 0.95 ? -0.02 : 0.05 * Math.sin(a * 5 + v * 9)), -3.7 + Math.sin(a) * 2.4 * v] }, { flip: false })
    for (let i = 0; i < (L ? 14 : 60); i++) { const a = r() * 6.28, d = Math.sqrt(r()); g.use(M.terracotta, r.pick([0xd18f6a, 0xc27c58, 0xdba27c, 0xb98a6e]), 0.7 + r() * 0.4).at(Math.cos(a) * 1.7 * d, FLOOR + 0.6 * (1 - d * d), -3.7 + Math.sin(a) * 2.3 * d, r() * 6, () => g.box(0, 0, 0, 0.42, 0.03, 0.24 + r() * 0.1, { skip: 'bottom' }), { pitch: (r() - 0.5) * 1.1, roll: (r() - 0.5) * 1.1 }) }
    g.use(M.timber, 0x94806a, 0.85); beam(g, [-1.5, FLOOR + 0.2, -1.2], [0.9, 3.4, -D + 0.3], 0.16, 0.2); beam(g, [1.5, FLOOR + 0.15, -1.6], [0.4, 0.9, -5.4], 0.18, 0.2); beam(g, [-0.6, FLOOR + 0.5, -2.2], [1.6, FLOOR + 0.7, -4.6], 0.14, 0.18)
  },
  wallA: (g, L) => { shell(g, max(L, 1), { seed: 7 }); infill(g, L, { ...skins.limestone, seed: 31 }, [O(1.0, 0, 1.0, 2.05, { door: true }), O(2.6, 1.3, 0.75, 0.9)], (o, i) => (i ? windowFill(g, L, o, { kind: 'shutters', tint: PAINT[1] }) : doorFill(g, L, o, { tint: PAINT[2] }))) },
  wallB: (g, L) => { shell(g, max(L, 1), { seed: 8 }); infill(g, L, { ...skins.rubble, seed: 12 }, [O(1.8, 2.5, 0.6, 0.55), O(0.7, 2.6, 0.32, 0.42)], (o, i) => windowFill(g, L, o, { kind: i ? 'bare' : 'bars', frame: 'timber', sill: false })); if (L < 2) at(g, () => g.use(M.marble, 0xd8cfbf, 0.9).box(2.6, 1.15, 0.0, 0.95, 0.5, 0.06, { bevel: L ? 0 : 0.02, skip: 'back' }).box(1.2, 0.5, 0, 0.7, 0.4, 0.05, { bevel: L ? 0 : 0.02, skip: 'back' })) },
  store: (g, L) => { shell(g, max(L, 1), { seed: 9 }); infill(g, L, { ...skins.brick, seed: 5 }, [O(1.8, 0, 2.1, 2.3, { door: true }), O(1.8, 3.25, 0.7, 0.6)], (o, i) => (i ? windowFill(g, L, o, { kind: 'bars', sill: false }) : doorFill(g, L, o, { tint: WOOD[1], style: 'gate', step: 0 }))) },
  loft: (g, L) => {
    // Two low storeys squeezed under the architrave
    shell(g, max(L, 1), { seed: 10 })
    infill(g, L, { ...skins.limeold, seed: 44 }, [O(1.2, 0, 1.5, 1.95, { door: true }), O(2.9, 0.95, 0.6, 0.7), O(1.1, 2.75, 0.75, 0.85), O(2.6, 2.75, 0.75, 0.85)], (o, i) => (i ? windowFill(g, L, o, { kind: i === 1 ? 'bars' : i === 2 ? 'shutters' : 'lattice', tint: PAINT[4] }) : doorFill(g, L, o, { tint: PAINT[0], style: 'gate', step: 0 })))
    if (L < 2) at(g, () => { g.use(M.timber, BEAM[1], 0.9); beam(g, [0.05, FLOOR + 2.42, 0.02], [W - 0.05, FLOOR + 2.42, 0.02], 0.1, 0.18) })
  },
  shopA: (g, L) => shop(g, L, 0),
  shopB: (g, L) => shop(g, L, 1),
}
/** Open shop that can be walked into: a way in beside the counter, shelves along the back wall. */
function shop(g, L, v) {
  shell(g, L, { seed: 13 + v, dado: 2, deep: 0.36 })
  const w = 2.5, x = 0.1, h = 2.35, tint = [0xe3d6bd, 0xd9c2a4][v], s = v ? -1 : 1
  if (L > 2) return g.use(M.plasterWorn, tint, 0.8).quad([-X, FLOOR, 0.16], [X, FLOOR, 0.16], [X, BEAMY, 0.16], [-X, BEAMY, 0.16])
  g.at(-X, 0, 0.16, 0, () => g.wall(W, FLOOR, BEAMY - FLOOR, 0.36, [{ x: X + x, y: FLOOR, w, h }], { mats: { front: [M.plasterWorn, tint, 0.95], back: [M.plaster, tint, 0.6, 0.4], reveal: [M.plaster, tint, 0.85, 0.8] } }))
  for (const e of [-1, 1]) party(g, L, e * (X - 0.17), tint, 0.72, 0.4)
  g.use(M.timber, BEAM[0], 0.9); beam(g, [x - w / 2 - 0.3, FLOOR + h + 0.12, 0.13], [x + w / 2 + 0.3, FLOOR + h + 0.12, 0.13], 0.3, 0.24)
  if (L > 1) { g.use(M.plaster, 0x3a2e24, 1).quad([x - w / 2, FLOOR, -0.4], [x + w / 2, FLOOR, -0.4], [x + w / 2, FLOOR + h, -0.4], [x - w / 2, FLOOR + h, -0.4]) } else {
    const cx = x - s * 0.5, cw = w - 1.05
    g.use(M.rubble, 0xe6dac6, 0.92).box(cx, FLOOR, 0.0, cw, 0.8, 0.42, { skip: 'bottom' })
    decking(g, cx - cw / 2 - 0.03, cx + cw / 2 + 0.03, -0.3, 0.42, FLOOR + 0.87, 0.06, { level: L, along: 'x', w: 0.18, tint: 0xb79d7c })
    // Shelves, wares
    for (const y of [1.0, 1.55, 2.1]) { g.use(M.planks, 0xa58f74, 0.8, 0.6); beam(g, [-1.4, FLOOR + y, -D + 0.24], [1.4, FLOOR + y, -D + 0.24], 0.42, 0.04) }
    const r = random(21 + v), fill = [0x8f3b2c, 0x7c8a40, 0xc99a48, 0xd9c79a, 0x6b4a2e]
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) if (r() < 0.8) g.at(-1.2 + i * 0.46 + r() * 0.08, FLOOR + 1.02 + k * 0.55, -D + 0.25, r() * 6, () => (v ? (r() < 0.6 ? jar(g, 1, 0.34 + r() * 0.12) : basket(g, 1, 0.17, 0.2, r.pick(fill))) : g.use(M.terracotta, r.pick([0xd39a78, 0xb0502c, 0xc9a06c, 0x8a9a58]), 0.9).lathe([[0.05, 0], [0.09, 0.04], [0.15, 0.13], [0.16, 0.16], [0.14, 0.15], [0.02, 0.03]], { seg: L ? 7 : 12 })))
    for (let i = 0; i < 4; i++) g.at(cx - cw / 2 + 0.22 + i * (cw / 4), FLOOR + 0.88, 0.06, i, () => (v ? basket(g, L, 0.17, 0.12, fill[i]) : g.use(M.terracotta, [0xd39a78, 0xb0502c, 0xc9a06c, 0xd8b48e][i], 0.95).lathe([[0.06, 0], [0.1, 0.05], [0.15, 0.2], [0.1, 0.3], [0.12, 0.33], [0.09, 0.31]], { seg: L ? 7 : 14 })))
    for (let i = 0; i < 3; i++) g.at(s * 1.25, FLOOR, -1.6 - i * 0.72, i, () => (v ? barrel(g, L, 0.3, 0.85) : jar(g, L, 0.78)))
    // Awning on two poles
    const col = [0xc9b48a, 0x9c5a40][v], f = (u, q) => [x + (u - 0.5) * (w + 0.7), FLOOR + h + 0.32 - 0.62 * q - 0.1 * Math.sin(PI * u) * q, 0.24 + 1.75 * q], n = L ? 3 : 9
    g.use(M.cloth, col).surf(n, n >> 1, (u, q) => f(u, 1 - q), { uv: (u, q) => [u * 3, q * 1.8] }).use(M.cloth, col, 0.7, 0.8).surf(n, n >> 1, (u, q) => { const p = f(u, 1 - q); return [p[0], p[1] - 0.012, p[2]] }, { flip: true, uv: (u, q) => [u * 3, q * 1.8] })
    g.use(M.timber, 0xa08a70); for (const e of [-1, 1]) g.tube([[x + e * (w / 2 + 0.28), 0, 1.98], [x + e * (w / 2 + 0.28), FLOOR + h - 0.32, 1.96]], 0.04, { seg: L ? 4 : 6 })
  }
}
/** What stops a walker in a bay (its floor and back wall are drawn once for the whole side). */
export function solids(g, kind) {
  if (/^(wall|store|loft)/.test(kind)) g.box(0, 0, 0, W, BEAMY, 0.34)
  if (/^shop/.test(kind)) {
    const v = kind === 'shopB', s = v ? -1 : 1, cx = 0.1 - s * 0.5
    g.box(-1.475, 0, 0, 0.65, BEAMY, 0.34).box(1.575, 0, 0, 0.45, BEAMY, 0.34).box(0.1, FLOOR + 2.3, 0, 2.6, 1.6, 0.34).box(cx, 0, 0.05, 1.5, 1.2, 0.6)
    for (const e of [-1, 1]) g.box(e * (X - 0.17), 0, -D / 2, 0.32, 5, D)
    g.box(0, 0, -D + 0.24, 3, 2.6, 0.45).box(s * 1.25, 0, -2.3, 0.6, 1.2, 2.2)
  }
  if (kind === 'ruin') g.box(0.2, 0, -3.7, 1.9, 0.85, 2.6)
}
