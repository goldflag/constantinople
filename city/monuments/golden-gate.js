// The Golden Gate (Porta Aurea): triumphal arch of Theodosius between two marble pylons, with the small gate and its
// reliefs in the outer wall. State about 1000: the elephants still stand on top, the Victory and the statues of the
// emperors and the Tyche had fallen in the earthquakes of 740 and 866; the doors are gilded.
//
// Sources: B. Meyer-Plath & A. M. Schneider, Die Landmauer von Konstantinopel II (1943) 39–63; J. Bardill, AJA 103 (1999)
// 671–696; C. Mango, DOP 54 (2000) 173–188 (Triumphal way, the reliefs); T. Macridy & S. Casson, Archaeologia 81 (1931).
// Inscription CIL III 735: letters of gilded bronze, known from their dowel holes.
//
// Known: plan (66 m front, pylons about 17.5 m square projecting 14 m, three arches), marble facing, inscription, place of
// the propylon and that twelve panels in two tiers flanked it. Conjecture: heights of the pylon tops and battlements, stair
// inside the south pylon, doors, pose of the elephants, assignment and drawing of the reliefs.
import { BRONZE } from './forums/bronze.js'
import { M } from '../kit/materials.js'
import { PI, abs, cos, lerp, max, min, random, sin, smooth, sqrt } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { basics, planting } from './walls/land.js'
import { G, innerWall, moatFloor, outerWorks } from './walls/theodosian.js'
import { gate } from './walls/gates.js'
import { bandRows, face, weather } from './walls/masonry.js'
import { letters, tidy } from './walls/parts.js'
import { elephant, panel } from './walls/sculpture.js'
import { beam } from './forums/timber.js'
import { tiled } from './forums/arch.js'
import { blocks, merlon } from './walls/marble.js'
import { geo, ground, wallRun } from './walls/place.js'
import { D } from './walls/ground.js'
import { wellhead } from './fabric/catalog.js'

const X0 = 15.5, X1 = 33, ZB = -6, ZG = -0.6, ZF = 14, TOP = 16.4, CROWN = 15.2
const ARCH = [{ x: 0, r: 4.2, y: 7.9, ring: 1.1 }, { x: -9.4, r: 2.6, y: 5.7, ring: 0.85 }, { x: 9.4, r: 2.6, y: 5.7, ring: 0.85 }]
const OUT = 26, SIDE = 13.5 // outer wall: distance from the wall axis, half width of the propylon front
const DOOR = -2.5 // threshold of the propylon

/** Great double door of gilded bronze plates: framed coffers with rosettes, on both sides. */
function greatDoor(g, w, h, L) {
  const cols = 3, rows = 6, lw = w / 2, t = 0.16
  g.use(M.gilt, 0xb98f4a, 0.9).box(0, 0, 0, w, h, t)
  for (const f of [1, -1]) g.at(0, 0, 0, f > 0 ? 0 : PI, () => {
    for (const s of [-1, 1]) {
      const cx = (s * lw) / 2, cw = (lw - 0.1) / cols, ch = h / rows
      g.use(M.gilt, 0xe2bd78)
      for (let i = 0; i <= cols; i++) g.box(cx - lw / 2 + 0.05 + i * cw, 0, t / 2, 0.24, h, 0.16, { bevel: L ? 0 : 0.03, skip: 'back' })
      for (let j = 0; j <= rows; j++) g.box(cx, min(h - 0.24, max(0, j * ch - 0.12)), t / 2 + 0.01, lw - 0.06, 0.24, 0.16, { bevel: L ? 0 : 0.03, skip: 'back' })
      if (L) continue
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = cx - lw / 2 + 0.05 + (i + 0.5) * cw, y = (j + 0.5) * ch, r = min(cw, ch) * 0.24
        g.use(M.gilt, 0xcfa45c).box(x, y - ch * 0.33, t / 2, cw - 0.42, ch * 0.66, 0.07, { bevel: 0.025, skip: 'back' })
        g.use(M.gilt, 0xf0d092)
        for (let k = 0; k < 8; k++) g.at(x + r * 0.62 * cos((k * PI) / 4), y + r * 0.62 * sin((k * PI) / 4), t / 2 + 0.04, 0, () => g.ball(0, 0, 0, 1, { seg: 8 }), { scale: [r * 0.42, r * 0.24, 0.05], roll: (k * PI) / 4 })
        g.ball(x, y, t / 2 + 0.05, r * 0.3, { seg: 10 })
      }
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) g.ball(cx - lw / 2 + 0.05 + i * cw, min(h - 0.12, max(0.12, j * ch)), t / 2 + 0.1, 0.055, { seg: 8 })
    }
    if (!L) for (const s of [-1, 1]) {
      // Ring held by a lion's head.
      g.use(M.bronze, 0xd8b070).ball(s * 0.55, h * 0.34, t / 2 + 0.12, 0.15, { seg: 12 })
      g.tube(Array.from({ length: 17 }, (_, k) => [s * 0.55 + 0.19 * sin((k * PI) / 8), h * 0.34 - 0.22 + 0.19 * cos((k * PI) / 8), t / 2 + 0.24]), 0.022, { seg: 6, closed: true })
    }
  })
}
const lods = (m, name, build, [a, b] = [80, 380]) => {
  m.part(name + '-near', { far: a }, build(0))
  m.part(name + '-mid', { near: a, far: b }, build(1))
  m.part(name + '-far', { near: b }, build(2))
}

export default function build(m, site) {
  basics(m)
  const run = wallRun(), gs = run.gates.find((g) => g.golden).s, c = cos(site.yaw), n = sin(site.yaw), Y = run.P(gs) - site.y
  // The wall's Run seen from the frame of this model, with the outer wall moved forward to make room for the court.
  const lr = Object.create(run)
  const L2 = ([x, z]) => [(x - site.x) * c - (z - site.z) * n, (x - site.x) * n + (z - site.z) * c]
  lr.point = (s, d) => L2(run.point(s, d))
  lr.normal = (s) => { const [x, z] = run.normal(s); return [x * c - z * n, x * n + z * c] }
  lr.yaw = (s) => run.yaw(s) - site.yaw
  for (const k of ['W', 'P', 'Q', 'F', 'K', 'city', 'land']) lr[k] = (s) => run[k](s) - site.y
  lr.dO = (s) => lerp(OUT, run.dO(s), smooth(21, 33.5, abs(s - gs)))
  lr.dC = run.dC

  const at = (g, fn) => g.at(0, Y, 0, 0, fn)
  lods(m, 'arch', (L) => (g) => at(g, () => arches(g, L)))
  for (const s of [1, -1]) lods(m, s > 0 ? 'pylon-south' : 'pylon-north', (L) => (g) => at(g, () => pylon(g, L, s)))
  m.part('stair', { far: 45, interior: false }, (g) => at(g, () => stair(g)))
  lods(m, 'propylon', (L) => (g) => at(g, () => propylon(g, L)), [60, 300])
  m.proto('elephant', [[26, 0], [80, 1], [240, 2], [undefined, 3]].map(([far, l]) => ({ ...(far && { far }), build: (g) => elephant(g, l) })), { shadow: 1 })
  for (const [i, x] of [-4.35, -1.5, 1.5, 4.35].entries()) m.instance('elephant', x, Y + CROWN + 0.66, -2.75 + (i % 2) * 0.12, (i - 1.5) * 0.045)
  P.column(m, 'prop-column', { h: 4.9, r: 0.31, shaft: M.verde, tint: 0xe2efe2, kind: 'fine' })
  for (const s of [-1, 1]) m.instance('prop-column', s * 2.75, Y + DOOR, 25.0)
  court(m, at, ((H) => (x, z) => H(site.x + x * c + z * n, site.z - x * n + z * c) - site.y - Y)(ground()))

  furnish(m, at)

  // Joining the land walls, the outer wall beside the propylon, breastwork and moat.
  for (const [i, a, b] of [[0, gs - 34, gs - X1 + 0.3], [1, gs + X1 - 0.3, gs + 34]]) innerWall(m, lr, a, b, 'join' + i, { seed: 70 + i })
  for (const [i, a, b] of [[0, gs - 34, gs - SIDE], [1, gs + SIDE, gs + 34]]) outerWorks(m, lr, a, b, 'outer' + i, { seed: 80 + i, pad0: ZF + 3.3 })
  for (const [i, a, b] of [[2, gs - SIDE, gs - 7.6], [3, gs + 7.6, gs + SIDE]]) outerWorks(m, lr, a, b, 'outer' + i, { seed: 80 + i, outer: false })
  { const r = random(17); for (const s of [-1, 1]) { const e = [gs + s * SIDE, gs + s * 34].sort((p, q) => p - q), f = [gs + s * 4.4, gs + s * SIDE].sort((p, q) => p - q); planting(m, lr, [e[0] - 1, e[1] + 1], [], r); planting(m, lr, [f[0] - 1, f[1] + 1], [], r, false) } }
  moatFloor(m, lr, [[gs - 34, gs - 7.6], [gs + 7.6, gs + 34]], { seed: 12, wetness: 0 })
  // Road from the propylon over the moat. Offsets here are measured from the wall axis, 3.3 m behind the origin.
  const q = { ...run.gates.find((g) => g.golden) }, p0 = lr.P(gs), dS = run.dS(gs), dC = run.dC(gs), Q = lr.Q(gs) - p0, K = lr.K(gs) - p0
  gate(m, lr, q, 'bridge', { only: true, axis: 0, slope: (d) => (d < OUT + 1.4 ? DOOR : d < dS ? lerp(DOOR, Q, (d - OUT - 1.4) / (dS - OUT - 1.4)) : d < dC ? lerp(Q, K, (d - dS) / (dC - dS)) : K), seed: 90 })
  approach(m, site, dC - 3.3 + D.berm, lr.K(gs))
  collide(m, at)
  notes(m, Y, dC - 3.3, K)
  tidy(m)
}

