// The Kathisma: the emperor's box on the east side, with the hall behind it and its two stairs.
//
// Frame: origin on the axis of the arena opposite the middle of the box, X to the north (left when looking at the track
// from the box is south), +Z east, away from the arena. Nothing of it survives. Loggia on columns with a low arch: the reliefs of
// the Theodosian obelisk base. Hall, robing rooms, bronze gate below and stair to the palace: De Ceremoniis I.68–73.
// Dimensions are conjecture, held to the footprint of the Hippodrome.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, random, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { S } from './cavea.js'
import { OLD, STONE, WHITE, gable, hipped, lods, onWall, text, vary, wallOn } from './stone.js'
import { Local } from '../palace/lib.js'
import { BLUE, CRIMSON, GREEN, carpet, furnish, service, throne, velum } from '../palace/court.js'
import * as I from '../palace/icons.js'
import { DRIVERS, quadriga } from './races.js'
import { garland, urn } from '../palace/murals.js'

export const K = { z: 153.5 - 19 * S.bay, w: 2 * S.bay, bays: [17, 18, 19, 20], floor: 6.2, hallX: 9, towerIn: 9.7 }
const W = K.w, F = K.floor, LOW = 0.34 // LOW: foot of the south stair, a little above the ground outside the palace door
export const kath = (g, fn) => g.at(0, 0, K.z, PI / 2, fn)

const PURPLE = 0x6a2c4c
/** Marble-faced wall panels on the XY plane, x0..x1, y0..y1. */
function revet(g, r, x0, x1, y0, y1, { n = null, z = 0.02 } = {}) {
  const k = n ?? Math.max(1, Math.round((x1 - x0) / 1.5)), w = (x1 - x0) / k
  for (let i = 0; i < k; i++) {
    const x = x0 + (i + 0.5) * w, stone = [M.verde, M.porphyry, M.proconnesian, M.rosso, M.giallo][(i * 2 + r.int(2)) % 5]
    g.use(M.marble, vary(r, WHITE, 0.05)).box(x, y0, z, w - 0.02, y1 - y0, 0.03, { bevel: 0.006, skip: 'back' })
    g.use(stone, vary(r, 0xffffff, 0.06)).box(x, y0 + 0.24, z + 0.012, w - 0.44, y1 - y0 - 0.5, 0.022, { bevel: 0.005, skip: 'back' })
  }
}
/** Painted lines round a field of plaster. */
const frames = (sh, x0, x1, y0, y1) => { for (const [d, w, c] of [[0, 0.1, 0x8a2f26], [0.15, 0.03, 0xb98a3c], [0.21, 0.015, 0x3a4a5a]]) { sh.rect(c, x0 + d, y0 + d, x1 - d, y0 + d + w).rect(c, x0 + d, y1 - d - w, x1 - d, y1 - d).rect(c, x0 + d, y0 + d + w, x0 + d + w, y1 - d - w).rect(c, x1 - d - w, y0 + d + w, x1 - d, y1 - d - w) } }
/** Picture field with a border of beads. */
const panel = (sh, x, y, w, h) => {
  sh.rect(0x4a2016, x - w / 2, y, x + w / 2, y + h).rect(0xd8b060, x - w / 2 + 0.03, y + 0.03, x + w / 2 - 0.03, y + h - 0.03).rect(0x6a241e, x - w / 2 + 0.09, y + 0.09, x + w / 2 - 0.09, y + h - 0.09).rect(0xe9d9b4, x - w / 2 + 0.12, y + 0.12, x + w / 2 - 0.12, y + h - 0.12).rect(0xb9a878, x - w / 2 + 0.12, y + 0.12, x + w / 2 - 0.12, y + 0.3)
  const n = Math.round(w / 0.2), m = Math.round(h / 0.2)
  for (let i = 0; i < n; i++) for (const v of [0.06, h - 0.06]) sh.ellipse(i % 2 ? 0x2f5a94 : 0xf6efdf, x - w / 2 + ((i + 0.5) * w) / n, y + v, 0.02, 0.02, 0, 7)
  for (let i = 1; i < m - 1; i++) for (const q of [-1, 1]) sh.ellipse(i % 2 ? 0x2f5a94 : 0xf6efdf, x + q * (w / 2 - 0.06), y + ((i + 0.5) * h) / m, 0.02, 0.02, 0, 7)
}
const roundWin = (x, y, w, h) => ({ x, y, w, h, arch: 1 })

