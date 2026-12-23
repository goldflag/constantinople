// The Hall of the Nineteen Couches: a banqueting hall with nine apses on each long side and one at the end, each with a semicircular
// couch (stibadium) and a marble table. Constantine VII gave it a new ceiling of octagonal coffers, carved with vine leaves and
// covered with gold (Theophanes Continuatus, Bonn 449-50). On the twelve days of Christmas the emperor dined here lying down with
// 228 guests, and gold vessels too heavy to lift were moved along on carts from ropes in the ceiling (Liutprand, Antapodosis VI.8).
// Scheme after Krautheimer (1966) and Bardill (2006). Local frame: entrance at +Z, chief apse at −Z.
import { M } from '../../kit/materials.js'
import { PI, cos, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as I from './icons.js'
import { archBands, revetment, sawtooth, scheme } from './lib.js'
import { CRIMSON, PURPLE, furnish, velum } from './court.js'
import { hall } from './hall.js'
import { conch, frameFloor, roundel } from './pictures.js'

const SKIN = [M.bands, 0xf0dcc8], PALE = [M.proconnesian, 0xf6efe2], GOLD = [M.goldmosaic, 0xe9efff]
/** Couch and table in a half circle of radius r, behind the plane z = 0. */
function stibadium(g, r, tint) {
  const arc = { start: PI / 2 + 0.16, sweep: PI - 0.32, seg: 26 }
  g.use(M.marble, 0xf0e9da).lathe([[r * 0.5, 0], [r * 0.5, 0.36], [r * 0.46, 0.4], [r * 0.46, 0.46], [r * 0.97, 0.46]], { ...arc, crease: 0.3 })
  g.use(M.cloth, tint).lathe([[r * 0.49, 0.44], [r * 0.48, 0.52], [r * 0.5, 0.63], [r * 0.6, 0.67], [r * 0.9, 0.6], [r * 0.95, 0.46]], { ...arc, crease: 1.2 })
  g.use(M.cloth, 0xd9b45c).lathe([[r * 0.485, 0.4], [r * 0.482, 0.5]], arc)
  // Bolster on the inner edge, tied off for the guests.
  const n = 9, path = (a0, a1, k = 6) => Array.from({ length: k }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (k - 1); return [r * 0.56 * sin(a), 0.76, r * 0.56 * cos(a)] })
  for (let i = 0; i < n; i++) { const w = (PI - 0.4) / n, a = PI / 2 + 0.2 + i * w; g.use(M.cloth, i % 2 ? 0x8a6a3a : tint).tube(path(a + 0.015, a + w - 0.015), 0.115, { seg: 10 }) }
  // Table: a half round of coloured marble on a turned leg, silver plates.
  const q = r * 0.34
  g.use(M.giallo).lathe([[0, 0.7], [q, 0.7], [q + 0.02, 0.67], [q, 0.63], [0, 0.63]], { start: PI / 2, sweep: PI, seg: 20, crease: 0.4 })
  g.use(M.giallo).quad([-q, 0.63, 0], [q, 0.63, 0], [q, 0.7, 0], [-q, 0.7, 0])
  g.use(M.marble, 0xf0e9da).lathe([[0.2, 0], [0.2, 0.06], [0.09, 0.14], [0.07, 0.4], [0.12, 0.6], [0.12, 0.63]], { x: 0, z: -q * 0.42, seg: 12 })
  for (const a of [PI * 0.72, PI, PI * 1.28]) g.use(M.silver, 0xffffff).lathe([[0.07, 0.7], [0.07, 0.71], [0.15, 0.735], [0.147, 0.742], [0.1, 0.722], [0, 0.72]], { x: q * 0.66 * sin(a), z: q * 0.66 * cos(a), seg: 16 })
  g.use(M.gilt, 0xffe2a4).lathe([[0.05, 0.7], [0.02, 0.74], [0.02, 0.8], [0.06, 0.86], [0.065, 0.93]], { x: 0, z: -q * 0.3, seg: 12 })
}
/** One apse, opening in the plane z = 0 of the wall's outer face, hollow towards −Z. lod 0 full, 1 plain, 2 outside only. */
function niche(g, r, h, lod) {
  const t = 0.62, y1 = h + r * 0.7, step = 0.32, win = [{ x: PI * (r + t), y: 2.3, w: 1.0, h: 1.5, arch: 1 }], inner = [{ x: (PI * r) / 2, y: 2.3, w: 0.84, h: 1.5, arch: 1 }], cap = h - 0.35
  g.at(0, 0, 0.02, () => {
    if (lod > 1) g.use(...SKIN).lathe([[r + t, -0.8], [r + t, y1]], { start: PI / 2, sweep: PI, seg: 7 })
    else g.use(...SKIN).curvedWall(r + t, PI / 2, PI * 1.5, -0.8, y1 + 0.8, t, win, { mats: { back: PALE, reveal: PALE }, step: lod ? 0.9 : 0.5 })
    g.use(M.rooftile).lathe([[r + t + 0.3, y1], [0, y1 + r * 0.6]], { start: PI / 2 - 0.05, sweep: PI + 0.1, seg: lod ? 8 : 12 })
    if (lod > 1) return
    g.use(...GOLD).dome(0, h, 0, r, { a0: PI / 2, sweep: PI, seg: lod ? 14 : 22, rows: lod ? 6 : 10 })
    g.use(M.marblefloor, 0xf4ecdd).lathe([[r + 0.05, step], [0, step]], { start: PI / 2, sweep: PI, seg: 16 })
    g.at(0, 0, -(r + t), PI, () => { archBands(g, [{ x: 0, y: 2.3, w: 1.0, h: 1.5, arch: 1 }]); if (!lod) P.glazing(g, { x: 0, y: 2.3, w: 1.0, h: 1.5, arch: 1 }, -t * 0.5) })
    if (lod) return
    sawtooth(g, Array.from({ length: 11 }, (_, i) => { const f = PI / 2 + (i * PI) / 10; return [(r + t) * sin(f), (r + t) * cos(f)] }), y1 - 0.32, { closed: false })
    g.warp(([x, y, z]) => { const f = PI * 1.5 - x / r; return [(r - z) * sin(f), y, (r - z) * cos(f)] }, 0.5, (q) => {
      revetment(q, PI * r, step, scheme(cap - step, 1), inner, { fillet: 'light' })
      q.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.3, 0.2), [[0, 0], [PI * r, 0]], { y: cap, caps: false })
    })
    // A vine in the vault.
    const sh = new I.Sheet(), R = r
    I.gemBand(sh, -R * 1.35, R * 1.35, 0.1, 0.17, { base: 0x2f4f8f })
    sh.limb(0x3d6a45, [[0, 0.3, 0.05], [0.05, R * 0.55, 0.05], [0, R * 1.05, 0.03]])
    for (const s of [-1, 1]) for (const [y, w] of [[0.42, 1.0], [R * 0.45, 0.8], [R * 0.78, 0.5]]) {
      sh.limb(0x3d6a45, [[0, y, 0.035], [s * w * R * 0.45, y + 0.22, 0.035], [s * w * R * 0.72, y - 0.02, 0.03], [s * w * R * 0.5, y - 0.1, 0.02]])
      for (const [a, b] of [[0.3, 0.3], [0.62, 0.24], [0.78, -0.1], [0.48, 0.02]]) sh.ellipse(a > 0.6 ? 0x7c2f52 : 0x6f9a56, s * w * R * a, y + b, 0.095, 0.12, s * 0.5, 10)
    }
    g.at(0, 0, 0, PI, () => I.lay(g, sh, conch(R, h, 0, 0.02), { R, lift: 0.012, per: 0.0005 }))
  })
}

