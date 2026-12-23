// Theotokos of the admiral Constantine Lips, dedicated in 907: cross-in-square with four chapels on the roof and the finest carved marble of its time.
import { PI, TAU, abs, cos, min, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'
import * as Fit from './churches/fittings.js'
import * as Frieze from './churches/friezes.js'
import * as Yard from './churches/yard.js'
import * as Y from './churches/court.js'
import { bemaFacing, build as church } from './churches/cross.js'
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
  inside(m, c)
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
    // Palmettes and eagles under the upper cornice of every apse, on a shaded band.
    const names = [Frieze.palmette(m, { w: 0.34, h: 0.25, interior: false, far: 22 }), Frieze.eagle(m, { w: 0.34, h: 0.25, interior: false, far: 22 })]
    for (const [p] of [[poly(0, R)], [poly(-c.xs, rs)], [poly(c.xs, rs)]]) {
      g.use(M.marble, 0xcdbfa8).sweep([[0, 0], [0.03, 0.01], [0.03, 0.29], [0, 0.3]], p, { y: 3.55, caps: false })
      Frieze.alternate(m, g, names, p, 3.57, 0.36, { out: 0.032 })
    }
    // Peacocks between the apses: discs of carved stone.
    for (const s of [-1, 1]) g.at(s * (c.r + 0.25), 4.9, c.EO - 0.02, PI, () => { g.use(M.marble, 0xd8ccb6).lathe([[0.42, 0], [0.42, 0.03], [0.37, 0.035], [0.35, 0.015], [0, 0.016]].map(([a, b]) => [a, b]), { seg: 28 }) }, { pitch: 0 })
  })
  // Marble mullions that divide each window of the main apse into two lights.
  L.piece(m, 'mullion', { far: 60, plain: 200, coarse: false, solid: false }, (g) => {
    g.use(M.marble, 0xf2eadb).lathe([[0.1, 0], [0.1, 0.03], [0.08, 0.06], [0.075, 0.09], [0.07, 1.46], [0.085, 1.48], [0.08, 1.5]], { seg: g.level ? 6 : 14, crease: 0.6 })
    g.use(M.carved, 0xf2eadb).lathe([[0.1, 1.5], [0.17, 1.69]], { seg: 4, start: PI / 4, crease: 0.1 }).use(M.marble, 0xf2eadb).box(0, 1.69, 0, 0.25, 0.035, 0.25, { bevel: 0 })
  })
  m.part('mullions', { far: 200 }, (g) => { for (let i = 0; i < 3; i++) { const a = PI - PI / 3 + (i * PI) / 3; g.at((c.ra + 0.5) * sin(a), 2.0, c.EO + (c.ra + 0.5) * cos(a), a, () => { put(m, g, 'mullion', 0, 0, 0.02); g.use(M.marble, 0xece4d6).box(0, -0.07, 0.02, 0.3, 0.075, 0.3, { bevel: 0.008 }); g.use(...STONE).box(0, 1.72, 0, 0.2, 0.12, 0.4, { bevel: 0.01 }) }) } })
}

/**
 * Carving and inlay inside. The eagles and palmettes of the cornices survive; so does an icon of St Eudokia in coloured stone set into white marble,
 * found in this church (about 900). The second icon, the slabs beside the altar and all places are conjecture.
 */
