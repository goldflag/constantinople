// Things that stand about in streets, yards and markets. Origin on the ground; things that lean on a wall have it at z = 0
// and stick out towards +Z. `solid`: [half width, half depth, height, z of the centre] for those that people walk round.
import { M } from '../../kit/materials.js'
import { PI, clamp, cos, floor, lerp, max, min, round, sin, sqrt } from '../../kit/geom.js'
import * as F from './parts.js'
import { bend, relax, split, tuck } from './age.js'
import { wellhead } from './catalog.js'
import { lanes } from './lanes.js'
const { BEAM, WOOD, beam, board, pot, hanging, decking, pantiles, ridge, inside } = F

export const list = []
const add = (name, near, far, build, solid = null, o = {}) => list.push({ name: 'p-' + name, solid, lods: [{ far: near, build: (g) => build(g, 0) }, { far, build: (g) => build(g, 1) }], ...o })

/** Pear-shaped amphora of the 10th–11th c. with high handles. */
export function amphora(g, level, h = 0.52, tint = 0xd9a585) {
  const r = h * 0.33
  g.use(M.terracotta, tint, 0.8 + g.rand() * 0.25)
  g.lathe(level ? [[0, 0], [r, h * 0.45], [r * 0.95, h * 0.62], [r * 0.32, h * 0.84], [r * 0.4, h]] : [[0, 0], [r * 0.35, h * 0.03], [r * 0.72, h * 0.16], [r * 0.97, h * 0.38], [r, h * 0.52], [r * 0.9, h * 0.66], [r * 0.55, h * 0.78], [r * 0.32, h * 0.84], [r * 0.3, h * 0.92], [r * 0.42, h * 0.97], [r * 0.42, h], [r * 0.3, h]], { seg: level ? 6 : 14, crease: 1 })
  if (level) return g
  for (const s of [-1, 1]) g.tube([[s * r * 0.3, h * 0.92, 0], [s * r * 0.62, h * 1.0, 0], [s * r * 0.86, h * 0.92, 0], [s * r * 0.8, h * 0.72, 0]], h * 0.035, { seg: 5 })
  return g
}
export function barrel(g, level, r = 0.3, h = 0.85) {
  const n = level ? 8 : 16
  g.use(M.planks, 0xa58f77, 0.9)
  g.lathe([[r * 0.84, 0], [r * 0.95, h * 0.22], [r, h * 0.5], [r * 0.95, h * 0.78], [r * 0.84, h]], { seg: n, crease: 1 })
  g.use(M.planks, 0x9a846d, 0.8).lathe([[r * 0.84, h], [r * 0.78, h], [r * 0.78, h - 0.03], [0, h - 0.03]], { seg: n })
  if (!level) g.use(M.timber, 0xcbb291, 0.9), [0.1, 0.27, 0.73, 0.9].forEach((k) => g.lathe([[r * (0.84 + 0.16 * sin(k * PI)) + 0.012, 0], [r * (0.84 + 0.16 * sin(k * PI)) + 0.012, 0.045]], { y: h * k - 0.02, seg: n }))
  return g
}
/** fill: a kind of F.FRUIT, or a colour (grain, wool, whatever lies in there as one mass). */
export function basket(g, level, r = 0.24, h = 0.28, fill = null) {
  const kind = typeof fill === 'string'
  g.use(M.reed, 0xd3b985, 0.8 + g.rand() * 0.3)
  g.lathe([[r * 0.78, 0], [r, h * 0.8], [r * 1.05, h], [r * 0.96, h], [r * 0.9, h * 0.6]], { seg: level ? 7 : 14, crease: 0.9 })
  if (!kind || level) return g.use(M.plaster, kind ? F.FRUIT[fill][1] : fill ?? 0x6a5238, 0.7).lathe([[r * 0.95, h * 0.72], [0, h * 0.95]], { seg: level ? 6 : 10 })
  return F.heap(g, 0, h * 0.72, 0, r * 0.92, fill, 24)
}
const sack = F.sack
/** `foot`: how far the legs run on below, for tables on sloping ground. */
export function table(g, level, w, d, h, tint = WOOD[1], foot = 0) {
  decking(g, -w / 2, w / 2, -d / 2, d / 2, h, 0.05, { level, along: 'x', w: 0.2, tint })
  g.use(M.timber, BEAM[1])
  for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [a * (w / 2 - 0.12), -foot, b * (d / 2 - 0.1)], [a * (w / 2 - 0.12), h - 0.05, b * (d / 2 - 0.1)], 0.07, 0.07, { ends: false })
  if (!level) for (const a of [-1, 1]) beam(g, [a * (w / 2 - 0.12), h - 0.12, -d / 2 + 0.05], [a * (w / 2 - 0.12), h - 0.12, d / 2 - 0.05], 0.05, 0.09)
  return g
}
function awning(g, level, w, d, h) {
  // Cloth on four poles, falling towards the street, tinted per instance
  g.use(M.timber, BEAM[0])
  for (const a of [-1, 1]) for (const b of [0, 1]) beam(g, [a * w / 2, -1.1, -d / 2 + b * d], [a * w / 2, h - b * 0.35, -d / 2 + b * d], 0.065, 0.065, { ends: false })
  beam(g, [-w / 2 - 0.1, h - 0.33, d / 2], [w / 2 + 0.1, h - 0.33, d / 2], 0.05, 0.05)
  beam(g, [-w / 2 - 0.1, h + 0.02, -d / 2], [w / 2 + 0.1, h + 0.02, -d / 2], 0.05, 0.05)
  F.canopy(g, level, -w / 2 - 0.12, w / 2 + 0.12, [h + 0.055, -d / 2], [h - 0.3, d / 2], 0xffffff, h)
}

