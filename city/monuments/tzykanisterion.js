// The Tzykanisterion, the polo ground of the palace. Basil I moved it here, east of his New Church, about 880 and joined the two by long porticoes
// with a garden between them (Theophanes Continuatus, Bonn 328-9). Tzykanion was played on horseback with a stick that ended in a
// stringed net and a leather ball the size of an apple (Kinnamos VI.5). Place after Mango and Kostenec; size, stand and walls are
// conjecture. Local frame: field level y = 0 (14 m), −X = the palace, +X = the sea.
import { M } from '../kit/materials.js'
import { PI, atan2, cos, hypot, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, band, portico, reach, rect, retaining, slab, yard } from './palace/lib.js'
import { bench } from './palace/garden.js'
import { groundOf, relative } from './palace/ground.js'
import { coveredWay } from './palace/lower.js'
import { BLUE, CRIMSON, PURPLE, carpet, furnish, velum } from './palace/court.js'
import { turf } from './palace/polo-turf.js'

export default function build(m) {
  const L = new Local(m, 'tzy'), G = groundOf('tzykanisterion'), box = { x0: -28.4, x1: 27.4, z0: -65, z1: 65 }
  P.column(m, 'tzy-col', { h: 3.7, r: 0.22, shaft: M.limestone, tint: 0xe9dcc6, kind: 'ionic', cap: 0.34, impost: 0.32, base: 0.25 })
  // Firm ground under the turf; what one sees lies on it (palace/polo-turf.js).
  L.part('field', { far: 1500, solid: true, shadow: false }, (g) => {
    slab(g, rect(-23.6, -64.9, 27.3, 64.9), -0.7, 0.015, M.dirt, 0xb9b09c)
    slab(g, rect(-28.4, -65, -23.5, 65), -0.7, 0.5, M.paving, 0xf1e9da)
    g.use(M.marble, 0xe6dfd0).box(-23.3, 0, 0, 0.5, 0.26, 129.8, { bevel: 0.02 })
  })
  yard(L, 'field', { ...box, h: 3.0, foot: 0, t: 0.7, fine: false, sides: [0, 2, 3], doors: [{ side: 0, at: 6, w: 3.4, h: 2.6, y: 0.02, open: 1.5 }, { side: 2, at: 6, w: 3.4, h: 2.6, y: 0.02, open: 0 }] })
  L.part('coping', { far: 260 }, (g) => { g.use(M.marble, 0xe9e2d4); for (const [x, z, w, d] of [[-0.5, 65.35, 57.2, 0.95], [-0.5, -65.35, 57.2, 0.95], [27.75, 0, 0.95, 131.6]]) g.box(x, 3, z, w, 0.16, d, { bevel: 0.03 }) })
  // Palace side: a stand of three steps under a portico, with the box for the emperor in the middle.
  L.part('stand-wall', { far: 1500, solid: true }, (g) => { g.use(M.bands, 0xf0dcc8).wallBetween([-29.2, -65.8], [-29.2, 65.8], -2.6, 10.95, 0.8, [{ x: 65.8 + 52, y: 0.5, w: 2.6, h: 3.8 }], { mats: { back: [M.plaster, 0xf2e6d2] } }) })
  portico(L.sub('stand', -28.4, 0.5, 65, PI / 2), 'pt', { len: 130, depth: 4.2, bays: 30, h: 3.7, column: 'tzy-col', rise: 1.15, far: 900, tile: 45, pics: ['stag', 'wreath', 'urn'], doors: [{ a: 11.2, b: 14.8, y: 0, h: 4.4 }] })
  L.part('steps', { far: 300, solid: true }, (g) => { for (const [a, b] of [[-64, -6.5], [6.5, 50], [54, 64]]) for (let i = 0; i < 2; i++) g.use(M.marble, 0xe6dfd0).box(-27.6, 0.5, (a + b) / 2, 1.5 - i * 0.7, 0.42 * (i + 1), b - a, { bevel: 0.02, skip: 'bottom' }) })
  L.part('box', { far: 420, solid: true }, (g) => {
    slab(g, rect(-28.2, -5, -23.2, 5), 0.4, 1.5, M.marble, 0xf0e9da)
    for (const s of [-1, 1]) g.at(-24.9, 0.5, s * 6.55, s > 0 ? 0 : PI, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 2.4, 6, 1 / 6, 0.26, { bevel: 0.015 }))
    g.at(-23.4, 1.5, 0, PI / 2, () => P.parapet(g, 9.6, { h: 1, every: 1.9 }))
  })
  // The emperor's place in the box: throne before a hanging, seats and standards for his company.
  {
    const out = { interior: false, near: 14, far: 100 }
    furnish(L, 'throne', -26.9, 1.52, 0, PI / 2, { ...out, cloth: PURPLE })
    for (const q of [-1, 1]) furnish(L, 'standard', -27.6, 1.5, q * 2.1, PI / 2, { ...out, h: 3.2 }), furnish(L, 'faldstool', -26.4, 1.5, q * 1.7, PI / 2, { ...out, cloth: CRIMSON }), furnish(L, 'settle', -27.4, 1.5, q * 3.7, PI / 2, { ...out, cloth: BLUE })
    L.part('box-cloth', { far: 90 }, (g) => { g.at(-28.1, 1.5, 0, PI / 2, () => velum(g, -2.3, 2.3, 2.95, { tint: PURPLE, lod: 1 })); g.at(-25.5, 1.502, 0, PI / 2, () => carpet(g, 5.6, 2.6, { lod: 1 })); for (const q of [-1, 1]) g.at(-23.1, 1.52, q * 2.4, PI / 2, () => g.use(M.cloth, q > 0 ? PURPLE : 0x8e2430).surf(12, 5, (u, v) => { const t = v * 1.75, over = t < 0.3; return [(u - 0.5) * 2.1, over ? 1.04 : 1.04 - (t - 0.3), over ? -0.3 + t : 0.03 + 0.03 * sin(u * 26) * v] }, { flip: true })) })
  }
  turf(m, L)
  // Hitching rails with saddles, a watering trough, jars and the grooms' things below the stand.
  m.proto('tzy-rail', [{ far: 60, build: (g) => {
    g.use(M.timber, 0xb08a62)
    for (const x of [-1.9, 0, 1.9]) g.cyl(x, 0, 0, 0.07, 1.12, { seg: 8 })
    g.tube([[-2.2, 1.05, 0], [2.2, 1.05, 0]], 0.055, { seg: 8 })
    for (const [x, t] of [[-1.05, 0x8a2f2a], [0.95, 0x2f4a7c]]) {
      g.use(M.cloth, t).surf(14, 8, (u, v) => { const f = (u - 0.5) * 2.7; return [x + (v - 0.5) * 0.78, 1.1 + 0.05 * cos(f) - Math.max(0, Math.abs(f) - 0.5) * 0.42, Math.sin(Math.max(-1.2, Math.min(1.2, f))) * 0.2] })
      g.use(M.timber, 0x6a4028).surf(12, 6, (u, v) => { const f = (u - 0.5) * 2.2, w = 2 * v - 1; return [x + w * 0.26, 1.15 + 0.11 * w * w + 0.03 * cos(f) - Math.max(0, Math.abs(f) - 0.45) * 0.26, Math.sin(f) * 0.2] })
      for (const q of [-1, 1]) { g.use(M.timber, 0x4a2c1c).tube([[x, 1.02, q * 0.21], [x + 0.01, 0.62, q * 0.23]], 0.013, { seg: 4 }); g.use(M.iron, 0x8a8078).tube([[x, 0.62, q * 0.23], [x - 0.06, 0.52, q * 0.23], [x + 0.06, 0.52, q * 0.23], [x, 0.62, q * 0.23]], 0.011, { seg: 4 }) }
    }
  } }, { far: 170, build: (g) => { g.use(M.timber, 0xb08a62); for (const x of [-1.9, 0, 1.9]) g.cyl(x, 0, 0, 0.07, 1.12, { seg: 4 }); g.box(0, 1.0, 0, 4.4, 0.1, 0.1); for (const [x, t] of [[-1.05, 0x8a2f2a], [0.95, 0x2f4a7c]]) g.use(M.cloth, t).box(x, 0.75, 0, 0.75, 0.42, 0.44) } }], { shadow: 1 })
  for (const z of [-27, -21.5, 34]) L.instance('tzy-rail', -21.6, 0.02, z, PI / 2)
  L.part('trough', { far: 160, solid: true }, (g) => g.at(-21.8, 0.02, -33.5, PI / 2, () => {
    g.use(M.marble, 0xe0d6c4).prism(rect(-1.6, -0.42, 1.6, 0.42), 0, 0.62, { holes: [rect(-1.45, -0.27, 1.45, 0.27)] })
    for (const [a, b] of [[[-1.45, 0.27], [1.45, 0.27]], [[1.45, -0.27], [-1.45, -0.27]]]) g.quad([a[0], 0.1, a[1]], [a[0], 0.62, a[1]], [b[0], 0.62, b[1]], [b[0], 0.1, b[1]])
    g.use(M.blackmarble, 0x4a6a66).quad([-1.45, 0.5, 0.27], [1.45, 0.5, 0.27], [1.45, 0.5, -0.27], [-1.45, 0.5, -0.27])
  }))
  furnish(L, 'jars', -22.2, 0.02, -36.4, PI / 2, { interior: false, far: 90 }), furnish(L, 'trestle', -24.6, 0.5, 31.5, PI / 2, { interior: false, far: 90 })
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
  coveredWay(L.sub('way', A[0], 3.0, A[1], yaw), 'way', { len, drop: 2.5, flights: 2, steps: 8, column: 'tzy-col', h: 3.4, pics: ['wreath', 'stag', 'urn'], tiles: 1, ground: (u, z) => G(A[0] + u * cos(yaw) + z * sin(yaw), A[1] - u * sin(yaw) + z * cos(yaw)) - 3.0 })
  L.part('way-start', { far: 900, solid: true, shadow: false }, (g) => slab(g, [[-18.7, -25.3], [-13.4, -25.3], [-13.4, -28.6], [-18.7, -28.6]].map(([x, z]) => at(x, z)), 0.4, 2.99, M.marblefloor, 0xe6ddcd))
  L.part('way-end', { far: 900, solid: true, shadow: false }, (g) => slab(g, rect(-34.5, 48.8, -28.6, 55), -2.6, 0.5, M.marblefloor, 0xe6ddcd))
  L.part('way-trim', { far: 200 }, (g) => band(g, [[-29.2, -65], [-29.2, 48]], 8.09, 0.3, { closed: false, flip: true }))
  L.zone('Tzykanisterion', rect(-29, -66, 28, 66), -1, 12)
  L.stop('tzykanisterion', { title: 'The Tzykanisterion', x: -25.8, y: 0.5, z: 30, yaw: 0.9, pitch: -0.03, note: 'Polo ground of the emperors: riders drove a leather ball with netted sticks. Alexander, emperor in 912-13, died after a game. Size and stand are conjecture.' })
  reach(m, /col/, 1000)
  m.extra('trees', [['cypress', -34, 30, 13], ['cypress', -34, 10, 12], ['cypress', -34, -10, 13], ['cypress', -34, -30, 12], ['cypress', -34, -50, 13], ['plane', -36, 64, 13]])
}