function shell(g, level) {
  const r = random(44), fine = level === 0, bev = fine ? 0.02 : 0, brick = [M.brick, 0xfff2e6], band = [M.bands, 0xf4eadb], seg = fine ? 14 : 6
  // ------------------------------------------------ front block below the box
  const fr = 37.5, arches = [-8, -4, 4, 8].map((x) => ({ x, y: 1.1, w: 2.2, h: 2.5, arch: 1, back: false, depth: 0.5, mat: level ? [M.cloth, 0x4a1c34] : [M.dirt, 0x241c18] })), gate = { x: 0, y: 0, w: 2.7, h: 3.3, arch: 1, back: false, depth: 0.5, mat: [M.dirt, 0x1c1815] }
  g.use(M.marble, 0xe6dcca)
  wallOn(g, 'x', -1, -10, 10, fr, 0, F - 0.15, 0.6, [...arches, gate], { seg, caps: false })
  for (const s of [-1, 1]) {
    g.use(M.marble, 0xdcd1be)
    wallOn(g, 'z', s, fr, S.arena + 0.05, s * 10, 0, F - 0.15, 0.5, [], { caps: false })
    wallOn(g, 'x', -1, s > 0 ? 10 : -W, s > 0 ? W : -10, S.arena, 0, F - 0.15, 0.5, [], { caps: false })
  }
  onWall(g, 'x', -1, 0, fr, () => {
    if (fine) {
      g.at(0, 0, -0.32, 0, () => P.doors(g, 2.66, 4.6, { open: 0, tint: 0xd2a566, panels: 5 }))
      g.use(M.marble, WHITE)
      for (const x of [-8, -4, 4, 8]) {
        g.use(M.marble, WHITE).arch(x, 3.6, 0.03, 1.1, 0.24, 0.14, { seg: 16 }).arch(x, 3.6, 0.045, 1.34, 0.07, 0.14, { seg: 16 }).box(x, 0.94, 0.06, 2.7, 0.16, 0.3, { bevel: 0.015 })
        for (const q of [-1, 1]) g.box(x + q * 1.21, 1.1, 0.02, 0.22, 2.42, 0.1, { bevel: 0.012 }).box(x + q * 1.21, 3.48, 0.04, 0.3, 0.13, 0.17, { bevel: 0.02 })
        // rooms of the guard behind: a grille over a drawn curtain, a fan of bars in the arch
        g.at(x, 1.1, -0.3, 0, () => velum(g, -1.06, 1.06, 2.42, { tint: 0x5a2036, y0: 0.0, folds: 8, seed: 3 + x, lod: 1, back: false }))
        g.use(M.bronze, 0xc79a62)
        for (let i = -4; i <= 4; i++) g.tube([[x + i * 0.24, 1.1, -0.1], [x + i * 0.24, 3.6, -0.1]], 0.014, { seg: 5, caps: false })
        for (const y of [1.45, 2.3, 3.15]) g.box(x, y, -0.1, 2.2, 0.035, 0.02)
        g.box(x, 3.57, -0.1, 2.2, 0.06, 0.05); for (let i = 1; i < 8; i++) { const a = (i * PI) / 8; g.tube([[x + 0.24 * cos(a), 3.62 + 0.24 * sin(a), -0.1], [x + 1.1 * cos(a), 3.6 + 1.1 * sin(a), -0.1]], 0.012, { seg: 5, caps: false }) }
        for (const q of [0.24, 0.68]) g.arch(x, 3.61, -0.09, q, 0.03, 0.02, { seg: 14 })
        // slabs of coloured stone under the sill
        g.use(M.verde).box(x, 0.42, 0.012, 2.1, 0.44, 0.03, { bevel: 0.006, skip: 'back' }); g.use(M.marble, WHITE); for (const y of [0.37, 0.86]) g.box(x, y, 0.02, 2.24, 0.05, 0.05, { bevel: 0.012, skip: 'back' })
        // discs of porphyry in the corners over the arch
        for (const q of [-1, 1]) g.at(x + q * 1.36, 4.72, 0.008, 0, () => { g.use(M.marble, WHITE).lathe([[0.21, 0], [0.205, 0.02], [0.165, 0.024], [0.155, 0.012]], { seg: 24 }).use(M.porphyry).lathe([[0.156, 0.012], [0, 0.014]], { seg: 24 }) }, { pitch: PI / 2 })
      }
      // the frieze under the cornice, a scroll of acanthus
      g.use(M.carved, 0xf2eadc).box(0, 5.06, 0.02, 19.4, 0.46, 0.05, { skip: 'back' })
      g.use(M.marble, WHITE)
      g.arch(0, 3.3, 0.04, 1.35, 0.34, 0.2, { seg: 20 })
      for (const s of [-1, 1]) g.box(s * 1.52, 0, 0.05, 0.34, 3.3, 0.22, { bevel: 0.015 })
    }
    for (const x of [-9.75, -6, -2.15, 2.15, 6, 9.75]) {
      g.use(M.marble, 0xf0e8d8).box(x, 0.35, 0.08, 0.5, 4.6, 0.2, { bevel: bev, skip: 'back' })
      if (fine) {
        g.box(x, 0.35, 0.1, 0.62, 0.25, 0.26, { bevel: 0.03 }).box(x, 0.6, 0.09, 0.56, 0.07, 0.24, { bevel: 0.03 })
        const u = [[x - 0.25, 0], [x - 0.25, 0.18], [x + 0.25, 0.18], [x + 0.25, 0]]
        g.sweep(P.prof('string', 0.07, 0.05), u, { y: 4.4 }).sweep(P.prof('cornice', 0.32, 0.17), u, { y: 4.62 })
        for (const q of [-0.13, 0, 0.13]) g.with(M.marble, 0xd9cfbd, () => g.box(x + q, 0.8, 0.181, 0.075, 3.5, 0.006))
      }
    }
  })
  // The two flanks towards the seats: pilasters, dado of green stone, matched slabs of veined marble, each with a tablet for the
  // acclamations that the factions shouted here (words from De Ceremoniis; that they were cut in stone is conjecture).
  for (const s of [-1, 1]) onWall(g, 'x', -1, 0, S.arena, () => {
    const cx = (-s * (10 + W)) / 2, half = (W - 10) / 2, w = half - 0.62, tw = half - 1.24
    for (const x of [cx - half + 0.2, cx, cx + half - 0.3]) {
      g.use(M.marble, 0xf0e8d8).box(x, 0.35, 0.05, 0.46, 4.6, 0.14, { bevel: bev, skip: 'back' })
      if (!fine) continue
      g.box(x, 0.35, 0.06, 0.58, 0.25, 0.2, { bevel: 0.03 }).box(x, 0.6, 0.055, 0.52, 0.07, 0.18, { bevel: 0.03 }).box(x, 4.62, 0.06, 0.6, 0.2, 0.2, { bevel: 0.04 })
      for (const q of [-0.12, 0, 0.12]) g.with(M.marble, 0xd9cfbd, () => g.box(x + q, 0.8, 0.121, 0.07, 3.6, 0.006))
    }
    for (const k of [-1, 1]) {
      const x = k < 0 ? cx - half / 2 + 0.1 : cx + half / 2 - 0.15
      g.use(M.verde, 0xd6dad0).quad([x - w / 2, 0.42, 0.012], [x + w / 2, 0.42, 0.012], [x + w / 2, 1.2, 0.012], [x - w / 2, 1.2, 0.012])
      for (const [i, q] of [[0, -1], [1, 1]]) for (const [y0, y1] of [[1.36, 2.96], [2.97, 4.86]]) g.use(M.proconnesian, vary(r, i ? 0xefe4d2 : 0xe2d7c4, 0.06)).quad([x + (q < 0 ? -w / 2 : 0.004), y0, 0.012], [x + (q < 0 ? -0.004 : w / 2), y0, 0.012], [x + (q < 0 ? -0.004 : w / 2), y1, 0.012], [x + (q < 0 ? -w / 2 : 0.004), y1, 0.012])
      if (!fine) continue
      g.use(M.marble, WHITE)
      for (const y of [0.38, 1.24]) g.box(x, y, 0.02, w + 0.06, 0.08, 0.07, { bevel: 0.016, skip: 'back' })
      g.box(x, 2.62, 0.03, tw, 0.92, 0.06, { bevel: 0.012, skip: 'back' })
      for (const [y, h] of [[2.62, 0.06], [3.48, 0.06]]) g.box(x, y, 0.07, tw, h, 0.03, { bevel: 0.01, skip: 'back' })
      for (const e of [-1, 1]) g.box(x + e * (tw / 2 - 0.03), 2.68, 0.07, 0.06, 0.8, 0.03, { bevel: 0.01, skip: 'back' }).shape([[0, 0], [0.2, -0.16], [0.2, 0.16]].map(([a, b]) => [x + e * (tw / 2 + a), 3.08 + b]).slice()[e > 0 ? 'slice' : 'reverse'](), [], (a, b) => [a, b, 0.055])
      g.at(x, 2.72, 0.0615, 0, () => text(g, k < 0 ? ['ΠΟΛΛΑ ΤΑ ΕΤΗ', 'ΤΩΝ ΒΑΣΙΛΕΩΝ'] : ['ΝΙΚΑ Η ΤΥΧΗ', s > 0 ? 'ΤΩΝ ΒΕΝΕΤΩΝ' : 'ΤΩΝ ΠΡΑΣΙΝΩΝ'], tw - 0.22, 0.72, { most: 0.3 }))
    }
    if (fine) g.use(M.carved, 0xf2eadc).box(cx, 5.06, 0.012, 2 * half, 0.46, 0.04, { skip: 'back' })
  })
  const edge = [[-W, S.arena], [-10, S.arena], [-10, fr], [10, fr], [10, S.arena], [W, S.arena]]
  g.use(M.marble, OLD).sweep(P.prof('base', 0.35, 0.2), edge, { y: 0, flip: true, caps: false }).use(M.marble, WHITE).sweep(P.prof('cornice', 0.55, 0.45), edge, { y: F - 0.62, flip: true, caps: false })
  // terraces beside the box
  if (fine) {
    for (let x = -W; x < W - 0.1; x += W / 8) for (const [a, b] of [[fr + 0.1, 40], [40, 42.7], [42.7, 45.7]]) if (!(a < 39 && (x < -10.1 || x + W / 8 > 10.1))) g.use(M.marblefloor, vary(r, 0xd8cebc, 0.08)).quad([x, F - 0.05, b], [x + W / 8, F - 0.05, b], [x + W / 8, F - 0.05, a], [x, F - 0.05, a])
    g.use(M.marblefloor, 0xd0c6b4)
  }
  g.use(M.marblefloor, 0xd0c6b4).quad([-10, F - 0.07, 46], [10, F - 0.07, 46], [10, F - 0.07, fr], [-10, F - 0.07, fr])
  for (const s of [-1, 1]) { const [a, b] = s > 0 ? [10, W] : [-W, -10]; g.quad([a, F - 0.07, 46], [b, F - 0.07, 46], [b, F - 0.07, S.arena], [a, F - 0.07, S.arena]) }
  const rail = (x, z, yaw, len) => g.at(x, F - 0.05, z, yaw, () => (fine ? P.parapet(g, len, { every: 1.6 }) : g.use(M.marble, OLD).box(0, 0, 0, len, 1.1, 0.2)))
  rail(0, fr + 0.2, 0, 19.6), rail(-13.1, S.arena + 0.2, 0, W - 10.2), rail(13.1, S.arena + 0.2, 0, W - 10.2), rail(-9.85, 38.8, PI / 2, 2.3), rail(9.85, 38.8, PI / 2, 2.3)
  for (const s of [-1, 1]) rail(s * (W - 0.15), 43, PI / 2, 5.6)

  // ------------------------------------------------ the box
  const top = F + 4.95, zf = 38.7, zb = 45.98
  const arch = 2.05
  // entablature on the columns, broken by the arch over the middle
  for (const s of [-1, 1]) {
    g.use(M.marble, WHITE)
    const [a, b] = s > 0 ? [arch, 6.35] : [-6.35, -arch]
    g.box((a + b) / 2, top, zf, b - a, 0.5, 0.62, { bevel: bev }).box(s * 6.0, top, (zf + zb) / 2, 0.62, 0.5, zb - zf, { bevel: bev })
  }
  g.at(0, top + 0.02, zf, 0, () => g.use(M.marble, WHITE).arch(0, 0, 0, arch, 0.5, 0.62, { seg: fine ? 26 : 10 }))
  // gable front above
  const peak = top + 3.9, eave = top + 1.15, gx = 6.35
  const field = [[-gx, top + 0.5], [-arch - 0.42, top + 0.5]]
  for (let i = 0; i <= 14; i++) { const a = PI - (PI * i) / 14; field.push([(arch + 0.46) * cos(a), top + 0.02 + (arch + 0.46) * sin(a)]) }
  field.push([arch + 0.42, top + 0.5], [gx, top + 0.5], [gx, eave], [0, peak - 0.05], [-gx, eave])
  g.use(M.proconnesian, 0xe6decf).shape(field.filter((p, i) => i === 0 || p[1] >= top + 0.4), [], (a, b) => [a, b, zf - 0.24], true)
  for (const s of [-1, 1]) g.use(M.marble, 0xe2d8c6).quad(...(s > 0 ? [[gx - 0.05, top + 0.5, zb], [gx - 0.05, top + 0.5, zf - 0.24], [gx - 0.05, eave, zf - 0.24], [gx - 0.05, eave, zb]] : [[-gx + 0.05, top + 0.5, zf - 0.24], [-gx + 0.05, top + 0.5, zb], [-gx + 0.05, eave, zb], [-gx + 0.05, eave, zf - 0.24]]))
  if (fine) {
    g.use(M.marble, WHITE)
    for (const s of [-1, 1]) {
      const n = Math.hypot(gx + 0.3, peak - eave), a = Math.atan2(peak - eave, gx + 0.3)
      g.at((s * (gx + 0.3)) / 2, (peak + eave) / 2 - 0.12, zf - 0.38, 0, () => g.box(0, -0.12, 0, n, 0.26, 0.4, { bevel: 0.03 }).box(0, 0.12, -0.08, n, 0.1, 0.58, { bevel: 0.02 }), { roll: -s * a })
    }
    g.sweep(P.prof('cornice', 0.4, 0.34), [[-gx, zb], [-gx, zf - 0.24]], { y: eave - 0.35, flip: true }).sweep(P.prof('cornice', 0.4, 0.34), [[gx, zf - 0.24], [gx, zb]], { y: eave - 0.35, flip: true })
    g.at(0, peak - 0.1, zf - 0.3, 0, () => P.cross(g, 1.25))
    // Gilded relief in the gable: a cross in a laurel wreath with ribbons, palm branches of victory beside the arch, discs of porphyry.
    g.at(0, top, zf - 0.245, PI, () => {
      const leaf = (x, y, a, l, w) => { const c = cos(a), q = sin(a), P2 = (u, v, z) => [x + u * c - v * q, y + u * q + v * c, z], b = P2(0, 0, 0.004), t = P2(l, 0, 0.012), m = P2(l * 0.45, 0, 0.034), k = P2(l * 0.4, w, 0), n = P2(l * 0.4, -w, 0); g.tri(b, m, k).tri(m, t, k).tri(b, n, m).tri(n, t, m) }
      g.use(M.gilt, 0xffdf9a)
      const cy = 3.12, R = 0.36
      for (const e of [-1, 1]) for (let i = 0; i < 15; i++) { const a = -PI / 2 + e * (0.12 + (i / 15) * 2.9); for (const q of [-1, 0, 1]) leaf(R * cos(a), cy + R * sin(a), a + e * (PI / 2) + q * 0.6, 0.15, 0.034) }
      for (const [w, h, x, y] of [[0.075, 0.44, 0, 0], [0.32, 0.075, 0, 0.21]]) g.box(x, cy - 0.22 + y, 0.02, w, h, 0.03, { bevel: 0.012, skip: 'back' })
      for (const e of [-1, 1]) {
        g.tube([[e * 0.05, cy - R, 0.02], [e * 0.3, cy - R - 0.06, 0.02], [e * 0.52, cy - R + 0.05, 0.02], [e * 0.72, cy - R - 0.05, 0.02]], 0.018, { seg: 5 })
        const p = (t) => [e * (0.95 + 3.9 * t), cy - 0.42 - 1.62 * t + 0.16 * sin(PI * t)]
        g.tube(Array.from({ length: 9 }, (_, i) => [...p(i / 8), 0.016]), 0.022, { seg: 5 })
        for (let i = 1; i < 24; i++) { const t = i / 24, [x, y] = p(t), a = e > 0 ? -0.36 : PI + 0.36, l = 0.36 * sin(PI * (0.12 + 0.8 * t)) + 0.05; for (const q of [-1, 1]) leaf(x, y, a + q * 0.62, l, 0.028) }
        g.at(e * 4.35, 0.92, 0, 0, () => { g.use(M.marble, WHITE).lathe([[0.27, 0], [0.265, 0.03], [0.2, 0.034], [0.19, 0.016]], { seg: 28 }).use(M.porphyry).lathe([[0.192, 0.016], [0, 0.02]], { seg: 28 }) }, { pitch: PI / 2 })
        g.use(M.gilt, 0xffdf9a)
      }
    })
  }
  gable(g, 0, eave, 42.35, gx * 2, 7.5, peak - eave, { relief: fine ? 1 : 0, o: 0.4 }) // ends inside the wall of the hall

  // ------------------------------------------------ hall and towers, outside
  const wallTop = 14.3, zw = 46, ze = S.outer
  const hall = K.towerIn
  const clere = [roundWin(-7.6, 9.6, 1.1, 1.5), roundWin(7.6, 9.6, 1.1, 1.5)]
  g.use(...brick)
  wallOn(g, 'x', -1, -hall, hall, zw, F - 0.4, wallTop - F + 0.4, 0.7, [{ x: 0, y: F - 0.4, w: 2.2, h: 3.0, arch: 1 }, ...clere], { seg, caps: false })
  const big = [-5.4, 0, 5.4].map((x) => roundWin(x, 9.2, 1.7, 2.3))
  g.use(...band)
  wallOn(g, 'x', 1, -hall, hall, ze, -1.2, wallTop + 1.2, 0.75, [...big, { x: 0, y: -1.2, w: 2.6, h: 4.4, arch: 1, back: false, depth: 0.35, mat: [M.brick, 0xdcc9b6] }], { seg, caps: false })
  for (const s of [-1, 1]) {
    const a = s > 0 ? hall : -W, b = s > 0 ? W : -hall, tt = 17.4
    g.use(...brick)
    wallOn(g, 'x', -1, a, b, zw, F - 0.4, tt - F + 0.4, 0.6, [roundWin((a + b) / 2, 10.2, 1.0, 1.4)], { seg, caps: false })
    wallOn(g, 'x', 1, a, b, ze, -1.2, tt + 1.2, 0.6, s > 0 ? [roundWin((a + b) / 2, 8.6, 0.9, 1.3), roundWin((a + b) / 2, 13.6, 1.0, 1.4)] : [{ x: -14.3, y: 0.2, w: 1.6, h: 2.1, arch: 1 }, roundWin((a + b) / 2 + 0.8, 8.6, 0.9, 1.3), roundWin((a + b) / 2, 13.6, 1.0, 1.4)], { seg, caps: false })
    // side towards the seats, with the door to the promenade
    wallOn(g, 'z', s, zw, ze, s * W, 0, tt, 0.6, [{ x: 59.15, y: S.promY, w: 1.5, h: 2.2, arch: 0, ...(s < 0 ? { back: false, depth: 0.3, mat: [M.planks, 0x927a60] } : {}) }], { seg, caps: false })
    g.use(M.marble, 0xdcd1be), wallOn(g, 'z', s, S.arena, zw, s * W, 0, F - 0.1, 0.5, [], { caps: false })
    // inner side above the hall roof
    g.use(...brick), wallOn(g, 'z', -s, zw, ze, s * hall, wallTop - 0.5, tt - wallTop + 0.5, 0.6, [], { caps: false })
    hipped(g, (a + b) / 2, tt + 0.25, (zw + ze) / 2, b - a, ze - zw, 1.9, { relief: fine ? 1 : 0, o: 0.28 })
    g.use(M.marble, OLD).sweep(P.prof('cornice', 0.4, 0.26), [[a, ze], [b, ze], [b, zw], [a, zw]].map(([x, z]) => [x, z]), { y: tt - 0.14, closed: true })
    if (fine) {
      const c = (a + b) / 2, frame = (x, y, w, h) => { g.use(M.marble, WHITE).arch(x, y + h, 0.02, w / 2 + 0.004, 0.2, 0.14, { seg: 12 }).box(x, y - 0.14, 0.05, w + 0.6, 0.14, 0.26, { bevel: 0.02 }); for (const q of [-1, 1]) g.box(x + q * (w / 2 + 0.1), y, 0.02, 0.2, h, 0.14, { bevel: 0.012 }); g.use(M.brick, 0xf4d8c4).arch(x, y + h, 0, w / 2 + 0.21, 0.32, 0.06, { seg: 14 }) }
      onWall(g, 'x', -1, c, zw, () => frame(0, 10.2, 1.0, 1.4)), onWall(g, 'x', 1, c, ze, () => { frame(0, 13.6, 1.0, 1.4); frame(s < 0 ? 0.8 : 0, 8.6, 0.9, 1.3) })
      g.use(M.marble, OLD); for (const y of [9.35, 13.0]) g.sweep(P.prof('string', 0.24, 0.16), [[b, zw], [a, zw]], { y })
      // courses of stone between the bricks, as in the walls of the time
      g.use(M.limestone, 0xe6dac6); for (const y of [7.6, 11.6 + 0.9, 14.6, 16.0]) g.box(c, y, zw - 0.006, b - a, 0.19, 0.03, { skip: 'back left right' })
    }
    if (fine) onWall(g, 'z', s, 59.15, s * W, () => { g.use(M.marble, WHITE).box(0, S.promY + 2.2, 0.04, 2.3, 0.3, 0.22, { bevel: 0.02 }); for (const q of [-1, 1]) g.box(q * 0.9, S.promY, 0.03, 0.28, 2.2, 0.16, { bevel: 0.015 }) })
  }
  gable(g, 0, wallTop + 0.15, (zw + ze) / 2, ze - zw, hall * 2 - 0.05, 2.9, { turn: true, relief: fine ? 1 : 0, o: 0.1, ends: [M.brick, 0xffffff] })
  // east front towards the palace
  const E = [[-W, ze], [W, ze]]
  g.use(M.marble, 0xd6ccb9).sweep(P.prof('string', 0.3, 0.26), E, { y: 7.3, caps: false }).sweep(P.prof('string', 0.26, 0.2), E, { y: 12.2, caps: false }).sweep(P.prof('cornice', 0.42, 0.3), [[-hall, ze], [hall, ze]], { y: wallTop - 0.2, caps: false }).sweep(P.prof('cornice', 0.42, 0.3), [[-hall, zw], [hall, zw]], { y: wallTop - 0.2, flip: true, caps: false })
  onWall(g, 'x', 1, 0, ze, () => {
    for (const x of [-W + 0.5, -hall, -2.7, 2.7, hall, W - 0.5]) g.use(M.bands, 0xefe5d5).box(x, -1.2, 0.12, 0.95, 8.4, 0.3, { bevel: bev, skip: 'back bottom' })
    if (!fine) return
    g.use(M.brick, 0xf4dcc8)
    for (const o of big) g.arch(o.x, o.y + o.h, 0, 0.85, 0.34, 0.1, { seg: 16 })
    g.arch(0, 3.2, 0, 1.3, 0.4, 0.12, { seg: 18 })
    // door used by the court
    g.use(M.marble, WHITE).arch(-14.3, 2.3, 0.03, 0.8, 0.3, 0.2, { seg: 16 })
    for (const s of [-1, 1]) g.box(-14.3 + s * 0.96, 0.2, 0.03, 0.3, 2.1, 0.2, { bevel: 0.015 })
    g.use(M.limestone, STONE).box(-14.3, -0.6, 0.0, 2.4, 0.8, 0.5, { bevel: 0.03 })
  })
}
function windows(g) {
  const put = (axis, dir, c, list, z = -0.3) => { for (const o of list) onWall(g, axis, dir, o.x, c, () => P.glazing(g, { ...o, x: 0 }, z, { bars: o.w > 1.3 ? 2 : 1, frame: 0 })) }
  put('x', 1, S.outer, [-5.4, 0, 5.4].map((x) => roundWin(x, 9.2, 1.7, 2.3)))
  put('x', -1, 46, [roundWin(-7.6, 9.6, 1.1, 1.5), roundWin(7.6, 9.6, 1.1, 1.5)])
  for (const s of [-1, 1]) {
    const c = (s * (K.towerIn + W)) / 2
    put('x', -1, 46, [roundWin(c, 10.2, 1.0, 1.4)]), put('x', 1, S.outer, [roundWin(c + (s < 0 ? 0.8 : 0), 8.6, 0.9, 1.3), roundWin(c, 13.6, 1.0, 1.4)])
  }
}
function boxInside(g) {
  const r = random(8), top = F + 4.95, zf = 38.7, zb = 46
  // floor raised a step: marble inlay
  g.use(M.marble, WHITE).box(0, F - 0.05, (38.12 + 45.96) / 2, 13.2, 0.15, 45.96 - 38.12, { bevel: 0.015, skip: 'bottom' })
  g.use(M.opus, 0xf2ece0).quad([-5.6, F + 0.103, 45.7], [5.6, F + 0.103, 45.7], [5.6, F + 0.103, 39.3], [-5.6, F + 0.103, 39.3])
  // barrel of gold mosaic under the roof, with flat strips at its sides
  const R = 5.35, rise = 2.2, y = top + 0.5
  g.use(M.goldmosaic).surf(28, 6, (u, v) => [R * cos(PI * u), y + rise * sin(PI * u), lerp(zf - 0.1, zb, v)], { flip: true })
  g.use(M.mosaic, 0x37588c)
  for (const z of [zf + 0.35, zb - 0.35]) g.surf(28, 1, (u, v) => [(R - 0.01) * cos(PI * u), y - 0.01 + (rise - 0.01) * sin(PI * u), z + (v - 0.5) * 0.36], { flip: true })
  g.use(M.marble, WHITE)
  for (const s of [-1, 1]) g.quad([s * R - 0.4, y, zf - 0.1], [s * R + 0.4, y, zf - 0.1], [s * R + 0.4, y, zb], [s * R - 0.4, y, zb])
  // back wall: revetment, bronze door, lunette with a cross on gold
  onWall(g, 'x', -1, 0, 46, () => {
    revet(g, r, -6.2, -1.72, F + 0.1, F + 4.22), revet(g, r, 1.72, 6.2, F + 0.1, F + 4.22)
    // slabs beside and over the door, cut to its arch
    { const o = [[-1.71, F + 0.1], [-1.42, F + 0.1], [-1.42, F + 2.6]]; for (let i = 1; i < 16; i++) o.push([-1.42 * cos((PI * i) / 16), F + 2.6 + 1.42 * sin((PI * i) / 16)]); o.push([1.42, F + 2.6], [1.42, F + 0.1], [1.71, F + 0.1], [1.71, F + 4.2], [-1.71, F + 4.2]); g.use(M.proconnesian, 0xf4ece0).shape(o, [], (a, b) => [a, b, 0.03]) }
    for (const q of [-1, 1]) g.at(q * 1.34, F + 3.82, 0.03, 0, () => { g.use(M.marble, WHITE).lathe([[0.19, 0], [0.185, 0.02], [0.15, 0.022], [0.145, 0.01]], { seg: 24 }).use(M.verde).lathe([[0.146, 0.01], [0, 0.012]], { seg: 24 }) }, { pitch: PI / 2 })
    g.use(M.marble, WHITE).sweep(P.prof('string', 0.24, 0.2), [[-6.3, 0], [6.3, 0]], { y: F + 4.2 })
    g.arch(0, F + 2.6, 0.02, 1.1, 0.34, 0.2, { seg: 20 })
    for (const s of [-1, 1]) g.box(s * 1.27, F + 0.05, 0.02, 0.34, 2.55, 0.2, { bevel: 0.015 })
    const lun = [[-R, y]]
    for (let i = 0; i <= 20; i++) lun.push([-R * cos((PI * i) / 20), y + rise * sin((PI * i) / 20)])
    g.use(M.goldmosaic).shape(lun, [], (a, b) => [a, b, 0.012]).quad([-6.3, F + 4.18, 0.01], [6.3, F + 4.18, 0.01], [6.3, y, 0.01], [-6.3, y, 0.01])
    // mosaic: angels beside a jewelled cross, and below them emperors of the past in roundels
    const sh = new I.Sheet(), yb = F + 4.44, hb = y - yb
    I.gemBand(sh, -5.2, 5.2, y + 0.02, 0.16, { base: 0x2f4f8f })
    for (const q of [-1, 1]) sh.at(q * 1.35, y + 0.2, 1.56, () => I.angel(sh, { robe: 0xe6ddc8 }), { flip: q > 0 })
    for (const q of [-1, 1]) I.vine(sh, q > 0 ? 2.1 : -4.1, q > 0 ? 4.1 : -2.1, y + 0.62, 0.5)
    sh.fill(0x7c2620, [[-0.13, y + 0.24], [0.13, y + 0.24], [0.085, y + 1.95], [-0.085, y + 1.95]]).fill(I.LIGHT, [[-0.1, y + 0.26], [0.1, y + 0.26], [0.06, y + 1.92], [-0.06, y + 1.92]]).fill(0x7c2620, [[-0.5, y + 1.24], [0.5, y + 1.24], [0.5, y + 1.48], [-0.5, y + 1.48]]).fill(I.LIGHT, [[-0.47, y + 1.27], [0.47, y + 1.27], [0.47, y + 1.45], [-0.47, y + 1.45]])
    for (let i = 0; i < 7; i++) sh.ellipse([0x2f5f9f, 0x9c2a26, 0x2e7a56][i % 3], 0, y + 0.4 + i * 0.23, 0.036, 0.05, 0, 10)
    for (const x of [-0.36, -0.2, 0.2, 0.36]) sh.ellipse(0x9c2a26, x, y + 1.36, 0.034, 0.04, 0, 10)
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 1.36, rr = hb * 0.44, my = yb + hb * 0.5
      sh.ellipse(0x7c2620, x, my, rr, rr, 0, 36).ellipse(I.LIGHT, x, my, rr * 0.93, rr * 0.93, 0, 36).ellipse(i % 2 ? 0x2f4f7c : 0x3a5a4a, x, my, rr * 0.82, rr * 0.82, 0, 34)
      sh.at(x, my - rr * 0.36, rr * 1.35, () => { sh.outlined(() => { sh.mass(0x5a2542, [[-0.46, -0.16], [-0.36, 0.08], [-0.1, 0.17], [0.1, 0.17], [0.36, 0.08], [0.46, -0.16], [0.24, -0.3], [-0.24, -0.3]], 0.02); sh.limb(I.LIGHT, [[-0.3, 0.02, 0.09], [0, -0.1, 0.1], [0.3, 0.02, 0.09]]); I.face(sh, 0, 0.4, 0.52, { hair: [0x4a3222, 0xb8b0a4, 0x33221a][i % 3], beard: [0x4a3222, 0xcfc8b8, 0][i % 3], old: i % 3 === 1, crown: true }); sh.limb(0x4a2016, [[-0.23, 0.55, 0.13], [0, 0.6, 0.13], [0.23, 0.55, 0.13]]).limb(I.LIGHT, [[-0.22, 0.55, 0.095], [0, 0.6, 0.095], [0.22, 0.55, 0.095]]); for (const q of [-0.13, 0, 0.13]) sh.ellipse(q ? 0x2f5f9f : 0x9c2a26, q, 0.585 - q * q, 0.03, 0.03, 0, 8); for (const q of [-1, 1]) sh.line(0xf6efdf, 0.022, [[q * 0.24, 0.52], [q * 0.25, 0.3]]) }, { w: 0.02 }) })
      if (i < 8) for (const [dy, c] of [[0.14, 0x3f6b45], [-0.14, 0x3f6b45], [0, 0x9c2a26]]) sh.ellipse(c, x + 0.68, my + dy, dy ? 0.05 : 0.065, dy ? 0.085 : 0.065, 0, 12)
    }
    I.lay(g, sh, (a, b, l) => [a, b, 0.016 + l], { step: 9, tol: 0.004 })
    g.at(0, F - 0.02, -0.35, 0, () => P.doors(g, 2.16, 3.6, { open: 1.45, tint: 0xd8ac6c, panels: 4 }))
  })
  // throne on two porphyry steps, a carpet leading to it from the door
  g.at(0, F + 0.1, 42.6, PI, () => { g.use(M.porphyry).box(0, 0, 0.36, 2.9, 0.17, 2.5, { bevel: 0.02 }).box(0, 0.17, 0.3, 2.3, 0.17, 2.0, { bevel: 0.02 }) })
  g.at(0, F + 0.106, 44.72, PI / 2, () => carpet(g, 1.9, 1.7, { field: 0x7c2230, other: 0x2c3f66, cell: 0.4 }))
  for (const s of [-1, 1]) g.at(s * 6.02, F + 0.1, 44.1, s > 0 ? -PI / 2 : PI / 2, () => velum(g, s > 0 ? 1.62 : -1.62, 0, 4.42, { mode: 'tied', spots: 4, seed: 4 + s })), g.at(s * 6.02, F + 0.1, 44.1, s > 0 ? -PI / 2 : PI / 2, () => velum(g, s > 0 ? -1.62 : 1.62, 0, 4.42, { mode: 'tied', spots: 4, seed: 7 + s }))
}
function hallInside(g) {
  const r = random(15), x1 = K.hallX, z0 = 46.7, z1 = S.outer - 0.75, top = 13.3
  // floor with a border, wall revetment, painted zone, coffered ceiling
  g.use(M.marblefloor, WHITE).quad([-x1, F, z1], [x1, F, z1], [x1, F, z0 - 0.7], [-x1, F, z0 - 0.7]).use(M.opus).quad([-x1 + 1.2, F + 0.004, z1 - 1.2], [x1 - 1.2, F + 0.004, z1 - 1.2], [x1 - 1.2, F + 0.004, z0 + 1.2], [-x1 + 1.2, F + 0.004, z0 + 1.2])
  const doorS = (s) => [{ x: 49.25, y: F, w: 1.5, h: 2.3, arch: 0 }]
  for (const s of [-1, 1]) {
    g.use(M.plaster, 0xefe4cc)
    wallOn(g, 'z', -s, z0 - 0.7, z1 + 0.75, s * x1, F, 14.3 - F, 0.66, doorS(s), { caps: false, mats: { reveal: [M.marble, WHITE] } })
    onWall(g, 'z', -s, 0, s * x1, () => {
      const at = (z) => (s > 0 ? z : -z) // wall coordinate: x' runs +z for s=+1 (faces −X)
      const spans = [[z0, 48.3], [50.2, z1]]
      for (const [a, b] of spans) { const [p, q] = s > 0 ? [at(a), at(b)] : [at(b), at(a)]; revet(g, r, p, q, F, F + 2.9) }
      const [p, q] = s > 0 ? [z0, z1] : [-z1, -z0]
      g.use(M.marble, WHITE).sweep(P.prof('string', 0.26, 0.22), [[p, 0], [q, 0]], { y: F + 2.95 }).sweep(P.prof('cornice', 0.4, 0.34), [[p, 0], [q, 0]], { y: top - 0.42 })
      // charioteers of the past, in painted frames
      const sh = new I.Sheet(), mid = (p + q) / 2, y0 = F + 3.3, y1 = top - 0.5
      frames(sh, p + 0.15, q - 0.15, y0, y1)
      for (let i = 0; i < 3; i++) { const x = mid + (i - 1) * 4.55; panel(sh, x, y0 + 0.28, 4.2, 2.86); sh.at(x, y0 + 0.5, 1.28, () => quadriga(sh, DRIVERS[(s > 0 ? 0 : 3) + i])) }
      I.lay(g, sh, (a, b, l) => [a, b, 0.004 + l], { step: 9, tol: 0.006 })
      g.use(M.marble, WHITE)
      for (const o of [48.42, 50.08]) g.box(at(o), F, 0.03, 0.24, 2.35, 0.14, { bevel: 0.012 })
      g.box(at(49.25), F + 2.3, 0.04, 2.1, 0.26, 0.2, { bevel: 0.02 })
    })
  }
  for (const [dir, c, gaps] of [[1, z0, [[-1.5, 1.5]]], [-1, z1, []]]) onWall(g, 'x', dir, 0, c, () => {
    g.use(M.marble, WHITE)
    let a = -x1
    for (const [p, q] of [...gaps, [x1, x1]]) { revet(g, r, a, p, F, F + 2.9); g.use(M.marble, WHITE).sweep(P.prof('string', 0.26, 0.22), [[a, 0], [p, 0]], { y: F + 2.95 }); a = q }
    g.sweep(P.prof('cornice', 0.4, 0.34), [[-x1, 0], [x1, 0]], { y: top - 0.42 })
    if (dir > 0) { g.arch(0, F + 2.6, 0.02, 1.1, 0.3, 0.16, { seg: 18 }); for (const s of [-1, 1]) g.box(s * 1.25, F, 0.02, 0.3, 2.6, 0.16, { bevel: 0.012 }) }
    // painted upper walls lie just in front of the brick
    const windows = dir > 0 ? [roundWin(-7.6, 9.6, 1.1, 1.5), roundWin(7.6, 9.6, 1.1, 1.5)] : [-5.4, 0, 5.4].map((x) => roundWin(x, 9.2, 1.7, 2.3))
    g.use(M.plaster, 0xefe4cc).shape([[-x1, F + 3.18], [-1.45, F + 3.18], [1.45, F + 3.18], [x1, F + 3.18], [x1, top], [-x1, top]], windows.map((o) => { const p = [[o.x - o.w / 2, o.y], [o.x + o.w / 2, o.y], [o.x + o.w / 2, o.y + o.h]]; for (let i = 1; i < 12; i++) p.push([o.x + (o.w / 2) * cos((PI * i) / 12), o.y + o.h + (o.w / 2) * sin((PI * i) / 12)]); p.push([o.x - o.w / 2, o.y + o.h]); return p }), (a, b) => [a, b, 0.006])
    const sh = new I.Sheet(), y0 = F + 3.3, y1 = top - 0.5, xs = dir > 0 ? [[-x1 + 0.15, -8.35], [-6.85, 6.85], [8.35, x1 - 0.15]] : [[-x1 + 0.15, -6.45], [-4.35, -1.05], [1.05, 4.35], [6.45, x1 - 0.15]]
    for (const [a, b] of xs) frames(sh, a, b, y0, y1)
    // hanging garlands with ribbons, a peacock-blue roundel in each field
    for (const [a, b] of xs) if (b - a > 1.6) { const n = Math.max(1, Math.round((b - a) / 3.2)), w = (b - a - 0.5) / n; for (let i = 0; i < n; i++) { const x = a + 0.25 + (i + 0.5) * w; garland(sh, x, y1 - 0.42, w * 0.86); if (dir < 0) urn(sh, x, y0 + 0.42, Math.min(1.5, w * 0.55)) } }
    if (dir > 0) for (const q of [-1, 1]) { panel(sh, q * 4.3, y0 + 0.3, 2.3, 1.9); sh.at(q * 4.3, y0 + 0.42, 1.6, () => I.soldier(sh, { tunic: q > 0 ? 0x2f5a94 : 0x3f7a4c, cloak: 0x8a2a25, sign: q > 0 ? 1 : 0 })) }
    I.lay(g, sh, (a, b, l) => [a, b, 0.012 + l], { step: 9, tol: 0.006 })
  })
  g.use(M.planks, 0xb58a50).quad([-x1, top + 0.32, z0], [x1, top + 0.32, z0], [x1, top + 0.32, z1], [-x1, top + 0.32, z1])
  g.use(M.timber, 0xe2c8a4)
  for (let i = 0; i <= 6; i++) g.box(0, top, lerp(z0 + 0.15, z1 - 0.15, i / 6), x1 * 2, 0.34, 0.26, { bevel: 0.02, skip: 'left right' })
  for (let i = 0; i <= 9; i++) g.box(lerp(-x1 + 0.1, x1 - 0.1, i / 9), top + 0.08, (z0 + z1) / 2, 0.16, 0.24, z1 - z0, { bevel: 0.015, skip: 'front back' })
  g.use(M.gilt, 0xf0d8a8)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) g.at(lerp(-x1, x1, (j + 0.5) / 9), top + 0.31, lerp(z0, z1, (i + 0.5) / 6), 0, () => g.lathe([[0.26, 0], [0.2, 0.05], [0.12, 0.03], [0, 0.09]], { seg: 10 }), { pitch: PI })
  // table and seats for the meal between the races
  g.use(M.marble, WHITE)
  g.at(0, F, 54.2, 0, () => {
    const d = []
    for (let i = 0; i <= 24; i++) d.push([1.7 * cos((PI * i) / 24), -1.5 * sin((PI * i) / 24)])
    g.prism([...d, [-1.7, 0.7], [1.7, 0.7]], 0.72, 0.8, { bottom: true })
    for (const s of [-1, 1]) g.lathe([[0.3, 0], [0.3, 0.08], [0.12, 0.16], [0.1, 0.5], [0.2, 0.72]], { x: s * 0.95, seg: 18 })
  })
  // the table is laid; carpets, and curtains in the three doors
  g.at(0, F, 54.0, 0, () => service(g, 0.8, 2.6, 0.9, { n: 6 }))
  g.at(0, F + 0.006, 51.2, PI / 2, () => carpet(g, 5.4, 2.4, { cell: 0.6 })), g.at(0, F + 0.006, 57.9, 0, () => carpet(g, 7.4, 2.8, { field: 0x2c3f66, other: 0x7c2230, cell: 0.62 }))
  g.at(0, F, 46.84, 0, () => { velum(g, -1.95, -0.62, 3.55, { mode: 'tied', spots: 3, seed: 3 }), velum(g, 1.95, 0.62, 3.55, { mode: 'tied', spots: 3, seed: 5 }) })
  for (const s of [-1, 1]) g.at(s * (x1 - 0.2), F, 49.25, s > 0 ? -PI / 2 : PI / 2, () => velum(g, s > 0 ? -0.92 : 0.92, s > 0 ? 0.6 : -0.6, 2.62, { mode: 'tied', tint: GREEN, spots: 2, seed: 9 + s }))
}
/** Movable pieces of box and hall. */
function furniture(m) {
  const L = new Local(m, 'kath', 0, 0, K.z, PI / 2)
  furnish(L, 'throne', 0, F + 0.44, 42.6, PI, { near: 16, far: 260, interior: false, solid: false })
  for (const s of [-1, 1]) {
    furnish(L, 'standard', s * 2.6, F + 0.1, 43.9, PI + s * 0.12, { kind: 0, interior: false, far: 240 }), furnish(L, 'standard', s * 4.9, F + 0.1, 40.1, PI, { kind: 1, tint: s > 0 ? BLUE : GREEN, interior: false, far: 240 })
    furnish(L, 'settle', s * 4.3, F + 0.1, 45.45, PI, { cloth: CRIMSON, interior: false, far: 150 })
    furnish(L, 'couch', s * 2.55, F, 54.6, (s * PI) / 2 + (s > 0 ? 0.25 : -0.25) + PI, { cloth: s > 0 ? CRIMSON : BLUE })
    furnish(L, 'candelabrum', s * 3.2, F, 56.7), furnish(L, 'candelabrum', s * 7.9, F, 47.6)
    furnish(L, 'settle', s * 5.9, F, 60.15, PI, { cloth: s > 0 ? BLUE : CRIMSON }), furnish(L, 'chest', s * 8.45, F, 55.6, (-s * PI) / 2)
    furnish(L, 'armsRack', s * 5.0, F, 46.74, 0), furnish(L, 'brazier', s * 6.0, F, 51.6)
  }
  furnish(L, 'throne', 0, F + 0.02, 59.75, PI, { near: 16, far: 260, interior: false })
  furnish(L, 'faldstool', -0.6, F, 53.0, 0.2), furnish(L, 'faldstool', 0.85, F, 52.85, -0.3)
}
function towersInside(g) {
  const r = random(27)
  for (const s of [-1, 1]) {
    const a = K.towerIn, b = W - 0.6, z0 = 46.6, z1 = S.outer - 0.6, X = (x) => s * x
    const quad = (pts) => g.poly(s > 0 ? pts : [...pts].reverse())
    const plaster = [M.plaster, 0xd9ccb6]
    // inner faces of the outer walls are brick; plaster lining up to the ceiling
    g.use(...plaster)
    const y0 = s > 0 ? F : 0.2, top = 17
    wallOn(g, 'z', s, z0 - 0.6, z1 + 0.6, X(a), s > 0 ? F : 0, top - (s > 0 ? F : 0), 0.66, [{ x: 49.25, y: F, w: 1.5, h: 2.3, arch: 0 }], { caps: false, mats: { back: [M.brick, 0xffffff], reveal: [M.marble, WHITE] } })
    g.use(M.planks, 0xa58c70), quad([[X(a), top, z0], [X(W - 0.6), top, z0], [X(W - 0.6), top, z1], [X(a), top, z1]])
    if (s > 0) {
      // north tower: down from the promenade
      g.use(M.marblefloor, 0xd2c8b6), quad([[X(a - 0.7), F, z1], [X(b), F, z1], [X(b), F, z0], [X(a - 0.7), F, z0]])
      const n = 32, rise = (S.promY - F) / n, run = 0.3, zt = 57.4, sx0 = 13.2
      quad([[a, S.promY, z1], [b + 0.6, S.promY, z1], [b + 0.6, S.promY, zt], [a, S.promY, zt]])
      g.use(M.planks, 0xb09a80), quad([[a, S.promY - 0.3, zt], [b, S.promY - 0.3, zt], [b, S.promY - 0.3, z1], [a, S.promY - 0.3, z1]])
      g.use(M.marble, 0xd8cebc).quad([b, S.promY - 0.3, zt], [a, S.promY - 0.3, zt], [a, S.promY, zt], [b, S.promY, zt])
      for (let i = 0; i < n; i++) g.use(M.proconnesian, vary(r, OLD)).box((sx0 + b) / 2, S.promY - (i + 1) * rise - 0.12, zt - (i + 0.5) * run, b - sx0, rise + 0.12 - rise, run + 0.03, { bevel: 0.012 })
      // stringer wall below the flight and a rail
      const zb = zt - n * run
      g.use(...plaster).shape([[zb, F], [zt, F], [zt, S.promY - 0.1], [zb, F + 0.02]], [], (z, y) => [sx0, y, z], false).shape([[zb, F], [zt, F], [zt, S.promY - 0.1], [zb, F + 0.02]], [], (z, y) => [sx0 + 0.02, y, z], true)
      quad([[sx0, F, zt], [b, F, zt], [b, S.promY - 0.3, zt], [sx0, S.promY - 0.3, zt]])
      g.use(M.bronze, 0xcba878).tube([[sx0 + 0.08, S.promY + 0.95, zt + 0.05], [sx0 + 0.08, F + 0.95, zb]], 0.03, { seg: 6 }).tube([[sx0 + 0.08, S.promY + 0.95, zt + 0.05], [a + 0.05, S.promY + 0.95, zt + 0.05]], 0.03, { seg: 6 })
      for (let i = 0; i <= 12; i++) { const z = lerp(zt, zb, i / 12), y = lerp(S.promY, F, i / 12); g.tube([[sx0 + 0.08, y - 0.1, z], [sx0 + 0.08, y + 0.95, z]], 0.014, { seg: 5 }) }
      for (let i = 1; i < 10; i++) g.tube([[lerp(sx0, a, i / 10), S.promY, zt + 0.05], [lerp(sx0, a, i / 10), S.promY + 0.95, zt + 0.05]], 0.014, { seg: 5 })
    } else {
      // south tower: up from the palace door
      const n = 32, rise = (F - LOW) / n, run = 0.3, zt = 60, zb = zt - n * run, sx0 = 13.1
      g.use(M.marblefloor, 0xd2c8b6), quad([[X(a - 0.7), F, z1], [X(sx0), F, z1], [X(sx0), F, z0], [X(a - 0.7), F, z0]]), quad([[X(sx0), F, zb], [X(b), F, zb], [X(b), F, z0], [X(sx0), F, z0]])
      g.use(M.limestone, 0xc6b9a4), quad([[X(sx0), LOW, z1 + 0.6], [X(b), LOW, z1 + 0.6], [X(b), LOW, zt], [X(sx0), LOW, zt]])
      for (let i = 0; i < n; i++) g.use(M.proconnesian, vary(r, OLD)).box(X((sx0 + b) / 2), LOW + i * rise - 0.1, zt - (i + 0.5) * run, b - sx0, rise + 0.1, run + 0.03, { bevel: 0.012, skip: 'bottom' })
      g.use(...plaster), quad([[X(sx0), 0, z1], [X(sx0), 0, zb], [X(sx0), F - 0.02, zb], [X(sx0), F - 0.02, z1]].reverse())
      { const c = [[X(sx0) - 0.02, 0, z1 + 0.1], [X(sx0) - 0.02, 0, zb], [X(sx0) - 0.02, F - 0.02, zb], [X(sx0) - 0.02, F - 0.02, z1 + 0.1]]; quad(c), quad([...c].reverse()) } // wall between the flight and the closed space under the landing
      g.use(M.marble, 0xd8cebc).box(-14.3, LOW - 0.3, S.outer - 0.25, 1.7, 0.32, 0.7, { bevel: 0.015 })
      quad([[X(sx0), 0, z0], [X(b), 0, z0], [X(b), F, z0], [X(sx0), F, z0]])
      g.at(X(sx0 - 0.1), F, (zb + z1) / 2, PI / 2, () => P.parapet(g, z1 - zb, { every: 2 }))
    }
  }
}
export function kathisma(m) {
  const at = (fn) => (g) => kath(g, () => fn(g))
  lods(m, 'kathisma', [[95, at((g) => shell(g, 0))], [500, at((g) => shell(g, 1))], [1e9, at((g) => {
    g.use(M.marble, 0xd8cebc).box(0, 0, 42, 20, F, 9).box(0, 0, 43, W * 2, F, 6)
    g.use(M.brick, 0xfff2e6).box(0, F, 53.75, K.towerIn * 2, 8.1, 15.5).box(-(W + K.towerIn) / 2, -1, 53.75, W - K.towerIn, 18.4, 15.5).box((W + K.towerIn) / 2, -1, 53.75, W - K.towerIn, 18.4, 15.5)
    g.use(M.marble, 0xcfc6b6).box(0, F + 4.9, 42.2, 12.7, 1.2, 7.6)
    for (const x of [-6, 6]) g.box(x, F, 38.7, 0.8, 5, 0.8)
    gable(g, 0, 12.3, 42.5, 12.7, 7.7, 2.75, { relief: 0 }), gable(g, 0, 14.45, 53.75, 15.5, 19.3, 2.9, { turn: true, relief: 0, ends: [M.brick, 0xffffff] })
    for (const s of [-1, 1]) hipped(g, (s * (W + K.towerIn)) / 2, 17.65, 53.75, W - K.towerIn, 15.5, 1.9, { relief: 0 })
  })]])
  m.part('kath-windows', { far: 260 }, at(windows))
  m.part('kath-box', { far: 220 }, at(boxInside))
  m.part('kath-hall', { interior: true }, at(hallInside))
  m.part('kath-towers', { interior: true }, at(towersInside))
  furniture(m)
  P.column(m, 'kath-column', { h: 4.85, r: 0.3, shaft: M.porphyry, kind: 'composite', stone: M.marble, collar: true })
  P.column(m, 'kath-column-green', { h: 4.85, r: 0.28, shaft: M.verde, kind: 'composite', stone: M.marble })
  for (const n of ['kath-column', 'kath-column-green']) m.protos.get(n).lods[2].far = 700
  const place = (n, x, y, z, yaw = 0) => m.instance(n, z, y, K.z - x, yaw + PI / 2)
  for (const x of [-5.95, -2.3, 2.3, 5.95]) place('kath-column', x, F + 0.1, 38.7)
  for (const x of [-6, 6]) place('kath-column-green', x, F + 0.1, 42.3)
  P.polykandelon(m, 'kath-lamp', { r: 0.62, n: 12, drop: 3.6 })
  for (const x of [-4.4, 4.4]) { place('kath-lamp', x, 9.8, 53.7); m.lamp(53.7, 9.85, K.z - x, 14) }
  m.lamp(56.5, 8.6, K.z - 13, 6).lamp(52, 8.4, K.z + 13, 6)
  m.volume([36.6, -0.6, K.z - W - 0.8], [62.4, 17.8, K.z + W + 0.8], 1)
  m.collide((g) => kath(g, () => {
    const q = (x0, x1, z0, z1, y) => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0])
    const b = (x0, x1, z0, z1, y0, y1) => g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0)
    b(-10, 10, 37.5, 40, 0, F - 0.05), b(-W, W, 40, 46, 0, F - 0.05), b(-6.6, 6.6, 38.12, 46, F - 0.04, F + 0.1)
    b(-10, 10, 37.4, 37.75, F, F + 1.1), b(-W, -9.8, 39.95, 40.3, F, F + 1.1), b(9.8, W, 39.95, 40.3, F, F + 1.1), b(-10, -9.7, 37.5, 40, F, F + 1.1), b(9.7, 10, 37.5, 40, F, F + 1.1)
    for (const s of [-1, 1]) b(s > 0 ? W - 0.3 : -W, s > 0 ? W : -W + 0.3, 40, 46, F, F + 1.1)
    const zi = 46.7, zo = S.outer - 0.7, f1 = F + 6
    // hall
    q(-13.1, W, 46, S.outer, F), q(-W, -13.1, 46, 50.4, F)
    b(-W, -1.1, 46, zi, F, f1), b(1.1, W, 46, zi, F, f1), b(-W, W, zo, S.outer, F, f1 + 4)
    for (const s of [-1, 1]) for (const [p, r2] of [[46, 48.5], [50, S.outer]]) b(s > 0 ? 9 : -9.7, s > 0 ? 9.7 : -9, p, r2, F, 16)
    b(-1.8, 1.8, 52.7, 55, F, F + 0.9), b(-1.45, 1.45, 41.0, 43.5, F, F + 0.27), b(-1.15, 1.15, 41.3, 43.3, F, F + 0.44), b(-0.75, 0.75, 42.2, 43.1, F, F + 1.6)
    // north tower: promenade landing, flight, rails
    q(9.7, W + 0.3, 57.4, S.outer, S.promY)
    g.quad([13.2, F, 47.8], [15.5, F, 47.8], [15.5, S.promY, 57.4], [13.2, S.promY, 57.4])
    g.quad([13.25, F - 0.3, 47.8], [13.25, S.promY - 0.3, 57.4], [13.25, S.promY + 1, 57.4], [13.25, F + 1, 47.8]).quad([13.2, F, 47.8], [13.2, F, 57.4], [13.2, S.promY, 57.4], [13.2, F + 0.1, 47.8])
    b(9.7, 13.2, 57.35, 57.5, S.promY, S.promY + 1)
    b(W - 0.6, W, 46, 58.4, F, 16), b(W - 0.6, W, 59.9, S.outer, F, 16), b(9.7, W, zo, S.outer, S.promY, 16)
    // south tower: palace door at y = LOW, flight up, parapet
    q(-W, -13.1, 60, S.outer, LOW), g.quad([-15.47, F, 50.4], [-13.1, F, 50.4], [-13.1, LOW, 60], [-15.47, LOW, 60])
    b(-13.2, -13.0, 50.4, S.outer, 0, F + 1.1), b(-W, -W + 0.6, 46, S.outer, 0, 16)
    b(-W, -15.1, zo, S.outer, 0, 5), b(-13.5, -13, zo, S.outer, 0, 5)
  }))
}