function inside(m, c) {
  const names = [Frieze.eagle(m, { w: 0.32, h: 0.2 }), Frieze.palmette(m, { w: 0.32, h: 0.2 })], r = c.r, X = c.X, EO = c.EO
  m.part('carving-in', { interior: true, shadow: false }, (g) => {
    const y = c.S - 0.4, band = (p, yy) => { g.use(M.marble, 0xb9ab93).sweep([[0, 0], [0.026, 0.004], [0.026, 0.222], [0, 0.226]], p, { y: yy, caps: false }); g.use(M.marble, 0xebe3d3).sweep([[0, -0.05], [0.05, -0.045], [0.05, -0.008], [0.026, 0]], p, { y: yy, caps: false }); Frieze.alternate(m, g, names, p, yy + 0.012, 0.34, { out: 0.028 }) }
    band([[r, EO], [r, -X]], y); band([[-r, -X], [-r, EO]], y)
    band(L.arcPts(0, 0, r, TAU, 0, 48), c.S + r + 0.13)
    bemaFacing(m, g, c, r)
    // Inlaid icons on the end walls of the side bays, beside the doors of the narthex.
    const icon = (name, o) => L.piece(m, 'inlay-' + name, { interior: true, plain: 0, shadow: false, far: 40 }, (h) => {
      const q = new A.Painter(h, { q: 0.45, mat: M.marble, lift: 0.032, step: 0.0008 })
      h.use(M.marble, 0xf6f1e6).box(0, 0, 0, 0.62, 1.24, 0.06, { bevel: 0.012 })
      for (const [x, y0, w, t] of [[0, 0.02, 0.56, 0.035], [0, 1.185, 0.56, 0.035]]) q.rect(x - w / 2, y0, w, t, 0x55704f)
      for (const x of [-0.28, 0.245]) q.rect(x, 0.02, 0.035, 1.2, 0x55704f)
      q.poly([[-0.2, 0.1], [0.2, 0.1], [0.2, 0.86], ...Array.from({ length: 11 }, (_, i) => [0.2 * cos((i / 10) * PI), 0.86 + 0.2 * sin((i / 10) * PI)]), [-0.2, 0.86]], 0xd8c9a8)
      q.at(0, 0.13, 0.95, () => A.saint(q, { kind: 'virgin', name: null, ground: 0, halo: 0xd8a24c, book: false, ...o }))
      for (let i = 0; i < 8; i++) for (const x of [-0.232, 0.232]) q.oval(x, 0.16 + i * 0.128, 0.013, 0.013, i % 2 ? 0x8e2630 : 0x2f4f78, { n: 7 })
    })
    const eu = icon('eudokia', { mantle: 0x6b2147, tunic: 0xc08a3c }), th = icon('mother', { mantle: 0x2f4f78, tunic: 0x6d4f63 })
    g.at(-c.xs - 0.02, 1.62, X - 0.05, PI, () => put(m, g, eu, 0.0, 0.95, 0)); g.at(c.xs + 0.02, 1.62, X - 0.05, PI, () => put(m, g, th, 0, 0.95, 0))
  })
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
  // Garden and graves along the south side, stores by the cells. The founder also gave the house a hospital; its place is not known.
  const beds = [[8.2, -1.6, 12.2, 5.2, 'greens'], [8.2, -10.4, 12.2, -3.2, 'vines']]
  m.part('yard-things', { far: 160 }, (g) => {
    for (const [a, b, e, f] of beds) Y.bed(g, a, b, e, f)
    Yard.path(g, [[7.0, 8.4], [6.95, -9.8]], 1.3, () => -0.01, { lift: 0.02, kerb: false })
    Yard.graves(m, g, [[-4.2, -14.6, 0, 0], [-6, -14.4, 1, 1], [-8, -14.7, 1], [4.4, -14.7, 0, 1], [6.4, -14.5, 0, 0], [-10, -14.5, 0, 0]], -0.01)
    put(m, g, Yard.trough(m), -3.2, 0, 14.7); put(m, g, Yard.line(m), -7.4, 0, 16.2, 0.05);
    put(m, g, Yard.firewood(m), -12.95, 0, 9.9, PI / 2); put(m, g, Yard.tools(m), 12.65, 0, 7.4, -PI / 2); put(m, g, Yard.hives(m), 11.4, 0, -13.6, -0.5)
    for (const [x, z, k] of [[1.5, c.ZN + 0.5, 0], [-1.5, c.ZN + 0.5, 1], [-8.75, -8.2, 1], [-8.8, -1.2, 0], [-8.75, 5.8, 1], [12.5, 16.9, 1]]) put(m, g, Yard.pot(m, k), x, 0, z, x)
    for (const x of [-4.1, 4.1]) put(m, g, Fit.wallBench(m, 2.4), x, 0, c.ZN + 0.1)
    for (const z of [-7, 3.4]) put(m, g, Fit.bench(m, 1.6), -8.85, 0, z, PI / 2)
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? c.XO : -c.XO, -c.X, c.X, (l) => { for (const x of [1.2, l - 1.2]) put(m, g, Fit.spout(m), x, c.HC - 0.5, 0.02) })
  })
  m.extra('trees', [['fig', 9.6, -15.2, 3.8], ['cypress', -11.6, 13.6, 8.5], ['laurel', 11.4, 14.4, 3.2]])
  for (const [a, b, e, f, k] of beds) Y.grow(m, a, b, e, f, k)
  void abs; void min
}