// ---------------------------------------------------------------- the triple arch

function arches(g, L) {
  const holes = ARCH.map((a) => ({ x: a.x + X0, y: -1, w: a.r * 2, h: a.y + 1, arch: 1 })), seg = [40, 16, 8][L], t = ZG - ZB
  for (const f of [1, -1])
    g.at(0, 0, f > 0 ? ZG : ZB, f > 0 ? 0 : PI, () => {
      g.at(-X0, 0, 0, 0, () => blocks(g, X0 * 2, -1, CROWN - 0.7, { L, holes, seed: f + 5 }))
      for (const a of ARCH) {
        // Archivolt in two fascias.
        g.use(M.marble, 0xf6f2ea).arch(a.x, a.y, 0.02, a.r, a.ring, 0.16, { seg })
        if (L < 2) g.use(M.marble, 0xefe9de).arch(a.x, a.y, 0.08, a.r + a.ring * 0.55, a.ring * 0.45, 0.22, { seg })
      }
      if (L < 2) {
        // Impost mouldings and pilasters on both sides of the great arch.
        g.use(M.marble, 0xf1ebe0)
        for (const [a, b, y] of [[-X0, -12.0, 5.7], [-6.8, -4.2, 5.7], [4.2, 6.8, 5.7], [12.0, X0, 5.7]]) g.at(0, y - 0.3, 0, 0, () => g.sweep(P.prof('string', 0.3, 0.2), [[a, 0], [b, 0]]))
        for (const s of [-1, 1]) {
          const x = s * 5.5
          g.use(M.proconnesian, 0xf4efe6).box(x, 0, 0.06, 1.1, 7.0, 0.3, { bevel: L ? 0 : 0.02, skip: 'back' })
          g.use(M.marble, 0xf1ebe0).box(x, 0, 0.1, 1.4, 0.55, 0.42, { bevel: L ? 0 : 0.03, skip: 'back' })
          if (!L) for (let k = 0; k < 4; k++) g.at(x - 0.42 + k * 0.28, 7.0, 0.22, 0, () => P.acanthus(g, 0.3, 0.55, 0.12))
          g.use(M.marble, 0xf4efe5).box(x, 7.0, 0.08, 1.05, 0.62, 0.26, { skip: 'back' }).box(x, 7.6, 0.12, 1.45, 0.28, 0.46, { bevel: L ? 0 : 0.03, skip: 'back' })
        }
        // Inscription in letters of gilded bronze.
        const text = f > 0 ? 'HAEC LOCA THEVDOSIVS DECORAT POST FATA TYRANNI' : 'AVREA SAECLA GERIT QVI PORTAM CONSTRVIT AVRO'
        if (!L) g.at(0, 13.42, 0.05, 0, () => letters(g, text, 0.46, { mat: M.gilt, tint: 0xffe2a0, weight: 0.15, depth: 0.05 }))
        else g.use(M.gilt, 0xc9b98a, 0.8).quad([-8.6, 13.55, 0.03], [8.6, 13.55, 0.03], [8.6, 13.72, 0.03], [-8.6, 13.72, 0.03])
      }
      // Main cornice
      g.use(M.marble, 0xf1ebe0)
      if (L < 2) g.at(0, CROWN - 0.72, 0, 0, () => g.sweep(P.prof('cornice', 0.72, 0.62), [[-X0, 0], [X0, 0]]))
      else g.box(0, CROWN - 0.72, 0.2, X0 * 2, 0.72, 0.5)
      if (!L) for (let x = -X0 + 0.5; x < X0; x += 0.72) g.box(x, CROWN - 0.46, 0.3, 0.26, 0.16, 0.34, { bevel: 0.01, skip: 'back' })
    })
  // Passages
  const door = -2.9
  ARCH.forEach((a, i) => {
    for (const s of [-1, 1]) g.at(a.x + s * a.r, 0, s < 0 ? ZG : ZB, (s < 0 ? 1 : -1) * (PI / 2), () => blocks(g, t, -0.3, a.y, { L, seed: 20 + i * 3 + s, soil: 0.8 }))
    g.use(M.marble, 0xe9e2d6, 0.95, 0.7).barrel(a.x, a.y, (ZG + ZB) / 2, a.r, t, { seg: seg / 2 })
    // Rebate that the leaves close against
    if (L < 2) {
      g.use(M.marble, 0xe6dfd2)
      for (const s of [-1, 1]) g.box(a.x + s * (a.r - 0.12), 0, door + 0.35, 0.24, a.y, 0.36, { bevel: L ? 0 : 0.02 })
      g.arch(a.x, a.y, door + 0.35, a.r - 0.24, 0.24, 0.36, { seg })
    }
  })
  // The great gate stays shut: gilded doors with a lattice in the arch.
  const a = ARCH[0]
  if (L < 2) g.at(0, 0, door, 0, () => greatDoor(g, a.r * 2 - 0.3, a.y - 0.25, L))
  else g.use(M.gilt, 0xcfa863).quad([-a.r, 0, door], [a.r, 0, door], [a.r, a.y, door], [-a.r, a.y, door]).quad([a.r, 0, door], [-a.r, 0, door], [-a.r, a.y, door], [a.r, a.y, door])
  g.use(M.gilt, 0xdcb671).box(0, a.y - 0.25, door, a.r * 2, 0.36, 0.3, { bevel: L ? 0 : 0.03 })
  if (L < 2) {
    g.use(M.bronze, 0xd9b87e)
    for (let k = 1; k < 8; k++) { const q = (PI * k) / 8; g.tube([[0.75 * cos(q), a.y + 0.1 + 0.75 * sin(q), door], [4.05 * cos(q), a.y + 4.05 * sin(q), door]], 0.055, { seg: L ? 4 : 8 }) }
    for (const r of [0.75, 1.85, 2.95, 4.0]) g.arch(0, a.y + 0.08, door, r - 0.05, 0.1, 0.09, { seg: L ? 10 : 28 })
  }
  // Side gates: bronze-bound leaves folded back.
  for (const x of [-9.4, 9.4]) {
    if (L < 2) g.at(x, 0.02, door, PI, () => P.doors(g, 4.8, 5.6, { open: 1.5, mat: M.gilt, tint: BRONZE.frame, panels: 5, thick: 0.12 }))
    beam(g, [x - 2.6, 5.68, door], [x + 2.6, 5.68, door], 0.3, 0.34, { bevel: L ? 0 : 0.02 })
  }
  // Roof of the gate with the base of the quadriga.
  g.use(M.marblefloor, 0xd9d2c4).quad([-X0, CROWN, ZG], [X0, CROWN, ZG], [X0, CROWN, ZB], [-X0, CROWN, ZB])
  g.use(M.marble, 0xe9e3d8).box(0, CROWN, -3.1, 12.6, 0.34, 4.4, { bevel: L ? 0 : 0.03 }).box(0, CROWN + 0.34, -3.1, 11.9, 0.32, 3.9, { bevel: L ? 0 : 0.03 })
  if (L < 2) {
    // Empty pedestals of the fallen statues, with stumps of their dowels.
    for (const x of [-8.8, 8.8, -12.6, 12.6]) {
      g.use(M.marble, 0xe6dfd2).box(x, CROWN, -2.6, 1.7, 0.3, 1.7, { bevel: 0.03 }).box(x, CROWN + 0.3, -2.6, 1.35, 1.15, 1.35, { bevel: L ? 0 : 0.03 }).box(x, CROWN + 1.45, -2.6, 1.6, 0.22, 1.6, { bevel: L ? 0 : 0.03 })
      if (!L) g.use(M.iron, 0x6a5040).box(x - 0.25, CROWN + 1.67, -2.6, 0.06, 0.16, 0.06).box(x + 0.22, CROWN + 1.67, -2.45, 0.06, 0.1, 0.06)
    }
    // What is left of the emperor's chariot: platform, one wheel, the pole.
    g.use(M.bronze, 0xb59a72).box(0, CROWN + 0.66, -4.65, 1.7, 0.45, 0.9, { bevel: L ? 0 : 0.04 })
    g.at(0.98, CROWN + 1.24, -4.6, PI / 2, () => { g.tube(Array.from({ length: 21 }, (_, i) => [0.55 * cos((i * PI) / 10), 0.55 * sin((i * PI) / 10), 0]), 0.05, { seg: 6, closed: true }); for (let k = 0; k < 4; k++) g.tube([[0.54 * cos((k * PI) / 4), 0.54 * sin((k * PI) / 4), 0], [-0.54 * cos((k * PI) / 4), -0.54 * sin((k * PI) / 4), 0]], 0.03, { seg: 5 }) })
  }
}