add('amphorae', 22, 150, (g, l) => {
  for (let i = 0; i < 6; i++) g.at(-0.9 + i * 0.36, 0, 0.3 + (i % 2) * 0.05, g.rand() * 6, () => amphora(g, l, 0.62 + g.rand() * 0.06), { pitch: 0 })
  for (let i = 0; i < 4; i++) g.at(-0.7 + i * 0.4, 0.02, 0.72, 0, () => amphora(g, l, 0.58), { pitch: -0.42 })
  if (!l) for (let i = 0; i < 3; i++) g.at(-0.55 + i * 0.4, 0.5, 0.3, g.rand() * 3, () => amphora(g, l, 0.58))
}, [1.1, 0.45, 1, 0.4])
add('jars', 22, 140, (g, l) => {
  // Big storage jar with a stone lid, and two smaller ones
  g.use(M.terracotta, 0xcf9573).lathe([[0.2, 0], [0.42, 0.3], [0.47, 0.62], [0.4, 0.9], [0.27, 1.04], [0.31, 1.1], [0.24, 1.1]], { x: -0.35, z: 0.55, seg: l ? 8 : 20, crease: 1 })
  g.use(M.limestone, 0xd8ccb8).cyl(-0.35, 1.1, 0.55, 0.33, 0.06, { seg: l ? 7 : 14 })
  g.at(0.35, 0, 0.4, 0, () => amphora(g, l, 0.7), { roll: 0.05 })
  g.at(0.72, 0, 0.42, 1, () => amphora(g, l, 0.6), { pitch: -0.1 })
}, [0.85, 0.45, 1.1, 0.5])
add('barrels', 22, 160, (g, l) => {
  g.at(-0.42, 0, 0.42, () => barrel(g, l))
  g.at(0.25, 0, 0.4, 0.4, () => barrel(g, l, 0.31, 0.88))
  g.at(1.35, 0.3, 0.45, 0, () => barrel(g, l, 0.29, 0.8), { roll: PI / 2 })
}, [1.0, 0.4, 0.9, 0.42])
add('baskets', 20, 110, (g, l) => {
  g.at(-0.4, 0, 0.35, () => basket(g, l, 0.26, 0.3, 'apple'))
  g.at(0.2, 0, 0.42, () => basket(g, l, 0.23, 0.26, 'fig'))
  g.at(0.02, 0, 0.9, () => basket(g, l, 0.2, 0.2, 'walnut'))
  g.at(0.72, 0, 0.3, () => basket(g, l, 0.27, 0.4))
})
add('cart', 28, 260, (g, l) => {
  const wheel = (s) => g.at(s * 0.78, 0.62, 0, PI / 2, () => {
    const n = l ? 10 : 22
    g.use(M.timber, 0xc7ad8e)
    g.surf(n, 1, (u, v) => [0.62 * cos(u * PI * 2), 0.62 * sin(u * PI * 2), 0.045 - 0.09 * v], { flip: true })
    for (const f of [0, 1]) g.surf(n, 1, (u, v) => [lerp(0.5, 0.62, v) * cos(u * PI * 2), lerp(0.5, 0.62, v) * sin(u * PI * 2), f ? 0.045 : -0.045], { flip: !!f })
    g.surf(n, 1, (u, v) => [0.5 * cos(u * PI * 2), 0.5 * sin(u * PI * 2), 0.045 - 0.09 * v])
    for (let i = 0; i < (l ? 4 : 8); i++) beam(g, [0, 0, 0], [0.52 * cos((i * PI * 2) / 8 * (l ? 2 : 1)), 0.52 * sin((i * PI * 2) / 8 * (l ? 2 : 1)), 0], 0.05, 0.05, { ends: false })
    g.at(0, 0, -0.1, 0, () => g.cyl(0, 0, 0, 0.1, 0.22, { seg: l ? 6 : 12 }), { pitch: PI / 2 })
  })
  wheel(-1), wheel(1)
  g.use(M.timber, BEAM[1])
  beam(g, [-0.85, 0.62, 0], [0.85, 0.62, 0], 0.08, 0.08)
  g.at(0, 0.72, 0, 0, () => {
    decking(g, -0.6, 0.6, -1.0, 1.0, 0.06, 0.04, { level: l, tint: 0xb39d84 })
    for (const s of [-1, 1]) {
      g.use(M.timber, BEAM[0])
      beam(g, [s * 0.56, -0.02, -2.5], [s * 0.56, 0, 1.05], 0.07, 0.09)
      for (let i = 0; i < 6; i++) beam(g, [s * 0.58, 0.05, -0.95 + i * 0.38], [s * 0.66, 0.5, -0.95 + i * 0.38], 0.04, 0.04, { ends: false })
      beam(g, [s * 0.66, 0.5, -1.05], [s * 0.66, 0.5, 1.05], 0.05, 0.05)
    }
    for (let i = 0; i < 3; i++) g.at(-0.25 + i * 0.28, 0.06, -0.3 + (i % 2) * 0.5, () => sack(g, l, 0.55 + g.rand() * 0.1))
  }, { pitch: -0.16 })
}, [0.95, 1.6, 1.3, -0.5])
add('firewood', 22, 160, (g, l) => {
  if (l) return g.use(M.timber, 0xbfa88e).box(0, 0, 0.32, 1.9, 1.0, 0.6, { skip: 'bottom back' })
  for (let j = 0; j < 9; j++) for (let i = 0; i < 14 - (j > 6 ? 3 : 0); i++) {
    const r = 0.05 + g.rand() * 0.02
    g.use(M.timber, BEAM[floor(g.rand() * 4)], 0.75 + g.rand() * 0.45).at(-0.92 + i * 0.138 + (j % 2) * 0.05, r + j * 0.112, 0.04, 0, () => g.cyl(0, 0, 0, r, 0.56 + g.rand() * 0.1, { seg: 6 }), { pitch: PI / 2 })
  }
}, [1.0, 0.35, 1, 0.32])
add('trough', 26, 170, (g, l) => {
  // An old sarcophagus used as a trough
  const b = l ? 0 : 0.03
  g.use(M.proconnesian, 0xe6dccb)
  g.box(0, 0, 0.42, 2.0, 0.12, 0.8, { bevel: b, skip: 'bottom' })
  g.box(0, 0.12, 0.76, 1.9, 0.56, 0.11, { bevel: b, skip: 'bottom' }).box(0, 0.12, 0.08, 1.9, 0.56, 0.11, { bevel: b, skip: 'bottom' })
  for (const s of [-1, 1]) g.box(s * 0.9, 0.12, 0.42, 0.11, 0.56, 0.58, { bevel: b, skip: 'bottom' })
  g.use(M.wetstone, 0x3f4a42, 0.6).quad([-0.86, 0.56, 0.71], [0.86, 0.56, 0.71], [0.86, 0.56, 0.13], [-0.86, 0.56, 0.13])
  if (!l) g.use(M.marble, 0xe6dccb).at(0, 0.38, 0.82, 0, () => (g.lathe([[0.17, 0], [0.17, 0.02], [0.13, 0.035], [0.1, 0.02]], { seg: 18 })), { pitch: PI / 2 })
}, [1.0, 0.42, 0.7, 0.42])
add('well', 26, 260, (g, l) => wellhead(g, l, 0, 0, 0), [0.62, 0.62, 0.95, 0])
add('fountain', 28, 300, (g, l) => {
  // Street fountain: arched niche in a small brick front, basin before it
  const w = 2.6, o = { x: w / 2, y: 0.9, w: 1.3, h: 0.9, arch: 1, back: false, depth: 0.45 }
  g.use(M.bands).at(-w / 2, 0, 0.7, () => g.wall(w, -1, 3.6, 0.7, [o], { mats: { reveal: M.marble, back: M.rubble, top: M.limestone } }))
  g.use(M.marble, 0xece2d2).arch(0, 1.8, 0.7, 0.65, 0.14, 0.08, { seg: l ? 6 : 16, soffit: false })
  g.box(0, 2.6, 0.36, w + 0.24, 0.16, 0.95, { bevel: l ? 0 : 0.02 })
  g.use(M.proconnesian, 0xe4dac9)
  g.box(0, -0.6, 1.42, 1.9, 1.15, 0.12, { bevel: l ? 0 : 0.02 })
  for (const s of [-1, 1]) g.box(s * 0.92, -0.6, 1.05, 0.12, 1.15, 0.74, { bevel: l ? 0 : 0.02 })
  g.use(M.wetstone, 0x3f4a42, 0.6).quad([-0.88, 0.44, 1.38], [0.88, 0.44, 1.38], [0.88, 0.44, 0.7], [-0.88, 0.44, 0.7])
  if (!l) g.use(M.bronze).tube([[0, 1.25, 0.28], [0, 1.28, 0.5], [0, 1.2, 0.72]], 0.035, { seg: 8 })
}, [1.35, 0.75, 2.6, 0.72])
add('bench', 20, 110, (g, l) => {
  g.use(M.limestone, 0xddd1bd).box(0, 0.36, 0.26, 1.7, 0.11, 0.44, { bevel: l ? 0 : 0.02 })
  for (const s of [-1, 1]) g.box(s * 0.62, -0.3, 0.26, 0.24, 0.66, 0.36, { bevel: l ? 0 : 0.015, skip: 'bottom top' })
}, [0.85, 0.24, 0.47, 0.26])
const goodsTable = (g, l, w, d, kind) => {
  table(g, l, w, d, 0.82, WOOD[kind], 0.6)
  if (l) return g.use(M.plaster, [0xa34f38, 0xc49a62, 0x8f9a7c][kind], 0.8).box(0, 0.82, 0, w * 0.85, 0.14, d * 0.7, { skip: 'bottom' })
  g.at(0, 0.82, 0, () => {
    if (kind === 0) for (let i = 0; i < 5; i++) g.at(-w / 2 + 0.3 + i * (w - 0.6) / 4, 0, (i % 2) * 0.24 - 0.12, () => basket(g, 0, 0.19, 0.14, ['apple', 'olive', 'quince', 'fig', 'pear'][i]))
    if (kind === 1) for (let i = 0; i < 26; i++) F.loaf(g, -w / 2 + 0.15 + (i % 9) * (w - 0.3) / 8 + (g.rand() - 0.5) * 0.04, floor(i / 18) * 0.075, -d / 2 + 0.14 + (floor(i / 9) % 2) * 0.3 + g.rand() * 0.05, 0.095 + g.rand() * 0.02)
    if (kind === 2) for (let i = 0; i < 14; i++) pot(g, 0, -w / 2 + 0.14 + (i % 7) * (w - 0.28) / 6, 0, floor(i / 7) * 0.34 - 0.16, 0.07 + g.rand() * 0.05, { plant: false, tint: [0xd89a76, 0x9fae8c, 0xe0c7a0][i % 3] })
  })
}
for (const k of [0, 1, 2]) add('stall-' + 'abc'[k], 28, 280, (g, l) => {
  awning(g, l, 2.6, 2.0, 2.35 + k * 0.1)
  g.at(0, 0, 0.55, () => goodsTable(g, l, 2.3, 0.8, k))
  g.at(-0.75, 0, -0.6, () => basket(g, l, 0.26, 0.34, 'onion')), g.at(0.1, 0, -0.7, () => sack(g, l, 0.5, 0xcfbd98, 0xd8b878)), g.at(0.7, 0, -0.62, () => (k === 2 ? amphora(g, l) : sack(g, l, 0.52)))
}, [1.35, 0.55, 0.9, 0.5])
add('mat', 22, 140, (g, l) => {
  // Goods spread on a reed mat
  g.use(M.reed, 0xe2cd9b).box(0, 0, 0, 2.0, 0.02, 1.3, { skip: 'bottom' })
  for (let i = 0; i < (l ? 5 : 13); i++) {
    const x = -0.85 + (i % 5) * 0.42 + g.rand() * 0.06, z = -0.45 + floor(i / 5) * 0.42
    if (i % 4 === 3) g.at(x, 0.02, z, () => basket(g, l, 0.15, 0.13, 'olive'))
    else pot(g, l ? 1 : 0, x, 0.02, z, 0.08 + g.rand() * 0.08, { plant: false, tint: [0xd89a76, 0xc8835f, 0xe0b08e][i % 3] })
  }
})
add('ladder', 22, 120, (g, l) => {
  g.use(M.timber, 0xcdb597)
  for (const s of [-1, 1]) beam(g, [s * 0.203, -0.45, 1.066], [s * 0.18, 3.3, 0.1], 0.05, 0.06)
  for (let i = 1; i < 11; i++) beam(g, [-0.2, i * 0.3, 0.95 - i * 0.0773], [0.2, i * 0.3, 0.95 - i * 0.0773], 0.035, 0.035, { ends: false })
})
add('pots', 20, 100, (g, l) => {
  for (const [x, z, r] of [[-0.5, 0.25, 0.19], [-0.05, 0.3, 0.24], [0.42, 0.24, 0.16], [0.2, 0.62, 0.13]]) pot(g, l, x, 0, z, r)
})
add('washing', 24, 150, (g, l) => {
  // Line 4 m long between two walls, hung at y = 0
  const y = (u) => -0.28 * (1 - (2 * u - 1) ** 2)
  if (!l) g.use(M.reed, 0xb9a57c).tube(Array.from({ length: 13 }, (_, i) => [-2 + i / 3, y(i / 12), 0]), 0.009, { seg: 3, caps: false })
  for (const [u, w, h, c] of [[0.17, 0.62, 0.8, 0xe3dbc9], [0.37, 0.62, 1.05, 0xd9cdb2], [0.59, 0.5, 0.62, 0xa9705c], [0.79, 0.66, 0.95, 0x8a97a2]]) (u === 0.37 || u === 0.79 ? F.tunic : hanging)(g, l, -2 + u * 4, y(u) - 0.01, 0, w, h, c)
})
add('rugs', 24, 150, (g, l) => {
  // Cloth hung on a pole across a wall
  g.use(M.timber, BEAM[0]), beam(g, [-1.2, 0, 0.14], [1.2, 0, 0.14], 0.05, 0.05)
  for (const [x, w, c] of [[-0.68, 0.85, 0x93574a], [0.2, 0.75, 0xb99a68], [0.88, 0.45, 0x6f7f8c]]) hanging(g, l, x, 0.03, 0.14, w, 1.25, c)
})
add('semantron', 26, 180, (g, l) => {
  // The wooden beam struck to call monks to prayer (there were hardly any bells before the 11th c.)
  g.use(M.timber, BEAM[2])
  for (const s of [-1, 1]) beam(g, [s * 1.15, -0.8, 0], [s * 1.15, 2.3, 0], 0.13, 0.13), beam(g, [s * 1.15, 0.05, -0.45], [s * 1.15, 0.05, 0.45], 0.12, 0.12)
  beam(g, [-1.35, 2.3, 0], [1.35, 2.3, 0], 0.13, 0.14)
  g.use(M.planks, 0xd0b48e).box(0, 1.5, 0, 1.9, 0.2, 0.05, { bevel: l ? 0 : 0.015 })
  if (l) return
  g.use(M.reed, 0xb9a57c)
  for (const s of [-1, 1]) g.tube([[s * 0.6, 1.68, 0], [s * 0.6, 2.26, 0]], 0.014, { seg: 4 })
}, [1.3, 0.12, 2.3, 0])
add('rubbish', 20, 90, (g, l) => {
  g.use(M.soil, 0xcdbfa8).surf(l ? 6 : 14, l ? 2 : 5, (u, v) => { const a = PI * u, q = (1 - v) * (1 + 0.13 * sin(a * 5 + 1) + 0.09 * sin(a * 11)); return [-1.0 * q * cos(a), 0.3 * (1 - q * q) * (1 + 0.15 * sin(a * 4 + v * 6)) - 0.03, 0.78 * q * sin(a)] }, { flip: true, uv: (u, v) => [u * 2.6, v] })
  if (l) return
  for (let i = 0; i < 26; i++) {
    const x = (g.rand() - 0.5) * 1.6, z = 0.08 + g.rand() * 0.7, y = max(0.01, 0.3 * (1 - x * x - (z / 0.78) ** 2) + 0.01)
    if (i % 3) g.use(M.terracotta, 0xcf9673, 0.7 + g.rand() * 0.5).at(x, y, z, g.rand() * 6, () => g.box(0, 0, 0, 0.09 + g.rand() * 0.08, 0.02, 0.07 + g.rand() * 0.05), { pitch: g.rand() - 0.5, roll: g.rand() - 0.5 })
    else g.use(M.timber, 0xc4ab8c).at(x, y + 0.02, z, g.rand() * 6, () => beam(g, [-0.18, 0, 0], [0.18, 0.02, 0], 0.025, 0.025))
  }
})
add('sacks', 22, 120, (g, l) => {
  for (const [x, z, h] of [[-0.45, 0.28, 0.62], [0.02, 0.26, 0.66], [0.5, 0.3, 0.58], [0.22, 0.68, 0.55]]) g.at(x, 0, z, g.rand() * 6, () => sack(g, l, h, [0xcfbd98, 0xc3b08c, 0xd8c9a8][floor(h * 100) % 3], z > 0.6 ? 0xd8b878 : null))
}, [0.75, 0.4, 0.62, 0.42])
add('timber', 24, 180, (g, l) => {
  for (let i = 0; i < 9; i++) g.use(M.timber, BEAM[i % 4], 0.85 + g.rand() * 0.25), beam(g, [-2.0 + g.rand() * 0.3, 0.09 + floor(i / 4) * 0.17, 0.2 + (i % 4) * 0.2], [1.9 + g.rand() * 0.3, 0.09 + floor(i / 4) * 0.17, 0.2 + (i % 4) * 0.2 + (g.rand() - 0.5) * 0.08], 0.16, 0.16)
}, [2.1, 0.45, 0.5, 0.5])
add('tiles', 22, 130, (g, l) => {
  if (l) return g.use(M.terracotta, 0xd19872).box(0, 0, 0.3, 1.3, 0.55, 0.5, { skip: 'bottom' })
  for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) g.use(M.terracotta, [0xd98f68, 0xcf8159, 0xe0a37c][floor(g.rand() * 3)], 0.8 + g.rand() * 0.3).at(-0.62 + i * 0.1, j * 0.42, 0.3 + (g.rand() - 0.5) * 0.04, PI / 2, () => g.surf(4, 1, (u, v) => [0.13 * cos(PI * u) * -1, v * 0.42, 0.11 * sin(PI * u)]).surf(4, 1, (u, v) => [0.12 * cos(PI * u) * -1, v * 0.42, 0.1 * sin(PI * u)], { flip: true }))
}, [0.7, 0.3, 0.8, 0.3])
add('spolia', 26, 180, (g, l) => {
  // Pieces of an older building waiting for reuse
  g.use(M.proconnesian, 0xe4dac8).at(-0.8, 0.27, 0.6, 0.15, () => g.cyl(0, 0, 0, 0.27, 2.2, { seg: l ? 8 : 22 }), { roll: -PI / 2 })
  g.use(M.marble, 0xe0d6c4).at(-1.35, 0, 0.55, 0.5, () => (g.box(0, 0, 0, 0.62, 0.2, 0.62, { bevel: l ? 0 : 0.02 }), g.lathe([[0.3, 0.2], [0.28, 0.32], [0.24, 0.36], [0.25, 0.42], [0, 0.42]], { seg: l ? 8 : 20 })))
  g.at(1.1, 0, 1.0, 0.9, () => g.box(0, 0, 0, 0.9, 0.34, 0.5, { bevel: l ? 0 : 0.03 }), { roll: 0.06 })
}, [1.5, 0.45, 0.55, 0.6])
add('nets', 26, 180, (g, l) => {
  g.use(M.timber, BEAM[0])
  for (const x of [-1.6, 0, 1.6]) beam(g, [x, -1, 0], [x, 1.7, 0], 0.07, 0.07)
  beam(g, [-1.8, 1.68, 0], [1.8, 1.68, 0], 0.05, 0.05)
  // Knotted mesh hung over the pole to dry: every strand is a thin strip
  const drop = (u) => 1.45 * (0.8 + 0.14 * sin(u * 9 + 1) + 0.06 * sin(u * 23)), at = (u, v, s) => [lerp(-1.65, 1.65, u), 1.72 - drop(u) * v, s * (0.04 + 0.16 * v) + 0.05 * sin(u * 15) * v]
  const strand = (p, q, w) => { g.quad([p[0] - w, p[1], p[2]], [q[0] - w, q[1], q[2]], [q[0] + w, q[1], q[2]], [p[0] + w, p[1], p[2]]), g.quad([p[0] + w, p[1], p[2]], [q[0] + w, q[1], q[2]], [q[0] - w, q[1], q[2]], [p[0] - w, p[1], p[2]]) }
  const N = l ? 14 : 38, K = l ? 1 : 3
  for (const s of [-1, 1]) for (const d of [-1, 1]) for (let i = -8; i < N + 8; i++) {
    g.use(M.reed, 0xb59c74, 0.8 + g.rand() * 0.3)
    for (let k = 0; k < K; k++) {
      const u0 = (i + (d * 8 * k) / K) / N, u1 = (i + (d * 8 * (k + 1)) / K) / N
      if (min(u0, u1) >= 0 && max(u0, u1) <= 1) strand(at(u0, k / K, s), at(u1, (k + 1) / K, s), l ? 0.011 : 0.005)
    }
  }
  if (!l) for (let i = 0; i < 9; i++) g.use(M.planks, 0xc9b088).ball(...at(i / 8, 1, i % 2 ? 1 : -1), 0.035, { seg: 6 })
}, [1.7, 0.2, 1.7, 0])
add('hay', 34, 700, (g, l) => {
  // Haystack built in tiers round a pole, raked down so that the rain runs off
  const tiers = [[0, 1.55, 1.5], [0.95, 1.62, 1.35], [1.9, 1.25, 1.35]], n = l ? 9 : 40
  tiers.forEach(([y, r, h], i) => {
    const f = (u, v) => {
      const a = u * 2 * PI, k = 1 + (l ? 0 : 0.035 * sin(a * 7 + i * 2 + v * 5) + 0.03 * sin(a * 17 + v * 11 + i) + 0.02 * sin(a * 37 - v * 23))
      const q = r * k * (i === 2 ? cos(v * PI * 0.5) ** 0.8 : 1 - 0.32 * v * v) * (v === 0 && !l ? 0.96 + 0.06 * sin(a * 53) : 1)
      return [q * sin(a), y + h * v - (v === 0 && !l ? 0.1 * sin(a * 61) ** 2 : 0), q * cos(a)]
    }
    g.use(M.drygrass, [0xfff0c8, 0xf6e3b4, 0xffeec0][i], 1, 0.95).surf(n, l ? 2 : 7, f, { uv: (u, v) => [u * 9.4, v * 1.6] })
  })
  if (l) return
  g.use(M.timber, BEAM[0]), beam(g, [0, 3, 0], [0.04, 3.75, 0], 0.07, 0.07)
  for (let i = 0; i < 90; i++) { const a = g.rand() * 6.283, r = 1.55 + g.rand() * 0.8; g.use(M.reed, 0xf0dca0).at(r * sin(a), 0.012, r * cos(a), g.rand() * 6, () => g.box(0, 0, 0, 0.012, 0.01, 0.22 + g.rand() * 0.2, { skip: 'bottom' }), { pitch: (g.rand() - 0.5) * 0.3 }) }
}, [1.5, 1.5, 2.5, 0])
add('hives', 24, 170, (g, l) => {
  // Clay pipe hives stacked on a bench
  g.use(M.planks, WOOD[0]).box(0, 0.3, 0, 1.9, 0.05, 0.7)
  for (const s of [-1, 1]) g.use(M.rubble).box(s * 0.7, -0.2, 0, 0.25, 0.5, 0.55, { skip: 'bottom' })
  for (let i = 0; i < 9; i++) g.use(M.terracotta, 0xd3a07d, 0.8 + g.rand() * 0.3).at(-0.72 + (i % 5) * 0.36 + (i > 4 ? 0.18 : 0), 0.52 + (i > 4 ? 0.31 : 0), -0.4, 0, () => (g.cyl(0, 0, 0, 0.17, 0.8, { seg: l ? 7 : 14 })), { pitch: PI / 2 })
}, [0.95, 0.4, 1, 0])
add('stele', 24, 170, (g, l) => {
  g.use(M.marble, 0xdcd3c2).prismY([[-0.22, -0.4], [0.22, -0.4], [0.2, 0.75], [0.12, 0.88], [-0.12, 0.88], [-0.2, 0.75]], 0.1)
  if (!l) g.box(0, 0.36, 0.05, 0.05, 0.36, 0.03).box(0, 0.54, 0.05, 0.22, 0.05, 0.03)
})
add('tomb', 26, 220, (g, l) => {
  const b = l ? 0 : 0.025
  g.use(M.limestone, 0xdbd0bd).box(0, -0.5, 0, 1.0, 0.95, 2.1, { bevel: b, skip: 'bottom' })
  g.use(M.marble, 0xe2d8c8).box(0, 0.45, 0, 1.12, 0.12, 2.24, { bevel: b })
  if (!l) g.box(0, 0.57, 0, 0.1, 0.02, 1.4).box(0, 0.57, -0.3, 0.55, 0.02, 0.1)
}, [0.55, 1.1, 0.57, 0])
add('shrine', 28, 250, (g, l) => {
  // Wayside shrine with an icon and a lamp
  g.use(M.bands).box(0, -0.8, 0, 0.7, 1.95, 0.6, { skip: 'bottom' })
  g.use(M.limestone, 0xe3d8c5).box(0, 1.15, 0, 0.82, 0.08, 0.72, { bevel: l ? 0 : 0.012 })
  for (const s of [-1, 1]) g.use(M.brick).box(s * 0.28, 1.23, 0, 0.14, 0.75, 0.6)
  g.use(M.brick).box(0, 1.23, -0.24, 0.44, 0.75, 0.12)
  g.use(M.goldmosaic, 0xffe2a8, 0.8).quad([-0.17, 1.32, -0.17], [0.17, 1.32, -0.17], [0.17, 1.86, -0.17], [-0.17, 1.86, -0.17])
  if (!l) {
    g.use(M.fresco, 0x5a3a4a).shape([[-0.12, 1.33], [0.12, 1.33], [0.1, 1.56], [0.04, 1.62], [-0.04, 1.62], [-0.1, 1.56]], [], (a, b) => [a, b, -0.165])
    g.use(M.plaster, 0xc49468).shape(Array.from({ length: 12 }, (_, i) => [0.045 * cos((i * PI) / 6), 1.67 + 0.06 * sin((i * PI) / 6)]), [], (a, b) => [a, b, -0.163])
    g.use(M.flame, 0xffb45a).lathe([[0, 0], [0.012, 0.02], [0, 0.06]], { x: 0.12, y: 1.36, z: 0.05, seg: 6 })
  }
  g.at(0, 1.98, 0, () => (pantiles(g, [-0.45, 0, 0.42], [0.45, 0, 0.42], [0.45, 0.24, 0], [-0.45, 0.24, 0], { level: l, pitch: 0.18, course: 0.24 }), pantiles(g, [0.45, 0, -0.42], [-0.45, 0, -0.42], [-0.45, 0.24, 0], [0.45, 0.24, 0], { level: l, pitch: 0.18, course: 0.24 }), ridge(g, [-0.45, 0.24, 0], [0.45, 0.24, 0], l, 0.08)))
}, [0.38, 0.33, 2.1, 0])

