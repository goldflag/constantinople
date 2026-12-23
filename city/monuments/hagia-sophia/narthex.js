// West end: inner narthex with its nine doors, west gallery above it, outer narthex, marble west front with its buttresses.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, abs, cos, lerp, max, min, sin, sqrt } from './math.js'
import { D } from './dims.js'
import { DOORS, SOUTH, WEST_ARCHES, WIN } from './openings.js'
import { archCorners } from './nave.js'
import { GWAYS, LEVELS, bay, screen, wall } from './aisles.js'
import { flags } from './marbles.js'
import { border } from './mosaic.js'
import { archivolt, bar, crossOn, domical, fillet, grille, halo, mirror, panes, patch, plane, reveal, revet, skin, stone, tile, topOf } from './lib.js'
import { course, ext, face } from './shell.js'
import { ROWS, aged, clad, plinth, weathered } from './facing.js'
import { LEAD, leads, spout } from './lead.js'
import { BANDS, OLDBRICK, doorLamp, mend, pier, plant } from './wear.js'

const IN = { interior: true }
const gold = (g) => g.use(M.goldmosaic)
const STEP = WIN.narthex.step, BAYS = Array.from({ length: 9 }, (_, i) => (i - 4) * STEP)

/** Moulded marble (or bronze) door case round a rectangular opening on a surface. */
export function portal(g, P, h, { w = 0.42, d = 0.16, mat = [M.marble, 0xefe8da], hood = 0.3 } = {}) {
  const sec = [[0, 0], [0, 0.55], [0.12, 0.62], [0.16, 0.4], [0.36, 0.46], [0.4, 0.7], [0.62, 0.74], [0.66, 0.95], [0.86, 1], [0.92, 0.6], [1, 0.5], [1, 0]]
  const a = h.x - h.w / 2, b = h.x + h.w / 2, y0 = h.y, y1 = h.y + h.h
  g.use(...mat)
  for (let i = 0; i < sec.length - 1; i++) {
    const [p, e] = [sec[i][0] * w, sec[i][1] * d], [q, f] = [sec[i + 1][0] * w, sec[i + 1][1] * d]
    g.surf(1, 1, (s, t) => P(a - lerp(p, q, t), lerp(y0, y1 + lerp(p, q, t), 1 - s), lerp(e, f, t)), { flip: true })
    g.surf(1, 1, (s, t) => P(b + lerp(p, q, t), lerp(y0, y1 + lerp(p, q, t), s), lerp(e, f, t)), { flip: true })
    g.surf(1, 1, (s, t) => P(lerp(a - lerp(p, q, t), b + lerp(p, q, t), s), y1 + lerp(p, q, t), lerp(e, f, t)))
  }
  if (!hood) return
  const s2 = [[0, 0.3], [0.1, 0.5], [0.3, 0.6], [0.62, 1.5], [0.8, 1.6], [0.8, 1.75], [1, 1.8], [1, 0]]
  for (let i = 0; i < s2.length - 1; i++) {
    const [p, e] = s2[i], [q, f] = s2[i + 1], y = y1 + w
    if (i === 2) g.use(M.carved, 0xf2ecdf)
    else g.use(...mat)
    g.surf(1, 1, (s, t) => P(lerp(a - w - 0.05, b + w + 0.05, s), y + lerp(p, q, t) * hood, lerp(e, f, t) * d))
  }
  g.use(...mat)
  for (const [x, f] of [[a - w - 0.05, true], [b + w + 0.05, false]]) g.shape([[0, 0], ...s2.map(([y, e]) => [e * d, y * hood])], [], (e, y) => P(x, y1 + w + y, e), f)
}
/** Leaves folded back against the sides of a deep doorway; hinged at z, dir −1 opens towards −z. */
export function openDoors(m, x, z, w, h, dir, tint = 0xe6dcc6, wood = false) {
  const name = wood ? 'door-wood' : 'door-bronze'
  if (!m.protos.has(name)) {
    const o = { open: 1.55, mat: wood ? M.planks : M.bronze, tint: 0xffffff }
    m.proto(name, [{ far: 30, build: (g) => K.doors(g, 2.4, 4.8, { ...o, panels: 4 }) }, { far: 500, build: (g) => { g.use(o.mat); for (const s of [-1, 1]) g.at(s * 1.2, 0, 0, s * 1.55, () => g.box(-s * 0.6, 0.02, 0, 1.18, 4.76, 0.1)) } }], { interior: false })
  }
  m.instance(name, x, 0, z, dir < 0 ? PI : 0, { scale: [(w - 0.17) / 2.4, (h - 0.03) / 4.8, 1], tint })
}
export const leaves = (g, x, y, z, w, h, dir, o = {}) => g.at(x, y, z, dir < 0 ? PI : 0, () => K.doors(g, w - 0.04, h - 0.03, { open: 1.42, mat: M.bronze, tint: 0xc09a68, ...o }))