// ---------------------------------------------------------------- pylons. South = +X, with the stair.

const T = 2.3, HALL = { x0: X0 + T, x1: X1 - T, z0: ZB + T, z1: ZF - T }, W = 1.8
const CORE = { x0: HALL.x0 + W, x1: HALL.x1 - W, z0: HALL.z0 + W, z1: HALL.z1 - W }
const RISE = 0.18, F1 = 30, F2 = 38, F3 = Math.round((TOP - (F1 + F2) * RISE) / RISE), WALK = (F1 + F2) * RISE
const HATCH = { x0: CORE.x1 - F3 * ((CORE.x1 - CORE.x0) / 30), x1: CORE.x1 - 0.7 }
const COURT_DOOR = { z: HALL.z1 - W / 2, w: 1.2, h: 2.1 }, WALK_DOOR = { z: HALL.z0 + W / 2, w: 1.15, h: 2.0 }
/** Windows of the stair: [face, position along it, sill]. */
const WIN = [['front', 21.6, 2.9], ['front', 25.2, 5.2], ['front', 28.9, 7.2], ['out', 9.4, 8.4], ['out', 5.4, 10.8], ['out', 1.2, 13.2], ['back', 27.4, 14.0]]

function pylon(g, L, s) {
  const south = s > 0, wins = (k) => WIN.filter((q) => q[0] === k && south)
  // Faces, each seen from outside, left to right: position of its left corner, direction, length.
  const F = [
    { k: 'front', at: [s > 0 ? X0 : -X1, ZF], yaw: 0, len: X1 - X0, h: wins('front').map(([, x, y]) => ({ x: x - X0, y, w: 0.42, h: 1.3 })) },
    { k: 'back', at: [s > 0 ? X1 : -X0, ZB], yaw: PI, len: X1 - X0, h: wins('back').map(([, x, y]) => ({ x: X1 - x, y, w: 0.5, h: 1.2 })) },
    // Side towards the court.
    south ? { k: 'in', at: [X0, ZG], yaw: -PI / 2, len: ZF - ZG, h: [{ x: COURT_DOOR.z - ZG, y: -1, w: COURT_DOOR.w, h: COURT_DOOR.h + 1 }] } : { k: 'in', at: [-X0, ZF], yaw: PI / 2, len: ZF - ZG, h: [] },
    south ? { k: 'out', at: [X1, ZF], yaw: PI / 2, len: ZF - ZB, h: [...wins('out').map(([, z, y]) => ({ x: ZF - z, y, w: 0.42, h: 1.3 })), { x: ZF - WALK_DOOR.z, y: WALK, w: WALK_DOOR.w, h: WALK_DOOR.h }] } : { k: 'out', at: [-X1, ZB], yaw: -PI / 2, len: ZF - ZB, h: [] },
  ]
  for (const f of F)
    g.at(f.at[0], 0, f.at[1], f.yaw, () => {
      const deep = f.k === 'back' ? -1 : -3.4
      blocks(g, f.len, deep, TOP - 0.75, { L, holes: L > 1 ? [] : f.h, seed: 40 + s * 7 + f.k.length * 3, ch: [0.7, 1.15], bw: [1.5, 3.1], foot: f.k === 'front' ? -0.5 : 0 })
      // Socle, string course, cornice.
      g.use(M.marble, 0xe9e2d6)
      const door = f.h.find((o) => o.y < 0)
      if (L < 2) for (const [a, b] of door ? [[0, door.x - 0.95], [door.x + 0.95, f.len]] : [[0, f.len]]) g.at(0, 0, 0, 0, () => { g.box((a + b) / 2, -0.3, 0.06, b - a, 0.75, 0.5, { bevel: L ? 0 : 0.03, skip: 'back' }).box((a + b) / 2, 0.45, 0.04, b - a, 0.2, 0.3, { bevel: L ? 0 : 0.03, skip: 'back' }) })
      if (L < 2) g.at(0, TOP - 0.78, 0, 0, () => g.sweep(P.prof('cornice', 0.62, 0.5), [[-0.5, 0], [f.len + 0.5, 0]]))
      else g.box(f.len / 2, TOP - 0.78, 0.15, f.len + 0.6, 0.62, 0.4)
      // Battlements
      const n0 = Math.round(f.len / 2.18), w = f.len / n0
      g.use(M.marble, 0xe6dfd2).box(f.len / 2, TOP - 0.16, -0.35, f.len, 1.1, 0.7, { bevel: L ? 0 : 0.02, skip: 'bottom' })
      for (let i = 0; i < n0; i++) merlon(g, (i + 0.5) * w, TOP + 0.93, -0.35, 1.45, 1.0, 0.7, L)
      // Reveals of the windows and doors.
      if (L < 2) for (const o of f.h) {
        const [a, b, y0, y1] = [o.x - o.w / 2, o.x + o.w / 2, o.y, o.y + o.h], isDoor = o.w > 1, k = isDoor ? 0 : 0.35
        g.use(M.marble, 0xdfd7c9, 0.95, 0.6)
        g.quad([a, y0, 0], [a, y1, 0], [a - k, y1 + k * 0.5, -T], [a - k, y0 - k, -T]).quad([b, y1, 0], [b, y0, 0], [b + k, y0 - k, -T], [b + k, y1 + k * 0.5, -T])
        g.quad([a, y1, 0], [b, y1, 0], [b + k, y1 + k * 0.5, -T], [a - k, y1 + k * 0.5, -T])
        g.quad([b, max(y0, isDoor && y0 < 0 ? 0.02 : y0), 0], [a, max(y0, isDoor && y0 < 0 ? 0.02 : y0), 0], [a - k, max(y0, isDoor && y0 < 0 ? 0.02 : y0) - k, -T], [b + k, max(y0, isDoor && y0 < 0 ? 0.02 : y0) - k, -T])
        if (isDoor) {
          g.use(M.marble, 0xf4efe6).box(a - 0.17, y0, 0.05, 0.34, o.h, 0.24, { bevel: 0.02 }).box(b + 0.17, y0, 0.05, 0.34, o.h, 0.24, { bevel: 0.02 }).box(o.x, y1, 0.07, o.w + 0.9, 0.4, 0.3, { bevel: 0.02 })
        }
      }
    })
  // Terrace, with the opening over the last flight.
  g.use(M.marblefloor, 0xcfc7b8)
  const [xa, xb] = s > 0 ? [X0, X1] : [-X1, -X0], q = (x0, x1, z0, z1) => g.quad([x0, TOP, z1], [x1, TOP, z1], [x1, TOP, z0], [x0, TOP, z0])
  if (!south || L > 1) q(xa, xb, ZB, ZF)
  else { q(xa, xb, HALL.z0 + W, ZF); q(xa, xb, ZB, HALL.z0); q(xa, HATCH.x0, HALL.z0, HALL.z0 + W); q(HATCH.x1, xb, HALL.z0, HALL.z0 + W) }
}
/** The stair round the core of the south pylon, up to the walk of the land wall and on to the terrace. */
function stair(g) {
  const tone = weather({ foot: 0, top: 30, seed: 3, damp: 0.6 }), rows = bandRows(-0.1, TOP - 0.5, { top: 0, first: 0.9, stone: 1.3, courses: 4 })
  const side = (x, z, yaw, len, holes = [], y1 = TOP - 0.5) => g.at(x, 0, z, yaw, () => face(g, { x0: 0, x1: len, rows: rows.filter((r) => r.a < y1).map((r) => ({ ...r, b: min(r.b, y1) })), holes, cols: 3, ledge: false, tone: (a, b) => { const t = tone(a, b); t[3] *= 0.75; return t } }))
  const o = ({ w, h }, x, y) => ({ x, y, w, h }), win = (k, f) => WIN.filter((q) => q[0] === k).map(([, p, y]) => ({ x: f(p), y: y - 0.35, w: 1.12, h: 1.82 }))
  // Outer walls seen from inside.
  side(HALL.x1, HALL.z1, PI, HALL.x1 - HALL.x0, win('front', (x) => HALL.x1 - x))
  side(HALL.x0, HALL.z0, 0, HALL.x1 - HALL.x0, win('back', (x) => x - HALL.x0))
  side(HALL.x0, HALL.z1, PI / 2, HALL.z1 - HALL.z0, [o(COURT_DOOR, HALL.z1 - COURT_DOOR.z, 0)])
  side(HALL.x1, HALL.z0, -PI / 2, HALL.z1 - HALL.z0, [...win('out', (z) => z - HALL.z0), o(WALK_DOOR, WALK_DOOR.z - HALL.z0, WALK)])
  // Core
  side(CORE.x0, CORE.z1, 0, CORE.x1 - CORE.x0)
  side(CORE.x1, CORE.z0, PI, CORE.x1 - CORE.x0)
  side(CORE.x1, CORE.z1, PI / 2, CORE.z1 - CORE.z0)
  side(CORE.x0, CORE.z0, -PI / 2, CORE.z1 - CORE.z0)
  const r1 = (CORE.x1 - CORE.x0) / F1, r2 = (CORE.z1 - CORE.z0) / F2
  g.use(M.limestone, 0xe2dac9, 1, 0.75)
  g.at(CORE.x0, 0, (CORE.z1 + HALL.z1) / 2, -PI / 2, () => g.stairs(0, 0, 0, W, F1, RISE, r1, { ramp: false }))
  g.at((CORE.x1 + HALL.x1) / 2, F1 * RISE, CORE.z1, 0, () => g.stairs(0, 0, 0, W, F2, RISE, r2, { ramp: false }))
  g.at(CORE.x1, WALK, (HALL.z0 + CORE.z0) / 2, PI / 2, () => g.stairs(0, 0, 0, W, F3, RISE, r1, { ramp: false }))
  // Landings and floors
  g.use(M.paving, 0xddd4c4, 1, 0.7)
  const pad = (x0, x1, y, z0, z1, d = 0.3) => g.box((x0 + x1) / 2, y - d, (z0 + z1) / 2, x1 - x0, d, z1 - z0)
  pad(HALL.x0, CORE.x0, 0.02, HALL.z0, HALL.z1)
  pad(CORE.x1, HALL.x1, F1 * RISE, CORE.z1, HALL.z1)
  pad(CORE.x1, HALL.x1, WALK, HALL.z0, CORE.z0)
  // Ceiling and the well of the hatch
  g.use(M.brick, 0xe6d4c4, 1, 0.4)
  const under = (x0, x1, z0, z1) => g.quad([x0, TOP - 0.5, z0], [x1, TOP - 0.5, z0], [x1, TOP - 0.5, z1], [x0, TOP - 0.5, z1])
  under(HALL.x0, HALL.x1, CORE.z0, HALL.z1)
  under(HALL.x0, HATCH.x0, HALL.z0, CORE.z0)
  under(HATCH.x1, HALL.x1, HALL.z0, CORE.z0)
  g.use(M.marble, 0xe6dfd2)
  const [za, zb] = [HALL.z0, CORE.z0]
  g.quad([HATCH.x1, TOP - 0.5, zb], [HATCH.x1, TOP - 0.5, za], [HATCH.x1, TOP, za], [HATCH.x1, TOP, zb])
  g.quad([HATCH.x0, TOP - 0.5, zb], [HATCH.x1, TOP - 0.5, zb], [HATCH.x1, TOP, zb], [HATCH.x0, TOP, zb].map((v) => v)).quad([HATCH.x1, TOP - 0.5, zb], [HATCH.x0, TOP - 0.5, zb], [HATCH.x0, TOP, zb], [HATCH.x1, TOP, zb])
  g.quad([HATCH.x0, TOP - 0.5, za], [HATCH.x1, TOP - 0.5, za], [HATCH.x1, TOP, za], [HATCH.x0, TOP, za])
  // Low wall round the hatch on the terrace
  g.use(M.marble, 0xe9e3d8).box((HATCH.x0 + HATCH.x1) / 2, TOP, zb + 0.15, HATCH.x1 - HATCH.x0 + 0.3, 0.9, 0.3, { bevel: 0.03 }).box(HATCH.x1 + 0.15, TOP, (za + zb) / 2, 0.3, 0.9, W + 0.6, { bevel: 0.03 }).box((HATCH.x0 + HATCH.x1) / 2, TOP, za - 0.15, HATCH.x1 - HATCH.x0 + 0.3, 0.9, 0.3, { bevel: 0.03 })
}