// ------------------------------------------------------------------ yards in use

/** Door at the back or side of a house. The layout knows how high the ground is there, the model of the house does not. */
for (const k of [0, 1]) add('backdoor-' + 'ab'[k], 24, 150, (g, l) => {
  const w = k ? 0.98 : 0.86, h = k ? 1.95 : 1.82, tint = [0x9c8a78, 0x8a6f58][k]
  if (l) return g.use(M.planks, tint, 0.75).box(0, 0, 0.03, w, h, 0.06, { skip: 'back bottom' }), g.use(M.timber, BEAM[1]).box(0, h, 0.05, w + 0.44, 0.17, 0.11, { skip: 'back' }), g.use(M.limestone, 0xd9cdb9).box(0, -0.5, 0.2, w + 0.36, 0.5, 0.42, { skip: 'back bottom' }), tuck(g, 0.05, 0.002)
  g.use(M.timber, BEAM[1])
  beam(g, [-w / 2 - 0.24, h + 0.09, 0.045], [w / 2 + 0.24, h + 0.09, 0.045], 0.12, 0.18)
  for (const s of [-1, 1]) board(g, s * (w / 2 + 0.05), 0, 0, 0.11, h, 0.085)
  g.use(M.limestone, 0xd9cdb9).box(0, -0.5, 0.2, w + 0.36, 0.5, 0.42, { bevel: 0.025, skip: 'back bottom' })
  inside(g).quad([-w / 2, 0, 0.004], [w / 2, 0, 0.004], [w / 2, h, 0.004], [-w / 2, h, 0.004])
  for (let i = 0; i < 5; i++) g.use(M.planks, tint, 0.78 + g.rand() * 0.32), board(g, -w / 2 + ((i + 0.5) * w) / 5, 0.012, 0.01 + g.rand() * 0.006, w / 5 - 0.007, h - 0.02, 0.03, 'back bottom')
  g.use(M.planks, tint, 0.7)
  for (const y of [0.24, 1.5]) beam(g, [-w * 0.47, y, 0.055], [w * 0.47, y, 0.055], 0.025, 0.1, { ends: false, skip: 'l' })
  beam(g, [-w * 0.42, 0.3, 0.054], [w * 0.42, 1.44, 0.054], 0.02, 0.09, { ends: false, skip: 'l' })
  g.use(M.iron, 0x8a7c70).box(w * 0.36, 0.88, 0.07, 0.03, 0.15, 0.03)
  if (k) pantiles(g, [-w / 2 - 0.3, h + 0.34, 0.62], [w / 2 + 0.3, h + 0.34, 0.62], [w / 2 + 0.3, h + 0.58, 0], [-w / 2 - 0.3, h + 0.58, 0], { level: 0, pitch: 0.2, course: 0.32 })
  tuck(g, 0.05, 0.002)
})
add('line', 24, 150, (g, l) => {
  // Washing on a line between two posts
  g.use(M.timber, BEAM[0])
  for (const s of [-1, 1]) beam(g, [s * 1.885, -0.9, 0], [s * 1.96, 2.0, 0], 0.07, 0.07, { ends: false }), l || beam(g, [s * 1.95, 1.7, 0], [s * 2.69, -0.6, 0], 0.04, 0.04, { ends: false })
  const y = (u) => 1.92 - 0.22 * (1 - (2 * u - 1) ** 2)
  if (!l) g.use(M.reed, 0xb9a57c).tube(Array.from({ length: 13 }, (_, i) => [-1.94 + (i * 3.88) / 12, y(i / 12), 0]), 0.009, { seg: 3, caps: false })
  for (const [u, w, h, c] of [[0.12, 0.55, 0.85, 0xe3dbc9], [0.31, 0.58, 1.1, 0xd2c5a8], [0.5, 0.42, 0.55, 0xa06a58], [0.67, 0.5, 0.95, 0xded5c2], [0.87, 0.6, 1.1, 0x7d8c98]]) (u === 0.31 || u === 0.87 ? F.tunic : hanging)(g, l, -1.94 + u * 3.88, y(u) - 0.01, 0, w, h, c)
})
add('coop', 22, 120, (g, l) => {
  // Hen coop: boarded box on legs with a small thatched roof
  g.use(M.timber, BEAM[1])
  for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [a * 0.62, -0.8, b * 0.36], [a * 0.62, 1.0, b * 0.36], 0.06, 0.06, { ends: false })
  g.use(M.planks, 0xa08c76, 0.9).box(0, 0.42, 0, 1.3, 0.56, 0.78, { skip: '' })
  inside(g).quad([-0.32, 0.48, 0.396], [0.02, 0.48, 0.396], [0.02, 0.84, 0.396], [-0.32, 0.84, 0.396])
  g.use(M.reed, 0xc9b083)
  for (const s of [-1, 1]) g.at(0, 0, 0, s > 0 ? 0 : PI, () => g.quad([-0.8, 0.9, 0.58], [0.8, 0.9, 0.58], [0.8, 1.36, 0], [-0.8, 1.36, 0]).quad([0.8, 0.84, 0.58], [-0.8, 0.84, 0.58], [-0.8, 1.28, 0], [0.8, 1.28, 0]).quad([-0.8, 0.84, 0.58], [0.8, 0.84, 0.58], [0.8, 0.9, 0.58], [-0.8, 0.9, 0.58]))
  for (const s of [-1, 1]) g.use(M.planks, 0xa08c76, 0.8).poly(s > 0 ? [[0.65, 0.98, 0.39], [0.65, 0.98, -0.39], [0.65, 1.28, 0]] : [[-0.65, 0.98, -0.39], [-0.65, 0.98, 0.39], [-0.65, 1.28, 0]])
  if (!l) g.use(M.planks, 0xb39d84), beam(g, [-0.15, 0, 1.15], [-0.15, 0.46, 0.42], 0.24, 0.03), Array.from({ length: 5 }, (_, i) => beam(g, [-0.27, 0.08 + i * 0.085, 1.02 - i * 0.135], [-0.03, 0.08 + i * 0.085, 1.02 - i * 0.135], 0.02, 0.02))
}, [0.65, 0.4, 1.2, 0])
add('shade', 26, 180, (g, l) => {
  // Reed roof on posts over a bench: where work is done in summer
  g.use(M.timber, BEAM[0])
  for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [a * 1.457, -1.1, b * 1.05], [a * 1.42 + (g.rand() - 0.5) * 0.06, 2.2 + (b < 0 ? 0.18 : 0), b * 1.05], 0.09, 0.09, { ends: false })
  for (const b of [-1, 1]) beam(g, [-1.75, 2.24 + (b < 0 ? 0.18 : 0), b * 1.05], [1.75, 2.24 + (b < 0 ? 0.18 : 0), b * 1.05], 0.08, 0.09)
  if (!l) for (let i = 0; i < 7; i++) beam(g, [-1.6 + i * 0.533, 2.47, -1.4], [-1.6 + i * 0.533 + (g.rand() - 0.5) * 0.1, 2.27, 1.4], 0.05, 0.05)
  const f = (h) => (u, v) => [lerp(-1.8, 1.8, u), lerp(2.29, 2.5, v) + h + 0.02 * sin(u * 23 + v * 9), lerp(1.45, -1.45, v) + 0.06 * sin(u * 31) * (1 - v)]
  g.use(M.reed, 0xcdb88c, 0.95).surf(l ? 2 : 14, l ? 1 : 5, f(0.05), { uv: (u, v) => [v * 2.9, u * 3.6] }).surf(l ? 2 : 14, l ? 1 : 5, f(0), { flip: true, uv: (u, v) => [v * 2.9, u * 3.6] })
  g.at(0, 0, -0.5, () => table(g, l, 1.7, 0.6, 0.72, WOOD[2], 0.6))
  if (!l) g.at(-0.4, 0.72, -0.5, () => basket(g, 0, 0.18, 0.13, 'olive')), pot(g, 0, 0.3, 0.72, -0.45, 0.09, { plant: false }), g.at(1.0, 0, 0.5, () => basket(g, l, 0.27, 0.36))
}, [0.9, 0.35, 0.75, -0.5])
add('oven', 24, 160, (g, l) => {
  // Domed clay oven on a stone base, black round the mouth
  g.use(M.rubble, 0xeadfce).box(0, -0.4, 0, 1.5, 0.95, 1.4, { bevel: l ? 0 : 0.03, skip: 'bottom' })
  g.use(M.plaster, 0xb99f80, 0.95).at(0, 0.55, -0.05, () => g.lathe([[0.64, 0], [0.63, 0.2], [0.54, 0.42], [0.34, 0.59], [0, 0.66]], { seg: l ? 8 : 22, crease: 1 }))
  g.use(M.plaster, 0x1b1511, 1, 0.3).at(0, 0.56, 0.6, () => g.shape([[-0.2, 0], [0.2, 0], [0.2, 0.18], [0.12, 0.31], [0, 0.35], [-0.12, 0.31], [-0.2, 0.18]], [], (a, b) => [a, b, 0]))
  if (!l) g.use(M.plaster, 0x8d775f).at(0, 0.56, 0.55, () => { for (let i = 0; i < 7; i++) { const a = (i / 6) * PI; g.box(-0.25 * cos(a), 0.12 + 0.24 * sin(a) - 0.05, 0, 0.12, 0.11, 0.14, { bevel: 0.02 }) } })
}, [0.75, 0.7, 1.1, 0])
add('dung', 22, 130, (g, l) => {
  g.use(M.soil, 0x9a8264, 0.8)
  g.surf(l ? 7 : 20, l ? 2 : 6, (u, v) => { const a = u * 2 * PI, r = 1.15 * (1 - v) * (1 + 0.12 * sin(a * 3 + 1) + 0.05 * sin(a * 7)); return [r * sin(a), 0.62 * sin(v * PI * 0.5) ** 0.8 + 0.03 * sin(a * 5 + v * 9) - 0.05 * (1 - v), r * cos(a)] }, { uv: (u, v) => [u * 5, v * 1.4] })
  if (!l) for (let i = 0; i < 50; i++) { const a = g.rand() * 6.283, r = 0.3 + g.rand() * 1.1; g.use(M.reed, 0xd9c48c).at(r * sin(a), max(0.01, 0.56 * (1 - r / 1.15)) + 0.03, r * cos(a), g.rand() * 6, () => g.box(0, 0, 0, 0.012, 0.01, 0.2 + g.rand() * 0.15, { skip: 'bottom' }), { pitch: (g.rand() - 0.5) * 0.7 }) }
})
add('tubs', 22, 130, (g, l) => {
  // Laundry: two tubs, a bench, a jug
  const tub = (x, z, r) => (g.use(M.planks, 0xa58f77, 0.9).lathe([[r * 0.9, 0], [r, 0.42], [r * 0.94, 0.42], [r * 0.9, 0.2]], { x, z, seg: l ? 8 : 18, crease: 0.9 }), g.use(M.wetstone, 0x5d6a62, 0.7).lathe([[r * 0.93, 0.33], [0, 0.33]], { x, z, seg: l ? 8 : 18 }), l || g.use(M.timber, 0xcbb291).lathe([[r * 0.985 + 0.012, 0.3], [r * 0.99 + 0.012, 0.34]], { x, z, seg: 18 }))
  tub(-0.5, 0.1, 0.42), tub(0.45, 0.25, 0.34)
  table(g, l, 1.1, 0.4, 0.5, WOOD[0], 0.4)
  g.at(1.05, 0, -0.1, () => amphora(g, l, 0.5))
  if (!l) g.at(-1.1, 0, 0.3, () => basket(g, l, 0.24, 0.26, 0xe6dcc6))
}, [0.95, 0.45, 0.5, 0.1])
add('chopping', 22, 120, (g, l) => {
  // Chopping block with split logs about
  g.use(M.timber, 0xc7ad8e).cyl(0, 0, 0, 0.24, 0.42, { seg: l ? 7 : 14 })
  if (!l) g.use(M.timber, 0xd9c2a2), beam(g, [0.05, 0.5, 0.02], [0.52, 0.86, 0.2], 0.035, 0.035), g.use(M.iron, 0x9a9088).at(0.02, 0.41, 0.01, 0.4, () => g.box(0, 0, 0, 0.16, 0.12, 0.03))
  for (let i = 0; i < (l ? 7 : 22); i++) { const a = g.rand() * 6.283, r = 0.45 + g.rand() * 0.9; g.use(M.timber, BEAM[i % 4], 0.8 + g.rand() * 0.4).at(r * sin(a), 0.05, r * cos(a), g.rand() * 6, () => beam(g, [-0.2, 0, 0], [0.2, 0.01, 0], 0.09, 0.08)) }
}, [0.26, 0.26, 0.45, 0])
add('pithoi', 24, 140, (g, l) => {
  // Storage jars sunk into the ground, with stone lids
  for (const [x, z, r] of [[-0.75, 0, 0.36], [0.05, 0.25, 0.4], [0.85, -0.05, 0.34]]) {
    g.use(M.terracotta, 0xcf9573, 0.85 + g.rand() * 0.2).lathe([[r * 1.2, -0.2], [r * 1.15, 0.08], [r * 0.8, 0.24], [r * 0.86, 0.34], [r * 0.7, 0.34]], { x, z, seg: l ? 8 : 20, crease: 0.9 })
    g.use(M.limestone, 0xd8ccb8).cyl(x, 0.34, z, r * 0.92, 0.07, { seg: l ? 7 : 14 })
  }
  if (!l) pot(g, 0, 0.45, 0, 0.75, 0.1, { plant: false })
}, [1.15, 0.45, 0.4, 0.1])
add('rack', 22, 130, (g, l) => {
  // Trestle with herbs and dyed yarn hung up to dry
  g.use(M.timber, BEAM[0])
  for (const s of [-1, 1]) for (const b of [-1, 1]) beam(g, [s * 1.05, -0.6, b * 0.481], [s * 1.05, 1.62, b * 0.03], 0.05, 0.05, { ends: false })
  beam(g, [-1.25, 1.62, 0], [1.25, 1.62, 0], 0.05, 0.05)
  for (let i = 0; i < 9; i++) {
    const c = [0x9a5f4c, 0xb99a5e, 0x838765, 0x6f8190, 0xd8ccb2][floor(g.rand() * 5)], x = -0.95 + i * 0.24 + (g.rand() - 0.5) * 0.06, h = 0.42 + g.rand() * 0.16
    if (l) g.use(M.cloth, c, 0.9).box(x, 1.62 - h, 0, 0.09, h, 0.05, { skip: 'top bottom' })
    else if (i % 4 === 2) g.use(M.reed, 0xb9a57c), beam(g, [x, 1.64, 0], [x, 1.5, 0], 0.03, 0.03, { ends: false }), F.bush(g, 0, x, 1.16, 0, 0.09, 0.36, 0x9fa070, 40)
    else F.hank(g, x, 1.62, 0, h, c)
  }
}, [1.1, 0.35, 1.6, 0])

