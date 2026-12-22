// Theotokos of the admiral Constantine Lips, dedicated in 907: cross-in-square with four chapels on the roof and the finest carved marble of its time.
import { PI, abs, cos, min, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'
import { build as church } from './churches/cross.js'
const { M, P, put } = L
const WALL = [M.bands, 0xf6ead9], BRICK = [M.brick, 0xf0dccc], STONE = [M.marble, 0xeee6d7]

export default function build(m) {
  const c = church(m, {
    id: 'lips', r: 2.25, b: 2.0, e: 2.5, d: 3, h: 4.1, wall: WALL, inner: [M.plaster, 0xf0e4cf], shafts: [M.proconnesian, M.verde], cornice: 'marble', paint: M.mosaic, vault: [M.goldmosaic, 0xf6ead6], conch: [M.goldmosaic, 0xffffff],
    drum: { n: 8, h: 2.5, marbleShafts: true, outer: BRICK, cross: 1.1 }, dado: [{ h: 0.9, w: 0.9, mats: [M.verde, M.proconnesian, M.porphyry, M.proconnesian] }, { h: 0.3, w: 1.4, mats: [M.rosso] }], templon: { shaft: M.porphyry }, cloth: 0x3a4f77, canopy: true,
    apseWin: { y: 2.0, w: 1.25, h: 1.7 },
  })
  chapels(m, c)
  marble(m, c)
  yard(m, c)
  m.zone('Monastery of Lips', L.rect(-13.5, -18, 13.5, 18))
  m.zone('Church of the Mother of God of Lips', L.rect(-c.XO, c.EO - 3, c.XO, c.ZN))
  m.stop('court', { title: 'Monastery of Lips', x: 5.6, y: 0, z: 16.2, yaw: -0.4, pitch: 0.16, note: 'Constantine Lips, a commander of the fleet, dedicated this church in 907 in the presence of Emperor Leo VI.' })
  m.stop('nave', { title: 'Lips, under the dome', x: 0.7, y: 0, z: 3.6, yaw: -0.08, pitch: 0.16, note: 'It is the oldest dated church in the city with a dome over four columns. Much of its marble was cut from old gravestones.' })
  m.stop('apse', { title: 'Lips, the three apses', x: 9.2, y: 0, z: -14.6, yaw: -2.39, pitch: 0.12, note: 'Eagles, peacocks and palmettes run along the cornices. The small roof chapels are reconstructed from their remains.' })
}

/** Four small domed chapels over the corners, reached from a walk on the roof. */
function chapels(m, c) {
  const r = 0.95, H = 1.9
  const one = L.piece(m, 'roof-chapel', { far: 110, plain: 330 }, (g) => {
    const s = r + 0.42
    for (const [q, X] of [['n', -s], ['s', s], ['e', -s], ['w', s]]) L.face(g, q, X, -s, s, (l) => {
      g.use(...WALL)
      L.facade(m, g, { len: l, y: 0, h: H, t: 0.4, bays: [{ x: l / 2, w: 1.5, y: 0.25, h: 0.75, steps: 1, windows: [{ x: l / 2, y: 0.45, w: 0.62, h: 0.62, arch: 1 }] }] })
    })
    const q = g.solid
    g.solid = false
    L.eaves(m, g, L.ring(L.rect(-s, -s, s, s)), H - 0.12, { rows: 1, closed: true })
    g.use(M.lead)
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.quad([-s - 0.16, H + 0.12, s + 0.16], [s + 0.16, H + 0.12, s + 0.16], [0.75, H + 0.3, 0.75], [-0.75, H + 0.3, 0.75]))
    g.solid = q
    L.drumDome(m, g, null, { y: H + 0.05, r: 0.85, n: 8, h: 1.05, t: 0.24, w: 0.34, sillY: 0.2, wh: 0.4, outer: BRICK, ripple: 0.1, cross: 0.6, innerRise: 0.9 })
  })
  m.part('chapels', {}, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) put(m, g, one, x * (c.xs + 0.12), c.HC + 0.12, z * (c.xs + 0.12)) })
  m.part('chapels-sky', { near: 1440 }, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.at(x * c.xs, c.HC, z * c.xs, () => { g.use(...WALL).box(0, 0, 0, 2.7, H, 2.7, { bevel: 0, skip: 'top bottom' }); g.use(M.lead).dome(0, H + 0.7, 0, 1.2, { outside: true, seg: 6, rows: 2 }).quad([-1.4, H, 1.4], [1.4, H, 1.4], [1.4, H, -1.4], [-1.4, H, -1.4]) }) })
}