// ---------------------------------------------------------------- inner narthex

const T = LEVELS.low
function inner(m, art) {
  const X = D.NX, z0 = D.NZ0, z1 = D.NZ1, pw = 0.75, pd = 0.55
  for (let k = 0; k < 3; k++) {
    const mine = BAYS.slice(k * 3, k * 3 + 3), a = k ? mine[0] - STEP / 2 : -X, b = k < 2 ? mine[2] + STEP / 2 : X
    m.part('w-narthex-' + k, IN, (g) => {
      const E = plane([a, z0], [b, z0]), W = plane([b, z1], [a, z1]), top = T.S + T.f * 1.3
      const here = (d) => d.x > a && d.x < b
      const de = DOORS.church.filter(here), dw = DOORS.inner.filter(here)
      wall(g, T, E, top, { cut: de.map((d) => ({ x: d.x - a, y: 0, w: d.w, h: d.h })) })
      wall(g, T, W, top, { cut: dw.map((d) => ({ x: b - d.x, y: 0, w: d.w, h: d.h })), holes: mine.map((x) => ({ x: b - x, y: WIN.narthex.lower.y, w: WIN.narthex.lower.w, h: WIN.narthex.lower.h, arch: 1 })), glass: D.XZ0 - z1 - 0.7 })
      for (const d of de) {
        const royal = d.x === 0, h = { x: d.x - a, y: 0, w: d.w, h: d.h }
        portal(g, E, h, royal ? { w: 0.5, d: 0.2, mat: [M.gilt, 0xb99a6c], hood: 0.25 } : { mat: abs(d.x) < 8 ? [M.verde, 0xffffff] : undefined, hood: abs(d.x) < 8 ? 0.35 : 0.3 })
        stone(g, 'pro')
        reveal(g, E, h, -(z0 - D.EZ), { sill: false })
        // Frame on the church side.
        const N = plane([b, D.EZ], [a, D.EZ])
        portal(g, N, { ...h, x: b - d.x }, royal ? { w: 0.5, d: 0.18, mat: [M.gilt, 0xb99a6c], hood: 0.25 } : { w: 0.36 })
        openDoors(m, d.x, z0 - 0.07, d.w, d.h, -1, royal ? 0xffeccb : 0xe6dcc6)
      }
      for (const d of dw) {
        const h = { x: b - d.x, y: 0, w: d.w, h: d.h }
        portal(g, W, h)
        stone(g, 'pro')
        reveal(g, W, h, -(D.XZ0 - z1), { sill: false })
        openDoors(m, d.x, D.XZ0 - 0.07, d.w, d.h, -1)
      }
      if (k === 0 || k === 2)
        mirror(g, k ? 1 : -1, 1, () => {
          const S = plane([X, z0], [X, z1]), h = { x: DOORS.ends.z - z0, y: 0, w: DOORS.ends.w, h: DOORS.ends.h }
          wall(g, T, S, top, { cut: [h] })
          portal(g, S, h)
          stone(g, 'pro')
          reveal(g, S, h, -1.22, { sill: false })
        })
      // Transverse arches on shallow piers.
      for (const x of mine.slice(0, k < 2 ? 3 : 2).map((x) => x + STEP / 2)) {
        for (const [z, s] of [[z0, 1], [z1, -1]]) {
          const f = z + s * pd, faces = s > 0 ? [plane([x - pw, z], [x - pw, f]), plane([x - pw, f], [x + pw, f]), plane([x + pw, f], [x + pw, z])] : [plane([x + pw, z], [x + pw, f]), plane([x + pw, f], [x - pw, f]), plane([x - pw, f], [x - pw, z])]
          for (const P of faces) wall(g, T, P, T.S + 0.02)
        }
        const Q = plane([x, z1], [x, z0])
        screen(g, T, Q, 0, z1 - z0, top, [[(z1 - z0) / 2, (z1 - z0) / 2 - pd - 0.04]], { t: pw * 2, stiltTo: T.f - 0.3 })
      }
      mine.forEach((x, i) => bay(g, T, k === 0 && i === 0 ? -X : x - STEP / 2 + pw, k === 2 && i === 2 ? X : x + STEP / 2 - pw, z0, z1))
    })
  }
  if (art) m.part('w-lunette', IN, (g) => art.imperial(g, plane([-4, z0], [4, z0]), 4, 8.0))
}

