// The Nea Ekklesia of Basil I, dedicated on 1 May 880. The Life of Basil (chapters 83-86) gives five domes sheathed in gilded brass, walls
// and floors of coloured marble, a silver templon, an atrium with two fountains (the southern of "Egyptian stone", that is porphyry, the
// northern of Sagarian marble, both with a pierced pine cone), and two long porticoes leading east to the Tzykanisterion. Nothing is
// left above ground; the plan follows the cross-in-square with corner domes that most scholars restore (Mango 1976, Magdalino 1987, Ousterhout 2019).
// Local frame: −Z = east (apse), +X = south, floor y = 0.
import { M } from '../kit/materials.js'
import { PI } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, band, doorFrame, portico, rect, roof, sawtooth, side, walls, reach } from './palace/lib.js'
import { church } from './palace/church.js'
import { frameFloor, roundel } from './palace/pictures.js'
import { bench, fountain, pavilion, pools } from './palace/garden.js'
import * as I from './palace/icons.js'
import { furnish } from './palace/court.js'
import { weld } from './palace/weld.js'

export default function build(m) {
  const L = new Local(m, 'nea')
  const c = church(L, { name: 'nea', c: 4.1, s: 0.95, a: 3.5, e: 2.2, hc: 6.4, narthex: 4.4, corner: 2.6, drumH: 3.4, roofMat: [M.gilt, 0xffdca0], doors: 3, rich: 2, sideDoors: true, floorDrop: 1 })
  const Z0 = c.ZW, Z1 = 47, X = 18.5, D = 4.6
  // ---------------------------------------------------------------- atrium
  const brick = [M.bands, 0xf0dcc8], inside = { back: [M.plaster, 0xf2e6d2], reveal: [M.brick, 0xf0cdb4] }
  L.part('atrium-walls', { far: 700, solid: true }, (g) => {
    g.use(...brick)
    const E = -26
    g.wallBetween([-X, Z1], [X, Z1], -1.2, 9.0, 0.8, [{ x: X, y: -1.2, w: 3.0, h: 5.4 }], { mats: inside })
    g.wallBetween([X, Z1], [X, E], -1.2, 9.0, 0.8, [], { mats: inside })
    g.wallBetween([-X, E], [-X, Z1], -1.2, 9.0, 0.8, [], { mats: inside })
    // Walls beside the church front, each with an arch to the long porticoes.
    for (const q of [-1, 1]) g.at(q > 0 ? c.X : -X, 0, Z0, () => g.use(...brick).wall(X - c.X, -1, 8.8, 0.7, [{ x: q > 0 ? 6.4 : X - c.X - 6.4, y: -1, w: 2.6, h: 3.9, arch: 1 }], { mats: { reveal: [M.brick, 0xf0cdb4] } }))
    for (const q of [-1, 1]) g.at(q > 0 ? X - 5.4 : -X, 0, E + 0.8, PI * 0, () => g.use(...brick).wall(5.4, -4, 11.8, 0.8, [{ x: q > 0 ? 2.9 : 2.5, y: -0.0, w: 2.2, h: 3 }], { mats: inside }))
  })
  L.part('atrium-trim', { far: 130 }, (g) => {
    side(g, [[-X, Z1], [X, Z1]], 0, (len) => {
      doorFrame(g, { x: X, w: 3.0, h: 4.2 }, 0.02, { t: 0.42 })
      g.at(X, 0, -0.4, () => P.doors(g, 3.0, 4.2, { open: 1.42 }))
      sawtooth(g, [[0, 0], [len, 0]], 7.5, { closed: false })
      for (let i = 0; i <= 8; i++) if (i !== 4) g.use(M.brick, 0xe9c9b0).box(0.4 + (i * (len - 0.8)) / 8, -1, 0.03, 0.7, 8.5, 0.2, { skip: 'back bottom' })
    })
    for (const r of [[[X, Z1], [X, -26]], [[-X, -26], [-X, Z1]]]) side(g, r, 0, (len) => { sawtooth(g, [[0, 0], [len, 0]], 7.5, { closed: false }); for (let i = 0; i <= 16; i++) g.use(M.brick, 0xe9c9b0).box(0.4 + (i * (len - 0.8)) / 16, -1, 0.03, 0.7, 8.5, 0.2, { skip: 'back bottom' }) })
  })
  P.column(m, 'nea-atrium', { h: 3.9, r: 0.25, shaft: M.proconnesian, kind: 'ionic', cap: 0.36, impost: 0.36, base: 0.28 })
  P.column(m, 'nea-atrium2', { h: 3.9, r: 0.25, shaft: M.verde, kind: 'ionic', cap: 0.36, impost: 0.36, base: 0.28 })
  const xi = X - 0.8, corner = 5.2
  const opt = { depth: D - 0.31, h: 3.9, column: 'nea-atrium', rise: 1.2, pics: ['peacock', 'urn', 'wreath', 'stag', 'basket', 'goose'] }
  portico(L.sub('south', xi, 0, Z0, -PI / 2), 'pt', { ...opt, len: Z1 - 0.8 - corner - Z0, bays: 8 })
  portico(L.sub('north', -xi, 0, Z1 - 0.8 - corner, PI / 2), 'pt', { ...opt, len: Z1 - 0.8 - corner - Z0, bays: 8 })
  portico(L.sub('west', xi - corner, 0, Z1 - 0.8, PI), 'pt', { ...opt, column: 'nea-atrium2', len: 2 * (xi - corner), bays: 8 })
  for (const q of [-1, 1]) pavilion(L, q > 0 ? 'corner-s' : 'corner-n', q * (xi - corner / 2 + 0.2), Z1 - 0.8 - corner / 2 + 0.2, corner + 0.4, corner + 0.4, 8.0, { open: q > 0 ? [2, 3] : [1, 2], spring: 3.3, arch: 3.2 })
  // The two long porticoes beside the church, painted with the struggles of the martyrs.
  portico(L.sub('long-south', xi, 0, -25, -PI / 2), 'pt', { ...opt, dado: false, len: Z0 + 24.3, bays: 11 })
  portico(L.sub('long-north', -xi, 0, Z0 - 0.7, PI / 2), 'pt', { ...opt, dado: false, len: Z0 + 24.3, bays: 11 })
  // Six scenes, each drawn once: martyrs led by guards, with crosses in their hands, and an angel who brings the crown.
  const scene = (v) => (tol) => (g) => {
    const s = new I.Sheet(), one = (k, h, fn, o) => s.at(k * 1.04, 0.28, h, fn, o)
    s.rect(0x6d2c22, -1.75, 0, 1.75, 2.7).rect([0x35507e, 0x4a6a52, 0x7a5a3a][v % 3], -1.66, 0.09, 1.66, 2.61).rect(0xa8925c, -1.66, 0.09, 1.66, 0.5)
    for (const x of [-1.3, -0.5, 0.55, 1.35]) for (const q of [-0.05, 0, 0.05]) s.line(0x6f7a42, 0.018, [[x, 0.3], [x + q, 0.44 - Math.abs(q)]])
    if (v % 2) { s.rect(0x8a7a66, -1.55, 0.5, -0.9, 1.9).rect(0xa8967c, -1.5, 0.5, -0.95, 1.86).rect(0x4a3a30, -1.34, 0.5, -1.1, 1.05).fill(0x8a3a2c, [[-1.62, 1.88], [-0.84, 1.88], [-1.22, 2.2]]) } else s.at(1.2, 0.42, 1.7, () => I.tree(s, { kind: (v / 2) & 1 }))
    const robe = [0xdfe6ea, 0xe6d6b8, 0xc9d5c9], mantle = [0xa3483a, 0x5f7f9f, 0x7f8f62, 0x8c6a8a]
    if (v % 3 !== 2) one(-1, 1.98, () => I.soldier(s, { tunic: mantle[v % 4], cloak: mantle[(v + 1) % 4], shield: v % 2 ? 0x2f4a7c : 0x7c2620, beard: v % 2 ? 0x4a3222 : 0 }))
    else one(-1, 2.02, () => I.angel(s, { robe: 0xe6ddc8 }))
    one(0, 2.12, () => I.saint(s, { robe: robe[v % 3], mantle: mantle[(v * 2 + 1) % 4], beard: v % 2 ? 0x4a3222 : 0, old: v === 4, hair: v === 4 ? 0xc9c3b4 : 0x5a3a26, attribute: 'cross', female: v === 3 || v === 0 }))
    one(1, 2.0, () => (v % 2 ? I.soldier(s, { tunic: mantle[(v + 2) % 4], cloak: mantle[v % 4], helmet: false, hair: 0x5a3a24 }) : I.saint(s, { robe: robe[(v + 1) % 3], mantle: mantle[(v * 2 + 3) % 4], beard: 0x4a3222, attribute: 'cross' })), { flip: true })
    I.lay(g, s, (x, y, l) => [x, y, l], { step: 9, lift: 0.004, per: 0.0004, tol, mat: M.plaster, fade: 0.2 })
  }
  for (let v = 0; v < 6; v++) m.proto('nea-scene' + v, [{ far: 15, build: scene(v)(0.0022) }, { far: 60, build: scene(v)(0.009) }], { shadow: 0 })
  for (const q of [-1, 1]) for (let i = 0; i < 9; i++) L.instance('nea-scene' + ((i * 5 + (q > 0 ? 2 : 0)) % 6), q * (xi - 0.015), 1.15, -22 + i * 4, (-q * PI) / 2)
  // ---------------------------------------------------------------- paving and fountains
  L.part('paving', { far: 400, solid: true, shadow: false }, (g) => {
    g.use(M.marblefloor, 0xece4d5).prism(rect(-X + 0.2, Z0 - 0.4, X - 0.2, Z1 - 0.2), -1, 0)
    for (const q of [-1, 1]) g.use(M.paving, 0xf1e9da).prism(rect(q > 0 ? c.X + 0.05 : -X + 0.2, -25.5, q > 0 ? X - 0.2 : -c.X - 0.05, Z0 - 0.4), -1.6, 0)
    g.use(M.paving, 0xf1e9da).prism(rect(-X + 0.2, -25.8, X - 0.2, c.apse - 0.0), -4, -0.0)
    g.use(M.marble, 0xe9e2d4).box(0, -0.2, Z1 - 0.3, 3.2, 0.2, 1.3)
  })
  L.part('court-inlay', { far: 90, shadow: false }, (g) => {
    const w = xi - D - 0.6, z0 = Z0 + 0.6, z1 = Z1 - 0.8 - D - 0.6
    frameFloor(g, -w, z0, w, z1, 0.4, M.verde, 0xffffff, 0.006)
    frameFloor(g, -w + 0.9, z0 + 0.9, w - 0.9, z1 - 0.9, 0.16, M.rosso, 0xffffff, 0.006)
    g.use(M.proconnesian, 0xeee6d6).quad([-1.6, 0.007, z1], [1.6, 0.007, z1], [1.6, 0.007, z0], [-1.6, 0.007, z0])
    for (let i = 0; i < 4; i++) roundel(g, 0, z0 + 3 + i * 6, [[1.35, M.verde], [1.2, M.marble], [1.08, i % 2 ? M.giallo : M.porphyry]], 0.012, 40)
  })
  L.part('fountains', { far: 200 }, (g) => {
    g.at(7.2, 0, 27.5, () => fountain(g, { r: 1.95, mat: M.porphyry }))
    g.at(-7.2, 0, 27.5, () => fountain(g, { r: 1.95, mat: M.rosso, tint: 0xfff0e4 }))
    for (const q of [-1, 1]) for (const z of [20.5, 34.5]) g.at(q * 11.6, 0, z, PI / 2, () => bench(g))
  })
  for (const q of [-1, 1]) {
    const out = { interior: false, near: 13, far: 90 }
    for (const z of [18.6, 37.6]) furnish(L, 'tub', q * 11.4, 0, z, 0, out)
    furnish(L, 'crater', q * 2.6, 0, Z0 + 1.2, 0, out), furnish(L, 'crater', q * 2.6, 0, 40, 0, out)
    for (const z of [23.5, 31.5]) furnish(L, 'drain', q * 2.6, 0, z, 0, { ...out, far: 50, solid: false })
    furnish(L, 'settle', q * (xi - 0.4), 0, Z0 + 3.2, (-q * PI) / 2, { ...out, far: 50 })
  }
  // Porch over the outer gate, and steps where the ground drops behind the apse.
  P.column(m, 'nea-porch', { h: 4.6, r: 0.3, shaft: M.porphyry, kind: 'byzantine' })
  for (const q of [-1, 1]) L.instance('nea-porch', q * 2.7, 0, Z1 + 2.6)
  L.part('porch', { far: 700, solid: true }, (g) => {
    g.use(M.marble, 0xece5d6)
    for (const q of [-1, 1]) g.box(q * 2.7, 4.6, Z1 + 1.35, 0.6, 0.5, 3.1)
    g.box(0, 4.6, Z1 + 2.6, 6.0, 0.5, 0.6)
    band(g, [[-3, Z1], [-3, Z1 + 2.9], [3, Z1 + 2.9], [3, Z1]], 5.08, 0.26, { kind: 'cornice', closed: false })
    g.use(M.marble, 0xe6dfd0).prism(rect(-3.4, Z1 - 0.1, 3.4, Z1 + 3.4), -0.8, 0)
    for (let i = 1; i < 4; i++) g.prism(rect(-3.4 - i * 0.33, Z1 - 0.1, 3.4 + i * 0.33, Z1 + 3.4 + i * 0.33), -0.8, -i * 0.15)
    roof(g, -2.95, Z1, 2.95, Z1 + 2.9, 5.35, 1.35, { axis: 'z', lod: 1, over: 0.3 })
    g.use(M.bands, 0xf0dcc8).shape([[-2.9, 5.35], [2.9, 5.35], [0, 6.7]], [], (a, b) => [a, b, Z1 + 2.7])
    g.at(0, 6.8, Z1 + 2.9, () => P.cross(g, 0.9))
  })
  L.stop('nea-ekklesia', { title: 'The Nea Ekklesia', x: 0, y: 0, z: 40, yaw: 0, pitch: 0.12, note: 'Basil I dedicated his New Church in 880. Its five domes were covered in gilded brass and shone like stars to ships at sea.' })
  L.stop('nea-ekklesia-interior', { title: 'Inside the Nea Ekklesia', x: 0, y: 0, z: 7.4, yaw: 0, pitch: 0.2, note: 'The biographer of Basil compared the walls of coloured marble, gold and silver to a bride adorned for her husband.' })
  L.zone('Nea Ekklesia', rect(-X, -26, X, Z1), -3, 30)
  m.extra('trees', [['cypress', 22, 44, 12], ['cypress', -22, 44, 11], ['cypress', 22, 30, 13], ['cypress', -22, 30, 12], ['cypress', 22, 2, 12], ['cypress', -22, -4, 12], ['laurel', 11, 40.5, 4], ['laurel', -11, 40.5, 4], ...[-1, 1].flatMap((q) => [18.6, 37.6].map((z) => ['laurel', q * 11.4, z, 2.4, 0.42]))])
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
  weld(m)
}
