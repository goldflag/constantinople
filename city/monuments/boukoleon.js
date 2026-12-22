// The palace of the Boukoleon on the sea wall above its small harbour, the maritime front of the lower Great Palace. What stands today: a wall with three
// doorways in marble frames that opened on a balcony over the sea, marble corbels, vaulted substructures and, until the railway of
// 1871, a colonnaded loggia with two marble lions (now in the Archaeological Museums). Theophilos (829-42) built much of it; Nikephoros II
// made it his castle in 969 and was murdered here that December. The name came from a statue of a lion seizing a bull on the quay.
// After Mamboury and Wiegand (1934), Mango (1995, 1997) and Kostenec. Conjecture: the wings, the court, the outer stair, all roofs.
// Local frame: +Z = the sea, floor y = 0 is 9 m above the sea; quay at −6.8.
import { M } from '../kit/materials.js'
import { PI } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, archBands, band, bank, doorFrame, portico, railing, reach, rect, retaining, slab, terraceStair } from './palace/lib.js'
import { bench, fountain, hedge, pavilion, pools } from './palace/garden.js'
import { hall } from './palace/hall.js'
import { frameFloor, roundel } from './palace/pictures.js'
import { groundOf } from './palace/ground.js'
import { lion } from './palace/lion.js'

const FRONT = 21, QUAY = -6.8, X0 = -51, X1 = 52, Z0 = -16.4

/** Scrolled marble corbel carrying a balcony that projects `d`: back at z = 0, top at y = 0. */
function corbel(g, d, w = 0.42) {
  const p = [[0, 0], [d, 0], [d, -0.16], [d - 0.08, -0.32], [d * 0.72, -0.46], [d * 0.5, -0.62], [d * 0.32, -0.86], [d * 0.16, -1.12], [0, -1.2]]
  g.at(0, 0, 0, -PI / 2, () => g.use(M.marble, 0xf0e9da).prismY([...p].reverse(), w))
}