// ---------------------------------------------------------------- west gallery

const TW = {
  ...LEVELS.high, S: 20.2,
  zones: [...LEVELS.high.zones.slice(0, 4), { y0: 16.9, y1: 19.0, kind: 'panels', a: 'por', b: 'pro', c: 'verde', len: 2.4 }, { y0: 19.0, y1: 19.9, kind: 'opus', fillet: false }],
}
function gallery(m) {
  const X = 30.6, z0 = D.NZ0, z1 = 46.9, c = (z0 + z1) / 2, half = (z1 - z0) / 2, rise = 2.7
  for (let k = 0; k < 3; k++) {
    const a = k === 0 ? -X : -STEP * 1.5 + (k - 1) * STEP * 3, b = k === 2 ? X : -STEP * 1.5 + k * STEP * 3
    m.part('w-gallery-' + k, IN, (g) => {
      const E = plane([a, z0], [b, z0]), W = plane([b, z1], [a, z1])
      const N = WIN.narthex, wins = BAYS.filter((x) => x > a && x < b).map((x) => ({ x: b - x, y: N.gallery.y, w: N.w, h: N.gallery.h, arch: 1 }))
      wall(g, TW, W, TW.S + 0.02, { holes: wins, glass: D.XZ0 - z1 - 0.7 })
      if (k === 1) {
        // Behind the loge: only the ends of the wall and the strip over the arches.
        for (const [p, q] of [[a, -D.BR], [D.BR, b]]) wall(g, TW, plane([p, z0], [q, z0]), TW.S + 0.02)
      } else {
        const s = k ? 1 : -1, d = WEST_ARCHES.map((q) => ({ x: s * q.x - a, y: D.F2, w: q.w, h: 4.5, arch: q.arch }))
        wall(g, TW, E, TW.S + 0.02, { cut: d })
        for (const h of d) {
          archCorners(g, E, h)
          stone(g, 'white')
          archivolt(g, E, h.x, h.y + h.h, h.w / 2, [[0, 0], [0.02, 0.06], [0.14, 0.07], [0.18, 0.04], [0.28, 0.06], [0.3, 0]], { legs: h.h, rise: h.arch, seg: 18 })
        }
        mirror(g, s, 1, () => {
          const S = plane([X, z0], [X, z1])
          wall(g, TW, S, 23.1, { holes: [{ x: 48.3 - (48.3 - 38.2) / 2 - z0, y: 16.0, w: 3.0, h: 2.0, arch: 1 }], glass: 0.45 })
        })
      }
      // Barrel vault with ornamental bands.
      gold(g)
      const V = (u, v, d = 0) => { const t = PI * (v / (PI * half)), n = 1 - d / 3; return [b - u, TW.S + rise * n * sin(t), c + half * n * cos(t)] }
      patch(g, V, 0, b - a, 0, PI * half, Math.ceil((b - a) / 3), 22)
      for (let i = 0; i <= 3; i++) {
        const x = lerp(0.5, b - a - 0.5, i / 3)
        border(g, (u, v, d) => V(x - 0.5 + v, PI * half - u, d), 0, PI * half, 0.0, 0.8, { kind: 'scroll', ground: 'deep', du: 0.7 })
      }
      for (let i = 0; i < 3; i++) for (const v of [0.3, 0.5, 0.7]) crossOn(g, (u, w, d) => V(u, w, d), lerp(0.5, b - a - 0.5, (i + 0.5) / 3), PI * half * v, 0.9, 0.012, v === 0.5 ? 'blue' : 'red')
      if (k === 1) {
        g.use(M.verde)
        // Place of the empress: a disc of green marble in the pavement of the loge.
        g.lathe([[1.7, 0.004], [0, 0.006]], { x: 0, y: D.F2 + 0.012, z: 40.6, seg: 48 })
        stone(g, 'white')
        g.lathe([[2.0, 0.002], [1.7, 0.004]], { x: 0, y: D.F2 + 0.012, z: 40.6, seg: 48 })
      }
    })
  }
  // Bed under the slabs, 3 cm down; people walk on a plain sheet at the level of the slabs.
  const bed = (y) => (g) => { g.quad([-31, y, 47.6], [31, y, 47.6], [31, y, 37.4], [-31, y, 37.4]), g.quad([-7.4, y, 37.4], [7.4, y, 37.4], [7.4, y, 36.7], [-7.4, y, 36.7]) }
  m.part('w-gallery-floor', { interior: true }, (g) => bed(D.F2 - 0.03)(g.use(M.proconnesian, 0xa79f92)))
  m.collide(bed(D.F2))
  m.part('w-gallery-slabs', { interior: true, shadow: false }, (g) => flags(g, -30.55, 30.55, 36.75, 46.85, { y: D.F2, L: 3.1, W: 1.3, ways: GWAYS, field: 1.6, top: 0.006 }))
}

