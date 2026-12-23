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
import { hall, throneSteps } from './palace/hall.js'
import { BLUE, CRIMSON, PURPLE, carpet, furnish, velum } from './palace/court.js'
import { statue } from './imperial/stone.js'
import { floorPanels } from './palace/scenes.js'
import { conch, frameFloor, roundel } from './palace/pictures.js'
import * as I from './palace/icons.js'
import { weld } from './palace/weld.js'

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
      sawtooth(g, [[0, 0], [len, 0]], H - 0.34, { closed: false, near: i === 0 })
      const n = round(len / 4.6)
      for (let k = 0; k <= n; k++) { const x = max(0.4, Math.min(len - 0.4, (k * len) / n)); if (i || Math.abs(x - len / 2) > 2.6) g.use(M.brick, 0xe9c9b0).box(x, i ? -1 : 4.4, 0.03, 0.75, i ? H + 0.4 : H - 5, 0.24, { skip: 'back bottom' }) }
      archBands(g, Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) * len) / n, y: 4, w: len / n - 1.0, h: H - 4 - 2.6, arch: 1 })), { w: 0.3, sill: false, seg: 9 })
    })
    g.at(0, UP, Z1 + 0.9, () => { doorFrame(g, { x: 0, w: 3.0, h: 3.9 }, 0.02, { t: 0.42 }); g.at(0, 0, -0.4, () => P.doors(g, 3.0, 3.9, { open: 1.42 })) })
    g.at(0, UP, Z1, PI, () => doorFrame(g, { x: 0, w: 3.0, h: 3.9 }, 0.02, { t: 0.34 }))
    for (const q of [-1, 1]) for (const [z, yaw] of [[Z0 - 0.9, PI], [Z0, 0]]) g.at(q * (X - 6.1), 0, z, yaw, () => doorFrame(g, { x: 0, w: 2.6, h: 4 }, 0.02, { t: 0.36 }))
    for (const q of [-1, 1]) g.at(q * (X - 6.1), 0, Z0 - 0.45, PI, () => P.doors(g, 2.6, 4, { open: 1.42 }))
  })
  cloister(L, 'court', { x0: -X, z0: Z0, x1: X, z1: Z1, depth: DEP, bays: [9, 7], h: 6.2, column: 'per-col', rise: 2.5, tile: 42, pics: ['stag', 'urn', 'peacock', 'griffin', 'wreath', 'rider'], vela: [PURPLE], gaps: { 0: [[0, 3, UP, 3.9]], 2: [[-X + 6.1, 2.6, 0, 4], [X - 6.1, 2.6, 0, 4], [0, 14, 0, 5.4]] } })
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
    doors: [{ side: 'front', at: 0, w: 3.2, h: 5 }, { side: 'front', at: -5.6, w: 1.9, h: 3.6 }, { side: 'front', at: 5.6, w: 1.9, h: 3.6 }], ceil: { coffer: 3.2 }, lamps, cell: 1,
  })
  L.part('aula-floor', { interior: true, shadow: false }, (g) => {
    const z0 = Z0 - 1.6, z1 = z0 - 27.2
    frameFloor(g, -7.7, z1, 7.7, z0, 0.4, M.verde)
    frameFloor(g, -6.9, z1 + 0.8, 6.9, z0 - 0.8, 0.16, M.porphyry)
    g.use(M.opus).quad([-5.6, 0.006, z0 - 2.2], [5.6, 0.006, z0 - 2.2], [5.6, 0.006, z1 + 2.2], [-5.6, 0.006, z1 + 2.2])
    for (let i = 0; i < 4; i++) roundel(g, 0, z0 - 5 - i * 5.8, [[2.1, M.marble], [1.95, i % 2 ? M.verde : M.porphyry], [1.2, M.marble], [1.05, i % 2 ? M.porphyry : M.verde], [0.4, M.giallo]], 0.012, 44)
  })
  // Throne in the apse, seats along the walls, lights and hangings: the furnishing is conjecture after the hall of Justinian in the Book of Ceremonies.
  {
    const A = L.sub('hall', 0, 0, Z0 - 15.2), z = -17.4, out = { near: 13, far: 60 }
    A.part('dais', { interior: true, solid: true }, (g) => { g.at(0, 0.48, z, () => throneSteps(g, 3, 4.6, 3.6)); for (let i = 1; i < 3; i++) g.use(M.marble, 0xf4eddf).box(0, 0, -14 + 0.3 * (3 - i), 4.4, 0.16 * i, 0.6, { bevel: 0.015, skip: 'bottom' }) })
    // Vault of the apse: a jewelled cross among stars, the picture that Justinian II and the iconoclasts used in palace and church alike (conjecture here).
    A.part('conch', { interior: true, shadow: false }, (g) => {
      const s = new I.Sheet(), R = 5.6, cy = 0
      I.gemBand(s, -R * 1.5, R * 1.5, 0.16, 0.26, { base: 0x2f4f8f, step: 0.5 })
      s.at(0, R * 0.78, 1.45, () => {
      for (const [k, tint] of [[1.68, 0xe8bf4c], [1.62, 0x24407c], [1.3, 0x2f5a9c], [0.9, 0x4a7ab6]]) s.ellipse(tint, 0, cy, k, k, 0, 40)
      for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 0.42 + 1.12 * Math.sqrt((i + 0.5) / 26), x = d * Math.cos(a), y = d * Math.sin(a); if (Math.abs(x) > 0.24 && Math.abs(y - 0.16) > 0.24) for (let j = 0; j < 2; j++) s.ellipse(0xf6e6b0, x, cy + y, 0.075, 0.018, j * PI / 2 + a, 6) }
      const arm = (tint, w, l) => { for (const [c, S, n] of [[0, 1, 1.02], [PI, 1, 1.2], [PI / 2, 1, 0.84], [-PI / 2, 1, 0.84]]) { const d = l * n, u = [Math.sin(c), Math.cos(c)], v = [u[1], -u[0]], at = (p, q) => [u[0] * p + v[0] * q, cy + 0.14 + u[1] * p + v[1] * q]; s.fill(tint, [at(0, -w * 0.6), at(d, -w * 1.25), at(d, w * 1.25), at(0, w * 0.6)]) } }
      arm(0x6a2a20, 0.17, 1.0), arm(0xe8bf4c, 0.135, 0.965)
      for (const [c, n] of [[0, 1.02], [PI, 1.2], [PI / 2, 0.84], [-PI / 2, 0.84]]) for (let i = 1; i < 5; i++) { const d = (i / 4.6) * n, x = Math.sin(c) * d, y = cy + 0.14 + Math.cos(c) * d; s.ellipse(i % 2 ? 0x2f7a58 : 0x9a2a34, x, y, 0.06, 0.06, 0, 8) }
      s.ellipse(0x2f4f9a, 0, cy + 0.14, 0.1, 0.1, 0, 12)
      })
      I.vine(s, -R * 1.45, R * 1.45, 0.72, 0.72, { stem: 0x3d6a45, leaf: 0x5f8a4a })
      g.at(0, 0, -15.18, PI, () => I.lay(g, s, conch(R, 8.2, 0, 0.02), { R, lift: 0.012, per: 0.004 }))
    })
    furnish(A, 'throne', 0, 0.99, z - 0.35, 0, { ...out, cloth: PURPLE })
    for (const q of [-1, 1]) {
      furnish(A, 'candelabrum', q * 3.1, 0.48, z + 1.6, 0, out), furnish(A, 'standard', q * 2.0, 0.65, z - 0.9, 0, { ...out, h: 3.6 })
      for (const w of [-9.5, -4.2, 4.2]) furnish(A, 'settle', q * 7.55, 0, w, (-q * PI) / 2, { ...out, cloth: w === -4.2 ? CRIMSON : BLUE })
      furnish(A, 'brazier', q * 5.1, 0, 9.4, 0, out), furnish(A, 'candelabrum', q * 7.3, 0, -1.4, 0, out), furnish(A, 'faldstool', q * 3.4, 0, -11.2, -q * 0.7, { ...out, cloth: CRIMSON })
    }
    furnish(A, 'chest', -6.9, 0, 12.6, PI, out)
    A.part('carpets', { interior: true, shadow: false }, (g) => { for (const w of [-9.2, -3.2, 2.8]) g.at(0, 0.004, w, () => carpet(g, 2.0, 5.2, { field: w < 0 ? 0x7c2230 : 0x2c3f66, other: w < 0 ? 0x2c3f66 : 0x8a5a2a, lod: 1 })) })
    // Curtains at the three doors, inside.
    for (const [lod, near, far] of [[1, 0, 16], [2, 16, 60]]) A.part('vela' + lod, { near, far, interior: true }, (g) => { for (const [x, w, h] of [[0, 3.2, 4.8], [-5.6, 1.9, 3.5], [5.6, 1.9, 3.5]]) for (const q of [-1, 1]) if (x === 0 || Math.sign(x) === q) g.at(x, 0, 13.68, PI, () => velum(g, (q * w) / 2 + q * 0.25, q * (x ? -w / 2 : 0.06), h, { tint: x ? CRIMSON : PURPLE, mode: 'tied', lod, back: false, seed: q + 2 })) })
  }
  // The open court: a fountain in the middle, gutters, laurels in tubs, vases and old statues.
  {
    const out = { interior: false, near: 14, far: 120 }, y = -0.1
    L.part('court-fountain', { far: 200 }, (g) => g.at(0, y, 20.4, () => fountain(g, { r: 2.3, mat: M.proconnesian, tint: 0xf4ecdd })))
    statue(m, 'per-orator', 'orator', { mat: M.bronze, tint: 0xc8b48a, size: 1.2, base: [1, 1, 1.4], far: 400 })
    for (const q of [-1, 1]) {
      L.instance('per-orator', q * 20.6, y, 12.4, (-q * PI) / 2), L.instance('per-orator', q * 20.6, y, 28.4, (-q * PI) / 2)
      for (const z of [4.6, 36.1]) furnish(L, 'crater', q * 5.4, y, z, 0, out), furnish(L, 'tub', q * 9.4, y, z, 0, out), furnish(L, 'tub', q * 15.6, y, z, 0, out)
      furnish(L, 'drain', q * 21.6, y, 20.4, 0, { ...out, solid: false, far: 60 }), furnish(L, 'drain', q * 2.4, y, 37.6, 0, { ...out, solid: false, far: 60 })
      furnish(L, 'settle', q * 27.4, 0, Z1 - 2.6, PI, { ...out, far: 60, cloth: BLUE }), furnish(L, 'standard', q * 2.4, 0, Z0 + 0.6, 0, { ...out, h: 3.6 }), furnish(L, 'armsRack', q * 11.6, 0, Z0 + 0.55, 0, out)
    }
  }
  // ---------------------------------------------------------------- terrace on the sea side, belvedere and stair
  const E = -50.4
  L.part('terrace', { far: 900, solid: true }, (g) => {
    for (const q of [-1, 1]) {
      const o = q > 0 ? rect(9.55, E + 0.04, 34.46, Z0 - 0.9) : rect(-34.46, E + 0.04, -9.55, Z0 - 0.9) // 4 cm behind the face of the retaining walls
      slab(g, o, -0.7, 0, M.paving, 0xf1e9da)
    }
    slab(g, rect(-9.6, E + 0.04, 9.6, -43.6), -0.7, 0, M.paving, 0xf1e9da)
    // Belvedere at the head of the stair to the lower palace.
    slab(g, rect(23.54, -67.56, 31.46, E + 0.1), -0.5, 0, M.marblefloor, 0xe9e1d2)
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
  pavilion(L, 'belvedere', 27.5, -64.9, 7.4, 5.0, 4.6, { open: [0, 1, 2, 3], arch: 4.2, spring: 2.3, foot: 0, rise: 1.5 })
  // Small gardens either side of the hall.
  m.proto('per-bed', [{ far: 260, build: (g) => {
    g.use(M.soil).prism(rect(-4.2, -6, 4.2, 6), -0.1, 0.09)
    g.use(M.grass, 0xb9c79a).prism(rect(-3.7, -5.5, 3.7, 5.5), 0, 0.12)
    hedge(g, rect(-3.95, -5.75, 3.95, 5.75), { h: 0.5 })
  } }], { shadow: 0 })
  L.part('gardens', { far: 260 }, (g) => { for (const q of [-1, 1]) g.at(q * 21, 0, -30, () => fountain(g, { r: 1.7, mat: M.marble, tint: 0xf0e8da })) })
  for (const q of [-1, 1]) for (const z of [-19, -41]) for (const x of [-1, 1]) L.instance('per-bed', q * 21 + x * 5.6, 0, z, z < -30 ? PI : 0)
  // Passage outside the upper door, over the slope between the two levels.
  L.part('upper-walk', { far: 900, solid: true, shadow: false }, (g) => {
    slab(g, rect(-X - 1, Z1 + 0.85, X + 1, Z1 + 7), UP - 0.5, UP, M.paving, 0xf1e9da)
  })
  L.zone('Great Peristyle', rect(-X - 1, Z0 - 1, X + 1, Z1 + 1), -2, 20)
  L.zone('Apsed Hall', rect(-9.6, -44, 9.6, Z0 - 1), -2, 20)
  L.stop('peristyle', { title: 'The Great Peristyle', x: 0, y: 0, z: 30, yaw: 0, pitch: 0.04, note: 'A court of about 66 by 55 metres, built in the sixth century. Part of its floor survives in the Great Palace Mosaics Museum.' })
  L.stop('peristyle-mosaic', { title: 'The mosaic of the peristyle', x: 27.5, y: 0, z: 26, yaw: 0, pitch: -0.42, note: 'Hunters, herdsmen, wild beasts and mythical creatures on a white ground: about 90 scenes are known from the excavations.' })
  m.extra('trees', [-1, 1].flatMap((q) => [[-19, 5.6], [-41, 5.6], [-19, -5.6], [-41, -5.6]].map(([z, x]) => ['orange', q * 21 + x, z, 3.6])).concat([-1, 1].flatMap((q) => [4.6, 36.1].flatMap((z) => [9.4, 15.6].map((x) => ['laurel', q * x, z, 2.5, 0.42])))).concat([['cypress', 33, -47, 11], ['cypress', -33, -47, 11], ['pine', 14, -57, 9], ['pine', -8, -57, 10], ['pine', -22, -56, 9]]))
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
  weld(m)
}
