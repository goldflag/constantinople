// The Magnaura, the great reception hall at the edge of the palace beside the Augustaion: a basilica with an eastern apse in which the
// "throne of Solomon" stood among golden lions and a bronze-gilt tree with singing birds, as Liutprand of Cremona saw it in 949 (Antapodosis
// VI.5) and the Book of Ceremonies (II.15) describes it: throne on six steps, three great doors in the west, columns with curtains,
// a wide stair and a court in front. From 855 the palace school met here. No remains are identified; dimensions and the covered
// passage to the Chalke are conjecture. Local frame: −Z = east (apse), court floor y = 0 (27 m), hall floor y = 2.4.
import { M } from '../kit/materials.js'
import { PI, TAU, cos, hypot, round, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, bank, doorFrame, portico, railing, rect, slab, reach } from './palace/lib.js'
import { hall } from './palace/hall.js'
import { fountain, pools } from './palace/garden.js'
import { archFace, conch, frameFloor, roundel } from './palace/pictures.js'
import { groundOf } from './palace/ground.js'
import * as I from './palace/icons.js'
import { lion } from './palace/lion.js'
import { hang, wallFields } from './palace/murals.js'
import { BLUE, CRIMSON, furnish } from './palace/court.js'

const UP = 2.4, gilt = [M.gilt, 0xffe2a4]

/** The gilded tree of the throne room: trunk, branches, leaves and birds of several kinds. */
export function goldenTree(g, h = 4.2, lod = 0) {
  const tips = []
  const grow = (p, d, len, r, k) => {
    const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], mid = [(p[0] + q[0]) / 2 + (g.rand() - 0.5) * len * 0.16, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + (g.rand() - 0.5) * len * 0.16]
    g.use(...gilt).tube([p, mid, q], r, { seg: lod ? 4 : 7, caps: false })
    if (k === 0) return tips.push([q, d])
    const n = k > 2 ? 4 : 3
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + g.rand() * 1.2, s = 0.75 + g.rand() * 0.25, v = [d[0] * 0.6 + cos(a) * s, d[1] * 0.75 + 0.22, d[2] * 0.6 + sin(a) * s], l = hypot(...v); grow(q, v.map((e) => e / l), len * (0.62 + g.rand() * 0.14), r * 0.6, k - 1) }
  }
  g.use(...gilt).lathe([[0.42, 0], [0.42, 0.12], [0.3, 0.2], [0.13, 0.42], [0.1, 0.5]], { seg: 16 })
  grow([0, 0.4, 0], [0, 1, 0], h * 0.33, 0.085, lod ? 2 : 3)
  for (const [[x, y, z]] of tips) for (let i = 0; i < (lod ? 5 : 7); i++) {
    const a = g.rand() * TAU, s = 0.1 + g.rand() * 0.05
    g.use(...gilt).at(x + (g.rand() - 0.5) * 0.26, y - g.rand() * 0.22, z + (g.rand() - 0.5) * 0.26, a, () => { const p = [[0, 0, 0], [s * 0.45, 0.01, s * 0.7], [0, 0, s * 1.7], [-s * 0.45, 0.01, s * 0.7]]; g.poly(p).poly([...p].reverse()) }, { pitch: (g.rand() - 0.3) * 1.4 })
  }
  if (lod) return
  for (let i = 0; i < tips.length; i += round(tips.length / 9)) { const [[x, y, z]] = tips[i]; g.at(x, y + 0.02, z, g.rand() * TAU, () => { g.use(...gilt).ball(0, 0.07, 0, 0.075, { sy: 0.8, sz: 1.5, seg: 8, rows: 6 }).ball(0, 0.16, 0.1, 0.042, { seg: 7, rows: 5 }); g.tube([[0, 0.16, 0.13], [0, 0.155, 0.18]], 0.012, { seg: 4 }); g.poly([[-0.03, 0.08, -0.08], [0.03, 0.08, -0.08], [0.05, 0.03, -0.27], [-0.05, 0.03, -0.27]]); g.poly([[-0.05, 0.03, -0.27], [0.05, 0.03, -0.27], [0.03, 0.08, -0.08], [-0.03, 0.08, -0.08]]) }) }
}
/** A portable organ of gold and silver. */
export function organ(g, w = 1.7) {
  g.use(M.timber, 0x9a6a44).box(0, 0, 0, w, 0.95, 0.75, { bevel: 0.02 })
  g.use(...gilt).box(0, 0.12, 0.02, w - 0.2, 0.7, 0.75, { bevel: 0.015 }).box(0, 0.95, 0, w + 0.12, 0.1, 0.85, { bevel: 0.02 })
  const n = 15
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (w - 0.3), h = 0.6 + 1.25 * (1 - i / n), r = 0.045 - i * 0.0012; for (const z of [-0.14, 0.1]) { g.use(z > 0 ? M.silver : M.gilt, z > 0 ? 0xffffff : 0xffe2a4).cyl(x, 1.05, z, r, h, { seg: 10 }); g.use(M.iron).box(x, 1.25, z + r * 0.9, r * 1.1, 0.035, 0.012) } }
  for (const x of [-1, 1]) g.use(...gilt).box((x * (w - 0.08)) / 2, 1.05, 0, 0.07, 1.5, 0.5, { bevel: 0.01 })
  g.box(0, 1.9, 0, w, 0.07, 0.46, { bevel: 0.01 })
}
function throne(g) {
  // Seat of gold and gems with a high back, cushion and footstool.
  g.use(...gilt).box(0, 0, 0, 1.35, 0.5, 0.95, { bevel: 0.03 })
  for (const x of [-1, 1]) { g.box(x * 0.62, 0.5, 0.02, 0.14, 0.42, 0.88, { bevel: 0.03 }).ball(x * 0.62, 1.0, 0.42, 0.085, { seg: 12, rows: 8 }); g.lathe([[0.07, 0], [0.075, 0.1], [0.05, 0.16], [0.055, 1.35], [0.085, 1.42], [0.1, 1.5], [0.06, 1.6], [0, 1.66]], { x: x * 0.66, y: 0.5, z: -0.42, seg: 12 }) }
  g.at(0, 0.5, -0.47, () => g.prismY([[-0.62, 0], [0.62, 0], [0.62, 1.15], ...Array.from({ length: 13 }, (_, i) => [0.62 * cos((i * PI) / 12), 1.15 + 0.62 * sin((i * PI) / 12)]), [-0.62, 1.15]], 0.1))
  g.use(M.cloth, 0x6f2146).box(0, 0.5, 0.04, 1.08, 0.13, 0.82, { bevel: 0.05 }).box(0, 0.72, -0.39, 1.0, 0.95, 0.06, { bevel: 0.02 })
  g.use(...gilt).box(0, 0, 0.75, 0.95, 0.17, 0.42, { bevel: 0.02 })
  g.use(M.cloth, 0x8a2a3c).box(0, 0.17, 0.75, 0.85, 0.05, 0.34, { bevel: 0.02 })
}