// ---------------------------------------------------------------- the small gate in the outer wall

const PZ = OUT - 3.3, PT = 1.4, WALL = 2.8, HEAD = 5.2 // axis of the outer wall in this model, half thickness, walk, top of the propylon
function propylon(g, L) {
  const low = lerpQ, z1 = PZ + PT, z0 = PZ - PT, w = 3.5, h = 4.4, seg = [24, 10, 5][L]
  // Front: marble in the middle, limestone bands beside it, below the panels a plain marble dado.
  const holes = [{ x: SIDE, y: DOOR - 0.4, w, h: h + 0.4 }]
  g.at(-SIDE, 0, z1, 0, () => {
    blocks(g, SIDE * 2, low - 0.4, WALL + G.parapet, { L, holes, seed: 60, ch: [0.5, 0.8], bw: [0.9, 1.9], foot: low })
  })
  g.at(-4.4, WALL + G.parapet, z1, 0, () => blocks(g, 8.8, 0, HEAD - WALL - G.parapet, { L, seed: 61, soil: 0 }))
  // Panels in two tiers between small pilasters, framed by mouldings.
  const pw = 2.55, ph = 1.92, ys = [low + 1.0, low + 3.3]
  for (const s of [-1, 1]) {
    const xs = [0, 1, 2].map((k) => (s > 0 ? 4.75 + k * 2.95 : -4.75 - pw - k * 2.95))
    ys.forEach((y, j) => {
      xs.forEach((x, k) => g.at(x, y, z1 + 0.02, 0, () => panel(g, pw, ph, (s > 0 ? 6 : 0) + j * 3 + k, L)))
      if (L > 1) return
      const [a, b] = s > 0 ? [4.45, SIDE] : [-SIDE, -4.45]
      g.use(M.marble, 0xf1ebe0)
      g.at(0, y - 0.26, z1, 0, () => g.sweep(P.prof('string', 0.2, 0.2), [[a, 0], [b, 0]]))
      g.at(0, y + ph + 0.06, z1, 0, () => g.sweep(P.prof('cornice', 0.24, 0.24), [[a, 0], [b, 0]]))
      for (let k = 0; k < 4; k++) {
        const x = s * (4.55 + k * 2.95)
        g.use(M.proconnesian, 0xf4efe6).box(x, y - 0.06, z1 + 0.07, 0.24, ph + 0.12, 0.16, { bevel: L ? 0 : 0.02, skip: 'back' })
        if (!L) g.use(M.marble, 0xf4efe6).box(x, y - 0.06, z1 + 0.09, 0.32, 0.14, 0.22, { bevel: 0.02 }).box(x, y + ph - 0.12, z1 + 0.09, 0.34, 0.18, 0.24, { bevel: 0.02 })
      }
    })
  }
  // Door-case, relieving arch, entablature on the two columns.
  g.use(M.proconnesian, 0xf6f1e8)
  for (const s of [-1, 1]) g.box(s * (w / 2 + 0.3), DOOR - 0.3, z1 - 0.35, 0.6, h + 0.3, 1.0, { bevel: L ? 0 : 0.03 })
  g.box(0, DOOR + h, z1 - 0.35, w + 1.5, 0.62, 1.0, { bevel: L ? 0 : 0.03 })
  const top = DOOR + 4.9
  g.use(M.marble, 0xf3ede2)
  if (L < 2) {
    g.at(0, top, z1 - 0.1, 0, () => g.sweep(P.prof('architrave', 0.5, 0.3), [[-3.35, -0.1], [-3.35, 1.1], [3.35, 1.1], [3.35, -0.1]], { flip: false }))
    g.box(0, top, z1 + 0.5, 6.6, 0.5, 1.1).at(0, top + 0.5, z1 - 0.1, 0, () => g.sweep(P.prof('cornice', 0.42, 0.42), [[-3.4, -0.1], [-3.4, 1.15], [3.4, 1.15], [3.4, -0.1]]))
    g.box(0, top + 0.5, z1 + 0.5, 6.7, 0.42, 1.15)
    g.arch(0, top + 0.95, z1 + 0.03, 1.75, 0.42, 0.14, { seg })
    g.use(M.marble, 0xded6c8, 0.95).shape(Array.from({ length: 13 }, (_, k) => [1.75 * cos((PI * k) / 12), top + 0.95 + 1.75 * sin((PI * k) / 12)]), [], (a, b) => [a, b, z1 + 0.03])
    g.at(0, top + 1.15, z1 + 0.06, 0, () => P.cross(g, 1.25, { mat: M.gilt, tint: 0xffe9b8, t: 0.07 }))
  } else g.box(0, top, z1 + 0.5, 6.8, 0.92, 1.2)
  // Footing of the two columns
  g.use(M.marble, 0xe6dfd2)
  for (const s of [-1, 1]) g.box(s * 2.75, DOOR - 2.4, 25.0, 1.12, 2.4, 1.12, { bevel: L ? 0 : 0.03, skip: 'bottom' })
  // Body, back and passage
  g.use(M.ashlar, 0xf2ecdf)
  const row = bandRows(-3.4, WALL, { top: WALL, first: 0.8 })
  g.at(SIDE, 0, z0, PI, () => face(g, { x0: 0, x1: SIDE * 2, rows: row, holes: [{ x: SIDE, y: DOOR - 1, w: w + 0.9, h: h + 1.4 }], cols: L ? 40 : 2.5, ledge: !L, tone: L < 2 ? weather({ foot: -0.5, top: WALL, seed: 8 }) : null }))
  const a = w / 2 + 0.45, y1 = DOOR + h + 0.4, zi = z1 - 0.85
  g.use(M.marble, 0xe6dfd2, 0.95, 0.65)
  for (const s of [-1, 1]) { const f = [[s * a, DOOR - 0.4, zi], [s * a, DOOR - 0.4, z0], [s * a, y1, z0], [s * a, y1, zi]]; g.quad(...(s < 0 ? f : f.reverse())) }
  g.use(M.planks, 0xa08a6c, 0.8, 0.5).quad([-a, y1, z0], [a, y1, z0], [a, y1, zi], [-a, y1, zi])
  if (L < 2) g.at(0, DOOR, zi - 0.1, PI, () => P.doors(g, w + 0.3, h, { open: 1.5, mat: M.gilt, tint: BRONZE.frame, panels: 4 }))
  // Walk and parapet on the flanks, the raised middle.
  for (const s of [-1, 1]) {
    const x = (s * (4.4 + SIDE)) / 2, len = SIDE - 4.4
    g.use(M.paving, 0xd8cebc).quad([x - len / 2, WALL, z1], [x + len / 2, WALL, z1], [x + len / 2, WALL, z0], [x - len / 2, WALL, z0])
    g.use(M.marble, 0xe6dfd2).box(x, WALL, z1 - 0.31, len, G.parapet, 0.62, { skip: 'bottomfront' })
    for (let k = 0; k < 4; k++) merlon(g, s * (4.4 + (k + 0.5) * (len / 4)), WALL + G.parapet - 0.02, z1 - 0.31, 1.45, 0.95, 0.62, L)
  }
  g.use(M.marble, 0xe9e2d6).box(0, WALL, PZ, 8.8, HEAD - WALL, PT * 2, { bevel: 0, skip: 'bottomfront' })
  for (let k = -1.5; k < 2; k++) for (const z of [z1 - 0.31, z0 + 0.31]) merlon(g, k * 2.2, HEAD - 0.02, z, 1.45, 0.95, 0.62, L)
}
const lerpQ = -2.5 // ground outside the propylon

