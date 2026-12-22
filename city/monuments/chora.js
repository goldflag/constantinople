// Monastery in the Chora ("in the fields") before the Komnenian rebuilding: a modest domed church on piers in a walled farm of monks.
import { PI } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as Y from './churches/court.js'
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
  L.house(m, 'refectory', { x0: 8.4, x1: x1 - 0.1, z0: -9, z1: 4.6, h: 3.9, wall: RUB, inner: [M.plaster, 0xe6dbc6], roof: 'z', open: { n: [{ x: 9.8, y: 0, w: 1.1, h: 2.1, leaf: 0 }, ...[2, 5, 7.6].map((x) => ({ x, y: 1.5, w: 0.7, h: 0.9, arch: 1 }))], w: [{ x: 2.2, y: 1.6, w: 0.8, h: 0.9, arch: 1 }] } })
  m.part('yard-ground', { solid: true, far: 1000 }, (g) => { g.use(M.dirt, 0xe9dcc6).quad([x0, -0.03, z1 + 0.5], [x1, -0.03, z1 + 0.5], [x1, -0.03, z0], [x0, -0.03, z0]); g.solid = false; g.use(M.paving, 0xe6dac6).quad([-1.6, -0.005, z1 + 0.5], [6.2, -0.005, z1 + 0.5], [6.2, -0.005, c.ZN], [-1.6, -0.005, c.ZN]) })
  m.part('yard-things', { far: 200 }, (g) => {
    g.at(-5.4, 0, 13.4, () => L.wellhead(g, 0.55, 0.85))
    g.at(6.6, 0, 11.2, PI / 2, () => L.semantron(g))
    Y.bed(g, 7.2, 7, 12.2, 10.6)
    Y.bed(g, 7.2, 12.2, 12.2, 16.6)
    Y.bed(g, -8.4, 14.8, -3, 16.8)
    g.collidable(() => g.use(M.marble, 0xe3d9c7).box(3.8, 0, c.ZN + 0.42, 2.2, 0.42, 0.45, { bevel: 0.03 }).box(-3.6, 0, c.ZN + 0.42, 2.0, 0.42, 0.45, { bevel: 0.03 }))
  })
  m.extra('trees', [['cypress', -11.8, 16, 9], ['fig', 11, -13.6, 4], ['olive', 5.8, -12.6, 5], ['cypress', 12, 5.8, 8]])
  Y.grow(m, 7.2, 7, 12.2, 10.6)
  Y.grow(m, 7.2, 12.2, 12.2, 16.6, 'vines')
  Y.grow(m, -8.4, 14.8, -3, 16.8)
  m.zone('Monastery in the Chora', L.rect(x0, z0, x1, z1))
  m.stop('yard', { title: 'The Chora monastery', x: 5.4, y: 0, z: 15.8, yaw: -0.42, pitch: 0.12, note: 'Chora means the open country: the monastery lay outside the first walls. The famous mosaics date from the 14th century, so this simple church is a guess.' })
  m.stop('nave', { title: 'Chora, the church', x: 0.6, y: 0, z: 3.7, yaw: -0.06, pitch: 0.16, note: 'Painted plaster takes the place of mosaic in a poorer house. Paintings of this kind are known from Cappadocia.' })
  void P; void put
}
