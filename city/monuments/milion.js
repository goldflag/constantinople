// The Milion, the four-way arch from which the roads of the empire were measured, c. AD 1000.
//
// Frame: −Z is east (Augustaion), +Z the beginning of the Mese. y = 0 is the paving.
//
// Sources: N. Fıratlı & T. Ergil, "The Milion sounding", IAMY 15–16 (1969); C. Mango, The Brazen House (1959) 47–48;
// Müller-Wiener, Bildlexikon (1977) 216; Parastaseis 34 and Patria II.29 (Constantine and Helena with the cross between them,
// quadriga of the Sun, Sophia and others); Cedrenus I.564. One pier of the building stands today.
// Known: piers carrying four arches and a dome, statues on top, the measuring stone. Conjecture: size, orders, windows of the drum.
import { M } from '../kit/materials.js'
import { PI, TAU, abs, atan2, cos, lerp, max, random, sin, sqrt } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { drawSculpture } from './imperial/sculpture.js'
import { OLD, WHITE, lods, pedestal, rect, text, vary } from './imperial/stone.js'
import { faced } from './walls/marble.js'

const A = 3.9, B = 6.6, SPRING = 5.3, ENT = 10.0, ATTIC = 11.3, DRUM = SPRING + A, DTOP = 13.4, PIER = (A + B) / 2
const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]]