// ---------------------------------------------------------------- outer narthex and west front

const TX = {
  ...LEVELS.low, S: 5.35, f: 1.95, p: 7,
  zones: [
    { y0: 0, y1: 0.35, kind: 'band', a: 'white', d: 0.045 }, { y0: 0.35, y1: 2.55, kind: 'sheets', a: 'pro', len: 1.1 }, { y0: 2.55, y1: 2.8, kind: 'band', a: 'verde' }, { y0: 2.8, y1: 5.05, kind: 'sheets', a: 'pro', len: 1.1, fillet: false },
  ],
}
const FRONTWIN = [13.5, 20.25].flatMap((x) => [-x, x]).map((x) => ({ x, y: 1.5, w: 2.9, h: 2.95, arch: 1 }))
function outer(m) {
  const X = D.NX, z0 = D.XZ0, z1 = D.XZ1
  for (let k = 0; k < 3; k++) {
    const mine = BAYS.slice(k * 3, k * 3 + 3), a = k ? mine[0] - STEP / 2 : -X, b = k < 2 ? mine[2] + STEP / 2 : X, here = (d) => d.x > a && d.x < b
    m.part('w-outer-' + k, IN, (g) => {
      const E = plane([a, z0], [b, z0]), W = plane([b, z1], [a, z1]), top = 7.75
      const plain = (P, o) => {
        // Bare plaster above the slabs in this part of the building.
        wall(g, { ...TX, plain: true }, P, top, o)
      }
      const de = DOORS.inner.filter(here), dw = DOORS.front.filter(here)
      plain(E, { cut: de.map((d) => ({ x: d.x - a, y: 0, w: d.w, h: d.h })) })
      plain(W, { cut: dw.map((d) => ({ x: b - d.x, y: 0, w: d.w, h: d.h })), holes: FRONTWIN.filter(here).map((h) => ({ ...h, x: b - h.x })), glass: 1.4 })
      for (const d of de) portal(g, E, { x: d.x - a, y: 0, w: d.w, h: d.h }, { w: 0.36, hood: 0 })
      for (const d of dw) {
        const h = { x: b - d.x, y: 0, w: d.w, h: d.h }
        portal(g, W, h, { w: 0.36, hood: 0.25 })
        stone(g, 'pro')
        reveal(g, W, h, -(D.FZ - z1), { sill: false })
        openDoors(m, d.x, D.FZ - 0.1, d.w, d.h, -1, 0x8a6446, true)
      }
      if (k !== 1) mirror(g, k ? 1 : -1, 1, () => plain(plane([X, z0], [X, z1])))
      for (const x of mine.slice(0, k < 2 ? 3 : 2).map((x) => x + STEP / 2)) {
        for (const [z, s] of [[z0, 1], [z1, -1]]) {
          const f = z + s * 0.4, q = 0.6
          const faces = s > 0 ? [plane([x - q, z], [x - q, f]), plane([x - q, f], [x + q, f]), plane([x + q, f], [x + q, z])] : [plane([x + q, z], [x + q, f]), plane([x + q, f], [x - q, f]), plane([x - q, f], [x - q, z])]
          for (const P of faces) wall(g, { ...TX, plain: true }, P, TX.S + 0.02)
        }
        // Transverse arch in brick, plastered.
        const Q = plane([x, z1], [x, z0]), L = z1 - z0, h = { x: L / 2, y: TX.S, w: L - 0.88, h: 0.05, arch: (TX.f - 0.25) / (L / 2 - 0.44) }
        g.use(M.plaster, 0xf0e2c8)
        for (const s of [1, -1]) skin(g, Q, 0, L, TX.S, top, [h], { d: s * 0.6, flip: s < 0, seg: 18 })
        reveal(g, Q, h, -0.6, { d0: 0.6, sill: false, seg: 18 })
      }
      g.use(M.plaster, 0xf2e5cc)
      mine.forEach((x, i) => domical(g, k === 0 && i === 0 ? -X : x - STEP / 2 + 0.6, k === 2 && i === 2 ? X : x + STEP / 2 - 0.6, TX.S, z0, z1, TX.f, { p: TX.p, seg: 14 }))
    })
  }
}
function front(m) {
  const X = 31.6, Z = D.FZ
  ext(m, 'x-front', (g, L) => {
    const P = plane([-X, Z], [X, Z]), top = 8.25
    const doors = DOORS.front.map((d) => ({ x: d.x + X, y: 0, w: d.w, h: d.h, door: true })), wins = FRONTWIN.map((h) => ({ ...h, x: h.x + X }))
    // This is the wall on which slabs of the old facing are still in place.
    const fields = [[M.verde, 0xffffff], [M.proconnesian, 0xd3d6d6], [M.porphyry, 0xf0e4e0], [M.proconnesian, 0xd3d6d6]]
    const jets = [-23.6, -16.9, 16.9, 23.6].map((x) => [x + X, top - 0.7])
    clad(g, L, P, 0, 2 * X, -0.6, top, ROWS.front, [...doors.map((h) => ({ ...h, y: -1, h: h.h + 1, f: 0.45 })), ...wins], { depth: 0.6, transom: true, posts: 1, step: 0.3, e: [1, 1], accents: fields, loss: 0.02, crack: 0.05, mend: 0.06, foot: 0, spouts: jets, smoke: doors.flatMap((h) => [-1, 1].map((s) => [h.x + s * (h.w / 2 + 0.66), 2.62, 0.9])) })
    if (!L) for (const h of doors) for (const s of [-1, 1]) doorLamp(g, P, h.x + s * (h.w / 2 + 0.66), 2.55)
    if (!L) for (const [x] of jets) spout(g, P, x, top - 0.02)
    plinth(g, L, [[-X, Z], [X, Z]], -0.6, { top: 0.5, from: -0.1, holes: doors.map((h) => ({ ...h, f: 0.44 })), ends: [1, 1] })
    if (!L) for (const h of doors) portal(g, P, h, { w: 0.45, d: 0.22, hood: 0.35 })
    const path = [[-X, 48.3], [-X, Z], [X, Z], [X, 48.3]]
    if (L < 2) {
      stone(g, 'white')
      g.sweep(L ? [[0, 0], [0.55, 0.45], [0.55, 0.7], [0, 0.7]] : K.prof('cornice', 0.75, 0.62), path, { y: top - 0.72, crease: 0.4 })
    }
    for (const s of [-1, 1]) mirror(g, s, 1, () => {
      const E = plane([X, Z], [X, 48.3])
      clad(g, L, E, 0, E.len, -0.6, top, ROWS.front, [], { e: [1, 0], accents: fields })
      plinth(g, L, [[X, Z], [X, 48.3]], -3, { top: 0.5, from: -0.1, ends: [1, 0] })
      g.use(M.brick, 0xfff4e6)
      g.poly([[X, top, Z], [X, top, 48.3], [X, 9.25, 48.3]])
    })
    const wide = Z + 0.62 - 48.3, slant = Math.hypot(wide, 9.2 - top - 0.08)
    leads(g, L, (u, d) => [lerp(-X - 0.6, X + 0.6, u), lerp(top + 0.08, 9.2, d / slant), Z + 0.62 - (d / slant) * wide], { n: 107, len: slant, flat: true, ends: true, step: 2.6, far: [[12, 1], [3, 1]] })
    if (L < 2) g.use(...LEAD).quad([-X - 0.6, top - 0.02, Z + 0.62], [X + 0.6, top - 0.02, Z + 0.62], [X + 0.6, top + 0.09, Z + 0.62], [-X - 0.6, top + 0.09, Z + 0.62])
    // Four piers with flying half-arches against the west gallery, and porches between them.
    // Date debated: here with Swainson, Van Nice and others as work of the later ninth century, before 1000.
    for (const s of [-1, 1])
      for (const x0 of [3.375, 10.125]) {
        const x = s * x0, w = 0.95, zb = 59.0, hP = 14.4
        // Limestone below, bands of stone and brick above; the corners have been knocked about.
        g.use(M.ashlar, 0xd2d1ca)
        pier(g, L, x - w, x + w, Z - 0.3, zb, -0.6, 8.2)
        g.use(...BANDS)
        pier(g, L, x - w, x + w, Z - 0.3, zb, 8.2, hP)
        if (L < 2) course(g, L, [[x - w, Z], [x - w, zb], [x + w, zb], [x + w, Z]], 7.6, 0.6, 0.3), course(g, L, [[x - w, Z], [x - w, zb], [x + w, zb], [x + w, Z]], hP - 0.4, 0.4, 0.22)
        const F = plane([x - w, zb], [x + w, zb]), sides = [plane([x - w, Z], [x - w, zb]), plane([x + w, zb], [x + w, Z])]
        if (!L) {
          for (const Q of [F, ...sides]) for (let k = 0; k < 2; k++) {
            const lowP = g.rand() < 0.5, u = lerp(0.5, Q.len - 0.5, g.rand()), v = lowP ? lerp(1, 6.6, g.rand()) : lerp(9.2, 13, g.rand())
            mend(g, Q, u, v, 0.4 + 0.5 * g.rand(), 0.25 + 0.4 * g.rand(), g.rand() < 0.5 ? [M.plaster, 0xc9bda6] : [lowP ? M.rubble : M.brick, 0xd6cdbf])
          }
          plant(g, F, lerp(0.3, 1.6, g.rand()), 8.22, { d: 0.24, size: 1.1 })
          if (x0 < 5) plant(g, sides[s > 0 ? 1 : 0], 1.2 + g.rand(), 10.4 + 2 * g.rand())
          else plant(g, F, 0.3 + g.rand(), 11.6 + g.rand(), { size: 0.8 })
        }
        const cap = Math.hypot(1.5, zb + 0.25 - 56.4)
        leads(g, L, (a, d) => [lerp(x - w - 0.25, x + w + 0.25, a), lerp(hP, 15.9, d / cap), lerp(zb + 0.25, 56.4, d / cap)], { n: 4, len: cap, flat: true, ends: true, far: [[1, 1], [1, 1]] })
        // The flyer: a slanting back over a quarter arch, whose bricks stand on edge round the curve.
        const line = [], n = [14, 6, 2][L]
        for (let i = 0; i <= n; i++) { const a = (PI / 2) * (i / n); line.push([Z + 0.2 - 7.6 * (1 - cos(a)), 11.4 + 8.0 * sin(a)]) }
        const out = [...line, [48.2, 21.4], [57.2, 15.4], [57.2, 11.4]]
        g.use(...OLDBRICK)
        for (const f of [-1, 1]) {
          const S = f > 0 ? (u, v, d = 0) => [x + 0.72 + d, v, -u] : (u, v, d = 0) => [x - 0.72 - d, v, u]
          g.use(...OLDBRICK)
          weathered(g, out.map(([z, y]) => [f > 0 ? -z : z, y]), [], S, { edge: L ? 9 : 1.8, ledge: (u) => 21.4 - (((f > 0 ? -u : u) - 48.2) * 6) / 9 })
          if (L) continue
          // Ring of voussoirs.
          g.use(M.brick, 0xdbcabb)
          const Q = aged(g, S), ring = (t, q) => { const a = (PI / 2) * t, c = [(8.0 * cos(a)), (7.6 * sin(a))], l = Math.hypot(...c), z = Z + 0.2 - 7.6 * (1 - cos(a)), y = 11.4 + 8.0 * sin(a); return [z + (c[0] / l) * q, y + (c[1] / l) * q] }
          for (const [q0, q1, d0, d1] of [[0, 0.56, 0.03, 0.03], [0.56, 0.56, 0.03, 0]]) g.surf(20, 1, (t, q) => { const [z, y] = ring(t, lerp(q0, q1, q)); return Q(f > 0 ? -z : z, y, lerp(d0, d1, q)) }, { flip: f < 0, uv: (t, q) => [q * 0.56, t * 12.2] })
        }
        g.use(...OLDBRICK)
        for (let i = 0; i < n; i++) g.quad([x - 0.72, line[i][1], line[i][0]], [x + 0.72, line[i][1], line[i][0]], [x + 0.72, line[i + 1][1], line[i + 1][0]], [x - 0.72, line[i + 1][1], line[i + 1][0]])
        const back = Math.hypot(9, 6.05)
        leads(g, L, (a, d) => [lerp(x - 0.92, x + 0.92, a), lerp(15.45, 21.5, d / back), lerp(57.2, 48.2, d / back)], { n: 3, len: back, flat: true, ends: true, step: 1.9, far: [[1, 1], [1, 1]] })
        g.use(...LEAD)
        for (const f of [-1, 1]) g.poly((f > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]).map((i) => [[x + f * 0.7, 15.2, 57.2], [x + f * 0.7, 21.25, 48.2], [x + f * 0.92, 21.25, 48.2], [x + f * 0.92, 15.2, 57.2]][i]))
        if (L < 2) for (const f of [-1, 1]) g.poly((f > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]).map((i) => [[x + f * 0.92, 15.45, 57.2], [x + f * 0.92, 15.2, 57.2], [x + f * 0.92, 21.25, 48.2], [x + f * 0.92, 21.5, 48.2]].reverse()[i]))
      }
    // Porch arches over the two lateral doors.
    for (const s of [-1, 1]) {
      const a = s * 6.75 - 2.43, b = s * 6.75 + 2.43, h = { x: 2.43, y: 0, w: 4.5, h: 5.4, arch: 1 }
      const F = plane([a, 58.6], [b, 58.6])
      g.use(...OLDBRICK)
      if (L === 0) {
        skin(g, Object.assign(aged(g, F, (u, v) => 1 - 0.25 * Math.exp(-(9.3 - v) / 0.7)), { flat: true, len: F.len }), 0, 4.86, 5.4, 9.3, [{ ...h, y: 5.4, h: 0 }], { seg: 20 })
        // Smoke of lamps and candles has crept along the vault from the door.
        g.use(M.plaster, 0xe9dfcc)
        const c0 = g.rgb.slice()
        g.surf(20, 5, (t, q) => { const an = PI * t, k = 1 - (0.2 + 0.42 * q) * Math.max(0, sin(an)) ** 1.5; g.rgb = c0.map((c, i) => c * k * [1, 0.97, 0.92][i]); return F(h.x + 2.25 * cos(an), 5.4 + 2.25 * sin(an), -3.0 * q) })
        g.rgb = c0
        for (const e of [-1, 1]) g.surf(1, 1, (q, t) => F(h.x + e * 2.25, lerp(5.3, 5.4, t), -3.0 * q), { flip: e > 0 })
        stone(g, 'white')
        archivolt(g, F, h.x, 5.4, 2.25, [[0, 0], [0.02, 0.06], [0.2, 0.08], [0.26, 0.04], [0.4, 0.06], [0.42, 0]], { seg: 20 })
      } else skin(g, F, 0, 4.86, 5.4, 9.3)
      const up = Math.hypot(3.9, 0.6)
      leads(g, L, (t, d) => [lerp(a, b, t), lerp(9.3, 9.9, d / up), lerp(58.9, 55, d / up)], { n: 8, len: up, flat: true, far: [[1, 1], [1, 1]] })
      if (L < 2) g.use(...LEAD).quad([a, 9.18, 58.9], [b, 9.18, 58.9], [b, 9.31, 58.9], [a, 9.31, 58.9]), g.quad([b, 9.18, 58.9], [a, 9.18, 58.9], [a, 9.18, 58.58], [b, 9.18, 58.58])
    }
  })
}
function solids(m) {
  m.collide((g) => {
    // Walls with their doorways.
    const wallX = (z, doors, a, b, y1) => {
      let x = a
      for (const d of [...doors].sort((p, q) => p.x - q.x)) {
        g.quad([x, -0.5, z], [d.x - d.w / 2, -0.5, z], [d.x - d.w / 2, y1, z], [x, y1, z])
        g.quad([d.x - d.w / 2, d.h, z], [d.x + d.w / 2, d.h, z], [d.x + d.w / 2, y1, z], [d.x - d.w / 2, y1, z])
        x = d.x + d.w / 2
      }
      g.quad([x, -0.5, z], [b, -0.5, z], [b, y1, z], [x, y1, z])
    }
    const jamb = (z0, z1, doors) => doors.forEach((d) => [-1, 1].forEach((s) => g.quad([d.x + (s * d.w) / 2, -0.5, z0], [d.x + (s * d.w) / 2, -0.5, z1], [d.x + (s * d.w) / 2, d.h, z1], [d.x + (s * d.w) / 2, d.h, z0])))
    for (const [z0, z1, d, w] of [[D.EZ, D.NZ0, DOORS.church, 34.2], [D.NZ1, D.XZ0, DOORS.inner, 30.5], [D.XZ1, D.FZ, DOORS.front, 31.6]]) {
      wallX(z0, d, -w, w, 7.8), wallX(z1, d, -w, w, 7.8), jamb(z0, z1, d)
    }
    // Ends of the narthexes, gallery walls, lids.
    const e = DOORS.ends
    for (const s of [-1, 1]) {
      for (const x of [30.4, 31.6]) {
        g.quad([s * x, -0.5, 38.2], [s * x, -0.5, e.z - e.w / 2], [s * x, 12, e.z - e.w / 2], [s * x, 12, 38.2])
        g.quad([s * x, -0.5, e.z + e.w / 2], [s * x, -0.5, D.FZ], [s * x, 12, D.FZ], [s * x, 12, e.z + e.w / 2])
        g.quad([s * x, e.h, e.z - 2], [s * x, e.h, e.z + 2], [s * x, 12, e.z + 2], [s * x, 12, e.z - 2])
      }
      for (const z of [e.z - e.w / 2, e.z + e.w / 2]) g.quad([s * 30.4, -0.5, z], [s * 31.6, -0.5, z], [s * 31.6, e.h, z], [s * 30.4, e.h, z])
      g.quad([s * 30.6, D.F2, 38], [s * 30.6, D.F2, 47], [s * 30.6, 23, 47], [s * 30.6, 23, 38])
      // East wall of the west gallery round its two arches.
      let x = D.BR
      for (const q of [...WEST_ARCHES].reverse()) {
        const a = q.x - q.w / 2, b = q.x + q.w / 2
        g.prism([[s * x, D.EZ], [s * a, D.EZ], [s * a, D.NZ0], [s * x, D.NZ0]], D.F2, 22, { top: false })
        x = b
      }
      g.prism([[s * x, D.EZ], [s * 34.2, D.EZ], [s * 34.2, D.NZ0], [s * x, D.NZ0]], D.F2, 22, { top: false })
    }
    g.quad([-31, D.F2, 46.9], [31, D.F2, 46.9], [31, 23, 46.9], [-31, 23, 46.9])
    g.quad([-31, 23, 38], [31, 23, 38], [31, 23, 48], [-31, 23, 48])
    g.quad([-31, 7.9, 48.3], [31, 7.9, 48.3], [31, 7.9, 55.6], [-31, 7.9, 55.6])
    for (const s of [-1, 1]) for (const x of [3.375, 10.125]) g.prism([[s * x - 0.95, D.FZ], [s * x + 0.95, D.FZ], [s * x + 0.95, 59], [s * x - 0.95, 59]], -0.5, 9, { top: false })
    for (const x of [-4, -3, -2, -1, 0, 1, 2, 3].map((k) => (k + 0.5) * STEP)) for (const [z, q] of [[D.NZ0, 0.55], [D.NZ1, -0.55], [D.XZ0, 0.4], [D.XZ1, -0.4]]) g.box(x, 0, z + q / 2, 1.4, 7, abs(q))
  })
}
/** Door from the south aisle to the patriarchal palace: frames on both sides, leaves folded into the reveal, threshold. */
function south(m) {
  const { z, w, h } = SOUTH, hole = { x: 2 - z, y: 0, w, h }
  m.part('x-southdoor', { far: 90 }, (g) => {
    portal(g, plane([D.WX, -2 + 2 * z], [D.WX, 2 + 2 * z]), { ...hole, x: 2 - z }, { w: 0.2, d: 0.1, hood: 0 })
    portal(g, plane([D.OX, 2], [D.OX, -2]), hole, { w: 0.24, d: 0.14, hood: 0 })
    g.at(D.OX - 0.1, 0.01, z, -PI / 2, () => K.doors(g, w - 0.06, h - 0.03, { open: 1.52, mat: M.planks, tint: 0xc09a70 }))
  })
  m.part('x-southsill', { far: 200, solid: true, shadow: false }, (g) => g.use(M.marble, 0xe9e2d4).box((D.WX + D.OX) / 2 + 0.05, -0.3, z, D.OX - D.WX + 0.3, 0.302, w))
}
export function narthex(m, art) {
  south(m)
  inner(m, art)
  gallery(m)
  outer(m)
  front(m)
  solids(m)
}