// ---------------------------------------------------------------- the court between gate and propylon

const RAMP = 7.5
const slopeAt = (z) => (z < RAMP ? 0 : lerp(0, DOOR, (z - RAMP) / (PZ - PT - RAMP)))
function court(m, at, soil) {
  const lane = 3.6, zc = PZ - PT
  m.part('court', {}, (g) => at(g, () => {
    g.use(M.paving, 0xe9e1d2)
    const q = (x0, x1, z0, z1, y0 = 0.02, y1 = y0) => { const n = max(1, Math.round((x1 - x0) / 4)); for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n); g.use(M.paving, 0xe9e1d2, 0.94 + 0.08 * sin(a * 3.1 + z0)).quad([a, y1, z1], [b, y1, z1], [b, y0, z0], [a, y0, z0]) } }
    q(-X0, X0, ZB - 0.1, 0)
    q(-X0, X0, 0, RAMP)
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [lane, X0] : [-X0, -lane]
      q(a, b, RAMP, ZF)
      q(s > 0 ? lane : -SIDE, s > 0 ? SIDE : -lane, ZF, zc)
      // Retaining wall of the ramp with a low kerb
      const f = [[s * lane, slopeAt(zc) - 0.4, zc], [s * lane, -0.4, RAMP], [s * lane, 0.02, RAMP], [s * lane, 0.02, zc]]
      g.use(M.marble, 0xdcd4c6).quad(...(s > 0 ? f.reverse() : f))
      g.use(M.marble, 0xe9e2d6).box(s * (lane + 0.2), 0, (RAMP + zc) / 2, 0.4, 0.62, zc - RAMP, { bevel: 0.03, skip: 'bottom' })
    }
    for (let i = 0; i < 4; i++) { const a = lerp(RAMP, zc, i / 4), b = lerp(RAMP, zc, (i + 1) / 4); q(-lane, lane, a, b, slopeAt(a) + 0.02, slopeAt(b) + 0.02) }
    q(-2.3, 2.3, zc, PZ + PT + 0.2, DOOR + 0.02)
    // City side: paving runs out into the street.
    // It follows the ground there, which rises to the north.
    const y = (x, z) => max(lerp(0.02, -0.14, (ZB - z) / 9), soil(x, z) + 0.03)
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const [a, b, u, v] = [-12.4 + i * 3.1, -9.3 + i * 3.1, ZB - 9 + j * 2.25, ZB - 6.75 + j * 2.25], e = (z) => (z > ZB - 0.01 ? () => 0.02 : (x) => y(x, z)); g.use(M.paving, 0xe9e1d2, 0.94 + 0.08 * sin(i * 3.1 + j)).quad([a, e(v)(a), v], [b, e(v)(b), v], [b, e(u)(b), u], [a, e(u)(a), u]) }
  }))
}

