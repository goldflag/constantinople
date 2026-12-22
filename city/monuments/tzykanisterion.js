// The Tzykanisterion, the polo ground of the palace. Basil I moved it here, east of his New Church, about 880 and joined the two by long porticoes
// with a garden between them (Theophanes Continuatus, Bonn 328-9). Tzykanion was played on horseback with a stick that ended in a
// stringed net and a leather ball the size of an apple (Kinnamos VI.5). Place after Mango and Kostenec; size, stand and walls are
// conjecture. Local frame: field level y = 0 (14 m), −X = the palace, +X = the sea.
import { M } from '../kit/materials.js'
import { PI, TAU, atan2, cos, hypot, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, band, portico, reach, rect, retaining, slab, yard } from './palace/lib.js'
import { bench } from './palace/garden.js'
import { groundOf, relative } from './palace/ground.js'
import { coveredWay } from './palace/lower.js'

export default function build(m) {
  const L = new Local(m, 'tzy'), G = groundOf('tzykanisterion'), box = { x0: -28.4, x1: 27.4, z0: -65, z1: 65 }
  P.column(m, 'tzy-col', { h: 3.7, r: 0.22, shaft: M.limestone, tint: 0xe9dcc6, kind: 'ionic', cap: 0.34, impost: 0.32, base: 0.25 })
  // Field of beaten earth and thin grass, worn along the middle.
  L.part('field', { far: 1500, solid: true, shadow: false }, (g) => {
    slab(g, rect(-23.6, -64.9, 27.3, 64.9), -0.7, 0.02, M.drygrass, 0xf2f2e2)
    g.use(M.dirt, 0xf3e2cc)
    for (const [x, z, r, s] of [[2, -57, 5.5, 1], [2, 57, 5.5, 1], [2, 0, 9, 1.9], [-8, 24, 5, 1.6], [11, -27, 6, 1.5]]) g.poly(Array.from({ length: 30 }, (_, i) => { const a = (i * TAU) / 30, q = r * (0.86 + 0.14 * sin(a * 3 + x) + 0.06 * sin(a * 7)); return [x + q * sin(a), 0.035, z + q * cos(a) * s] }))
    slab(g, rect(-28.4, -65, -23.5, 65), -0.7, 0.5, M.paving, 0xf1e9da)
    g.use(M.marble, 0xe6dfd0).box(-23.3, 0, 0, 0.5, 0.26, 129.8, { bevel: 0.02 })
  })
  yard(L, 'field', { ...box, h: 3.0, foot: 1, t: 0.7, sides: [0, 2, 3], doors: [{ side: 0, at: 6, w: 3.4, h: 2.6, y: 0.02, open: 1.5 }, { side: 2, at: 6, w: 3.4, h: 2.6, y: 0.02, open: 0 }] })
  L.part('coping', { far: 260 }, (g) => { g.use(M.marble, 0xe9e2d4); for (const [x, z, w, d] of [[-0.5, 65.35, 57.2, 0.95], [-0.5, -65.35, 57.2, 0.95], [27.75, 0, 0.95, 131.6]]) g.box(x, 3, z, w, 0.16, d, { bevel: 0.03 }) })
  // Palace side: a stand of three steps under a portico, with the box for the emperor in the middle.
  L.part('stand-wall', { far: 1500, solid: true }, (g) => { g.use(M.bands, 0xf0dcc8).wallBetween([-29.2, -65.8], [-29.2, 65.8], -2.6, 10.4, 0.8, [{ x: 65.8 + 52, y: 0.5, w: 2.6, h: 3.8 }], { mats: { back: [M.plaster, 0xf2e6d2] } }) })
  portico(L.sub('stand', -28.4, 0.5, 65, PI / 2), 'pt', { len: 130, depth: 4.2, bays: 30, h: 3.7, column: 'tzy-col', rise: 1.15, far: 900, tile: 45 })
  L.part('steps', { far: 300, solid: true }, (g) => { for (const [a, b] of [[-64, -6.5], [6.5, 50], [54, 64]]) for (let i = 0; i < 2; i++) g.use(M.marble, 0xe6dfd0).box(-27.6, 0.5, (a + b) / 2, 1.5 - i * 0.7, 0.42 * (i + 1), b - a, { bevel: 0.02, skip: 'bottom' }) })
  L.part('box', { far: 420, solid: true }, (g) => {
    slab(g, rect(-28.2, -5, -23.2, 5), 0.4, 1.5, M.marble, 0xf0e9da)
    for (const s of [-1, 1]) g.at(-24.9, 0.5, s * 6.55, s > 0 ? 0 : PI, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 2.4, 6, 1 / 6, 0.26, { bevel: 0.015 }))
    g.at(-23.4, 1.5, 0, PI / 2, () => P.parapet(g, 9.6, { h: 1, every: 1.9 }))
    g.at(-26.6, 1.5, 0, PI / 2, () => { g.use(M.marble, 0xf4eddf).box(0, 0, 0, 1.5, 0.46, 0.75, { bevel: 0.02 }).box(0, 0.46, -0.32, 1.5, 0.9, 0.12, { bevel: 0.02 }); g.use(M.cloth, 0x6f2146).box(0, 0.46, 0.04, 1.3, 0.1, 0.6, { bevel: 0.03 }) })
    g.use(M.cloth, 0x7a2038).surf(24, 1, (u, v) => [-28.15 + 0.05 * sin(u * TAU * 9), 1.5 + v * 2.9, 3 - u * 6])
  })
  // Terrace wall above the shore, and the ends of the terrace.
  L.part('terrace', { far: 3000, solid: true }, (g) => {
    g.at(28.1, 0, 66, PI / 2, () => retaining(g, 132, 8.4, { bay: 6, foot: 1.6 }))
    g.at(-29.2, 0, 65.72, () => retaining(g, 57.3, 2.6, { bay: 5.7, arcade: false }))
    g.at(28.1, 0, -65.72, PI, () => retaining(g, 57.3, 2.6, { bay: 5.7, arcade: false }))
  })
  // Goals, sticks and balls.
  L.part('gear', { far: 200 }, (g) => {
    for (const z of [-62.5, 62.5]) for (const x of [-2.5, 6.5]) g.use(M.timber, 0xb08a62).cyl(x, 0, z, 0.07, 3.1, { seg: 8 }).use(M.cloth, z > 0 ? 0x2f4f8f : 0x8a2a25).quad([x, 2.4, z], [x + 0.75, 2.45, z + 0.1], [x + 0.72, 2.95, z + 0.08], [x, 3.0, z]).quad([x, 3.0, z], [x + 0.72, 2.95, z + 0.08], [x + 0.75, 2.45, z + 0.1], [x, 2.4, z])
    g.at(-24.2, 0.5, 12, PI / 2, () => { g.use(M.timber, 0x9a7450); for (const y of [0.5, 1.2]) g.box(0, y, 0.1, 3, 0.07, 0.07); for (const x of [-1.4, 1.4]) g.box(x, 0, 0.1, 0.09, 1.35, 0.09); for (let i = 0; i < 7; i++) { const x = -1.2 + i * 0.4; g.tube([[x, 0.02, 0.42], [x + 0.04, 1.45, 0.12]], 0.016, { seg: 5 }); g.lathe([[0.1, -0.01], [0.125, 0], [0.1, 0.01], [0.1, -0.01]], { x: x + 0.04, y: 1.52, z: 0.12, seg: 12 }) } })
    for (let i = 0; i < 6; i++) g.use(M.cloth, 0x8a5a3a).ball(-23.9 + 0.12 * i, 0.55, 10.2 - (i % 2) * 0.12, 0.05, { seg: 8, rows: 6 })
    for (const z of [-40, -20, 24, 40]) g.at(-24.6, 0.5, z, PI / 2, () => bench(g))
  })
  // Covered way up to the terrace of the New Church.
  const [nx, , nz, na] = relative('nea-ekklesia', 'tzykanisterion'), at = (x, z) => [nx + x * cos(na) + z * sin(na), nz - x * sin(na) + z * cos(na)], A = at(-16, -26), B = [-30.6, 52], len = hypot(B[0] - A[0], B[1] - A[1]), yaw = -atan2(B[1] - A[1], B[0] - A[0])
  coveredWay(L.sub('way', A[0], 3.0, A[1], yaw), 'way', { len, drop: 2.5, flights: 2, steps: 8, column: 'tzy-col', h: 3.4, ground: (u, z) => G(A[0] + u * cos(yaw) + z * sin(yaw), A[1] - u * sin(yaw) + z * cos(yaw)) - 3.0 })
  L.part('way-start', { far: 900, solid: true, shadow: false }, (g) => slab(g, [[-18.7, -25.3], [-13.4, -25.3], [-13.4, -28.6], [-18.7, -28.6]].map(([x, z]) => at(x, z)), 0.4, 2.99, M.marblefloor, 0xe6ddcd))
  L.part('way-end', { far: 900, solid: true, shadow: false }, (g) => slab(g, rect(-34.5, 48.8, -28.6, 55), -2.6, 0.5, M.marblefloor, 0xe6ddcd))
  L.part('way-trim', { far: 200 }, (g) => band(g, [[-29.2, -65], [-29.2, 48]], 9.2, 0.3, { closed: false, flip: true }))
  L.zone('Tzykanisterion', rect(-29, -66, 28, 66), -1, 12)
  L.stop('tzykanisterion', { title: 'The Tzykanisterion', x: -25.8, y: 0.5, z: 30, yaw: 0.9, pitch: -0.03, note: 'Polo ground of the emperors: riders drove a leather ball with netted sticks. Alexander, emperor in 912-13, died after a game. Size and stand are conjecture.' })
  reach(m, /col/, 1000)
  m.extra('trees', [['cypress', -34, 30, 13], ['cypress', -34, 10, 12], ['cypress', -34, -10, 13], ['cypress', -34, -30, 12], ['cypress', -34, -50, 13], ['plane', -36, 64, 13]])
}