/** Carved work: string course with the founder's inscription round the apses, triple window mullions, cornices inside. */
function marble(m, c) {
  m.part('carving', { far: 220 }, (g) => {
    const t = 0.6, R = (c.ra + t) / cos(PI / 6), rs = (0.86 + 0.5) / cos(PI / 6)
    const poly = (x, q) => Array.from({ length: 4 }, (_, i) => { const a = PI / 2 + (i * PI) / 3; return [x + q * sin(a), c.EO + q * cos(a)] })
    const path = L.ring([...poly(0, R)], false)
    // The band projects outwards on the east side; its letters are cut into the lower fascia.
    for (const [p, y] of [[poly(0, R), 1.35], [poly(-c.xs, rs), 1.35], [poly(c.xs, rs), 1.35]]) {
      L.carvedCornice(g, p, y, 0.26, { out: 0.13 })
      L.carvedCornice(g, p, (y < 2 ? 1.35 : 0) + 2.5, 0.2, { out: 0.12 })
    }
    for (let i = 0; i < 3; i++) { const p = poly(0, R), a = p[i], b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); g.at(b[0], 1.08, b[1], -Math.atan2(a[1] - b[1], a[0] - b[0]), () => { const q = new A.Painter(g, { lift: 0.02 }); q.text(['ΝΑΟΝ ΤΗΝ ΜΗΤΡΙ', 'ΚΩΝCΤΑΝΤΙΝΟC', 'ΤΟΥ ΛΟΓΟΥ'][i], len / 2, 0, 0.15, 0x57503f) }) }
    void path
    // Peacocks between the apses: discs of carved stone.
    for (const s of [-1, 1]) g.at(s * 7.0 * 0 + s * (c.r + 0.25), 4.9, c.EO + 0.01, PI, () => { g.use(M.carved, 0xf2eadb).lathe([[0.36, 0], [0, 0.001]], { seg: 20 }) })
  })
  // Marble mullions that divide each window of the main apse into two lights.
  L.slimColumn(m, 'mullion', { h: 1.72, r: 0.075, shaft: M.marble, cap: 0.2 })
  m.part('mullions', { far: 200 }, (g) => { for (let i = 0; i < 3; i++) { const a = PI - PI / 3 + (i * PI) / 3; g.at((c.ra + 0.5) * sin(a), 2.0, c.EO + (c.ra + 0.5) * cos(a), a, () => { put(m, g, 'mullion', 0, 0, 0.02); g.use(...STONE).box(0, 1.72, 0, 0.2, 0.12, 0.4, { bevel: 0.01 }) }) } })
}

/** Small walled court with cells along the north side and vines. */
function yard(m, c) {
  const X = 13.2, z0 = -17.4, z1 = 17.6, rub = [M.bands, 0xeaddca], doorW = 1.8
  L.shell(m, 'yard-wall', { far: 260 }, (g) => {
    for (const [s, q, a, b, o] of [['s', X, z0, z1, []], ['e', z0, -X, X, []], ['w', z1, -X, X, [{ x: 2 * X - 7.4, y: 0, w: doorW, h: 2.4, arch: 1 }]], ['n', -X, z0, z1, []]]) L.face(g, s, q, a, b, (l) => {
      g.use(...rub)
      L.facade(m, g, { len: l, y: 0, h: s === 'w' ? 3.4 : 2.7, t: 0.5, openings: o })
      if (o.length) { L.voussoirs(g, o[0], { w: 0.34, hood: true }); if (!g.level) g.at(o[0].x, 0, -0.3, () => P.doors(g, doorW, 2.4, { open: 1.4, mat: M.planks, tint: 0x9c7650 })) }
      const f = g.solid
      g.solid = false
      g.use(M.rooftile).box(l / 2, s === 'w' ? 3.4 : 2.7, -0.25, l, 0.1, 0.72, { bevel: 0 })
      g.solid = f
    })
  })
  const n = 5, w = 3.5, zA = -9.6
  const cell = L.piece(m, 'lips-cell', { far: 80, plain: 220 }, (g) => L.houseInto(m, g, { x0: 0, x1: 3.9, z0: 0, z1: w, h: 2.9, t: 0.4, wall: rub, inner: [M.plaster, 0xe9dfcc], roof: null, open: { s: [{ x: 1.2, y: 0, w: 0.9, h: 1.95, leaf: 0 }, { x: 2.6, y: 1.1, w: 0.5, h: 0.6, arch: 1 }] } }))
  m.part('cells', {}, (g) => { for (let i = 0; i < n; i++) put(m, g, cell, -X, 0, zA + i * w) })
  L.roofOver(m, 'cells-roof', 's', -X - 0.1, zA, -X + 3.9, zA + n * w, 2.9, 1.0)
  L.shell(m, 'cells-ends', { solid: false }, (g) => { for (const [s, z] of [['e', zA], ['w', zA + n * w]]) L.face(g, s, z, -X, -X + 3.9, (l) => g.use(...rub).wall(l, 2.9, 0, 0.3, [], { topline: s === 'e' ? [[0, 2.9], [l, 3.9]] : [[0, 3.9], [l, 2.9]] })) })
  m.part('yard', { solid: true, far: 900 }, (g) => {
    g.use(M.paving, 0xe8dcc8).quad([-X, 0, z1 + 0.6], [X, 0, z1 + 0.6], [X, 0, c.ZN - 0.2], [-X, 0, c.ZN - 0.2])
    g.use(M.gravel, 0xe4d8c2).quad([-X, -0.01, c.ZN - 0.2], [-c.XO, -0.01, c.ZN - 0.2], [-c.XO, -0.01, z0], [-X, -0.01, z0]).quad([c.XO, -0.01, c.ZN - 0.2], [X, -0.01, c.ZN - 0.2], [X, -0.01, z0], [c.XO, -0.01, z0])
    g.solid = false
    g.at(-4.6, 0, 13.6, () => L.wellhead(g, 0.5, 0.85))
    g.at(9.4, 0, 9, PI / 2, () => L.semantron(g))
  })
  void abs; void min
}