/** What the guard of the gate needs: shelter with racks, benches, well and trough, drain. All of this is conjecture. */
function furnish(m, at) {
  m.part('court-things', { far: 70 }, (g) => at(g, () => {
    const r = random(77)
    // Lean-to against the north pylon: posts, tiled roof, plank floor
    const x0 = -X0 + 0.32, x1 = -X0 + 3.1, za = 4.2, zb = 11.0
    g.use(M.planks, 0xb3a08a, 0.95, 0.8)
    for (let i = 0; i < 14; i++) { const a = lerp(x0, x1, i / 14), b = lerp(x0, x1, (i + 1) / 14); g.use(M.planks, [0xb3a08a, 0xa38f79, 0xc2b19b][i % 3], 0.95, 0.85).quad([a + 0.005, 0.12, zb], [b - 0.005, 0.12, zb], [b - 0.005, 0.12, za], [a + 0.005, 0.12, za]) }
    g.use(M.timber, 0xb39c84)
    beam(g, [x1 + 0.05, 0.02, za], [x1 + 0.05, 0.02, zb], 0.12, 0.11).at(0, 0, 0, 0, () => { for (const z of [za, zb]) beam(g, [x0, 0.02, z], [x1 + 0.1, 0.02, z], 0.12, 0.11) })
    for (let i = 0; i < 4; i++) {
      const z = lerp(za + 0.1, zb - 0.1, i / 3)
      g.use(M.limestone, 0xd8ccb4).box(x1 - 0.1, 0, z, 0.36, 0.3, 0.36, { bevel: 0.03 })
      g.use(M.timber, 0xb39c84).box(x1 - 0.1, 0.3, z, 0.17, 2.2, 0.17, { bevel: 0.02 })
      for (const k of [-1, 1]) if ((k > 0 && i < 3) || (k < 0 && i > 0)) beam(g, [x1 - 0.1, 1.95, z + k * 0.05], [x1 - 0.1, 2.42, z + k * 0.52], 0.09, 0.09)
      beam(g, [x0, 3.12, z], [x1 + 0.42, 2.44, z], 0.1, 0.12)
      g.use(M.limestone, 0xd8ccb4).box(x0 - 0.02, 2.86, z, 0.36, 0.26, 0.26, { bevel: 0.03 })
    }
    beam(g, [x1 - 0.1, 2.36, za - 0.2], [x1 - 0.1, 2.36, zb + 0.2], 0.16, 0.16)
    beam(g, [x0 + 0.02, 3.0, za - 0.2], [x0 + 0.02, 3.0, zb + 0.2], 0.12, 0.14)
    tiled(g.use(M.rooftile, 0xe9d8cb), [x1 + 0.5, 2.55, zb + 0.35], [x1 + 0.5, 2.55, za - 0.35], [x0 - 0.02, 3.3, za - 0.35], [x0 - 0.02, 3.3, zb + 0.35])
    // Bench along the wall, table, two stools
    const board = (x, y, z, w, d, t = 0.05) => g.use(M.planks, r.pick([0xb3a08a, 0xa38f79, 0xc2b19b]), 0.95).box(x, y, z, w, t, d, { bevel: 0.008 })
    board(x0 + 0.3, 0.56, 6.1, 0.42, 3.2); for (const z of [4.8, 6.1, 7.4]) g.use(M.timber, 0xa38f79).box(x0 + 0.3, 0.12, z, 0.34, 0.44, 0.07)
    board(x0 + 1.5, 0.84, 6.0, 0.7, 1.3); for (const a of [-0.27, 0.27]) for (const b of [-0.55, 0.55]) g.use(M.timber, 0xa38f79).box(x0 + 1.5 + a, 0.12, 6.0 + b, 0.06, 0.72, 0.06)
    for (const z of [5.7, 6.5]) { g.use(M.timber, 0xb39c84).cyl(x0 + 2.15, 0.55, z, 0.17, 0.05, { seg: 12 }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + z; beam(g, [x0 + 2.15 + 0.16 * cos(a), 0.12, z + 0.16 * sin(a)], [x0 + 2.15 + 0.08 * cos(a), 0.55, z + 0.08 * sin(a)], 0.035, 0.035) } }
    g.use(M.terracotta, 0xd9a585).lathe([[0, 0.89], [0.07, 0.89], [0.11, 0.98], [0.1, 1.08], [0.045, 1.14], [0.055, 1.18]], { x: x0 + 1.42, z: 5.7, seg: 14 }).lathe([[0, 0.89], [0.035, 0.89], [0.045, 0.97], [0.038, 0.97], [0.03, 0.9]], { x: x0 + 1.62, z: 6.05, seg: 12 }).lathe([[0, 0.89], [0.08, 0.89], [0.13, 0.94], [0.12, 0.94], [0.07, 0.9]], { x: x0 + 1.4, z: 6.3, seg: 14 })
    // Rack with spears and round shields
    for (const z of [8.3, 10.5]) g.use(M.timber, 0xa38f79).box(x0 + 0.14, 0.12, z, 0.1, 1.75, 0.1)
    g.box(x0 + 0.17, 1.55, 9.4, 0.12, 0.09, 2.3).box(x0 + 0.34, 0.16, 9.4, 0.34, 0.09, 2.3)
    for (let i = 0; i < 7; i++) {
      const z = 8.5 + i * 0.3 + r.range(-0.04, 0.04), l = r.range(2.25, 2.5), k = r.range(-0.03, 0.03), a = [x0 + 0.42, 0.24, z], b = [x0 + 0.26 - 0.03, 0.24 + l, z + k]
      g.use(M.timber, 0xc9b299).tube([a, b], 0.015, { seg: 6 })
      g.use(M.iron, 0xb9b4ac).at(b[0], b[1], b[2], PI / 2, () => g.shape([[-0.012, -0.08], [0.012, -0.08], [0.03, 0.04], [0, 0.26], [-0.03, 0.04]], [], (u, v) => [u, v, 0.006]).shape([[-0.012, -0.08], [0.012, -0.08], [0.03, 0.04], [0, 0.26], [-0.03, 0.04]], [], (u, v) => [u, v, -0.006], true))
    }
    for (const [z, t] of [[8.75, 0x7f2f25], [9.65, 0x2f4a63]]) g.at(x0 + 0.62, 0.52, z, PI / 2, () => {
      g.use(M.cloth, t).lathe([[0.42, 0], [0.36, 0.045], [0.2, 0.085], [0.075, 0.1]], { seg: 26, crease: 1 })
      g.use(M.iron, 0xb0a79a).lathe([[0.08, 0.095], [0.075, 0.14], [0.04, 0.175], [0, 0.185]], { seg: 14, crease: 1 }).lathe([[0.4, -0.004], [0.43, -0.004], [0.43, 0.02], [0.4, 0.022]], { seg: 26 })
    }, { pitch: PI / 2 - 0.24 })
    // Brazier on three feet, with ash and coals
    g.at(x1 + 1.0, 0.02, 7.6, 0, () => { g.use(M.iron, 0x6d625a).lathe([[0.1, 0.34], [0.24, 0.4], [0.3, 0.56], [0.32, 0.56], [0.26, 0.38], [0.1, 0.32]], { seg: 16 }); for (let k = 0; k < 3; k++) g.tube([[0.2 * cos(k * 2.1), 0.4, 0.2 * sin(k * 2.1)], [0.27 * cos(k * 2.1), 0.2, 0.27 * sin(k * 2.1)], [0.32 * cos(k * 2.1), 0, 0.32 * sin(k * 2.1)]], 0.014, { seg: 5 }); g.use(M.plaster, 0x5a5550).lathe([[0.27, 0.49], [0, 0.52]], { seg: 14 }); for (let k = 0; k < 14; k++) g.use(M.plaster, 0x2a2624).ball(0.2 * sqrt(r()) * cos(k * 2.4), 0.52, 0.2 * sqrt(r()) * sin(k * 2.4), 0.035 + r() * 0.02, { seg: 6 }) })
    // Marble benches on both sides
    const seat = (x, z, l, yaw) => g.at(x, 0.02, z, yaw, () => { g.use(M.proconnesian, 0xe9e2d6).box(0, 0.36, 0, l, 0.13, 0.46, { bevel: 0.02 }); g.use(M.marble, 0xdcd4c6); for (const k of [-1, 1]) g.box(k * (l / 2 - 0.35), 0, 0, 0.26, 0.36, 0.38, { bevel: 0.015 }) })
    for (const z of [2.6, 5.2, 7.8]) seat(X0 - 0.62, z, 2.3, PI / 2)
    seat(-SIDE + 0.5, 17.4, 2.3, PI / 2)
    // Well and trough in the south corner
    wellhead(g, 0, 11.2, 0.02, 18.6)
    g.use(M.marble, 0xded5c6).box(12.75, 0, 16.4, 0.72, 0.2, 2.4, { bevel: 0.03 })
    for (const s of [-1, 1]) g.box(12.75 + s * 0.31, 0.2, 16.4, 0.1, 0.42, 2.4, { bevel: 0.02 }).box(12.75, 0.2, 16.4 + s * 1.15, 0.52, 0.42, 0.1, { bevel: 0.02 })
    g.use(M.wetstone, 0x5a6a68).quad([12.49, 0.53, 17.5], [13.01, 0.53, 17.5], [13.01, 0.53, 15.3], [12.49, 0.53, 15.3])
    // Drain: pierced slab in a sunk frame, at the low side by the ramp
    for (const s of [-1, 1]) g.at(s * 5.2, 0.026, 12.6, 0, () => { g.use(M.marble, 0xcfc6b6).box(0, -0.03, 0, 0.92, 0.045, 0.92, { bevel: 0.008 }); g.use(M.plaster, 0x1c1916, 0.6, 0.3); for (let k = 0; k < 6; k++) g.cyl(0.24 * cos(k * PI / 3), 0.0165, 0.24 * sin(k * PI / 3), 0.055, 0.002, { seg: 10 }); g.cyl(0, 0.0165, 0, 0.055, 0.002, { seg: 10 }) })
  }))
  m.collide((g) => at(g, () => { for (const [x, z, w, d, h] of [[-X0 + 0.7, 6.1, 0.7, 3.3, 0.6], [-X0 + 0.6, 9.4, 0.7, 2.5, 2], [-X0 + 1.82, 6.0, 0.8, 1.4, 0.9], [-X0 + 4.1, 7.6, 0.6, 0.6, 0.6], [X0 - 0.62, 5.2, 0.5, 7.6, 0.5], [-SIDE + 0.5, 17.4, 0.5, 2.4, 0.5], [11.2, 18.6, 1.4, 1.3, 1], [12.75, 16.4, 0.75, 2.4, 0.65]]) g.box(x, 0, z, w, h, d); for (let i = 0; i < 4; i++) g.box(-X0 + 3.0, 0, lerp(4.3, 10.9, i / 3), 0.34, 2.4, 0.34) }))
}