export function nineteenCouches(L, { w = 12.6, d = 62, h = 12.4, r = 2.55 } = {}) {
  const m = L.m, H = 4.5, t = 1.0, n = 9, X = w / 2 + t, big = 4.3
  const zs = [-24, -12, 0, 12, 24]
  hall(L, 'hall', {
    w, d, h, t, marble: false, rise: 2.7, foot: 1, niches: { n, r, h: H }, apse: { r: big, h: 6.4, step: 0.6, lights: 3 }, tiles: 45, cell: 1, blind: false,
    windows: { left: n, right: n, front: [-3.6, 3.6] }, win: { y: 8.5, w: 1.7, h: 1.6 }, ceil: { coffer: 1.8 }, doors: [{ side: 'front', at: 0, w: 3.0, h: 5.0 }],
    lamps: [...zs.map((z) => [0, 5.4, z, 20, 1.0]), ...zs.slice(0, 4).flatMap((z) => [-4.6, 4.6].map((x) => [x, 4.2, z + 6, 8, 0.4]))],
  })
  m.proto('niche', [0, 1, 2].map((lod) => ({ far: [34, 190, undefined][lod], build: (g) => niche(g, r, H, lod) })), { shadow: 1 })
  for (const [k, tint] of [0x7a2038, 0x4a2a5c].entries()) m.proto('stibadium' + k, [{ far: 34, build: (g) => g.at(0, 0.32, -0.1, 0, () => stibadium(g, r, tint)) }], { interior: true })
  L.part('piers', { interior: true }, (g) => {
    // Marble between the apses, a painted and gilded zone above.
    for (const q of [-1, 1]) g.at((q * w) / 2, 0, (-q * d) / 2, (-q * PI) / 2, () => {
      const holes = Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) * d) / n, y: 0, w: 2 * r, h: H, arch: 1 }))
      revetment(g, d, 0, scheme(H + r + 0.3, 0), holes, { clear: 0.3, fillet: 'light' })
      for (const o of holes) g.use(M.marble, 0xf6f0e2).arch(o.x, H, 0.05, r + 0.005, 0.3, 0.1, { seg: 22, soffit: false })
      g.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.42, 0.3), [[0, 0], [d, 0]], { y: H + r + 0.3, caps: false })
      const sh = new I.Sheet()
      I.vine(sh, 0.2, d - 0.2, 0, 0.5, { stem: 0x3d6a45, leaf: 0x6f9a56 })
      g.use(...GOLD).quad([0, H + r + 0.76, 0.012], [d, H + r + 0.76, 0.012], [d, 8.35, 0.012], [0, 8.35, 0.012])
      I.lay(g, sh, (x, y, l) => [x, H + r + 1.05 + y * 0.5, 0.014 + l], { step: 1 })
    })
    for (const [z, yaw] of [[d / 2, PI], [-d / 2, 0]]) g.at(yaw ? w / 2 : -w / 2, 0, z, yaw, () => { revetment(g, w, 0, scheme(H + r + 0.3, 0), yaw ? [{ x: w / 2, y: 0, w: 3.0, h: 5.0 }] : [{ x: w / 2, y: 0, w: 2 * big, h: 6.4, arch: 1 }], { clear: 0.3, fillet: 'light' }); g.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.42, 0.3), [[0, 0], [w, 0]], { y: H + r + 0.3, caps: false }) })
  })
  for (const q of [-1, 1]) for (let k = 0; k < n; k++) for (const p of ['niche', 'stibadium' + (k % 2)]) L.instance(p, q * X, 0, -d / 2 + ((k + 0.5) * d) / n, (-q * PI) / 2)
  L.collide((g) => { for (const q of [-1, 1]) for (let k = 0; k < n; k++) g.at(q * X, 0, -d / 2 + ((k + 0.5) * d) / n, (-q * PI) / 2, () => { g.curvedWall(r + 0.3, PI / 2, PI * 1.5, -0.5, 5, 0.4, [], { step: 1.2 }); g.lathe([[r * 0.46, 0], [r * 0.46, 1.4], [r, 1.4]], { start: PI / 2, sweep: PI, seg: 8 }); g.box(0, 0, -0.75, 1.7, 1.2, 1.2) }) })
  // Curtains in the wide arches, candlesticks on the piers, gilded stands with bowls for the hand washing.
  for (const [k, c] of [CRIMSON, PURPLE].entries()) m.proto('couch-velum' + k, [[12, 0], [90, 1]].map(([far, lod]) => ({ far, build: (g) => { for (const s of [-1, 1]) velum(g, s * (r - 0.12), s * (r - 1.25), H - 0.1, { tint: c, mode: 'tied', tie: 0.42, folds: 6, lod, rod: false, seed: 3 + s, spots: lod ? 0 : 2 }); g.use(M.gilt, 0xf0d9a4).tube([[-r, H - 0.06, 0], [r, H - 0.06, 0]], 0.026, { seg: lod ? 5 : 8 }) } })), { interior: true })
  for (const q of [-1, 1]) for (let k = 0; k < n; k++) {
    const z = -d / 2 + ((k + 0.5) * d) / n
    L.instance('couch-velum' + (k % 2), q * (w / 2 + 0.45), 0, z, (-q * PI) / 2)
    if (k) furnish(L, 'candelabrum', q * (w / 2 - 0.5), 0, z - d / n / 2, 0, { near: 9, h: 1.75, light: 0.9 })
  }
  for (const q of [-1, 1]) furnish(L, 'crater', q * 4.4, 0, -d / 2 + 1.2, 0, { near: 9, h: 1.35 }), furnish(L, 'organ', q * 4.6, 0, d / 2 - 1.5, q > 0 ? -PI / 2 - 0.6 : PI / 2 + 0.6, { near: 9 })
  // The emperor's couch in the chief apse and the floor.
  L.part('imperial-couch', { interior: true, solid: true }, (g) => g.at(0, 0.6, -d / 2 - t - 0.1, () => stibadium(g, big * 0.92, 0x6f1f4a)))
  L.part('floor-inlay', { interior: true, shadow: false }, (g) => {
    frameFloor(g, -w / 2 + 0.35, -d / 2 + 0.35, w / 2 - 0.35, d / 2 - 0.35, 0.3, M.verde)
    frameFloor(g, -3.6, -d / 2 + 2, 3.6, d / 2 - 2, 0.18, M.porphyry)
    for (let i = 0; i < 9; i++) { const z = -d / 2 + ((i + 0.5) * d) / 9, a = i % 2 ? M.verde : M.porphyry; roundel(g, 0, z, [[2.7, M.marble], [2.56, a], [1.7, M.marble], [1.56, M.opus], [0.8, M.marble], [0.7, a === M.verde ? M.porphyry : M.verde]], 0.006, 48) }
    for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -d / 2 + ((i + 0.5) * d) / 9; g.use(i % 2 ? M.giallo : M.rosso).quad([q * 5 - 0.7, 0.005, z + 2.2], [q * 5 + 0.7, 0.005, z + 2.2], [q * 5 + 0.7, 0.005, z - 2.2], [q * 5 - 0.7, 0.005, z - 2.2]) }
  })
  // Steps up into the chief apse.
  L.part('apse-steps', { interior: true, solid: true }, (g) => { for (let i = 0; i < 3; i++) g.use(M.marble, 0xf4eddf).box(0, 0, -d / 2 + 0.3 - i * 0.3 + 0.3, 7, 0.2 * (i + 1), 0.9, { bevel: 0.015, skip: 'bottom' }) })
  L.zone('Hall of the Nineteen Couches', [[-X - 3, -d / 2 - 6], [X + 3, -d / 2 - 6], [X + 3, d / 2 + 1], [-X - 3, d / 2 + 1]], -1, 16)
  L.stop('nineteen-couches', { title: 'The Hall of the Nineteen Couches', x: 0.6, y: 0, z: d / 2 - 3, yaw: 0, pitch: 0.06, note: 'At Christmas 228 guests dined here lying on couches, twelve to a table. The hall is known only from texts; its form here is a reconstruction.' })
}
