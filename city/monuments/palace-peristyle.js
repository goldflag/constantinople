// The great peristyle and the apsed hall above the lower palace, sixth century, excavated 1935-38 and 1951-54 under Arasta Street. Court of
// 66.5 × 55.5 m with porticoes 9 m deep, paved with the finest floor mosaic known from late antiquity; hall of 32 × 16.5 m with an apse to the
// south-east. Identification (Augusteus, Triklinos of Justinian, Ioustinianos, Marcian's peristyle) is open: here it links the upper and
// lower palace, as in the reconstructions of Bardill (1999) and Kostenec (2004). By 1000 the mosaic may have lain under marble slabs;
// it is shown open. Conjecture: elevations, stairs, belvedere. Local frame: −Z = south-east (apse), floor y = 0, upper palace at y = 4.5.
import { M } from '../kit/materials.js'
import { PI, max, round } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, archBands, cloister, doorFrame, railing, rect, retaining, sawtooth, side, slab, terraceStair, reach } from './palace/lib.js'
import { bench, fountain, hedge, pavilion, pools } from './palace/garden.js'
import { hall } from './palace/hall.js'
import { floorPanels } from './palace/scenes.js'
import { frameFloor, roundel } from './palace/pictures.js'

const X = 32.1, Z0 = -7.2, Z1 = 47.9, DEP = 9, UP = 4.5
export default function build(m) {
  const L = new Local(m, 'per')
  const skin = [M.bands, 0xf0dcc8], inside = { back: [M.plaster, 0xf2e6d2], reveal: [M.brick, 0xf0cdb4], front: skin }
  P.column(m, 'per-col', { h: 6.2, r: 0.37, shaft: M.proconnesian, kind: 'corinthian', cap: 0.9, impost: 0.42 })
  // ---------------------------------------------------------------- walls of the court
  const H = 12.6
  L.part('walls', { far: 900, solid: true }, (g) => {
    g.use(...skin)
    // North-west wall with the door from the upper palace, and the flanks.
    g.wallBetween([-X - 0.9, Z1 + 0.9], [X + 0.9, Z1 + 0.9], -1, H + 1, 0.9, [{ x: X + 0.9, y: UP, w: 3.0, h: 3.9 }], { mats: inside })
    g.wallBetween([X + 0.9, Z1 + 0.9], [X + 0.9, Z0 - 0.9], -1, H + 1, 0.9, [], { mats: inside })
    g.wallBetween([-X - 0.9, Z0 - 0.9], [-X - 0.9, Z1 + 0.9], -1, H + 1, 0.9, [], { mats: inside })
    // Either side of the apsed hall, with doors to the terrace.
    for (const q of [-1, 1]) g.at(q > 0 ? X + 0.9 : -9.4, 0, Z0 - 0.9, PI, () => g.use(...skin).wall(X + 0.9 - 9.4, -1, H + 1, 0.9, [{ x: q > 0 ? 7 : X + 0.9 - 9.4 - 7, y: -1, w: 2.6, h: 5.0 }], { mats: inside }))
  })
  L.part('walls-trim', { far: 140 }, (g) => {
    const ring = [[-X - 0.9, Z1 + 0.9], [X + 0.9, Z1 + 0.9], [X + 0.9, Z0 - 0.9], [-X - 0.9, Z0 - 0.9]]
    for (const i of [0, 1, 3]) side(g, ring, i, (len) => {
      sawtooth(g, [[0, 0], [len, 0]], H - 0.34, { closed: false })
      const n = round(len / 4.6)
      for (let k = 0; k <= n; k++) { const x = max(0.4, Math.min(len - 0.4, (k * len) / n)); if (i || Math.abs(x - len / 2) > 2.6) g.use(M.brick, 0xe9c9b0).box(x, i ? -1 : 4.4, 0.03, 0.75, i ? H + 0.4 : H - 5, 0.24, { skip: 'back bottom' }) }
      archBands(g, Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) * len) / n, y: 4, w: len / n - 1.0, h: H - 4 - 2.6, arch: 1 })), { w: 0.3, sill: false })
    })
    g.at(0, UP, Z1 + 0.9, () => { doorFrame(g, { x: 0, w: 3.0, h: 3.9 }, 0.02, { t: 0.42 }); g.at(0, 0, -0.4, () => P.doors(g, 3.0, 3.9, { open: 1.42 })) })
    g.at(0, UP, Z1, PI, () => doorFrame(g, { x: 0, w: 3.0, h: 3.9 }, 0.02, { t: 0.34 }))
    for (const q of [-1, 1]) for (const [z, yaw] of [[Z0 - 0.9, PI], [Z0, 0]]) g.at(q * (X - 6.1), 0, z, yaw, () => doorFrame(g, { x: 0, w: 2.6, h: 4 }, 0.02, { t: 0.36 }))
    for (const q of [-1, 1]) g.at(q * (X - 6.1), 0, Z0 - 0.45, PI, () => P.doors(g, 2.6, 4, { open: 1.42 }))
  })
  cloister(L, 'court', { x0: -X, z0: Z0, x1: X, z1: Z1, depth: DEP, bays: [9, 7], h: 6.2, column: 'per-col', rise: 2.5, tile: 42, gaps: { 0: [[0, 3, UP, 3.9]], 2: [[-X + 6.1, 2.6, 0, 4], [X - 6.1, 2.6, 0, 4], [0, 14, 0, 5.4]] } })
  // ---------------------------------------------------------------- floor
  L.part('floor', { far: 700, solid: true, shadow: false }, (g) => {
    const o = rect(-X - 0.1, Z0 - 0.1, X + 0.1, Z1 + 0.1), c = rect(-X + DEP + 0.5, Z0 + DEP + 0.5, X - DEP - 0.5, Z1 - DEP - 0.5)
    slab(g, o, -0.8, 0, M.mosaic, 0xf0e7d4, { holes: [c] })
    slab(g, c, -0.8, -0.1, M.marblefloor, 0xe9e1d2)
  })
  L.part('court-lines', { far: 160, shadow: false }, (g) => {
    const a = X - DEP - 0.5, z0 = Z0 + DEP + 0.5, z1 = Z1 - DEP - 0.5
    for (const [d, w, mat] of [[0.05, 0.45, M.marble], [2.2, 0.3, M.verde], [2.9, 0.14, M.rosso]]) frameFloor(g, -a + d, z0 + d, a - d, z1 - d, w, mat, 0xffffff, -0.094)
    for (const x of [-1, 1]) for (const z of [0.25, 0.75]) roundel(g, x * 13, z0 + (z1 - z0) * z, [[2.1, M.verde], [1.9, M.marble], [1.7, M.porphyry], [0.7, M.giallo]], -0.09, 40)
  })
  // Marble bench along the wall that is cut into the hill.
  L.part('bench', { far: 160, solid: true }, (g) => { for (const q of [-1, 1]) g.use(M.marble, 0xe9e2d4).box(q * (X + 11.4) / 2, 0, Z1 - 0.45, X - 11.4, 0.44, 0.9, { bevel: 0.025, skip: 'bottom back' }) })
  floorPanels(m)
  const mid = 4.2, zs = [Z0 + mid, Z1 - mid], xs = [-X + mid, X - mid], lx = 2 * (X - mid), lz = zs[1] - zs[0]
  let k = 0
  for (const [z, yaw] of [[zs[0], PI], [zs[1], 0]]) for (let i = 0, n = 7; i < n; i++) L.instance('hunt-' + ((k++ * 3) % 4), -lx / 2 + ((i + 0.5) * lx) / n, 0.001, z, yaw)
  for (const [x, yaw] of [[xs[0], PI / 2], [xs[1], -PI / 2]]) for (let i = 0, n = 5; i < n; i++) L.instance('hunt-' + ((k++ * 3 + 1) % 4), x, 0.001, zs[0] + 4.4 + ((i + 0.5) * (lz - 8.8)) / n, yaw)
  // Scroll borders along the walls and the colonnade.
  const strip = (x, z, len, yaw) => { const n = round(len / 4); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * len; L.instance('scroll', x + t * Math.cos(yaw), 0.001, z - t * Math.sin(yaw), yaw, { scale: [len / n / 4, 1, 1] }) } }
  for (const [d, e] of [[0.75, 0.2], [DEP - 0.95, DEP - 0.4]]) {
    strip(0, Z0 + d, 2 * (X - e), PI)
    strip(0, Z1 - d, 2 * (X - e), 0)
    strip(-X + d, (Z0 + Z1) / 2, Z1 - Z0 - 2 * d - 1.1, PI / 2)
    strip(X - d, (Z0 + Z1) / 2, Z1 - Z0 - 2 * d - 1.1, -PI / 2)
  }
  // ---------------------------------------------------------------- double stair from the upper palace
  L.part('stair', { far: 400, solid: true }, (g) => {
    const w = 3.0, z = Z1 - w / 2 - 0.05, n = 27, r = UP / n, run = 0.32
    g.use(M.ashlar, 0xefe5d5).box(0, 0, z, 5, UP - 0.12, w, { skip: 'bottom back' })
    g.use(M.marble, 0xe9e2d4).box(0, UP - 0.12, z, 5.1, 0.12, w + 0.1, { bevel: 0.02 })
    for (const q of [-1, 1]) {
      const far = 2.5 + n * run
      g.at(q * far, 0, z, (q * PI) / 2, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, w, n, r, run, { bevel: 0.02 }))
      // Sloping parapet on the open side.
      const face = [[q * 2.5, UP], [q * far, 0], [q * far, 1.0], [q * 2.5, UP + 1.0]]
      g.at(0, 0, z - w / 2 - 0.08, () => g.use(M.marble, 0xf0e9da).prismY(q > 0 ? face : [...face].reverse(), 0.16))
      g.collider(() => g.quad(...face.map(([x, y]) => [x, y, z - w / 2])))
      g.box(q * far, 0, z - w / 2 - 0.08, 0.34, 1.25, 0.34, { bevel: 0.02 })
    }
    g.at(0, UP, z - w / 2 - 0.08, () => P.parapet(g, 5.0, { h: 1.0, every: 1.7 }))
  })
  // ---------------------------------------------------------------- the apsed hall
  const lamps = [-8, 0, 8].flatMap((z) => [-4.6, 4.6].map((x) => [x, 4.4, z, 10, 0.55]))
  hall(L.sub('aula', 0, 0, Z0 - 1.2 - 14), 'hall', {
    w: 16.5, d: 28, h: 13.2, t: 1.2, rise: 3.6, marble: 0, apse: { r: 5.6, h: 8.2, step: 0.48, lights: 3 }, windows: { left: 5, right: 5, front: [-5, 0, 5] }, win: { y: 7.6, w: 2.0, h: 2.6 },
    doors: [{ side: 'front', at: 0, w: 3.2, h: 5 }, { side: 'front', at: -5.6, w: 1.9, h: 3.6 }, { side: 'front', at: 5.6, w: 1.9, h: 3.6 }], ceil: { coffer: 2.05 }, lamps, cell: 1,
  })
  L.part('aula-floor', { interior: true, shadow: false }, (g) => {
    const z0 = Z0 - 1.6, z1 = z0 - 27.2
    frameFloor(g, -7.7, z1, 7.7, z0, 0.4, M.verde)
    frameFloor(g, -6.9, z1 + 0.8, 6.9, z0 - 0.8, 0.16, M.porphyry)
    g.use(M.opus).quad([-5.6, 0.006, z0 - 2.2], [5.6, 0.006, z0 - 2.2], [5.6, 0.006, z1 + 2.2], [-5.6, 0.006, z1 + 2.2])
    for (let i = 0; i < 4; i++) roundel(g, 0, z0 - 5 - i * 5.8, [[2.1, M.marble], [1.95, i % 2 ? M.verde : M.porphyry], [1.2, M.marble], [1.05, i % 2 ? M.porphyry : M.verde], [0.4, M.giallo]], 0.012, 44)
  })
  // ---------------------------------------------------------------- terrace on the sea side, belvedere and stair
  const E = -50.4
  L.part('terrace', { far: 900, solid: true }, (g) => {
    for (const q of [-1, 1]) {
      const o = q > 0 ? rect(9.55, E, 34.5, Z0 - 0.9) : rect(-34.5, E, -9.55, Z0 - 0.9)
      slab(g, o, -0.7, 0, M.paving, 0xf1e9da)
    }
    slab(g, rect(-9.6, E, 9.6, -43.6), -0.7, 0, M.paving, 0xf1e9da)
    // Belvedere at the head of the stair to the lower palace.
    slab(g, rect(23.5, -67.6, 31.5, E + 0.1), -0.5, 0, M.marblefloor, 0xe9e1d2)
    g.at(23.5, 0, E, PI, () => {})
  })
  L.part('substructures', { far: 900, solid: true }, (g) => {
    // Sea front of the terrace: right of the belvedere, left of it, and the three faces of the belvedere.
    g.at(23.5, 0, E, PI, () => retaining(g, 58, 10, { bay: 5.8, foot: 0.5 }))
    g.at(34.5, 0, E, PI, () => retaining(g, 3, 9, { bay: 3, arcade: false, foot: 0.5 }))
    g.at(34.5, 0, Z0 - 1, PI / 2, () => retaining(g, -E + Z0 - 1, 4, { bay: 6, arcade: false, foot: 0.4 }))
    g.at(31.5, 0, -67.6, PI, () => retaining(g, 8, 8.5, { bay: 4 }))
    g.at(31.5, 0, E, PI / 2, () => retaining(g, 17.2, 8.5, { bay: 5.7 }))
    g.at(23.5, 0, -62.6, -PI / 2, () => retaining(g, 12.2, 8.5, { bay: 6 }))
  })
  railing(L, [[[-34.2, E + 0.3], [23.4, E + 0.3]], [[31.6, E + 0.3], [34.2, E + 0.3]], [[34.2, E + 0.3], [34.2, Z0 - 1.2]], [[-34.2, E + 0.3], [-34.2, -24.3]], [[-34.2, -19.5], [-34.2, Z0 - 1.2]], [[31.2, E + 0.3], [31.2, -67.3]], [[31.2, -67.3], [23.8, -67.3]], [[23.8, E + 0.3], [23.8, -62.7]]])
  L.part('benches', { far: 200 }, (g) => {
    for (const [x, z, y] of [[20, E + 1.4, 0], [8, E + 1.4, 0], [-10, E + 1.4, 0], [-24, E + 1.4, 0]]) g.at(x, 0, z, y, () => bench(g))
  })
  L.part('sea-stair', { far: 900, solid: true }, (g) => g.at(2.8, -10, -65.1, -PI / 2, () => terraceStair(g, 0, 0, 0, 4.0, 10, { landing: 20, rise: 0.166, run: 0.333, deep: 1 })))
  P.column(m, 'per-small', { h: 3.0, r: 0.19, shaft: M.verde, kind: 'ionic', cap: 0.3, impost: 0.3, base: 0.24 })
  pavilion(L, 'belvedere', 27.5, -64.9, 7.4, 5.0, 4.6, { open: [0, 1, 2, 3], arch: 4.2, spring: 2.3, foot: 0, rise: 1.5 })
  // Small gardens either side of the hall.
  L.part('gardens', { far: 260 }, (g) => {
    for (const q of [-1, 1]) {
      g.at(q * 21, 0, -30, () => { fountain(g, { r: 1.7, mat: M.marble, tint: 0xf0e8da }) })
      for (const z of [-19, -41]) for (const x of [-1, 1]) {
        const c = [q * 21 + x * 5.6, z], r = rect(c[0] - 4.2, c[1] - 6, c[0] + 4.2, c[1] + 6)
        g.use(M.soil).prism(r, -0.1, 0.09)
        g.use(M.grass, 0xb9c79a).prism(rect(c[0] - 3.7, c[1] - 5.5, c[0] + 3.7, c[1] + 5.5), 0, 0.12)
        hedge(g, rect(c[0] - 3.95, c[1] - 5.75, c[0] + 3.95, c[1] + 5.75), { h: 0.5 })
      }
    }
  })
  // Passage outside the upper door, over the slope between the two levels.
  L.part('upper-walk', { far: 900, solid: true, shadow: false }, (g) => {
    slab(g, rect(-X - 1, Z1 + 0.85, X + 1, Z1 + 7), UP - 0.5, UP, M.paving, 0xf1e9da)
  })
  L.zone('Great Peristyle', rect(-X - 1, Z0 - 1, X + 1, Z1 + 1), -2, 20)
  L.zone('Apsed Hall', rect(-9.6, -44, 9.6, Z0 - 1), -2, 20)
  L.stop('peristyle', { title: 'The Great Peristyle', x: 0, y: 0, z: 30, yaw: 0, pitch: 0.04, note: 'A court of about 66 by 55 metres, built in the sixth century. Part of its floor survives in the Great Palace Mosaics Museum.' })
  L.stop('peristyle-mosaic', { title: 'The mosaic of the peristyle', x: 27.5, y: 0, z: 26, yaw: 0, pitch: -0.42, note: 'Hunters, herdsmen, wild beasts and mythical creatures on a white ground: about 90 scenes are known from the excavations.' })
  m.extra('trees', [-1, 1].flatMap((q) => [[-19, 5.6], [-41, 5.6], [-19, -5.6], [-41, -5.6]].map(([z, x]) => ['orange', q * 21 + x, z, 3.6])).concat([['cypress', 33, -47, 11], ['cypress', -33, -47, 11], ['pine', 14, -57, 9], ['pine', -8, -57, 10], ['pine', -22, -56, 9]]))
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
}
