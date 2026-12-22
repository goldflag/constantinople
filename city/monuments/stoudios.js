// St John Stoudios, about 463: basilica with galleries, verde antico columns under a carved entablature, atrium and monastery.
import { PI, abs, cos, lerp, max, min, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as Y from './churches/court.js'
import * as A from './churches/paint.js'
import { basilica, furnish } from './churches/basilica.js'
const { M, P, put } = L
const WALL = [M.bands, 0xf6e9d8]

export default function build(m) {
  const o = {
    id: 'st', nw: 6.5, aw: 5.3, z0: -10.6, z1: 13.6, n: 7, col: { h: 5.0, r: 0.33, shafts: [M.verde], kind: 'composite' }, beam: true,
    gal: { h: 3.7, r: 0.25, shafts: [M.verde], kind: 'basket' }, clear: 2.7, narthex: 4.3, porch: 'columns', wall: WALL, inner: [M.plaster, 0xf4e8d2], upper: [M.mosaic, 0xd9c496], floor: 'opus',
    apse: { r: 4.7, sides: 3, h: 7.4 }, synthronon: 3, door: [2.2, 3.9], sideDoor: true,
    conch: (g, c, r) => {
      c.at(0, 0.75, 5.0, () => A.saint(c, { kind: 'mother', name: null }))
      for (const s of [-1, 1]) c.at(s * 2.9, 0.65, 4.1, () => A.saint(c, { kind: s < 0 ? 'monk' : 'bishop', age: 0.8, beard: 'long', mantle: s < 0 ? 0x6d4f36 : 0x8b5a4a }))
      c.at(-r * 1.5, 0.05, 1, () => A.border(c, r * 3, 0, 0.45, 'scroll'))
    },
  }
  const k = basilica(m, o)
  furnish(m, o, k, { d: 5.2, templon: { shaft: M.verde }, ambo: 5.4 })
  saints(m, o, k)
  court(m, k)
  m.volume([-k.XO - 1.4, -1, k.ZE - k.r - 2.2], [k.XO + 1.4, k.top + 1, k.Z2 + 1.4], 0.8)
  m.zone('Monastery of St John Stoudios', L.rect(-19.6, -20, 19.6, 60))
  m.zone('Church of St John Stoudios', L.rect(-k.XO, k.ZE - 5, k.XO, k.Z2))
  m.stop('atrium', { title: 'Stoudios monastery, the court', x: 3.6, y: 0, z: 44, yaw: -0.12, pitch: 0.12, note: 'The senator Studius founded the monastery about 463. Under abbot Theodore, around 800, it had several hundred monks and led the defence of icons.' })
  m.stop('nave', { title: 'St John Stoudios, the nave', x: 0.6, y: 0, z: 12, yaw: -0.05, pitch: 0.12, note: 'Seven columns of green Thessalian marble stand on each side under a carved entablature. It is the oldest church in the city of which walls survive.' })
  m.stop('gallery', { title: 'Stoudios, the gallery', x: 9, y: k.G, z: 10, yaw: -0.75, pitch: -0.08, note: 'The marble floor and the galleries are gone today. The timber roof fell in the 19th and 20th centuries.' })
  m.stop('scriptorium', { title: 'The copying room', x: 13.6, y: 0, z: 41, yaw: 2.5, pitch: -0.05, note: 'Stoudios was famous for its scribes. The Uspensky Gospels, written here in 835, are the oldest dated book in Greek minuscule.' })
}

/** Saints between the windows of the nave and a frieze under them. */
function saints(m, o, k) {
  m.part('nave-mosaic', { interior: true, shadow: false }, (g) => {
    const len = o.z1 - o.z0, s = k.s
    for (const q of [-1, 1]) g.at(q * (o.nw - 0.34), 0, q > 0 ? o.z0 : o.z1, q > 0 ? -PI / 2 : PI / 2, () => {
      const c = new A.Painter(g, { q: 0.7, lift: 0.012 })
      A.border(c, len, k.HL - 0.35, 0.42, 'scroll')
      const kinds = ['monk', 'bishop', 'monk', 'warrior', 'monk', 'bishop', 'monk']
      for (let i = 1; i <= o.n; i++) c.at(i * s, k.HL + 0.28, 1.75, () => A.saint(c, { kind: kinds[i - 1], age: (i * 0.37 + (q > 0 ? 0.3 : 0)) % 1, beard: i % 3 ? 'long' : 'round', ground: 0, halo: 0xd8a24c, mantle: [0x5c4532, 0x8b5a4a, 0x6b5a45, 0x9b3a35, 0x4e4438, 0x6f7f5a, 0x5c4532][i - 1] }))
    })
  })
}

/** Court with porticoes, the refectory to the south, cells to the north, the gatehouse to the west. */
function court(m, k) {
  const z0 = k.Z2, z1 = 56.6, x = 9.4, XW = 19.3, d = 3.2, mid = (z0 + z1) / 2
  L.column(m, 'st-court', { h: 3.5, r: 0.24, shaft: M.proconnesian, kind: 'basket' })
  const rub = [M.bands, 0xefe0cc]
  const doors = (l, list, w = 1.05) => list.map((q) => ({ x: q, y: 0, w, h: 2.1 })), win = (q, y, w = 0.7, h = 0.9) => ({ x: q, y, w, h, arch: 1 })
  // South wing (+X): long refectory and the copying room. North wing (−X): cells on two floors.
  const wing = z1 - z0 - 5.4, A0 = z0 + 0.4
  const S1 = { x0: x + d + 0.2, x1: XW }, Z = [A0, A0 + wing * 0.62, A0 + wing]
  L.house(m, 'refectory', { ...S1, z0: Z[0], z1: Z[1], h: 5.6, wall: rub, inner: [M.plaster, 0xe9dfcc], roof: 'z', ceiling: null, open: { n: [{ x: (Z[1] - Z[0]) / 2, y: 0, w: 1.5, h: 2.5 }, ...[2.4, 5.4, 14.6].map((q) => win(q, 3.0, 0.9, 1.2))], s: [2.4, 5.6, 8.8, 12, 15.2].map((q) => win(q, 2.6, 1, 1.5)) } })
  L.house(m, 'scriptorium', { ...S1, z0: Z[1], z1: Z[2], h: 5.6, wall: rub, inner: [M.plaster, 0xe9dfcc], roof: 'z', open: { n: [{ x: (Z[2] - Z[1]) / 2, y: 0, w: 1.3, h: 2.3 }, win(2.2, 1.6, 1.1, 1.2), win(Z[2] - Z[1] - 2.2, 1.6, 1.1, 1.2)], s: [2.2, 5.4, 8.6].map((q) => win(q, 1.5, 1.4, 1.7)) } })
  const cells = 7, cw = wing / cells
  const cell = (leaf) => (g) => L.houseInto(m, g, { x0: 0, x1: XW - x - d - 0.2, z0: 0, z1: cw, h: 5.6, floors: [2.75], wall: rub, inner: [M.plaster, 0xece3d2], roof: null, open: { s: [{ x: cw / 2 - 0.5, y: 0, w: 0.95, h: 2, leaf }, win(cw / 2 + 0.9, 1.3, 0.5, 0.6), win(cw / 2, 3.5, 0.6, 0.8)], n: [win(cw / 2, 1.5, 0.55, 0.7), win(cw / 2, 3.6, 0.55, 0.7)] } })
  L.piece(m, 'cell', {}, cell(false))
  m.part('cells', { far: 200 }, (g) => { for (let i = 0; i < cells; i++) { put(m, g, 'cell', -XW, 0, Z[0] + i * cw); g.at(-x - d - 0.2 - 0.33, 0, Z[0] + (i + 0.5) * cw + 0.5, PI / 2, () => P.doors(g, 0.95, 2, { open: i === 2 ? 1.3 : 0, mat: M.planks, tint: 0xa8825c })) } })
  L.roofOver(m, 'cells-roof', 'z', -XW, Z[0], -x - d - 0.2, Z[2], 5.6, 1.6)
  L.shell(m, 'cells-ends', { solid: false }, (g) => { for (const s of ['e', 'w']) L.face(g, s, s === 'e' ? Z[0] : Z[2], -XW, -x - d - 0.2, (l) => g.use(...rub).wall(l, 5.6, 0, 0.4, [], { topline: [[0, 5.6], [l / 2, 7.2], [l, 5.6]] })) })
  // Portico on three sides.
  const y = 4.62, n = 9, zz = z1 - d - 1.2, sp = (zz - z0) / n
  L.shell(m, 'portico', { solid: false }, (g) => {
    const run = (len, k2, first = 1, last = k2 - 1) => {
      const w = len / k2
      for (let i = first; i <= last; i++) put(m, g, 'st-court', i * w, 0, 0)
      g.at(0, 0, 0.25, () => { const list = Array.from({ length: k2 }, (_, i) => ({ x: (i + 0.5) * w, y: 3.5, w: w - 0.45, h: 0.04, arch: 0.72 })); g.use(M.brick, 0xf0dccc).wall(len, 3.5, y - 3.5 + 0.5, 0.5, list, { mats: { back: [M.plaster, 0xe8dcc6] }, caps: false, seg: g.level ? 5 : 12 }); for (const q of list) L.voussoirs(g, q, { w: 0.2 }); L.eaves(m, g, [[0, 0], [len, 0]], y + 0.4, { rows: 1 }) })
    }
    g.at(x, 0, z0, -PI / 2, () => run(zz - z0, n, 1, n))
    g.at(-x, 0, zz, PI / 2, () => run(zz - z0, n, 0, n - 1))
    g.at(x, 0, zz, PI, () => run(2 * x, 7, 1, 6))
    // Head of the wing walls up to the lean-to roofs, then the boards under these.
    if (g.level !== 2) for (const s of [-1, 1]) g.use(...rub).box(s * (x + d + 0.33), 5.3, (z0 + z1) / 2, 0.28, 0.54, z1 - z0, { bevel: 0 })
    if (g.level !== 2) { const e = y + 0.42; g.use(M.planks, 0xb89a78); for (const s of [-1, 1]) s > 0 ? g.quad([x + d + 0.2, e + 0.72, z0], [x + d + 0.2, e + 0.72, z1], [x, e, z1], [x, e, z0]) : g.quad([-x, e, z0], [-x, e, z1], [-x - d - 0.2, e + 0.72, z1], [-x - d - 0.2, e + 0.72, z0]); g.quad([-x - d, e, zz], [x + d, e, zz], [x + d, e + 0.72, z1], [-x - d, e + 0.72, z1]) }
  })
  const e = y + 0.55
  L.roof(m, 'portico-roof', [
    [[x - 0.6, e, z0], [x - 0.6, e, zz - 0.4], [x + d + 0.25, e + 0.95, zz - 0.4], [x + d + 0.25, e + 0.95, z0]],
    [[-x + 0.6, e, zz - 0.4], [-x + 0.6, e, z0], [-x - d - 0.25, e + 0.95, z0], [-x - d - 0.25, e + 0.95, zz - 0.4]],
    [[x + d, e, zz - 0.6], [-x - d, e, zz - 0.6], [-x - d, e + 1.05, z1 + 0.1], [x + d, e + 1.05, z1 + 0.1]],
  ])
  // Gate range on the street.
  const gate = { x: XW, y: 0, w: 2.6, h: 3.2, arch: 1 }
  L.house(m, 'gate', { x0: -XW, x1: XW, z0: z1, z1: z1 + 1.2, h: 6.2, t: 0.5, wall: rub, roof: 'x', ceiling: null, floor: [M.paving, 0xe5d8c4], open: { w: [gate, ...[4, 9, 29.6, 34.6].map((q) => win(q, 3.4, 0.9, 1.2))], e: [{ ...gate, leaf: false }] } })
  m.part('court-ground', { solid: true, far: 1200 }, (g) => {
    g.use(M.paving, 0xe9ddc9).quad([-XW, 0, z1 + 2.4], [XW, 0, z1 + 2.4], [XW, 0, z0 - 0.4], [-XW, 0, z0 - 0.4])
    g.use(M.paving, 0xe2d6c2)
    for (const s of [-1, 1]) g.quad([s * 15.8 - 2.2, -0.004, z0], [s * 15.8 + 2.2, -0.004, z0], [s * 15.8 + 2.2, -0.004, k.ZE - 3], [s * 15.8 - 2.2, -0.004, k.ZE - 3])
  })
  m.part('court-things', { far: 250 }, (g) => {
    g.at(0, 0, 41.5, () => L.phiale(m, g, { r: 2, h: 2.9, roofMat: M.lead }))
    g.at(-6.6, 0, 27.6, PI / 2, () => L.semantron(g))
    // Kitchen garden in four raised beds.
    for (const sx of [-1, 1]) for (const [a, b] of [[24.6, 36.4], [46.2, 51.4]]) {
      const X0 = sx > 0 ? 2.6 : -8, X1 = sx > 0 ? 8 : -2.6
      bed(g, X0, sx < 0 && a < 30 ? 30.4 : a, X1, b)
    }
  })
  for (const sx of [-1, 1]) for (const [a, b] of [[24.6, 36.4], [46.2, 51.4]]) Y.grow(m, sx > 0 ? 2.6 : -8, sx < 0 && a < 30 ? 30.4 : a, sx > 0 ? 8 : -2.6, b, 'greens', 0.27)
  rooms(m, S1, Z, cw)
}
function bed(g, x0, z0, x1, z1) {
  g.collidable(() => { for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.22], [x0, z1 - 0.22, x1, z1], [x0, z0, x0 + 0.22, z1], [x1 - 0.22, z0, x1, z1]]) g.use(M.brick, 0xe8d3bf).box((a + c) / 2, 0, (b + d) / 2, c - a, 0.34, d - b, { bevel: 0.01 }) })
  g.use(M.soil).surf(8, 12, (u, v) => { const x = lerp(x0 + 0.2, x1 - 0.2, u), z = lerp(z1 - 0.2, z0 + 0.2, v); return [x, 0.27 + 0.05 * sin(z * 9) + 0.02 * sin(x * 7), z] })
}
/** Refectory tables, writing desks, a cell. */
function rooms(m, S, Z, cw) {
  const table = (g, x, z, l, w, h = 0.76) => g.collidable(() => { g.use(M.marble, 0xe4dac8).box(x, h - 0.09, z, w, 0.09, l, { bevel: 0.02 }); for (const s of [-1, 1]) g.box(x, 0, z + s * l * 0.36, w * 0.55, h - 0.09, 0.22, { bevel: 0.02 }) })
  const bench = (g, x, z, l, w = 0.34) => g.collidable(() => { g.use(M.planks, 0xc4a581).box(x, 0.4, z, w, 0.05, l, { bevel: 0.008 }); for (const s of [-1, 1]) g.box(x, 0, z + s * l * 0.4, w * 0.8, 0.4, 0.06, { bevel: 0.006 }) })
  const xc = (S.x0 + S.x1) / 2
  L.hangingLamp(m, 'glass-lamp', 2.2)
  L.truss(m, 'st-wing', S.x1 - S.x0 - 1.1, 1.35, { s: 0.2, over: 0.1 })
  m.part('refectory-in', { interior: true }, (g) => {
    const a = Z[0] + 0.6, b = Z[1] - 0.6
    for (let i = 0; i < 4; i++) { const z = lerp(a + 2, b - 2, i / 3); table(g, xc + 0.9, z, 2.9, 0.95); bench(g, xc + 0.05, z, 2.7); bench(g, xc + 1.75, z, 2.7) }
    for (let i = 0; i < 6; i++) put(m, g, 'st-wing', xc, 5.5, lerp(a + 0.6, b - 0.6, i / 5))
    for (let i = 0; i < 2; i++) { const z = lerp(a + 3.5, b - 3.5, i); put(m, g, 'glass-lamp', xc, 3.2, z); L.lampAt(m, g, xc, 3.2, z, 1.5) }
    // Bowls, cups and bread.
    const r = g.rand
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) for (const s of [-1, 1]) { const z = lerp(a + 2, b - 2, i / 3) + (j - 2) * 0.52, x = xc + 0.9 + s * 0.3; g.use(M.terracotta, 0xf0c8a4).lathe([[0.05, 0], [0.11, 0.06], [0.1, 0.06], [0.04, 0.012], [0, 0.012]], { x, y: 0.76, z: z + (r() - 0.5) * 0.08, seg: 12 }) }
    // Christ among the apostles at supper would be the subject here: a cross and two saints in fresco on the end wall.
    g.at(xc, 1.7, Z[0] + 0.57, () => { const c = new A.Painter(g, { mat: M.fresco, gold: 0xd8a24c }); c.rect(-2.2, 0, 4.4, 2.7, 0x33496a); c.line([[-2.2, 0], [2.2, 0], [2.2, 2.7], [-2.2, 2.7]], 0.1, 0x8c2f26, { closed: true }); c.at(0, 0.35, 2.0, () => A.steppedCross(c, { outline: 0xe9d9b0 })); for (const s of [-1, 1]) c.at(s * 1.45, 0.2, 2.3, () => A.saint(c, { kind: 'monk', age: 0.7, beard: 'long', halo: 0xd8a24c, ground: 0 })) })
  })
  m.part('scriptorium-in', { interior: true }, (g) => {
    const a = Z[1] + 0.6, b = Z[2] - 0.6
    for (let i = 0; i < 3; i++) {
      const z = a + 1.6 + i * 3.1, x = S.x1 - 1.6
      g.collidable(() => { g.use(M.planks, 0xb8946c).box(x, 0, z, 0.55, 0.72, 0.9, { bevel: 0.01 }) })
      g.at(x, 0.74, z, -PI / 2, () => { g.use(M.planks, 0xc8a57c).box(0, 0, 0, 0.98, 0.04, 0.62, { bevel: 0.006 }); g.use(M.plaster, 0xf0e4c4).quad([-0.3, 0.05, 0.2], [-0.01, 0.05, 0.2], [-0.01, 0.05, -0.2], [-0.3, 0.05, -0.2]).quad([0.01, 0.05, 0.2], [0.3, 0.05, 0.2], [0.3, 0.05, -0.2], [0.01, 0.05, -0.2]); g.use(M.iron, 0x5a4634); for (let l = 0; l < 9; l++) for (const s of [-1, 1]) g.quad([s * 0.155 - 0.11, 0.052, 0.16 - l * 0.04 + 0.006], [s * 0.155 + 0.11, 0.052, 0.16 - l * 0.04 + 0.006], [s * 0.155 + 0.11, 0.052, 0.16 - l * 0.04 - 0.006], [s * 0.155 - 0.11, 0.052, 0.16 - l * 0.04 - 0.006]) }, { pitch: 0.42 })
      bench(g, x - 0.85, z, 0.6)
    }
    // Book press: codices lie flat on the shelves.
    const r = g.rand, z = Z[2] - 0.8
    g.collidable(() => g.use(M.planks, 0xa8855f).box(xc - 0.3, 0, z, 3, 2.1, 0.06, { bevel: 0.005 }))
    for (let k = 0; k < 5; k++) g.box(xc - 0.3, 0.1 + k * 0.47, z - 0.22, 3, 0.04, 0.44, { bevel: 0.004 })
    for (let k = 0; k < 4; k++) for (let i = 0; i < 7; i++) { if (r() < 0.2) continue; let y = 0.14 + k * 0.47; for (let j = 0; j < 1 + r() * 3; j++) { const h = 0.05 + r() * 0.05; g.use(M.cloth, [0x7a3b2a, 0x5b4030, 0x8c6a3f, 0x4c3b34, 0x6b2f33][(r() * 5) | 0]).box(xc - 1.6 + i * 0.41 + (r() - 0.5) * 0.05, y, z - 0.22, 0.24 + r() * 0.06, h, 0.32, { bevel: 0.006 }); y += h } }
    put(m, g, 'glass-lamp', xc, 2.9, (a + b) / 2); L.lampAt(m, g, xc, 2.9, (a + b) / 2, 1.5)
  })
  m.part('cell-in', { interior: true }, (g) => {
    const x = -17.6, z = Z[0] + 2.5 * cw
    g.collidable(() => { g.use(M.planks, 0xb8946c).box(x - 0.6, 0.28, z - 0.6, 0.85, 0.07, 1.9, { bevel: 0.01 }); g.use(M.planks, 0xb8946c).box(x + 0.4, 0, z + 0.9, 0.6, 0.5, 0.4, { bevel: 0.01 }) })
    g.use(M.reed, 0xe4d2a4).box(x - 0.6, 0.35, z - 0.6, 0.8, 0.07, 1.85, { bevel: 0.02 }); g.use(M.cloth, 0x6d5a45).box(x - 0.6, 0.42, z - 0.25, 0.82, 0.05, 1.1, { bevel: 0.02 })
    L.lampAt(m, g, x + 0.4, 0.75, z + 0.9, 1)
  })
  m.volume([S.x0 - 1.4, -0.6, Z[0] + 0.2], [S.x1 + 1.4, 7.6, Z[1] - 0.3], 0.5)
  m.volume([S.x0 - 1.4, -0.6, Z[1] + 0.2], [S.x1 + 1.4, 7.6, Z[2] + 1.2], 0.5)
}