/** Paving from the bridge to the Via Egnatia, lying on the ground. */
function approach(m, site, z0, K) {
  const c = cos(site.yaw), n = sin(site.yaw), H = ground(), via = geo().streets.find((r) => /egnatia/i.test(r.name ?? r.id ?? ''))
  const list = (via?.points ?? via?.line ?? []).map(([x, z]) => [(x - site.x) * c - (z - site.z) * n, (x - site.x) * n + (z - site.z) * c]).filter(([, z]) => z > z0 + 26 && z < z0 + 75)
  if (!list.length) return
  const [ex, ez] = list[0], N = 14, path = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [ex * smooth(0, 1, t), lerp(z0 - 0.4, ez, t)] })
  const y = (x, z) => H(site.x + x * c + z * n, site.z - x * n + z * c) - site.y
  const top = path.map(([x, z], i) => { const w = lerp(3.3, 4.4, i / N); return [-1, -0.5, 0, 0.5, 1].map((k) => [x + k * w, max(y(x + k * w, z) + 0.07, i < 3 ? lerp(K - 0.1, -99, i > 1) : -99) - 0.05 * abs(k), z]) })
  m.part('approach', {}, (g) => { for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) g.use(M.paving, 0xd9cfbd, 0.9 + 0.1 * sin(i * 2 + j)).quad(top[i + 1][j], top[i + 1][j + 1], top[i][j + 1], top[i][j]) })
  m.collide((g) => { for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) g.quad(top[i + 1][j], top[i + 1][j + 1], top[i][j + 1], top[i][j]) })
}

// ---------------------------------------------------------------- colliders