function piers(g, level) {
  const r = random(3), fine = level === 0, w = B - A
  g.around(4, (_, k) => {
    // each side: wall with the arch, marble below, courses of stone and brick above
    const o = { x: B, y: 0, w: A * 2, h: SPRING, arch: 1 }
    g.at(-B, 0, B, 0, () => {
      faced(g.use(M.marble, 0xe8decb), B * 2, 0, ENT, 0.6, [o], { L: level, seed: 31 + k, soil: 0.7, seg: fine ? 30 : 10, caps: false, mats: { reveal: [M.proconnesian, 0xe0d6c4], back: [M.bands, WHITE] } })
      if (!fine) return
      g.use(M.marble, WHITE).arch(B, SPRING, 0.03, A, 0.5, 0.2, { seg: 34 }).arch(B, SPRING, 0.06, A + 0.42, 0.14, 0.24, { seg: 34 })
      g.box(B, SPRING + A - 0.06, 0.16, 0.62, 0.86, 0.52, { bevel: 0.05 })
      // joints of the facing: slabs of different marble on the piers
      for (const s of [-1, 1]) {
        const x = B + s * (A + w / 2)
        for (const [y, h] of [[0.72, 1.8], [2.54, 1.3], [3.86, 1.2]]) if (!(k === 1 && y > 3.8 && s > 0)) g.use(y < 1 ? M.proconnesian : M.marble, vary(r, 0xe4dac8, 0.07, 0.04)).box(x, y, 0.02, w - 0.05, h, 0.05, { bevel: 0.008, skip: 'back' })
        else g.use(M.brick, 0xdccab8).quad([x - w / 2 + 0.05, y, 0.006], [x + w / 2 - 0.05, y, 0.006], [x + w / 2 - 0.05, y + h, 0.006], [x - w / 2 + 0.05, y + h, 0.006])
        g.use(M.verde, 0xe8ece4).at(x + s * 0.0, 8.35, 0.04, 0, () => g.lathe([[0.52, 0], [0, 0.012]], { seg: 28 }).use(M.marble, WHITE).lathe([[0.7, 0], [0.7, 0.05], [0.62, 0.08], [0.54, 0.05], [0.52, 0]], { seg: 28 }), { pitch: PI / 2 })
      }
    })
    // barrel under the arch: soffit of coffers and gold
    const n = fine ? 34 : 12
    g.use(M.proconnesian, 0xe2d8c6).surf(n, 2, (u, v) => [A * cos(PI * u), SPRING + A * sin(PI * u), lerp(A, B - 0.55, v)], { flip: true })
    if (fine) {
      g.use(M.goldmosaic)
      for (let i = 0; i < 9; i++) g.surf(3, 1, (u, v) => { const a = PI * lerp(i + 0.14, i + 0.86, u) / 9; return [(A - 0.012) * cos(a), SPRING + (A - 0.012) * sin(a), lerp(A + 0.35, B - 0.45, v)] }, { flip: true })
    }
    // impost mouldings along the inner faces of the piers
    for (const s of [-1, 1]) {
      const path = s > 0 ? [[A, B], [A, A], [B, A]] : [[-B, A], [-A, A], [-A, B]]
      g.use(M.marble, WHITE)
      if (fine) g.sweep(P.prof('cornice', 0.36, 0.3), path, { y: SPRING - 0.36, flip: s < 0, caps: false }).sweep(P.prof('base', 0.5, 0.18), path, { y: 0, flip: s < 0, caps: false })
      else g.box(s * PIER, SPRING - 0.3, PIER, w + 0.3, 0.3, w + 0.3)
    }
  })
  // solid piers (inner corner faces)
  for (const [i, j] of corners) {
    g.use(M.marble, 0xe2d8c5).box(i * (PIER - 0.004), 0, j * (PIER - 0.004), w - 0.008, SPRING + 0.1, w - 0.008, { skip: 'bottom top' })
  }
  // columns stand on projecting feet; entablature breaks forward over them
  const out = rect(B * 2, B * 2)
  g.use(M.marble, WHITE)
  if (fine) g.sweep([...P.prof('architrave', 0.55, 0.18).slice(0, -1), [0.02, 0.56]], out, { y: ENT - 0.55, closed: true }).around(4, () => { for (const s of [-1, 1]) g.sweep(P.prof('base', 0.62, 0.22), s > 0 ? [[A, B], [B, B]] : [[-B, B], [-A, B]], { y: 0 }) })
  else g.box(0, ENT - 0.5, 0, B * 2 + 0.3, 0.5, B * 2 + 0.3, { skip: 'bottom' })
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => { for (const s of [-1, 1]) {
    const x = s * PIER
    g.use(M.marble, WHITE).box(x, 7.0, B + 0.42, 1.0, ENT - 7.0, 0.86, { bevel: fine ? 0.02 : 0, skip: 'back' })
    g.use(M.marble, OLD).box(x, 0, B + 0.44, 1.22, 0.18, 1.0, { bevel: fine ? 0.02 : 0, skip: 'back bottom' }).box(x, 0.18, B + 0.42, 1.06, 0.72, 0.84, { bevel: fine ? 0.015 : 0, skip: 'back bottom' }).box(x, 0.9, B + 0.44, 1.2, 0.14, 0.98, { bevel: fine ? 0.04 : 0, skip: 'back' })
    if (fine) g.use(M.marble, WHITE).sweep(P.prof('cornice', 0.4, 0.26), [[x - 0.5, B], [x - 0.5, B + 0.85], [x + 0.5, B + 0.85], [x + 0.5, B]], { y: 8.4 - 0.4, caps: false }).use(M.carved, 0xeee4d3).quad([x - 0.42, 8.55, B + 0.856], [x + 0.42, 8.55, B + 0.856], [x + 0.42, 9.35, B + 0.856], [x - 0.42, 9.35, B + 0.856])
  } })
  // main cornice and attic
  lid(g, B + 0.1, ENT, ENT + 0.5)
  if (fine) {
    g.sweep(P.prof('cornice', 0.5, 0.6), rect(B * 2 + 0.2, B * 2 + 0.2), { y: ENT, closed: true })
    g.around(4, () => { for (let i = 0; i < 30; i++) g.use(M.marble, OLD).box(-B + (i + 0.5) * (B * 2 / 30), ENT + 0.1, B + 0.34, 0.2, 0.13, 0.26, { skip: 'top back' }) })
  } else lid(g, B + 0.55, ENT + 0.3, ENT + 0.5)
  g.use(M.bands, 0xfaf0e2)
  g.around(4, () => g.quad([-B + 0.35, ENT + 0.5, B - 0.35], [B - 0.35, ENT + 0.5, B - 0.35], [B - 0.35, ATTIC, B - 0.35], [-B + 0.35, ATTIC, B - 0.35]))
  g.use(M.marble, 0xe2d8c6), lid(g, B - 0.15, ATTIC - 0.02, ATTIC + 0.2)
}
/** Square slab with a round opening for the dome. */
const lid = (g, h, y0, y1) => g.prism([[-h, h], [h, h], [h, -h], [-h, -h]], y0, y1, { holes: [Array.from({ length: 24 }, (_, i) => [(A + 0.45) * cos((i * TAU) / 24), (A + 0.45) * sin((i * TAU) / 24)])], bottom: true })
function dome(g, level) {
  const fine = level === 0, n = fine ? 48 : 20, r = random(8)
  // inside: pendentives, ring, drum with eight windows, cap
  const R = A * Math.SQRT2
  g.use(M.goldmosaic)
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.surf(fine ? 14 : 6, fine ? 12 : 5, (u, v) => {
    const h = A * v, q = sqrt(max(0, R * R - h * h)), e = Math.acos(Math.min(1, A / q)), t = lerp(e, PI / 2 - e, u)
    return [q * sin(t), SPRING + h, q * cos(t)]
  }, { flip: true }))
  g.use(M.mosaic, 0x9fb0bd)
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, PI / 4 + (k * PI) / 2, () => g.at(0, SPRING + 2.35, 4.86, 0, () => g.lathe([[0.62, 0], [0.55, 0.03], [0, 0.03]], { seg: 24 }), { pitch: -PI / 2 - 0.55 + PI }))
  const lights = Array.from({ length: 8 }, (_, i) => ({ x: ((i + 0.5) * TAU * A) / 8, y: DRUM + 2.45, w: 1.05, h: 0.75, arch: 1 }))
  const outer = A + 0.7, k = outer / A
  g.use(M.marble, WHITE).lathe([[A + 0.02, 0], [A - 0.1, 0.04], [A - 0.26, 0.2], [A - 0.3, 0.3], [A, 0.34]], { y: DRUM - 0.05, seg: n, flip: false })
  if (!fine) {
    g.use(M.brick, 0xfaeee2).lathe([[outer, DRUM], [outer, DTOP]], { seg: n }).use(M.fresco, 0xe0cfae).lathe([[A, DRUM], [A, DTOP]], { seg: n, flip: true })
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * TAU) / 8; g.at(0, 0, 0, a, () => g.use(M.window).quad([-0.55, DRUM + 2.45, outer + 0.03], [0.55, DRUM + 2.45, outer + 0.03], [0.4, DRUM + 3.6, outer + 0.03], [-0.4, DRUM + 3.6, outer + 0.03]).quad([0.52, DRUM + 2.45, A - 0.08], [-0.52, DRUM + 2.45, A - 0.08], [-0.38, DRUM + 3.6, A - 0.08], [0.38, DRUM + 3.6, A - 0.08])) }
  } else g.use(M.fresco, 0xe6d6ba).curvedWall(outer, 0, TAU, DRUM, DTOP - DRUM, 0.7, lights.map((o) => ({ ...o, x: o.x * k, w: o.w * k })), { seg: fine ? 14 : 6, caps: false, mats: { front: [M.brick, 0xfaeee2], back: [M.fresco, 0xe0cfae], reveal: [M.marble, WHITE] } })
  for (let i = 0; i < 8; i++) if (fine) { const a = ((i + 0.5) * TAU) / 8; g.at(sin(a) * (outer - 0.32), 0, cos(a) * (outer - 0.32), a, () => P.glazing(g, { x: 0, y: DRUM + 2.45, w: 1.1, h: 0.75, arch: 1 }, 0)); if (fine) g.at(sin(a) * outer, 0, cos(a) * outer, a, () => g.use(M.brick, vary(r, 0xf4dac8)).arch(0, DRUM + 3.2, 0.02, 0.62, 0.3, 0.1, { seg: 14 })) }
  if (fine) for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; g.at(sin(a) * outer, 0, cos(a) * outer, a, () => g.use(M.marble, OLD).box(0, ATTIC, 0.06, 0.4, DTOP - ATTIC, 0.24, { bevel: 0.02, skip: 'back' })) }
  g.use(M.goldmosaic).lathe(Array.from({ length: 15 }, (_, i) => { const a = (PI / 2) * (i / 14); return [A * cos(a), A * 0.92 * sin(a)] }), { y: DTOP - 0.02, seg: n, flip: true, crease: 2 })
  if (fine) g.use(M.mosaic, 0x31538a).lathe([[A - 0.02, 0], [A - 0.03, 0.34]], { y: DTOP, seg: n, flip: true }).at(0, DTOP + A * 0.92 - 0.12, 0, 0, () => P.cross(g, 1.3, { mat: M.mosaic, tint: 0x8c1f2c, t: 0.04 }), { pitch: PI / 2 })
  // outside
  g.use(M.marble, WHITE).lathe(P.prof('cornice', 0.42, 0.36).map(([a, y]) => [outer + a, y]), { y: DTOP - 0.3, seg: n })
  g.use(M.lead).lathe(Array.from({ length: 13 }, (_, i) => { const a = (PI / 2) * (i / 12); return [(outer + 0.3) * cos(a) + 0.001, (A + 0.55) * sin(a)] }), { y: DTOP + 0.12, seg: n, crease: 2 })
  if (fine) for (let i = 0; i < 24; i++) g.at(0, DTOP + 0.12, 0, (i * TAU) / 24, () => g.use(M.lead, 0xe4e4e4).tube(Array.from({ length: 9 }, (_, j) => { const a = (PI / 2) * (j / 8.4); return [0, (A + 0.56) * sin(a), (outer + 0.31) * cos(a)] }), 0.035, { seg: 5, caps: false }))
  g.at(0, DTOP + A + 0.6, 0, 0, () => { g.use(M.gilt, WHITE).ball(0, 0.16, 0, 0.2, { seg: fine ? 16 : 8 }); g.at(0, 0.3, 0, 0, () => P.cross(g, 1.1)) })
}
const min2 = Math.min
function figures(g, level) {
  // over the east arch: Constantine and Helena with the cross; over the west arch: the quadriga of the Sun; emperors at the corners
  const top = ATTIC + 0.2, put = (name, x, z, yaw, s, mat, tint, h = 0.5) => g.at(x, top, z, yaw, () => { pedestal(g, 0.62 * s, 0.62 * s, h, { level: min2(level, 1) }); g.use(mat, tint); g.at(0, h - 0.01, 0, 0, () => drawSculpture(g, name, level), { scale: s }) })

  put('emperor', -1.35, -B + 1.0, PI, 1.3, M.bronze, 0xdcc394), put('helena', 1.35, -B + 1.0, PI, 1.3, M.bronze, 0xdcc394)
  g.at(0, top, -B + 1.0, 0, () => { pedestal(g, 0.7, 0.7, 0.5, { level: min2(level, 1) }); g.at(0, 0.5, 0, 0, () => P.cross(g, 2.7)) })
  g.at(0, top, B - 1.55, 0, () => { for (let i = 0; i < 4; i++) { g.use(M.gilt, vary(random(i + 1), 0xe8c894)); g.at((i - 1.5) * 0.95, 0, 0, (1.5 - i) * 0.1, () => drawSculpture(g, i % 2 ? 'horse-a' : 'horse-b', level), { scale: 0.72 }) } })
  corners.forEach(([i, j], k) => put(['senator', 'orator', 'matron', 'emperor'][k], i * (B - 1.0), j * (B - 1.0), atan2(i, j), 1.2, k % 2 ? M.marble : M.bronze, k % 2 ? 0xe6dcc8 : 0xd2bb8e))
}
function stone(g, level) {
  // the gilded milestone on three steps in the middle of the crossing
  const fine = level === 0, s = fine ? 36 : 12
  g.at(0, 0, 0, 0, () => {
    g.use(M.proconnesian, OLD)
    for (let i = 0; i < 3; i++) g.lathe([[1.35 - i * 0.28, i * 0.17], [1.35 - i * 0.28, i * 0.17 + 0.155], [1.335 - i * 0.28, i * 0.17 + 0.17], [1.0 - i * 0.28, i * 0.17 + 0.17]], { seg: s })
    g.use(M.marble, WHITE).lathe([[0.62, 0.51], [0.62, 0.66], [0.68, 0.72], [0.62, 0.8], [0.52, 0.86], [0.5, 0.92]], { seg: s })
    g.use(M.gilt, 0xecd6a8).lathe([[0.46, 0.92], [0.45, 1.6], [0.43, 2.9], [0.48, 2.96], [0.5, 3.04], [0.44, 3.1]], { seg: s })
    g.use(M.marble, WHITE).lathe([[0.44, 3.1], [0.56, 3.2], [0.6, 3.32], [0.5, 3.4], [0, 3.42]], { seg: s })
    g.use(M.gilt, 0xf4dcaa).ball(0, 3.62, 0, 0.24, { seg: s })
  })
  if (!fine) return
  const roads = [['ΑΔΡΙΑΝΟΥΠΟΛΙΣ', 'ΘΕΣΣΑΛΟΝΙΚΗ', 'ΔΥΡΡΑΧΙΟΝ', 'ΡΩΜΗ'], ['ΝΙΚΟΜΗΔΕΙΑ', 'ΝΙΚΑΙΑ', 'ΑΓΚΥΡΑ', 'ΑΝΤΙΟΧΕΙΑ']]
  for (const k of [0, 1]) g.warp(([x, y, z]) => [(0.462 + z) * sin(x / 0.46 + k * PI), y, (0.462 + z) * cos(x / 0.46 + k * PI)], 0.1, (w) => w.at(0, 1.35, 0, 0, () => text(w, roads[k], 0.95, 1.1, { mat: M.iron, tint: 0x4a3c2c, most: 0.12 })))
}
function floorOf(g, level) {
  const r = random(12), e = B + 1.75
  if (level) { g.use(M.marblefloor, 0xcfc5b3).box(0, -0.4, 0, e * 2, 0.4, e * 2, { skip: 'bottom' }); return }
  g.use(M.dirt, 0x76695a).quad([-e + 0.1, -0.02, e - 0.1], [e - 0.1, -0.02, e - 0.1], [e - 0.1, -0.02, -e + 0.1], [-e + 0.1, -0.02, -e + 0.1])
  const n = 11, w = (e * 2) / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = -e + (i + 0.5) * w, z = -e + (j + 0.5) * w, ring = abs(x) < A && abs(z) < A
    // Lost slab: its bed of light mortar
    if (r() < 0.02) { g.use(M.gravel, 0xf0e6d4).box(x, -0.3, z, w, 0.286, w, { skip: 'bottom' }); continue }
    g.use(ring && (i + j) % 2 ? M.proconnesian : r() < 0.85 ? M.marble : M.limestone, vary(r, 0xcfc5b3, 0.08)).box(x, -0.3, z, w - 0.012, 0.3 - r() * 0.012, w - 0.012, { bevel: 0.012, skip: 'bottom' })
  }
}
export default function build(m) {
  lods(m, 'piers', [[60, (g) => piers(g, 0)], [320, (g) => piers(g, 1)], [1e9, far]])
  lods(m, 'dome', [[70, (g) => dome(g, 0)], [600, (g) => dome(g, 1)], [1e9, (g) => { g.use(M.brick, 0xfaeee2).lathe([[4.6, ATTIC], [4.6, DTOP]], { seg: 8 }).use(M.lead).lathe([[4.9, DTOP], [3.6, DTOP + 3], [0, DTOP + 4.4]], { seg: 8 }) }]])
  lods(m, 'figures', [[34, (g) => figures(g, 0)], [95, (g) => figures(g, 1)], [600, (g) => figures(g, 2)]])
  lods(m, 'milestone', [[30, (g) => stone(g, 0)], [250, (g) => stone(g, 1)]])
  lods(m, 'floor', [[60, (g) => floorOf(g, 0)], [1e9, (g) => floorOf(g, 1)]], { shadow: false })
  P.column(m, 'milion-column', { h: 7.0 - 1.04, r: 0.3, shaft: M.porphyry, kind: 'composite', stone: M.marble })
  P.column(m, 'milion-green', { h: 7.0 - 1.04, r: 0.3, shaft: M.verde, kind: 'composite', stone: M.marble })
  for (const n of ['milion-column', 'milion-green']) m.protos.get(n).lods[2].far = 420
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const a = (k * PI) / 2, x = s * PIER, z = B + 0.42; m.instance(k % 2 ? 'milion-green' : 'milion-column', x * cos(a) + z * sin(a), 1.04, -x * sin(a) + z * cos(a), a) }
  P.polykandelon(m, 'milion-lamp', { r: 0.75, n: 12, drop: 11.4 })
  P.placeLamp(m, 'milion-lamp', 0, 5.7, 0, { n: 10 })
  m.collide((g) => {
    const e = B + 1.75
    g.quad([-e, 0, e], [e, 0, e], [e, 0, -e], [-e, 0, -e])
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.quad([-e, -0.4, e + 0.35], [e, -0.4, e + 0.35], [e, 0, e], [-e, 0, e]))
    for (const [i, j] of corners) g.box(i * PIER, 0, j * PIER, B - A, 6, B - A)
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => { for (const s of [-1, 1]) g.box(s * PIER, 0, B + 0.44, 1.2, 1.04, 1) })
    g.cyl(0, 0, 0, 1.3, 0.17, { seg: 14 }).cyl(0, 0, 0, 1.05, 0.34, { seg: 14 }).cyl(0, 0, 0, 0.65, 3, { seg: 12 })
  })
  m.volume([-7.6, -0.6, -7.6], [7.6, 18, 7.6], 0.7)
  m.zone('Milion', [[-8.5, -8.5], [8.5, -8.5], [8.5, 8.5], [-8.5, 8.5]])
  m.stop('milion', { title: 'The Milion', x: 6, y: -0.1, z: 17, yaw: -0.33, pitch: 0.24, note: 'Distances on the roads of the empire were counted from the stone under this dome. One pier of the arch still stands. Its size and decoration are conjecture.' })
  m.stop('milestone', { title: 'Under the dome', x: 2.4, y: 0, z: 2.6, yaw: -0.75, pitch: 0.35, note: 'Written sources describe statues on the roof, among them Constantine and Helena holding a cross between them.' })
}
function far(g) {
  g.use(M.marble, 0xe2d8c6)
  for (const [i, j] of corners) g.box(i * PIER, 0, j * PIER, B - A, SPRING + 2.4, B - A, { skip: 'top bottom' })
  g.box(0, SPRING + 2.4, 0, B * 2, ATTIC - SPRING - 2.4, B * 2)
}