export default function build(m) {
  const L = new Local(m, 'mag'), G = groundOf('magnaura')
  // ---------------------------------------------------------------- the hall
  const D = 27, C = -9.1, R = 4.4, H = L.sub('hall', 0, UP, C), rows = [-9.5, 0, 9.5]
  hall(H, 'hall', {
    w: 23, d: D, h: 8.6, t: 1.1, nave: 5.6, H: 15.2, bays: 7, colH: 5.4, shaft: M.verde, shaft2: M.porphyry, marble: 0, foot: UP + 0.8, apse: { r: R, h: 8.4, step: 1.05, lights: 3 },
    windows: { left: 7, right: 7 }, win: { y: 3.6, w: 1.5, h: 2.1 }, ceil: { coffer: 1.85 }, cell: 1,
    doors: [{ side: 'front', at: 0, w: 3.2, h: 5.4 }, { side: 'front', at: -8.7, w: 2.0, h: 3.8 }, { side: 'front', at: 8.7, w: 2.0, h: 3.8 }],
    lamps: [...rows.map((z) => [0, 6.4, z, 20, 0.95]), ...rows.flatMap((z) => [-8.6, 8.6].map((x) => [x, 4.0, z, 8, 0.4]))],
  })
  H.part('floor-inlay', { interior: true, shadow: false }, (g) => {
    frameFloor(g, -5.3, -13.2, 5.3, 13.2, 0.35, M.verde)
    frameFloor(g, -4.5, -8.2, 4.5, 12.4, 0.16, M.rosso)
    for (const [z, r, a] of [[9.6, 2.1, M.porphyry], [4.4, 2.4, M.verde], [-1.2, 2.4, M.porphyry], [-5.9, 1.7, M.verde]]) roundel(g, 0, z, [[r, M.marble], [r - 0.14, a], [r * 0.6, M.marble], [r * 0.52, a === M.verde ? M.porphyry : M.verde], [r * 0.2, M.giallo]], 0.012, 48)
    for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -11 + i * 4.4; g.use(i % 2 ? M.opus : M.proconnesian).quad([q * 9 - 1.8, 0.005, z + 1.8], [q * 9 + 1.8, 0.005, z + 1.8], [q * 9 + 1.8, 0.005, z - 1.8], [q * 9 - 1.8, 0.005, z - 1.8]) }
  })
  // ---------------------------------------------------------------- throne of Solomon
  const back = -D / 2 - 1.1
  H.part('dais', { interior: true, solid: true }, (g) => {
    for (let i = 0; i < 6; i++) g.use(i % 2 ? M.verde : M.marble, i % 2 ? 0xffffff : 0xf4eddf).box(0, 0, -D / 2 + 0.9 - i * 0.18, 7.2, (1.05 * (i + 1)) / 6, 2.6 - i * 0.36, { bevel: 0.015, skip: 'bottom' })
  })
  H.part('throne', { interior: true, solid: true }, (g) => g.at(0, 1.05, back - 0.9, () => { for (let i = 0; i < 3; i++) g.use(i === 2 ? M.porphyry : M.verde).box(0, i * 0.16, -0.1, 3.6 - i * 0.7, 0.16, 3.0 - i * 0.6, { bevel: 0.015 }); g.at(0, 0.48, -0.3, () => throne(g)) }))
  for (const [lod, near, far] of [[0, 0, 16], [1, 16, 120]]) H.part('beasts' + lod, { near, far }, (g) => {
    for (const q of [-1, 1]) {
      g.at(q * 1.95, 1.05, back + 0.75, -q * 0.25, () => g.use(...gilt).box(0, 0, 0, 0.7, 0.14, 1.3, { bevel: 0.02 }))
      g.at(q * 5.0, 0, -D / 2 + 3.2, -q * 0.5, () => g.use(M.porphyry).box(0, 0, 0, 0.9, 0.4, 1.5, { bevel: 0.02 }))
    }
    g.at(-3.35, 0, -D / 2 + 3.6, () => goldenTree(g, 4.3, lod))
  })
  m.proto('mag-lion', [[16, 0], [120, 1]].map(([far, lod]) => ({ far, build: (g) => lion(g.use(...gilt), lod) })), { interior: true, shadow: 0 })
  for (const q of [-1, 1]) H.instance('mag-lion', q * 1.95, 1.19, back + 0.75, -q * 0.25, { scale: 1.25 }), H.instance('mag-lion', q * 5.0, 0.4, -D / 2 + 3.2, -q * 0.5, { scale: 1.45 })
  H.collide((g) => { for (const q of [-1, 1]) g.box(q * 5.0, 0, -D / 2 + 3.2, 1.3, 1.6, 1.7); g.box(-3.35, 0, -D / 2 + 3.6, 0.8, 2, 0.8).box(3.5, 0, -D / 2 + 3.4, 1.9, 2, 1.0) })
  H.part('organ', { interior: true }, (g) => g.at(3.5, 0, -D / 2 + 3.4, -0.35, () => organ(g)))
  H.part('apse-mosaic', { interior: true, shadow: false }, (g) => g.at(0, 0, back + 0.02, PI, () => {
    const put = (map, fn, opt) => { const sh = new I.Sheet(); fn(sh); I.lay(g, sh, map, opt) }
    put(conch(R, 8.4, 0, 0.02), (sh) => {
      I.gemBand(sh, -R * 1.4, R * 1.4, 0.12, 0.24)
      sh.at(0, 0.4, R * 0.98, () => I.enthroned(sh))
      for (const q of [-1, 1]) sh.at(q * R * 0.72, 0.4, R * 0.8, () => I.angel(sh, { robe: 0xe6ddc8 }), { flip: q > 0 })
    }, { R, lift: 0.03, per: 0.003, tol: 0.0045 })
  }))
  // ---------------------------------------------------------------- porch, stair and court
  const zf = C + D / 2 + 1.1, zs = zf + 3.4, z1 = 31.6, X = 17.4, n = 14
  L.part('podium', { far: 900, solid: true }, (g) => { slab(g, rect(-12.6, zf - 0.3, 12.6, zs), -0.8, UP, M.marble, 0xe6decf) })
  L.part('great-stair', { far: 700, solid: true }, (g) => { g.at(0, 0, zs + n * 0.36, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 20, n, UP / n, 0.36, { bevel: 0.02 })); for (const q of [-1, 1]) g.use(M.marble, 0xefe8da).box(q * 11.3, -0.6, zs + 2.5, 2.4, UP + 0.6, 5.2, { bevel: 0.03 }) })
  for (const [lod, near, far] of [[1, 0, 60], [2, 60, 420]]) L.part('stair-lions' + lod, { near, far }, (g) => { for (const q of [-1, 1]) g.at(q * 11.3, UP, zs + 2.9, 0, () => { g.use(M.marble, 0xf4eddf).box(0, 0, 0, 1.0, 0.3, 1.9, { bevel: 0.02 }); g.at(0, 0.3, 0, 0, () => lion(g.use(M.marble, 0xece2cf), lod), { scale: 1.7 }) }) })
  P.column(m, 'mag-porch', { h: 5.6, r: 0.34, shaft: M.proconnesian, kind: 'corinthian', cap: 0.8, impost: 0.36 })
  P.column(m, 'mag-col', { h: 3.8, r: 0.23, shaft: M.proconnesian, kind: 'ionic', cap: 0.36, impost: 0.34, base: 0.26 })
  portico(L.sub('porch', -11.8, UP, zf + 0.02), 'pt', { len: 23.6, depth: 3.0, bays: 7, h: 5.6, column: 'mag-porch', arches: true, rise: 0.9, dado: false, far: 700 })
  L.part('court', { far: 700, solid: true, shadow: false }, (g) => { slab(g, rect(-X, zf, X, z1), -0.6, 0, M.paving, 0xf1e9da) })
  L.part('court-walls', { far: 900, solid: true }, (g) => {
    const plaster = { mats: { back: [M.plaster, 0xf2e6d2] } }
    g.use(M.bands, 0xf0dcc8)
    for (const q of [-1, 1]) g.wallBetween(q > 0 ? [X + 0.7, z1 - 0.1] : [-X - 0.7, zf - 4], q > 0 ? [X + 0.7, zf - 4] : [-X - 0.7, z1 - 0.1], -1, 7.6, 0.7, q > 0 ? [{ x: z1 - 0.1 - 9, y: 1.2, w: 2.2, h: 3.1 }] : [], plaster)
    g.wallBetween([-X - 0.7, z1 + 0.7], [X + 0.7, z1 + 0.7], -1, 8.6, 0.8, [{ x: X + 0.7 + 10.8, y: 3.9, w: 2.4, h: 3.4 }], plaster)
    for (const q of [-1, 1]) g.wallBetween(q > 0 ? [X, zf - 4] : [-12.4, zf - 4], q > 0 ? [12.4, zf - 4] : [-X, zf - 4], -1, 5, 0.6, [])
  })
  for (const q of [-1, 1]) portico(q > 0 ? L.sub('east', X, 0, 11.5, -PI / 2) : L.sub('west', -X, 0, z1 - 4, PI / 2), 'pt', { len: z1 - 4 - 11.5, depth: 3.2, bays: 5, h: 3.8, column: 'mag-col', rise: 0.9, far: 500, pics: ['peacock', 'urn', 'wreath'] })
  L.part('court-trim', { far: 200 }, (g) => { g.at(10.8, 3.9, z1 + 0.7, () => { doorFrame(g, { x: 0, w: 2.4, h: 3.4 }, 0.02, { t: 0.34 }); g.at(0, 0, -0.4, () => P.doors(g, 2.4, 3.4, { open: 1.42 })) }); g.at(10.8, 3.9, z1 - 0.1, PI, () => doorFrame(g, { x: 0, w: 2.4, h: 3.4 }, 0.02, { t: 0.3 })) })
  // Painted fields on the open wall of the court, benches and vases before it, laurels in tubs, arms of the guards beside the stair.
  {
    let places = []
    L.part('court-paint', { far: 90, shadow: false }, (g) => g.at(1.6, 0, z1 - 0.1, PI, () => (places = wallFields(m, g, 19, 5, { seed: 4, bay: 3.8, pics: ['urn', 'wreath', 'peacock'] }))))
    hang(L.sub('paint', 1.6, 0, z1 - 0.1, PI), places)
    const out = { interior: false, near: 13, far: 90 }
    for (const x of [-13.4, -7.6, -2]) furnish(L, 'settle', x, 0, z1 - 0.55, PI, { ...out, far: 60, cloth: x === -7.6 ? CRIMSON : BLUE })
    for (const q of [-1, 1]) {
      furnish(L, 'tub', q * 13.1, 0, z1 - 2.6, 0, out), furnish(L, 'crater', q * 9.6, 0, zs + 5.9, 0, out), furnish(L, 'armsRack', q * 16.75, 0, 13.2, q > 0 ? -PI / 2 : PI / 2, out)
      furnish(L, 'drain', q * 5, 0, 23.4, 0, { ...out, far: 50, solid: false }), furnish(L, 'standard', q * 2.5, UP, zf + 0.6, 0, { ...out, h: 3.6 })
    }
  }
  // Stair from the upper door down into the court along the back wall.
  L.part('court-stair', { far: 500, solid: true }, (g) => {
    slab(g, rect(9.3, z1 - 2.7, 12.6, z1 + 0.05), -0.5, 3.9, M.ashlar, 0xefe5d5)
    const k = 23
    g.at(9.35 - k * 0.32, 0, z1 - 1.35, -PI / 2, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 2.6, k, 3.9 / k, 0.32, { bevel: 0.02 }))
  })
  // Door to the gallery of the Forty Martyrs (palace-grounds), above a few steps.
  L.part('gallery-steps', { far: 300, solid: true }, (g) => { g.at(14.1, 0, 9, -PI / 2, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 2.8, 7, 1.2 / 7, 0.3, { bevel: 0.015 })); slab(g, rect(16.19, 7.6, X + 0.75, 10.4), -0.4, 1.2, M.marble, 0xe6decf) })
  L.part('gallery-door', { far: 160 }, (g) => { g.at(X - 0.02, 1.2, 9, -PI / 2, () => doorFrame(g, { x: 0, w: 2.2, h: 3.1 }, 0.02, { t: 0.3 })); g.at(X + 0.72, 1.2, 9, PI / 2, () => { doorFrame(g, { x: 0, w: 2.2, h: 3.1 }, 0.02, { t: 0.3 }); g.at(0, 0, -0.35, () => P.doors(g, 2.2, 3.1, { open: 1.42 })) }) })
  railing(L, [[[9.4, z1 - 2.6], [12.5, z1 - 2.6], 3.9], [[12.5, z1 - 2.6], [12.5, z1], 3.9]])
  L.part('court-fountain', { far: 260 }, (g) => g.at(0, 0, 23.4, () => fountain(g, { r: 1.7, mat: M.verde })))
  L.part('bank', { far: 900 }, (g) => { bank(g, [[X + 1.2, z1 + 1.2], [-X - 1.2, z1 + 1.2], [-X - 1.2, -24]], G, { D: 8, minimum: 0.3 }) })
  // ---------------------------------------------------------------- landing of the covered passage from the court behind the Chalke (palace-grounds)
  L.part('passage-end', { far: 700, solid: true, shadow: false }, (g) => { slab(g, rect(7.6, z1 + 0.6, 14.4, 36.4), 1.8, 3.9, M.marblefloor, 0xe6ddcd) })
  L.zone('Magnaura', rect(-13, -30, 13, 9), -1, 24)
  L.zone('Court of the Magnaura', rect(-18, 9, 18, 32), -1, 14)
  L.stop('magnaura', { title: 'The Magnaura', x: 0, y: UP, z: 2.4, yaw: 0, pitch: 0.1, note: 'In 949 the envoy Liutprand saw a gilded tree with singing birds here, lions that roared and a throne that rose towards the ceiling. The plan is conjecture.' })
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
}