function collide(m, at) {
  m.collide((g) => at(g, () => {
    const b = (x0, x1, y0, y1, z0, z1) => g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0), floor = (x0, x1, z0, z1, y0, y1 = y0) => g.quad([x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0])
    // Arches: piers, spandrels as boxes above the springing, the shut doors.
    for (const [x0, x1] of [[-X0, -12], [-6.8, -4.2], [4.2, 6.8], [12, X0]]) b(x0, x1, -1, CROWN, ZB, ZG)
    for (const a of ARCH) for (let i = 0; i < 6; i++) { const y = a.y + (a.r * i) / 6, k = sqrt(a.r * a.r - (y - a.y) ** 2), y2 = i === 5 ? CROWN : a.y + (a.r * (i + 1)) / 6, k2 = sqrt(max(0, a.r * a.r - (y2 - a.y) ** 2)); if (i === 5) b(a.x - k, a.x + k, a.y + a.r * 0.9, CROWN, ZB, ZG); else for (const s of [-1, 1]) b(a.x + min(s * k, s * k2 * 0.98), a.x + max(s * a.r, s * k2), y, y2, ZB, ZG) }
    b(-4.2, 4.2, 0, 12, -3.1, -2.7)
    for (const x of [-9.4, 9.4]) for (const s of [-1, 1]) b(x + s * 2.35 - 0.15, x + s * 2.35 + 0.15, 0, 5.6, -5.3, -2.8)
    for (const s of [-1, 1]) g.box(s * 8, CROWN, -3, 0.1, 0.1, 0.1)
    b(-X0, X0, CROWN, CROWN + 0.02, ZB, ZG)
    // North pylon solid; south pylon hollow.
    b(-X1, -X0, -3.5, TOP, ZB, ZF)
    b(X0, X1, -3.5, TOP, HALL.z1, ZF)
    b(X0, X1, -3.5, TOP, ZB, HALL.z0)
    const d = COURT_DOOR, e = WALK_DOOR
    b(X0, HALL.x0, -3.5, TOP, HALL.z0, d.z - d.w / 2)
    b(X0, HALL.x0, -3.5, TOP, d.z + d.w / 2, HALL.z1)
    b(X0, HALL.x0, d.h, TOP, d.z - d.w / 2, d.z + d.w / 2)
    b(HALL.x1, X1, -3.5, TOP, e.z + e.w / 2, HALL.z1)
    b(HALL.x1, X1, -3.5, TOP, HALL.z0, e.z - e.w / 2)
    b(HALL.x1, X1, -3.5, WALK, e.z - e.w / 2, e.z + e.w / 2)
    b(HALL.x1, X1, WALK + e.h, TOP, e.z - e.w / 2, e.z + e.w / 2)
    b(CORE.x0, CORE.x1, -1, TOP, CORE.z0, CORE.z1)
    // Stairs and landings
    const l1 = F1 * RISE
    floor(X0 - 0.4, CORE.x0, HALL.z0, HALL.z1, 0.02)
    g.quad([CORE.x0, 0.02, HALL.z1], [CORE.x1, l1, HALL.z1], [CORE.x1, l1, CORE.z1], [CORE.x0, 0.02, CORE.z1])
    floor(CORE.x1, HALL.x1, CORE.z1, HALL.z1, l1)
    floor(CORE.x1, HALL.x1, CORE.z0, CORE.z1, WALK, l1)
    floor(CORE.x1, X1 + 1.2, HALL.z0, CORE.z0, WALK)
    g.quad([HATCH.x0, TOP, CORE.z0], [CORE.x1, WALK, CORE.z0], [CORE.x1, WALK, HALL.z0], [HATCH.x0, TOP, HALL.z0])
    floor(HALL.x0, HATCH.x0, HALL.z0, CORE.z0, TOP)
    floor(HATCH.x1, HALL.x1, HALL.z0, CORE.z0, TOP)
    floor(HALL.x0, HALL.x1, CORE.z1, HALL.z1, TOP)
    for (const [p, q] of [[HALL.x0, CORE.x0], [CORE.x1, HALL.x1]]) floor(p, q, CORE.z0, CORE.z1, TOP)
    b(HATCH.x0, HATCH.x1 + 0.3, TOP, TOP + 1.2, CORE.z0, CORE.z0 + 0.3)
    b(HATCH.x1, HATCH.x1 + 0.3, TOP, TOP + 1.2, HALL.z0, CORE.z0)
    // Parapets of the pylon terraces
    for (const s of [-1, 1]) {
      const [xa, xb] = s > 0 ? [X0, X1] : [-X1, -X0]
      b(xa, xb, TOP, TOP + 2, ZF - 0.7, ZF); b(xa, xb, TOP, TOP + 2, ZB, ZB + 0.7); b(xa, xa + 0.7, TOP, TOP + 2, ZB, ZF); b(xb - 0.7, xb, TOP, TOP + 2, ZB, ZF)
    }
    // Court, ramp, propylon
    const lane = 3.6, zc = PZ - PT
    floor(-X0, X0, ZB - 0.2, RAMP, 0.02)
    floor(-12.4, 12.4, ZB - 9, ZB - 0.2, -0.14, 0.02)
    for (const s of [-1, 1]) {
      const [a, c2] = s > 0 ? [lane, X0] : [-X0, -lane]
      floor(a, c2, RAMP, zc, 0.02)
      b(min(s * lane, s * (lane + 0.4)), max(s * lane, s * (lane + 0.4)), DOOR - 0.5, 0.9, RAMP, zc)
      b(min(s * 1.75, s * SIDE), max(s * 1.75, s * SIDE), -4, WALL, PZ + PT - 0.85, PZ + PT)
      b(min(s * 2.2, s * SIDE), max(s * 2.2, s * SIDE), -4, WALL, zc, PZ + PT - 0.85)
      b(min(s * 1.6, s * 2.2), max(s * 1.6, s * 2.2), DOOR, DOOR + 4.4, zc - 0.4, PZ + PT - 0.85)
      b(min(s * 4.4, s * SIDE), max(s * 4.4, s * SIDE), WALL, WALL + 2, PZ + PT - 0.62, PZ + PT)
      g.box(s * 2.75, DOOR, 25.0, 0.8, 5, 0.8)
    }
    b(-4.4, 4.4, DOOR + 4.4, HEAD, zc, PZ + PT)
    floor(-lane, lane, RAMP, zc, 0.02, DOOR + 0.02)
    floor(-2.4, 2.4, zc, PZ + PT + 0.3, DOOR + 0.02)
  }))
}
function notes(m, Y, zc, K) {
  m.stop('golden-gate', { title: 'Golden Gate', x: 2.2, y: Y + K + 0.05, z: zc + 13, yaw: -0.03, pitch: 0.12, note: 'The state entrance of the emperors. Theodosius built it as a triumphal arch of polished marble; victorious emperors entered through the central arch, everyone else through the sides.' })
  m.stop('golden-gate-court', { title: 'Court of the Golden Gate', x: 7.5, y: Y + 0.05, z: 12.5, yaw: -0.32, pitch: 0.3, note: 'The four bronze elephants drew the chariot of an emperor. The statue itself fell in the earthquake of 740. The inscription in gilded letters is known from its dowel holes.' })
  m.stop('golden-gate-propylon', { title: 'Reliefs of the Golden Gate', x: -2.2, y: Y - 2.45, z: 30.4, yaw: -0.85, pitch: 0.16, note: 'Twelve ancient marble panels with the labours of Hercules, Prometheus, and Selene with Endymion were set into the outer wall. English envoys tried in vain to buy them in 1625.' })
  m.stop('golden-gate-top', { title: 'On the south pylon', x: 24.5, y: Y + TOP + 0.02, z: 4, yaw: 2.4, pitch: -0.08, note: 'From here the Mese runs through the city to Hagia Sophia, 5 km away. To the south the land wall ends at the Marmara.' })
  m.zone('Golden Gate', [[-34, -12], [34, -12], [34, 26], [-34, 26]])
}
export { abs }
