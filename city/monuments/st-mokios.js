// St Mokios, by tradition a foundation of Constantine: a very large old basilica, repaired under Basil I with buttresses and mixed columns.
import { PI } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'
import * as Y from './churches/court.js'
import * as Yard from './churches/yard.js'
import * as Fit from './churches/fittings.js'
import { basilica, furnish } from './churches/basilica.js'
const { M, P, put } = L
const E = -0.12
const WALL = [M.bands, 0xe9d9c4], NEW = [M.brick, 0xf0dccc]

export default function build(m) {
  const o = {
    id: 'mk', nw: 6.6, aw: 4.8, z0: -27, z1: 13, n: 11, col: { h: 5.4, r: 0.38, shafts: [M.proconnesian, M.verde, M.giallo], kind: 'fine' }, clear: 3.6, narthex: 4.4, porch: 'doors', wall: WALL, inner: [M.plaster, 0xe9dcc6], upper: [M.plaster, 0xe6d8c0], floor: 'slab', t: 0.95,
    apse: { r: 4.9, sides: 5, h: 7.2, conch: [M.fresco, 0x3d5570], windows: { y: 3.0, w: 1.0, h: 2.6 } }, synthronon: 3, saints: ['apostle', 'bishop', 'warrior', 'monk', 'apostle'], first: 1, door: [2.3, 3.9], dado: [M.proconnesian, M.proconnesian, M.rosso, M.proconnesian], band: 'rainbow', roofTint: 0xe9ddcf,
    conch: (g, c, r) => {
      const q = new A.Painter(g, { map: c.map, edge: 0.5, q: 0.7, mat: M.fresco, gold: 0xc99a4a })
      q.at(0, 0.8, 4.8, () => A.saint(q, { kind: 'apostle', cross: true, name: null, mantle: 0x6b2c3c, tunic: 0x35557f }))
      for (const s of [-1, 1]) q.at(s * 2.7, 0.7, 4.0, () => A.saint(q, { kind: s < 0 ? 'warrior' : 'bishop', name: null, mantle: s < 0 ? 0x9b3a35 : 0xd9cfc0 }))
      q.at(-r * 1.5, 0.05, 1, () => A.border(q, r * 3, 0, 0.45, 'scroll'))
    },
  }
  const k = basilica(m, o)
  furnish(m, o, k, { d: 6, templon: { shaft: M.proconnesian, n: 4 }, ambo: -10, lamps: 4 })
  buttresses(m, k)
  const X = 17.2, z0 = k.Z2, z1 = 35.6
  L.column(m, 'mk-court', { h: 3.6, r: 0.25, shaft: M.proconnesian, kind: 'cistern' })
  Y.walls(m, 'court-wall', { x0: -X, z0: z0 - 0.4, x1: X, z1, h: 5.8, t: 0.7, wall: WALL, skip: 'e', close: k.XO - 0.2, porch: false, gates: { w: [{ x: X, w: 2.8, h: 3.2 }, { x: X - 7, w: 1.6, h: 2.6 }, { x: X + 7, w: 1.6, h: 2.6 }] } })
  Y.portico(m, 'court-walk', { x0: -X + 0.7, x1: X - 0.7, z0, z1: z1 - 0.7, d: 3.4, h: 3.6, col: 'mk-court', sides: 'nsw', goods: { w: [[0, 2.8, 3.2], [-7, 1.6, 2.6], [7, 1.6, 2.6]] }, skip: ([x, , z]) => (Math.abs(x) < 1 && z > 30) })
  m.part('court-ground', { solid: true, far: 1200 }, (g) => { g.use(M.paving, 0xe4d8c4).quad([-X, 0, z1 + 1.4], [X, 0, z1 + 1.4], [X, 0, z0 - 0.4], [-X, 0, z0 - 0.4]) })
  m.part('court-things', { far: 240 }, (g) => {
    g.at(5.6, 0, (z0 + z1) / 2 - 1, () => L.wellhead(g, 0.8, 0.9))
    g.at(-7.4, 0, z0 + 2, 0, () => L.semantron(g))
    // Fallen drums and an old capital kept since the earthquake.
    for (const [x, z, a, l] of [[-6.4, 27.6, 0.3, 2.2], [-5.6, 28.7, 0.1, 1.4], [-8, 29, 1.1, 0.9]]) g.collidable(() => g.at(x, 0.37, z, a, () => g.use(M.proconnesian, 0xd8cfbf).lathe([[0, 0], [0.38, 0], [0.38, l], [0, l]], { seg: 16 }), { pitch: PI / 2 }))
    g.at(-4.2, 0, 29.6, 0.5, () => P.capital(g, 0.36, 0.9, 'corinthian', M.marble, 1), { roll: 0.12 })
  })
  m.extra('trees', [['plane', 1.5, 29.5, 11], ['cypress', -16, -31, 11], ['cypress', 16, -31, 12]])
  churchyard(m, k, X)
  L.settle(m, 0.05, 11, 5)
  m.volume([-k.XO - 1.4, -1, k.ZE - k.r - 2.2], [k.XO + 1.4, k.top + 1, k.Z2 + 1.3], 0.85)
  m.zone('Church of St Mokios', L.rect(-k.XO, k.ZE - 6, k.XO, k.Z2))
  m.zone('Court of St Mokios', L.rect(-X, k.Z2, X, z1))
  m.stop('court', { title: 'St Mokios, the court', x: -2.6, y: 0, z: 30.6, yaw: 0.1, pitch: 0.12, note: 'Tradition made Constantine the founder of this church of the martyr Mokios, set among the early Christian graves outside the first walls.' })
  m.stop('nave', { title: 'St Mokios, the nave', x: 0.7, y: 0, z: 11.6, yaw: -0.04, pitch: 0.08, note: 'Part of the church fell in the 9th century and Basil I repaired it. Nothing is left, and even the exact place is uncertain, so this is a type and not a portrait.' })
}
/** The burial ground: St Mokios stood in an early Christian cemetery outside the walls of Constantine. Course of the walls and single graves are conjecture. */
function churchyard(m, k, X) {
  const z0 = -37, z1 = k.Z2 - 0.9
  Yard.enclosure(m, 'yard-wall', [{ side: 'n', X: -X - 0.4, a: z0, b: z1 }, { side: 's', X: X + 0.4, a: z0, b: z1, gates: [12] }, { side: 'e', X: z0, a: -X + 0.1, b: X - 0.1, gates: [X - 0.1 + 9] }], { h: 2.3, gate: [1.9, 2.1] })
  m.part('yard', { far: 220 }, (g) => {
    const q = (n, x, z, a = 0) => put(m, g, n, x, E, z, a)
    Yard.path(g, [[-9, -41], [-9, -34.6], [14.9, -34.4], [15.2, 13]], 1.2, () => E, { mat: M.gravel, tint: 0xcfc2a8 })
    Yard.path(g, [[-9, -34.6], [-15.6, -33], [-15.6, 15]], 1.1, () => E, { mat: M.gravel, tint: 0xcfc2a8, seed: 6 })
    const rows = []
    for (let i = 0; i < 9; i++) if (i % 4 !== 2) rows.push([-6.6 + i * 2.2 + (i > 3 ? 0.6 : 0), -35.9 + (i > 3 ? 3.2 : 0) + 0.2 * Math.sin(i * 3), [2, 1, 0, 1, 0, 2, 0, 1, 0][i], [1, 0, -1, 1][i % 4], 0.08 * Math.sin(i * 5)])
    Yard.graves(m, g, rows.filter(([x, z]) => Math.hypot(x, z - k.ZE) > k.r + 2.4), E)
    // Old sarcophagi of the first centuries, sunk beside the walls.
    for (const [x, z, a, mat, o] of [[-14.2, -21.4, 0.05, M.limestone, { l: 2.3, h: 1.0 }], [14.0, -24.6, -0.06, M.proconnesian, { l: 2.2, h: 1.05 }], [-17, 7.6, 0.03, M.limestone, { l: 2.1, h: 0.95 }]]) put(m, g, L.sarcophagus(m, mat, o), x, E - 0.3, z, a, { scale: 0.86 })
    Yard.shed(m, g, X - 0.1, E, -9, -PI / 2, { w: 4.4, d: 1.9 }); q(Yard.firewood(m), X - 0.75, -9.8, -PI / 2); q(Yard.tools(m), X - 0.24, -7.6, -PI / 2)
    q(Yard.trough(m), -4.6, 24.2, 0.3); q(Yard.pot(m, 0), 4.0, k.Z2 + 0.6); q(Yard.pot(m, 1), -4.0, k.Z2 + 0.6)
    for (const s of [-1, 1]) q(Fit.wallBench(m, 1.8), s * 10.4, 35.7)
    g.at(0, 0, 35.6, 0, () => { Yard.gateFront(m, g, 2.8, 3.2); for (const s of [-1, 1]) { g.at(s * 7, 0, 0, () => Yard.gateFront(m, g, 1.6, 2.6, { slab: false })); put(m, g, Fit.wallLamp(m), s * 2.2, 3.0, 0.02) } })
  })
}
/** Masonry props of the repair against the leaning aisle walls. */
function buttresses(m, k) {
  L.piece(m, 'mk-prop', { far: 120, plain: 500, end: 1400 }, (g) => { const h = k.HA - 1.6; g.at(0, 0, 0, PI / 2, () => g.use(...NEW).prismY([[-1.7, 0], [0.05, 0], [0.05, h], [-0.55, h - 0.25]], 1.25)); g.use(M.rooftile).quad([-0.68, h - 0.24, 0.6], [0.68, h - 0.24, 0.6], [0.68, h + 0.06, 0], [-0.68, h + 0.06, 0]) })
  m.part('props', {}, (g) => { for (const s of [-1, 1]) for (const i of s > 0 ? [2, 4, 5, 7, 9] : [3, 6, 8, 10]) put(m, g, 'mk-prop', s * k.XO, 0, -27 + i * k.s, s > 0 ? PI / 2 : -PI / 2) })
}
