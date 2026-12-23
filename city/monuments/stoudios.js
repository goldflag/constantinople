// St John Stoudios, about 463: basilica with galleries, verde antico columns under a carved entablature, atrium and monastery.
import { PI, abs, cos, lerp, max, min, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as Y from './churches/court.js'
import * as A from './churches/paint.js'
import * as Fit from './churches/fittings.js'
import * as Mural from './churches/murals.js'
import { basilica, furnish } from './churches/basilica.js'
import * as Plain from './churches/aniconic.js'
import * as Yard from './churches/yard.js'
const { M, P, put } = L
const WALL = [M.bands, 0xf6e9d8]

export default function build(m) {
  const o = {
    id: 'st', nw: 6.5, aw: 5.3, z0: -10.6, z1: 13.6, n: 7, col: { h: 5.0, r: 0.33, shafts: [M.verde], kind: 'composite' }, beam: true, carved: true,
    gal: { h: 3.7, r: 0.25, shafts: [M.verde], kind: 'ionic' }, clear: 2.7, narthex: 4.3, porch: 'columns', wall: WALL, inner: [M.plaster, 0xf4e8d2], upper: [M.mosaic, 0xd9c496], floor: 'opus',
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
  gallery(m, o, k)
  grounds(m, k)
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

/** The gallery: painted dado and frames round the windows, crosses between them, benches, lamps, a chest and a reading desk. */
function gallery(m, o, k) {
  const len = o.z1 - o.z0, bw = Math.min(k.s - 0.55, 2.7), ww = Math.min(1.3, bw * 0.5) * 0.9, top = k.HA - k.G, G = k.G
  m.part('gallery-paint', { interior: true, shadow: false }, (g) => {
    for (const q of [-1, 1]) g.at(q * k.X, G, q > 0 ? o.z0 : o.z1, q > 0 ? -PI / 2 : PI / 2, () => {
      const holes = Array.from({ length: o.n + 1 }, (_, i) => ({ x: (i + 0.5) * k.s, y: 1.1, w: ww, h: top - 1.75 - bw / 2, arch: 1 }))
      Mural.panels(g, len, 0.12, 0.98, [], { w: k.s, motifs: ['lozenge', 'vein', 'disc'], first: q > 0 ? 0 : 1 })
      for (const h of holes) Plain.windowFrame(g, h, { w: 0.18 })
      Mural.strip(g, 0, len, top - 0.4, 0.34, q > 0 ? 'scroll' : 'rosette', { m })
      const c = new A.Painter(g, { mat: M.fresco, gold: 0xd8a24c, lift: 0.012 })
      for (let i = 1; i <= o.n; i++) c.at(i * k.s, 1.75, 0.46, () => { c.oval(0, 0, 1, 1, 0x9a3428, { n: 26 }).oval(0, 0, 0.88, 0.88, i % 2 ? 0x35557f : 0x3f6a58, { n: 26 }).at(0, -0.7, 1.35, () => A.steppedCross(c, { steps: false, fill: 'gold', w: 0.02 })) })
      for (const i of [2, 4, 6]) put(m, g, Fit.wallBench(m, 2.4), i * k.s, 0, 0.03)
    })
    // End walls of both arms.
    const w = o.aw
    for (const q of [-1, 1]) {
      const x0 = q > 0 ? o.nw + 0.34 : -k.X
      g.at(x0, G, o.z0, 0, () => { const h = { x: w / 2, y: 1.1, w: 1, h: 1.1, arch: 1 }; Mural.panels(g, w, 0.12, 0.98, [], { w: 1.8 }); Plain.windowFrame(g, h, { w: 0.18 }); Mural.strip(g, 0, w, top - 0.4, 0.34, 'scroll', { m }) })
      g.at(x0 + w, G, o.z1, PI, () => {
        const d = [{ x: w / 2, y: 0, w: 1.7, h: 2.3, arch: 1 }]
        Mural.panels(g, w, 0.12, 0.98, d, { w: 1.8 }); Mural.panels(g, w, 1.15, 2.95, d, { w: 1.5, motifs: ['cross'] }); Mural.strip(g, 0, w, top - 0.4, 0.34, 'scroll', { m })
      })
      for (const z of [-6, 1.5, 9]) { put(m, g, 'glass-lamp', q * (o.nw + 0.34 + w / 2), G + 2.7, z, 0, { scale: [1, 1.0, 1] }); L.lampAt(m, g, q * (o.nw + 0.34 + w / 2), G + 2.7, z, 1.5) }
      put(m, g, Fit.mat(m), q * (k.X - 1.2), G + 0.006, -7.6, 0.1 * q); put(m, g, Fit.icon(m, q > 0 ? 'mother' : 'christ'), q * (o.nw + 0.34 + w / 2 + 1.5), G, o.z0 + 0.5)
    }
    put(m, g, Fit.lectern(m, 0x5e2140), 8.2, G, -6.9, -0.7); put(m, g, Fit.chest(m), -k.X + 0.42, G, 6.3, PI / 2)
  })
}
/** North and south sides and the ground behind the apse: monks' graves, bee hives, wood for the bakehouse, a paved way. All conjecture. */
function grounds(m, k) {
  m.part('grounds', { far: 130 }, (g) => {
    const E = -0.12, zE = k.ZE - k.r - 1.6
    Yard.graves(m, g, [[8.2, zE - 1.2, 0, 0], [10, zE - 1.0, 1, 1], [11.9, zE - 1.3, 2], [13.6, zE - 1.1, 0, 0], [-7.6, zE - 1.2, 1, 1], [-9.5, zE - 1.1, 0], [-11.3, zE - 1.3, 0, 0], [-13, zE - 1.0, 3, 1]], E)
    Yard.path(g, [[k.XO + 1.9, k.ZE - 2.6], [7, zE + 0.4], [-7, zE + 0.4], [-k.XO - 1.9, k.ZE - 2.6]], 1.7, () => E, { mat: M.gravel, tint: 0xe6dac4 })
    const S = (n, z, off = 0.05) => put(m, g, n, k.XO + off, E, z, PI / 2), N = (n, z, off = 0.05) => put(m, g, n, -k.XO - off, E, z, -PI / 2)
    S(Fit.wallBench(m, 2.4), 0.6, 0.1); S(Fit.wallBench(m, 2.4), -6.2, 0.1); N(Yard.firewood(m), -4.4); N(Yard.firewood(m), -7.0); N(Yard.tools(m), 1.4)
    put(m, g, Yard.hives(m), 13.4, E, k.ZE - 1.4, 0.3)
    for (const [z, i] of [[2.4, 0], [-4.4, 1], [-8.1, 2]]) put(m, g, Yard.pot(m, i), k.XO + 0.42, E, z, z)
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? k.XO : -k.XO, k.ZE, k.ZW, (l) => { for (let i = 1; i < 8; i += 2) put(m, g, Fit.spout(m), 0.85 + i * k.s, k.HA - 0.62, 0.02) })
  })
}

/** Court with porticoes, the refectory to the south, cells to the north, the gatehouse to the west. */
function court(m, k) {
  const z0 = k.Z2, z1 = 56.6, x = 9.4, XW = 19.3, d = 3.2, mid = (z0 + z1) / 2
  L.column(m, 'st-court', { h: 3.5, r: 0.24, shaft: M.proconnesian, kind: 'windblown' })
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
    // Wall plates under the boards.
    if (!g.level) { g.use(M.timber, 0xb89a78); for (const s of [-1, 1]) g.box(s * (x + d + 0.12), 5.42, (z0 + zz) / 2, 0.16, 0.24, zz - z0, { bevel: 0, skip: 'front back' }); g.box(0, 5.62, z1 - 0.08, 2 * (x + d), 0.24, 0.16, { bevel: 0, skip: 'left right' }) }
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
  // Trees by the fountain, painted plaster, benches and lamps in the porticoes.
  const TREES = [[-7.5, 39.4, 'cypress', 9.5], [7.5, 42.6, 'laurel', 4.5]]
  ;(m.more.trees ??= []).push(...TREES.map(([a, b, kind, h]) => [kind, a, b, h]))
  L.hangingLamp(m, 'glass-lamp', 2.2)
  m.part('portico-in', { far: 170 }, (g) => {
    const X = x + d + 0.2, LR = Z[1] - Z[0], LS = Z[2] - Z[1], end = Z[2], opening = (o) => ({ ...o, w: o.y ? o.w + 0.1 : o.w + 0.5, h: o.y ? o.h : o.h + 0.3 })
    L.face(g, 'n', X, Z[0], z1, (l) => {
      const list = [{ x: LR / 2, y: 0, w: 1.5, h: 2.5 }, ...[2.4, 5.4, 14.6].map((q) => win(q, 3.0, 0.9, 1.2)), { x: LR + LS / 2, y: 0, w: 1.3, h: 2.3 }, ...[2.2, LS - 2.2].map((q) => win(LR + q, 1.6, 1.1, 1.2))].map(opening)
      Mural.coat(g, l, 0, 5.62, list, { z: 0.012 }); g.at(0, 0, 0.008, 0, () => Mural.dado(g, l, list.filter((o) => !o.y), { m, h: 1.05, first: 1 }))
      for (const q of [2.4, 5.4, LR / 2 + 3.4, 14.6, LR + 2.2]) put(m, g, Fit.wallBench(m, 2.4), q, 0, 0.03)
    })
    L.face(g, 's', -X, Z[0], end, (l) => {
      const list = Array.from({ length: cells }, (_, i) => [{ x: l - (i + 0.5) * cw - 0.5, y: 0, w: 0.95, h: 2 }, win(l - (i + 0.5) * cw + 0.9, 1.3, 0.5, 0.6), win(l - (i + 0.5) * cw, 3.5, 0.6, 0.8)]).flat().map(opening)
      Mural.coat(g, l, 0, 5.62, list, { z: 0.012 }); g.at(0, 0, 0.008, 0, () => Mural.dado(g, l, list.filter((o) => !o.y), { m, h: 0.8, w: 2.6 }))
      for (const i of [0, 1, 3, 4, 6]) put(m, g, i % 2 ? Fit.stool(m) : Fit.bench(m, 1.2), l - (i + 0.5) * cw + 0.95, 0, 0.42)
    })
    L.face(g, 'e', z1, -X, X, (l) => {
      const list = [{ x: l / 2, y: 0, w: 2.7, h: 3.2, arch: 1 }]
      Mural.coat(g, l, 0, 5.0, list, { z: 0.012 }); g.at(0, 0, 0.008, 0, () => Mural.dado(g, l, list, { m, h: 1.4 }))
      for (const q of [-1, 1]) put(m, g, Fit.wallBench(m, 2.4), l / 2 + q * 4.6, 0, 0.03)
    })
    for (const s of [-1, 1]) for (const q of [27, 34.5, 42, 49.5]) { put(m, g, 'glass-lamp', s * (x + d / 2), 3.1, q, 0, { scale: [1, 1.02, 1] }); L.lampAt(m, g, s * (x + d / 2), 3.1, q, 1.2) }
    put(m, g, Fit.jars(m), -11.9, 0, z1 - 0.9, PI); put(m, g, Fit.cleaning(m), 11.8, 0, z1 - 0.07, PI)
    for (const s of [-1, 1]) for (const q of [23.4, 52.6]) put(m, g, Fit.drain(m), s * 6.2, 0.004, q)
    for (const [a, b] of TREES) { g.collidable(() => { for (let k = 0; k < 4; k++) g.at(a, 0, b, (k * PI) / 2, () => g.use(M.marble, 0xdcd2c0).box(0, 0, 0.8, 1.8, 0.26, 0.2, { bevel: 0.02 })) }); g.use(M.dirt, 0xb8a58c).quad([a - 0.74, 0.12, b + 0.74], [a + 0.74, 0.12, b + 0.74], [a + 0.74, 0.12, b - 0.74], [a - 0.74, 0.12, b - 0.74]) }
  })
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
    // Painted walls: a dado, monks between the windows, and the reader's place by the door.
    const LR = Z[1] - Z[0], l2 = LR - 1.1, X0 = S.x0 + 0.55, X1 = S.x1 - 0.55
    for (const [side, X, list] of [['s', X0, [{ x: LR / 2 - 0.55, y: 0, w: 1.9, h: 2.8 }, ...[2.4, 5.4, 14.6].map((q) => ({ x: LR - 0.55 - q, y: 3.0, w: 0.9, h: 1.2, arch: 1 }))]], ['n', X1, [2.4, 5.6, 8.8, 12, 15.2].map((q) => ({ x: LR - 0.55 - q, y: 2.6, w: 1, h: 1.5, arch: 1 }))]]) L.face(g, side, X, Z[0] + 0.55, Z[1] - 0.55, (l) => {
      Mural.dado(g, l, list.filter((o) => !o.y), { m, h: 1.35, first: side === 's' ? 1 : 0 })
      Mural.field(g, l, 1.98, 5.0, list, { sky: 0xb79f74, earth: 0x7d7a52, split: 0.12 }); Mural.row(m, g, l, 2.12, 2.1, list, ['monk', 'bishop', 'monk', 'monk', 'apostle'], { first: side === 's' ? 2 : 0, pitch: 1.35 })
    })
    for (const [f, z] of [['w', Z[0] + 0.55], ['e', Z[1] - 0.55]]) L.face(g, f, z, X0, X1, (l) => Mural.dado(g, l, [], { m, h: 1.35, first: 2 }))
    put(m, g, Fit.lectern(m, 0x5e2140), X0 + 0.75, 0, Z[0] + LR / 2 + 2.2, PI / 2 + 0.2); put(m, g, Fit.jars(m), X1 - 0.6, 0, Z[1] - 1.1, -PI / 2); put(m, g, Fit.wallBench(m, 2.4), X0 + 0.03, 0, Z[0] + LR / 2 - 3.2, PI / 2); put(m, g, Fit.chest(m), X0 + 0.45, 0, Z[1] - 2.6, PI / 2)
    // Every monk's place: bowl, cup, loaf and spoon; jugs and a dish in the middle of each table.
    L.piece(m, 'place', { interior: true, plain: 0, far: 26, solid: false }, (q) => {
      q.use(M.terracotta, 0xf0c8a4).lathe([[0.05, 0], [0.055, 0.012], [0.11, 0.06], [0.104, 0.062], [0.045, 0.018], [0, 0.016]], { seg: 16 }).lathe([[0.028, 0], [0.036, 0.03], [0.034, 0.085], [0.028, 0.085], [0.028, 0.02], [0, 0.018]], { x: 0.17, z: -0.09, seg: 12 })
      q.use(M.plaster, 0xc08a4c).lathe([[0.075, 0.0], [0.086, 0.018], [0.07, 0.042], [0.03, 0.052], [0, 0.05]], { x: -0.17, z: -0.05, seg: 14 })
      q.use(M.planks, 0xb58f62).box(0.12, 0.002, 0.07, 0.15, 0.008, 0.012).lathe([[0, 0.004], [0.018, 0.006], [0.02, 0.01]], { x: 0.03, z: 0.07, seg: 8 })
    })
    L.piece(m, 'jug', { interior: true, plain: 0, far: 30, solid: false }, (q) => {
      q.use(M.terracotta, 0xd9a47c).lathe([[0.045, 0], [0.05, 0.01], [0.085, 0.09], [0.075, 0.15], [0.036, 0.2], [0.04, 0.24], [0.032, 0.24], [0.03, 0.2], [0, 0.19]], { seg: 16 }).tube([[0.038, 0.225, 0], [0.085, 0.215, 0], [0.095, 0.16, 0], [0.076, 0.12, 0]], 0.009, { seg: 6 })
      q.use(M.terracotta, 0xe2b48c).lathe([[0.08, 0], [0.16, 0.035], [0.17, 0.05], [0.15, 0.045], [0, 0.03]], { x: 0.02, z: 0.3, seg: 20 })
      q.use(M.leaves ?? M.cloth, 0x8d8a4a); for (let i = 0; i < 9; i++) q.ball(0.02 + 0.07 * cos(i * 2.4), 0.05, 0.3 + 0.07 * sin(i * 2.4), 0.02, { seg: 6 })
    })
    const r = g.rand
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) for (const s of [-1, 1]) put(m, g, 'place', xc + 0.9 + s * 0.3, 0.76, lerp(a + 2, b - 2, i / 3) + (j - 2) * 0.54 + (r() - 0.5) * 0.06, (s * PI) / 2 + (r() - 0.5) * 0.5, { solid: false })
    for (let i = 0; i < 4; i++) for (const s of [-0.8, 0.55]) put(m, g, 'jug', xc + 0.9 + (r() - 0.5) * 0.08, 0.76, lerp(a + 2, b - 2, i / 3) + s, r() * 0.8, { solid: false })
    // The Last Supper on the end wall, the usual picture in the dining halls of monasteries.
    L.face(g, 'w', Z[0] + 0.565, X0, X1, (l) => {
      Mural.field(g, l, 1.98, 5.0, [], { sky: 0x33496a, earth: 0x6d6a48, split: 0.3 })
      const n = 11, w = (l - 0.5) / n
      for (let i = 0; i < n; i++) { const mid = i === 5, k = abs(i - 5) / 5; put(m, g, Mural.figure(m, mid ? 'christ' : 'apostle', i), 0.25 + (i + 0.5) * w, 2.75 - 0.3 * k * k, 0.014 + (mid ? 0.004 : 0), 0, { scale: [mid ? 1.75 : 1.5, mid ? 1.75 : 1.5, 1.5] }) }
      const c = new A.Painter(g, { mat: M.fresco, gold: 0xd8a24c, lift: 0.036, step: 0.0008, q: 0.8 }), arc = (r, y) => Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * PI; return [l / 2 - r * cos(t), y + 0.95 * sin(t) * (r / 2.45)] })
      c.poly([...arc(2.45, 2.2).reverse(), [l / 2 - 2.45, 2.12], [l / 2 + 2.45, 2.12]], 0xe3d3ab).line(arc(2.45, 2.2), 0.05, 0x8c2f26).line(arc(2.2, 2.2), 0.02, 0xa9812f)
      for (let i = 0; i < 9; i++) { const t = ((i + 0.6) / 9.4) * PI, x = l / 2 - 1.95 * cos(t), y = 2.24 + 0.72 * sin(t); i % 2 ? c.oval(x, y, 0.09, 0.05, 0xb98546, { n: 14 }).line([[x - 0.05, y], [x + 0.05, y]], 0.008, 0x7d5226) : c.poly([[x - 0.035, y - 0.05], [x + 0.035, y - 0.05], [x + 0.05, y + 0.05], [x - 0.05, y + 0.05]], 0x7c3a2c) }
      c.oval(l / 2, 2.5, 0.34, 0.13, 0xc9a867, { n: 26 }).oval(l / 2, 2.5, 0.28, 0.095, 0xe9dcb8, { n: 24 }).poly([[l / 2 - 0.2, 2.5], [l / 2 - 0.05, 2.545], [l / 2 + 0.12, 2.51], [l / 2 + 0.2, 2.55], [l / 2 + 0.2, 2.45], [l / 2 + 0.12, 2.49], [l / 2 - 0.05, 2.455]], 0x7d8f8c, { smooth: 2 })
    })
  })
  m.part('scriptorium-in', { interior: true }, (g) => {
    const a = Z[1] + 0.6, b = Z[2] - 0.6, LS = Z[2] - Z[1], X0 = S.x0 + 0.55, X1 = S.x1 - 0.55
    for (const [side, X, list] of [['s', X0, [{ x: LS / 2 - 0.55, y: 0, w: 1.7, h: 2.6 }]], ['n', X1, []]]) L.face(g, side, X, Z[1] + 0.55, Z[2] - 0.55, (l) => Mural.dado(g, l, list, { m, h: 0.95, first: 1 }))
    L.face(g, 'w', Z[1] + 0.55, X0, X1, (l) => { Mural.dado(g, l, [], { m, h: 0.95 }); Mural.field(g, 2.6, 1.7, 4.3, [], { sky: 0xb79f74, earth: 0x7d7a52, split: 0.12 }); Mural.row(m, g, 2.6, 1.84, 2.2, [], ['apostle', 'monk'], { pitch: 1.2 }) })
    // Skins of parchment drying on a cord, presses with books, a table for the bookbinder, baskets with quires.
    g.use(M.timber, 0xb89a78).tube([[X0, 2.7, a + 1.1], [xc, 2.55, a + 1.12], [X1, 2.7, a + 1.1]], 0.008, { seg: 5 })
    for (let i = 0; i < 5; i++) { const x = X0 + 1 + i * 0.95, w = 0.3 + (i % 3) * 0.05, h = 0.62 + (i % 2) * 0.12, y = 2.6 - 0.05 * sin((i / 4) * PI), sway = (u, v) => 0.03 * sin(u * 5 + i) * v; for (const f of [0, 1]) g.use(M.plaster, [0xf0e2bf, 0xe9d8b0, 0xf3e8cb][i % 3]).surf(6, 8, (u, v) => { const e = 1 - 0.18 * sin(v * PI); return [x + (u - 0.5) * 2 * w * e, y - v * h, a + 1.11 + sway(u, v) + (f ? -0.004 : 0.004)] }, { flip: !f }) }
    put(m, g, Fit.bookcase(m), xc - 1.45, 0, Z[2] - 0.9, PI); put(m, g, Fit.bookcase(m), xc + 0.6, 0, Z[2] - 0.9, PI); put(m, g, Fit.chest(m), X0 + 0.42, 0, b - 1.1, PI / 2); put(m, g, Fit.lectern(m, 0x2f4660), X0 + 0.9, 0, a + 1.0, PI / 2 + 0.4); put(m, g, Fit.mat(m), xc + 1.1, 0.006, (a + b) / 2, 0.06)
    for (let i = 0; i < 3; i++) {
      const z = a + 1.6 + i * 3.1, x = S.x1 - 1.6
      g.collidable(() => { g.use(M.planks, 0xb8946c).box(x, 0, z, 0.55, 0.72, 0.9, { bevel: 0.01 }) })
      g.at(x, 0.74, z, -PI / 2, () => { g.use(M.planks, 0xc8a57c).box(0, 0, 0, 0.98, 0.04, 0.62, { bevel: 0.006 }); g.use(M.plaster, 0xf0e4c4).quad([-0.3, 0.05, 0.2], [-0.01, 0.05, 0.2], [-0.01, 0.05, -0.2], [-0.3, 0.05, -0.2]).quad([0.01, 0.05, 0.2], [0.3, 0.05, 0.2], [0.3, 0.05, -0.2], [0.01, 0.05, -0.2]); g.use(M.iron, 0x5a4634); for (let l = 0; l < 9; l++) for (const s of [-1, 1]) g.quad([s * 0.155 - 0.11, 0.052, 0.16 - l * 0.04 + 0.006], [s * 0.155 + 0.11, 0.052, 0.16 - l * 0.04 + 0.006], [s * 0.155 + 0.11, 0.052, 0.16 - l * 0.04 - 0.006], [s * 0.155 - 0.11, 0.052, 0.16 - l * 0.04 - 0.006]) }, { pitch: 0.42 })
      bench(g, x - 0.85, z, 0.6)
    }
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
