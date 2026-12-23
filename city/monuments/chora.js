// Monastery in the Chora ("in the fields") before the Komnenian rebuilding: a modest domed church on piers in a walled farm of monks.
import { PI } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as Fit from './churches/fittings.js'
import * as Y from './churches/court.js'
import * as Mural from './churches/murals.js'
import * as Yard from './churches/yard.js'
import { build as church } from './churches/cross.js'
const { M, P, put } = L
const RUB = [M.rubble, 0xf0e2cc]

export default function build(m) {
  const c = church(m, {
    id: 'chora', r: 2.35, b: 1.65, e: 1.9, d: 2.5, h: 3.4, w: 0.42, t: 0.85, piers: true, gable: 'tile', roof: [M.rooftile, 0xf2e6da], wall: [M.bands, 0xeedfcb], inner: [M.plaster, 0xefe2cb], drum: { n: 8, h: 2.1, outer: [M.brick, 0xe8d2c0], cap: [M.lead, 0xe9e4da], ripple: 0.2 },
    dado: [{ h: 0.95, w: 1.2, mats: [M.proconnesian] }], floor: 'opus', cloth: 0x4d5b3a, templon: { shaft: M.proconnesian }, steps: 1, first: 2, lamps: 1.2,
  })
  const x0 = -13, x1 = 13, z0 = -17.6, z1 = 17.6
  Y.walls(m, 'yard', { x0, z0, x1, z1, wall: RUB, h: 2.7, gates: { w: [{ x: 18.6 }] } })
  m.part('cells', { far: 1000 }, (g) => { Y.cells(m, g, 'n', x0 + 0.4, -4.4, 6, RUB); Y.cells(m, g, 'e', z0 + 0.4, -12.2, 7, RUB) })
  // Refectory and kitchen on the south side.
  L.house(m, 'refectory', { x0: 8.4, x1: 12.7, z0: -9, z1: 4.6, h: 3.9, wall: RUB, inner: [M.plaster, 0xe6dbc6], roof: 'z', open: { n: [{ x: 9.8, y: 0, w: 1.1, h: 2.1, leaf: 1.35 }, ...[1.8, 4.4, 7.2, 12.2].map((x) => ({ x, y: 1.4, w: 0.95, h: 1.5, arch: 1 }))], w: [{ x: 2.2, y: 1.5, w: 1.1, h: 1.5, arch: 1 }], e: [{ x: 2.1, y: 1.5, w: 1.1, h: 1.5, arch: 1 }] } })
  m.part('yard-ground', { solid: true, far: 1000 }, (g) => { g.use(M.dirt, 0xe9dcc6).quad([x0, -0.03, z1 + 0.5], [x1, -0.03, z1 + 0.5], [x1, -0.03, z0], [x0, -0.03, z0]); g.solid = false; g.use(M.paving, 0xe6dac6).quad([-1.6, -0.005, z1 + 0.5], [6.2, -0.005, z1 + 0.5], [6.2, -0.005, c.ZN], [-1.6, -0.005, c.ZN]) })
  m.part('yard-things', { far: 200 }, (g) => {
    g.at(-5.4, 0, 13.4, () => L.wellhead(g, 0.55, 0.85))
    g.at(6.6, 0, 11.2, PI / 2, () => L.semantron(g))
    Y.bed(g, 7.2, 7, 12.2, 10.6)
    Y.bed(g, 7.2, 12.2, 12.2, 16.6)
    Y.bed(g, -8.4, 14.8, -3, 16.8)
    for (const x of [3.8, -3.6]) L.put(m, g, Fit.wallBench(m, 2.0), x, 0, c.ZN + 0.09)
    L.put(m, g, Fit.jars(m), -5.3, 0, c.ZN + 0.7, 0.4)
  })
  // The dining room: two tables, benches, painted dado, lamp; jars and a chest by the kitchen end.
  m.part('refectory-in', { interior: true }, (g) => {
    const X0 = 8.95, X1 = 12.15, Z0 = -8.45, Z1 = 4.05, xc = 10.95
    L.face(g, 's', X0, Z0, Z1, (l) => Mural.dado(g, l, [{ x: Z1 - (4.6 - 9.8) - 0.0, y: 0, w: 1.7, h: 2.6 }].map((o) => ({ ...o, x: l - (0.8 - Z0) })), { m, h: 1.05, first: 1 }))
    L.face(g, 'n', X1, Z0, Z1, (l) => { Mural.dado(g, l, [], { m, h: 1.05 }); Mural.field(g, 3.6, 1.75, 3.5, [], { sky: 0xb79f74, earth: 0x7d7a52, split: 0.12 }); Mural.row(m, g, 3.6, 1.86, 1.5, [], ['monk', 'bishop', 'monk'], { pitch: 1.2 }) })
    for (const [f, z] of [['w', Z0], ['e', Z1]]) L.face(g, f, z, X0, X1, (l) => Mural.dado(g, l, [], { m, h: 1.05, first: 2 }))
    for (const z of [-5.6, -2.0]) g.collidable(() => {
      g.use(M.planks, 0xb8946c).box(xc, 0.7, z, 0.85, 0.055, 2.7, { bevel: 0.01 }); for (const s of [-1, 1]) g.box(xc, 0, z + s * 1.05, 0.62, 0.7, 0.07, { bevel: 0.008 })
      for (const s of [-1, 1]) { g.use(M.planks, 0xc4a581).box(xc + s * 0.72, 0.4, z, 0.3, 0.05, 2.5, { bevel: 0.008 }); for (const q of [-1, 1]) g.box(xc + s * 0.72, 0, z + q * 1.0, 0.24, 0.4, 0.06, { bevel: 0.006 }) }
    })
    for (let i = 0; i < 16; i++) { const z = (i < 8 ? -5.6 : -2.0) + ((i % 4) - 1.5) * 0.6, x = xc + (i % 8 < 4 ? -1 : 1) * 0.25; g.use(M.terracotta, [0xe2b48c, 0xf0c8a4][i % 2]).lathe([[0.05, 0], [0.11, 0.055], [0.102, 0.056], [0, 0.016]], { x, y: 0.755, z, seg: 12 }) }
    for (const z of [-5.0, -1.4]) g.use(M.terracotta, 0xd0a078).lathe([[0.05, 0], [0.09, 0.09], [0.04, 0.2], [0.045, 0.24], [0, 0.2]], { x: xc, y: 0.755, z, seg: 14 })
    put(m, g, Fit.jars(m), 11.4, 0, 3.4, PI); put(m, g, Fit.chest(m), 11.75, 0, 1.4, -PI / 2); put(m, g, Fit.lectern(m), 9.7, 0, -7.6, 0.5);
    for (const z of [-6.2, -2.4, 1.6]) { put(m, g, 'glass-lamp', xc, 2.5, z); L.lampAt(m, g, xc, 2.5, z, 3) }
  })
  L.hangingLamp(m, 'glass-lamp', 1.35)
  // Graves behind the church, work and washing in the yard.
  m.part('yard-more', { far: 150 }, (g) => {
    Yard.graves(m, g, [[-4.1, -10.6, 0, 1], [3.9, -10.7, 1, 0]], -0.03)
    put(m, g, Yard.line(m), -7.0, 0, 10.6, PI / 2 + 0.1); put(m, g, Yard.trough(m), -7.2, 0, 13.2, 0.1); put(m, g, Yard.firewood(m), 6.0, 0, c.ZN - 4.4, PI / 2); put(m, g, Yard.tools(m), 12.62, 0, 11.4, -PI / 2)
    for (const [x, z, k] of [[1.2, c.ZN + 0.45, 0], [-1.2, c.ZN + 0.45, 1], [8.1, -0.1, 0], [-8.2, 7.6, 0], [8.0, 2.2, 1]]) put(m, g, Yard.pot(m, k), x, 0, z, x)
    Yard.path(g, [[-1.2, c.ZN + 1.6], [-4.6, 9.4], [-7.2, 3], [-7.0, -10.4]], 1.0, () => -0.03, { mat: M.gravel, tint: 0xe0d2ba, lift: 0.015 })
  })
  m.volume([7.8, -0.6, -9.7], [13.3, 6.2, 5.3], 0.5)
  m.extra('trees', [['cypress', -11.8, 16, 9], ['fig', 11, -13.6, 4], ['olive', 5.8, -12.6, 5], ['cypress', 12, 5.8, 8]])
  Y.grow(m, 7.2, 7, 12.2, 10.6)
  Y.grow(m, 7.2, 12.2, 12.2, 16.6, 'vines')
  Y.grow(m, -8.4, 14.8, -3, 16.8)
  m.zone('Monastery in the Chora', L.rect(x0, z0, x1, z1))
  m.stop('yard', { title: 'The Chora monastery', x: 5.4, y: 0, z: 15.8, yaw: -0.42, pitch: 0.12, note: 'Chora means the open country: the monastery lay outside the first walls. The famous mosaics date from the 14th century, so this simple church is a guess.' })
  m.stop('nave', { title: 'Chora, the church', x: 0.6, y: 0, z: 3.7, yaw: -0.06, pitch: 0.16, note: 'Painted plaster takes the place of mosaic in a poorer house. Paintings of this kind are known from Cappadocia.' })
  void P; void put
}