lanes(add, { basket, amphora, barrel })

// ------------------------------------------------------------------ enclosures, laid out in runs

const coping = (g, l, L, y, t) => {
  for (const s of [1, -1]) {
    const a = [-L / 2 * s, y, (t / 2 + 0.12) * s], b = [L / 2 * s, y, (t / 2 + 0.12) * s], c = [L / 2 * s, y + 0.17, 0], d = [-L / 2 * s, y + 0.17, 0]
    pantiles(g, a, b, c, d, { level: l, course: 0.4 })
    // underside of the tiles that stand out over the wall
    const z0 = (t / 2 - 0.01) * s, z1 = (t / 2 + 0.115) * s
    g.use(M.terracotta, 0x9c6a50, 0.7, 0.6).quad([a[0], y - 0.004, z0], [b[0], y - 0.004, z0], [b[0], y - 0.004, z1], [a[0], y - 0.004, z1])
  }
  ridge(g, [-L / 2, y + 0.18, 0], [L / 2, y + 0.18, 0], l, 0.1)
}
/** Yard walls belly and sink between their ends, where the next piece takes over. */
const slack = (L, h, seed, fn) => (g, l) => {
  const all = g.b, first = all.pos.length / 3, b = (g.b = new all.constructor())
  fn(g, l)
  if (l < 2) split(relax(b, l ? 3 : 1.3), l ? 3 : 1.3)
  bend(b, (x, y, z) => {
    const e = max(0, 1 - ((2 * x) / L) ** 4), t = clamp(y / h, 0, 1.2), w = 1.9 + (seed % 3) * 0.3
    return [0, e * t * t * (-0.045 - 0.045 * sin(x * w + seed) - 0.02 * sin(x * w * 2.3 + seed * 2)), e * (0.06 * sin(x * w * 0.7 + seed * 3) * t * t + 0.03 * sin(x * w + seed) * sin(PI * min(1, t)) + 0.012 * sin(x * 4 + y * 3 + seed) * min(1, t * 3))]
  })
  for (const k of ['pos', 'nor', 'uv', 'col', 'mat']) for (const v of b[k]) all[k].push(v)
  for (const i of b.idx) all.idx.push(first + i)
  g.b = all
}
const wall3 = (name, L, h, skin, cope) => add(name, 22, 1e9, slack(L, h, name.length * 1.7 + h, (g, l) => {
  const t = 0.4
  for (const s of [0, PI]) g.at(s ? L / 2 : -L / 2, 0, s ? -t / 2 : t / 2, s, () => F.facade(g, l > 0 ? 1 : 0, L, 0, h, [], { ...skin, seed: 5 + s }))
  g.use(M.rubble, 0xf0e4d4).box(0, -2.2, 0, L, 2.215, t + 0.05, { skip: 'bottom' })
  for (const s of [-1, 1]) g.use(M.rubble).quad(...(s > 0 ? [[L / 2, 0, t / 2], [L / 2, 0, -t / 2], [L / 2, h, -t / 2], [L / 2, h, t / 2]] : [[-L / 2, 0, -t / 2], [-L / 2, 0, t / 2], [-L / 2, h, t / 2], [-L / 2, h, -t / 2]]))
  if (cope) coping(g, l, L, h, t)
  else {
    g.use(M.rubble, 0xe2d6c5)
    // The stones on top are of all widths and lie in a bed of mortar: without it one looks between them into the hollow wall.
    g.quad([-L / 2, h, t / 2], [L / 2, h, t / 2], [L / 2, h, -t / 2], [-L / 2, h, -t / 2])
    if (!l) for (let i = 0, x = -L / 2; x < L / 2 - 0.05; i++) {
      const w = Math.min(0.24 + g.rand() * 0.3, L / 2 - x)
      g.use(M.rubble, 0xe2d6c5, 0.75 + g.rand() * 0.35).at(x + w / 2, h - 0.05, 0, (g.rand() - 0.5) * 0.3, () => g.box(0, 0, 0, w - 0.01, 0.07 + g.rand() * 0.14, t * (0.72 + g.rand() * 0.36), { bevel: 0.035, skip: 'bottom' }), { roll: (g.rand() - 0.5) * 0.12 })
      x += w
    }
  }
}), null, { mid: 90 })
wall3('wall-a', 3, 2.2, { mat: M.plasterWorn, peel: 0 }, true)
wall3('wall-b', 3, 1.9, { mat: M.rubble, peel: 0 }, false)
wall3('wall-c', 3, 2.4, { mat: M.brick, peel: 0 }, true)
wall3('wall-low', 3, 0.95, { mat: M.rubble, tint: 0xeee4d6, peel: 0 }, false)
wall3('wall-a-long', 9, 2.2, { mat: M.plasterWorn, peel: 0 }, true)
wall3('wall-b-long', 9, 1.9, { mat: M.rubble, peel: 0 }, false)
wall3('wall-c-long', 9, 2.4, { mat: M.brick, peel: 0 }, true)
wall3('wall-low-long', 9, 0.95, { mat: M.rubble, tint: 0xeee4d6, peel: 0 }, false)
// Beyond 90 m walls are plain slabs.
for (const p of list.filter((p) => p.mid)) {
  const L = p.name.endsWith('-long') ? 9 : 3, h = { 'p-wall-a': 2.35, 'p-wall-b': 1.92, 'p-wall-c': 2.55, 'p-wall-low': 0.97 }[p.name.replace('-long', '')]
  p.lods[1].far = 90
  p.lods.push({ far: 1500, build: (g) => (g.use(p.name.startsWith('p-wall-c') ? M.brick : p.name.startsWith('p-wall-a') ? M.plasterWorn : M.rubble).box(0, -1, 0, L, h + 1, 0.4, { skip: 'bottom left right' })) })
}
add('gate', 24, 400, (g, l) => {
  const o = { x: 0.9, y: 0, w: 1.25, h: 1.95, v: 0.3 }
  for (const s of [-1, 1]) g.use(M.rubble).box(s * 0.76, -2, 0, 0.3, 4.35, 0.5, { skip: 'bottom' })
  g.use(M.timber, BEAM[2]).box(0, 2.0, 0, 1.8, 0.2, 0.46)
  g.at(-0.9, 0, 0.16, () => F.doorFill(g, l, o, { style: 'none', tint: 0xa38f79, step: 0.1 }))
  g.at(0.9, 0, -0.16, PI, () => F.doorFill(g, l, o, { style: 'none', tint: 0xa38f79, step: 0 }))
  g.at(0, 0, 0, () => coping(g, l, 1.95, 2.34, 0.5))
}, null)
add('wattle', 24, 300, (g, l) => {
  // Bundles of withies woven round the stakes, each row on the other side of them than the one below
  const STEP = 0.58, rows = l ? 1 : 12, tint = [0xb5ab98, 0xa79a83, 0xbcb09a]
  for (let r = 0; r < rows; r++) {
    const y = (r * 1.04) / rows, h = 1.04 / rows, ph = g.rand() * 9, to = r % 2 ? 1 : -1, last = r === rows - 1, shade = 0.92 + g.rand() * 0.24
    const f = (s) => (u, v) => {
      const x = lerp(-1.5, 1.5, u), belly = l ? 1 : sqrt(max(0, 1 - (2 * v - 1) ** 2))
      return [x, y + h * (v * 1.12 - 0.06) + (l ? 0.04 * v * sin(u * 19) : 0.012 * sin(x * 2.3 + ph) + (last ? 0.03 * v * sin(x * 5 + ph) : 0)), (l ? 0 : to * 0.034 * cos((PI * (x + 1.45)) / STEP)) + s * 0.02 * belly]
    }
    // The grain of the reed runs along the row
    for (const s of [1, -1]) g.use(M.reed, tint[r % 3], shade).surf(l ? 4 : 10, l ? 1 : 2, f(s), { flip: s < 0, uv: (u, v) => [r * 0.31 + v * (l ? 1.04 : 0.15), ph + u * 3] })
  }
  if (!l) for (let i = 0; i <= 5; i++) g.use(M.timber, BEAM[0]), beam(g, [-1.45 + i * STEP, -0.4, 0], [-1.45 + i * STEP + (g.rand() - 0.5) * 0.06, 1.12 + g.rand() * 0.2, 0], 0.045, 0.045)
})
// One step of a stepped lane, 3 m wide, its front edge at z = 0, rising to +y; tread runs back (−Z).
// One long step of a public flight, front at z = 0, top at y = 0. The nosing is worn.
add('stair', 34, 260, (g, l) => {
  g.use(M.proconnesian, 0xd8d3c9, 0.98)
  g.at(0, 0, -0.27, 0, () => g.box(0, -0.4, 0, 3, 0.4, 0.54, { bevel: l ? 0 : 0.022, skip: 'bottom' }))
})
add('step', 26, 170, (g, l) => {
  let x = -1.5
  while (x < 1.45) {
    const w = l ? 3 : Math.min(0.5 + g.rand() * 0.7, 1.5 - x)
    g.use(M.limestone, 0xd3c6b2, 0.85 + g.rand() * 0.22).at(x + w / 2, 0, -0.22, 0, () => g.box(0, -0.35 + (g.rand() - 0.5) * 0.02, 0, w - 0.015, 0.35, 0.44 + (l ? 0 : g.rand() * 0.05), { bevel: l ? 0 : 0.03, skip: 'bottom' }))
    x += w
  }
})