export default function build(m) {
  const L = new Local(m, 'buk'), G = groundOf('boukoleon'), pave = [M.paving, 0xf1e9da], stone = [M.ashlar, 0xefe5d5]
  P.column(m, 'buk-col', { h: 4.0, r: 0.25, shaft: M.proconnesian, kind: 'corinthian', cap: 0.6, impost: 0.32 })
  // ---------------------------------------------------------------- the sea front below the floor
  L.part('sea-front', { far: 3000, solid: true }, (g) => {
    g.at(X0, 0, FRONT, () => retaining(g, X1 - X0, 9.6, { bay: 5.72, foot: 2.6, mat: M.ashlar, tint: 0xf2e9da, t: 1.6 }))
    g.at(X0, 0, Z0, -PI / 2, () => retaining(g, FRONT - Z0, 9.4, { bay: 6.2, foot: 1, mat: M.ashlar, tint: 0xeee4d4 }))
    g.at(X1, 0, FRONT, PI / 2, () => retaining(g, FRONT - Z0, 9.4, { bay: 6.2, foot: 1, mat: M.ashlar, tint: 0xeee4d4 }))
    g.at(X1 - 9.4, 0, Z0, PI, () => retaining(g, 53, 3, { arcade: false, foot: 0.6 }))
  })
  L.part('floor', { far: 1500, solid: true, shadow: false }, (g) => { slab(g, rect(X0 + 0.2, Z0 + 0.2, X1 - 0.2, FRONT - 0.2), -0.6, 0, ...pave); slab(g, rect(43.2, -19.4, 53.2, Z0 + 0.4), -1.6, 0, M.marblefloor, 0xe6ddcd) })
  L.part('footing', { far: 500, solid: true }, (g) => { g.use(M.ashlar, 0xe9dfcf); for (const [a, b] of [[X0, -4.6], [0.6, 28]]) g.box((a + b) / 2, QUAY - 0.4, FRONT + 0.55, b - a, 0.85, 1.1, { bevel: 0.03 }) })
  L.part('sea-gate', { far: 260 }, (g) => g.at(-2, QUAY, FRONT, () => {
    // Water gate of the palace, shut; behind it a stair climbed inside the substructure.
    g.use(M.brick, 0x1a1512).quad([-1.5, 0, 0.012], [1.5, 0, 0.012], [1.5, 3.6, 0.012], [-1.5, 3.6, 0.012])
    doorFrame(g, { x: 0, w: 2.8, h: 3.7 }, 0.02, { t: 0.42, out: 0.24 })
    g.at(0, 0, 0.16, () => P.doors(g, 2.8, 3.7, { open: 0, mat: M.iron, tint: 0xb4a79a }))
    archBands(g, [{ x: 0, y: 0, w: 3.6, h: 4.4, arch: 1 }], { w: 0.42, sill: false, double: true })
  }))
  // ---------------------------------------------------------------- hall with the loggia
  const zc = FRONT - 0.03 - 6.6, side = [-18.4, -14.9, -11.4, 11.4, 14.9, 18.4], up = [-18.4, -14.9, -11.4, -5.2, 0, 5.2, 11.4, 14.9, 18.4]
  const H = L.sub('hall', 0, 0, zc)
  hall(H, 'hall', {
    w: 44, d: 11, h: 10.6, t: 1.1, axis: 'x', rise: 2.9, marble: 0, foot: 0.4, windows: { front: up, back: up }, win: { y: 7.1, w: 1.35, h: 1.4 }, ceil: { coffer: 1.8 }, cell: 1, skin: [M.bands, 0xf4e2ce],
    doors: [...[-5.2, 0, 5.2].map((at) => ({ side: 'front', at, w: 2.5, h: 4.5, open: 1.5 })), ...side.map((at) => ({ side: 'front', at, w: 2.5, h: 3.5, arch: 1, bare: true })), { side: 'back', at: 0, w: 2.8, h: 4.5 }, { side: 'back', at: -14.9, w: 2.0, h: 3.6 }, { side: 'back', at: 14.9, w: 2.0, h: 3.6 }],
    lamps: [-15, -5, 5, 15].map((x) => [x, 4.6, 0, 16, 0.75]),
  })
  H.part('inlay', { interior: true, shadow: false }, (g) => { frameFloor(g, -21.4, -4.9, 21.4, 4.9, 0.32, M.verde); for (let i = 0; i < 7; i++) { const a = i % 2 ? M.verde : M.porphyry; roundel(g, (i - 3) * 6, 0, [[2.6, M.marble], [2.45, a], [1.6, M.marble], [1.48, M.opus], [0.6, a === M.verde ? M.porphyry : M.verde]], 0.006, 48) } })
  // Marble dressing of the front: string courses, arches and slender columns of the side loggias, the three doorways.
  L.part('front-marble', { far: 420 }, (g) => g.at(0, 0, FRONT, () => {
    for (const [y, h, o] of [[-0.24, 0.3, 0.32], [6.3, 0.34, 0.34], [10.2, 0.4, 0.42]]) band(g, [[-23, 0], [23, 0]], y, h, { kind: 'cornice', out: o, closed: false })
    archBands(g, side.map((x) => ({ x, y: 0, w: 2.5, h: 3.5, arch: 1 })), { w: 0.3, mat: M.marble, tint: 0xf2ebdc, sill: false })
    archBands(g, [-5.2, 0, 5.2].map((x) => ({ x, y: 0, w: 3.2, h: 4.75, arch: 0.5 })), { w: 0.36, sill: false, double: true })
    for (const x of [-20.15, -16.65, -13.15, -9.6, 9.6, 13.15, 16.65, 20.15]) { g.use(M.verde).cyl(x, 0.3, 0.2, 0.15, 2.85, { seg: 16, top: 0.135 }); g.use(M.marble, 0xf0e9da).box(x, 0, 0.2, 0.46, 0.3, 0.42, { bevel: 0.02 }); g.at(x, 3.14, 0.2, () => P.capital(g, 0.14, 0.36, 'corinthian', M.marble, 1)) }
  }))
  L.part('doorways', { far: 120 }, (g) => { for (const x of [-5.2, 0, 5.2]) g.at(x, 0, FRONT, () => { doorFrame(g, { x: 0, w: 2.5, h: 4.5 }, 0.03, { t: 0.5, out: 0.24 }); for (const q of [-1, 1]) g.use(M.carved, 0xf0e9da).box(q * 1.36, 0.02, 0.19, 0.13, 4.5, 0.1); g.box(0, 4.56, 0.19, 2.85, 0.13, 0.1) }) })
  railing(L, side.map((x) => [[x - 1.25, FRONT - 0.5], [x + 1.25, FRONT - 0.5]]), { h: 0.95, every: 2.5 })
  L.part('balcony', { far: 700, solid: true }, (g) => {
    slab(g, rect(-8.9, FRONT - 0.3, 8.9, FRONT + 2.3), -0.26, 0, M.marble, 0xf0e9da)
    band(g, [[-8.9, FRONT], [-8.9, FRONT + 2.3], [8.9, FRONT + 2.3], [8.9, FRONT]], -0.26, 0.26, { kind: 'cornice', out: 0.16, closed: false })
  })
  L.part('corbels', { far: 260 }, (g) => { for (let i = 0; i < 11; i++) g.at(-8.4 + i * 1.68, -0.26, FRONT, () => corbel(g, 2.05)) })
  railing(L, [[[-6.4, FRONT + 2.12], [6.4, FRONT + 2.12]], [[-8.72, FRONT + 0.1], [-8.72, FRONT + 1.0]], [[8.72, FRONT + 0.1], [8.72, FRONT + 1.0]]])
  // The two lions that ended the balcony, and a pair on the quay.
  for (const [lod, near, far] of [[0, 0, 24], [1, 24, 90], [2, 90, 600]]) L.part('lions' + lod, { near, far }, (g) => {
    for (const q of [-1, 1]) {
      g.at(q * 7.6, 0, FRONT + 1.35, 0, () => { g.use(M.marble, 0xf0e9da).box(0, 0, 0, 1.5, 0.62, 1.7, { bevel: 0.03 }); g.at(0, 0.62, 0, 0, () => lion(g.use(M.marble, 0xf0e6d4), lod), { scale: 1.55 }) })
      g.at(-2 + q * 13.4, QUAY, FRONT + 9.0, 0, () => { g.use(M.marble, 0xe9e2d4).box(0, 0, 0, 1.6, 0.35, 2.0, { bevel: 0.03 }).box(0, 0.35, 0, 1.35, 0.9, 1.75, { bevel: 0.03 }); g.at(0, 1.25, 0, 0, () => lion(g.use(M.marble, 0xe6dcc9), lod), { scale: 1.8 }) })
    }
  })
  L.collide((g) => { for (const q of [-1, 1]) { g.box(q * 7.6, 0, FRONT + 1.35, 1.5, 1.6, 1.7); g.box(-2 + q * 13.4, QUAY, FRONT + 9, 1.6, 2, 2) } })
  // ---------------------------------------------------------------- west wing, two storeys, closed
  const W = L.sub('west', -37.3, 0, FRONT - 11.5)
  hall(W, 'wing', { w: 25, d: 21, h: 12.6, roofKind: 'hip', rise: 4.2, closed: true, volume: false, floor: false, foot: 0.4, windows: { front: 7, back: 5, left: 6 }, win: { y: 7.6, w: 1.5, h: 2.0 }, doors: [{ side: 'back', at: 4, w: 2.2, h: 3.8, open: 0 }], blind: false, skin: [M.bands, 0xf4e2ce] })
  L.part('wing-lower', { far: 300 }, (g) => {
    const row = (n, len) => Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n - 0.5) * len, y: 1.3, w: 1.7, h: 2.5, arch: 1 }))
    for (const [x, z, yaw, n, len] of [[-37.3, FRONT, 0, 7, 25], [X0 + 0.02, FRONT - 11.5, -PI / 2, 6, 21]]) g.at(x, 0, z, yaw, () => {
      const o = row(n, len)
      for (const q of o) { g.use(M.brick, 0x231c18).poly([[q.x - 0.85, 1.3, 0.025], [q.x + 0.85, 1.3, 0.025], ...Array.from({ length: 13 }, (_, i) => [q.x + 0.85 * Math.cos((i * PI) / 12), 3.8 + 0.85 * Math.sin((i * PI) / 12), 0.025])]); P.glazing(g, q, 0.06) }
      archBands(g, o, { w: 0.34, double: true })
      for (const [y, h] of [[6.3, 0.34], [12.2, 0.4]]) band(g, [[-len / 2 - 1, 0], [len / 2 + 1, 0]], y, h, { kind: 'cornice', out: 0.34, closed: false })
    })
  })
  // ---------------------------------------------------------------- east terrace with its kiosk and the stair to the quay
  P.column(m, 'buk-small', { h: 3.0, r: 0.19, shaft: M.verde, kind: 'ionic', cap: 0.3, impost: 0.3, base: 0.24 })
  pavilion(L, 'kiosk', 33.5, 13.2, 7.2, 6.4, 4.8, { open: [0, 1, 2, 3], arch: 4, spring: 2.4, foot: 0, rise: 1.9, far: 1500 })
  L.part('sea-stair', { far: 1500, solid: true }, (g) => {
    g.at(29.6, QUAY, FRONT + 1.95, -PI / 2, () => terraceStair(g, 0, 0, 0, 3.6, -QUAY, { rise: 0.1636, run: 0.33, landing: 22, deep: 3, tint: 0xe2d9c9 }))
    slab(g, rect(45.2, FRONT - 0.3, 50.4, FRONT + 4.1), -11, 0, M.ashlar, 0xefe5d5)
  })
  railing(L, [[[23.2, FRONT - 0.3], [45.4, FRONT - 0.3]], [[50.2, FRONT - 0.3], [X1 - 0.3, FRONT - 0.3]], [[X1 - 0.3, FRONT - 0.3], [X1 - 0.3, Z0 + 0.3]], [[50.2, FRONT - 0.2], [50.2, FRONT + 3.9]], [[45.4, FRONT + 3.9], [50.2, FRONT + 3.9]], [[X1 - 9.6, Z0 + 0.3], [-9.6, Z0 + 0.3]], [[X0 + 0.3, -3], [X0 + 0.3, Z0 + 0.3]]])
  // ---------------------------------------------------------------- court on the landward side
  portico(L.sub('back', 22.6, 0, zc - 6.62, PI), 'pt', { len: 45.2, depth: 4, bays: 11, h: 4, column: 'buk-col', rise: 1.1, dado: false, far: 700 })
  L.part('bank', { far: 900 }, (g) => { bank(g, [[X0, Z0], [-10, Z0]], G, { D: 7, minimum: 0.5 }) })
  L.part('court', { far: 260 }, (g) => {
    g.at(0, 0, -7.6, () => fountain(g, { r: 1.9, mat: M.porphyry }))
    for (const x of [-20, 20]) { g.use(M.grass, 0xc3d0a0).prism(rect(x - 10, -12, x + 10, -3.6), 0, 0.12); hedge(g, rect(x - 10.2, -12.2, x + 10.2, -3.4), { h: 0.5 }) }
    for (const [x, z, y] of [[-7, -13.8, PI], [7, -13.8, PI], [36, 4, 0], [47, 12, -PI / 2], [47, 2, -PI / 2]]) g.at(x, 0, z, y, () => bench(g))
  })
  // ---------------------------------------------------------------- the harbour
  L.part('quay', { far: 3000, solid: true }, (g) => {
    const s = 12.4
    slab(g, [[-46, FRONT - 0.2], [-46, FRONT + 10], [-2 - s, FRONT + 10], [-2 - s, FRONT + 10.02], [-2 + s, FRONT + 10.02], [58.6, FRONT + 10], [58.6, FRONT - 0.2]], -13, QUAY, M.ashlar, 0xe6dccc)
    g.at(-2, -9.6, FRONT + 10 + 15 * 0.34, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 2 * s, 15, (9.6 + QUAY) / 15, 0.34, { bevel: 0.02 }))
    for (const q of [-1, 1]) g.use(M.marble, 0xe9e2d4).box(-2 + q * (s + 0.75), -12, FRONT + 12.4, 1.5, 12 + QUAY, 5.4, { bevel: 0.03 })
    slab(g, rect(-2 - s, FRONT + 10, -2 + s, FRONT + 16), -13, -9.62, M.ashlar, 0xd8cdbb)
  })
  L.part('quay-edge', { far: 260 }, (g) => { for (const [a, b] of [[-46, -15.9], [11.9, 58.6]]) band(g, [[a, FRONT + 10], [b, FRONT + 10]], QUAY - 0.32, 0.34, { kind: 'cornice', out: 0.16, closed: false }); g.use(M.marble, 0xd8cfbf); for (let i = 0; i < 13; i++) { const x = -43 + i * 7.6; if (x > -17 && x < 13) continue; g.lathe([[0.24, 0], [0.24, 0.42], [0.3, 0.5], [0.3, 0.6], [0.2, 0.68], [0, 0.7]], { x, y: QUAY, z: FRONT + 9.3, seg: 14 }) } })
  // ---------------------------------------------------------------- names
  L.zone('Palace of the Boukoleon', rect(X0, Z0, X1, FRONT + 2.4), -1, 20)
  L.zone('Harbour of the Boukoleon', rect(-52, FRONT + 2.4, 60, 90), -14, -3)
  L.stop('boukoleon', { title: 'The Boukoleon from its quay', x: 19, y: QUAY, z: FRONT + 9.3, yaw: -0.85, pitch: 0.16, note: 'The palace stood on the sea wall over its own small harbour. Its three marble doorways survive, the rest of this front is conjecture.' })
  L.stop('boukoleon-balcony', { title: 'The balcony of the Boukoleon', x: 0, y: 0, z: FRONT + 0.7, yaw: PI, pitch: -0.05, note: 'In December 969 Tzimiskes had himself hoisted from the sea in a basket to this palace, and murdered Nikephoros II.' })
  m.extra('trees', [['orange', -26, -7.8, 3.4], ['orange', -14, -7.8, 3.4], ['orange', 14, -7.8, 3.4], ['orange', 26, -7.8, 3.4], ['cypress', -36, -9, 12], ['cypress', -46, -9, 11], ['cypress', -36, -23, 12], ['stonepine', -20, -25, 11], ['stonepine', 6, -26, 12], ['aleppo', 38, 8, 7]])
  reach(m, /col|small|railing/, 1200)
  pools(m)
}
