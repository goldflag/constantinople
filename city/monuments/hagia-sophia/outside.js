// Around the church: the colonnaded atrium with its fountain, the baptistery on the south-west, the round skeuophylakion on the north-east.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, TAU, abs, atan2, cos, hypot, lerp, max, min, round, sin, sqrt } from './math.js'
import { D } from './dims.js'
import { archivolt, bar, drumOut, frame, grille, mirror, panes, patch, plane, reveal, revet, skin, stone, topOf } from './lib.js'
import { course, ext, face } from './shell.js'
import { column } from './columns.js'
import { portal, openDoors } from './narthex.js'
import { slabs } from './floor.js'

const BRICK = [M.brick, 0xfff4e6], IN = { interior: true }
export const ATR = { X: 29.6, xo: 30.9, xc: 24.0, z0: 55.6, zc: 90.0, z1: 95.6, zo: 97.0, y: -0.06, S: 4.75, wall: 7.35 }
const GATES = [-13, 0, 13].map((x) => ({ x, w: x ? 2.6 : 3.4, h: 4.2 }))

/** Arcade of the court over plan segment a→b, seen from the court: square piers with two columns between them. */
function walk(m, id, a, b, bays) {
  const A = ATR, P = plane(a, b), t = 0.95, step = P.len / bays, r = step / 2 - 0.36
  const holes = Array.from({ length: bays }, (_, i) => ({ x: (i + 0.5) * step, y: A.S, w: 2 * r, h: 0.15, arch: 1 }))
  const pier = (i) => i % 3 === 0
  for (let i = 0; i <= bays; i++) {
    const p = P(i * step, 0, -t / 2)
    if (!pier(i)) m.instance('c-atrium', p[0], A.y, p[2], -P.angle)
    else if (i > 0 && i < bays) m.instance('p-atrium', p[0], A.y, p[2], -P.angle)
  }
  ext(m, 'o-arcade-' + id, (g, L) => {
    g.use(M.proconnesian, 0xfaf4ea)
    if (L < 2) {
      const o = { seg: L ? 6 : 14 }
      skin(g, P, 0, P.len, A.S, A.wall, holes, o)
      skin(g, P, 0, P.len, A.S, A.wall, holes, { ...o, d: -t, flip: true })
      for (const h of holes) {
        reveal(g, P, h, -t, { sill: false, seg: o.seg })
        if (L) continue
        stone(g, 'white')
        for (const [Q, x] of [[P, h.x], [(u, v, d = 0) => P(P.len - u, v, -t - d), P.len - h.x]]) archivolt(g, Q, x, h.y + h.h, r, [[0, 0], [0.01, 0.05], [0.1, 0.055], [0.13, 0.03], [0.22, 0.035], [0.26, 0.07], [0.31, 0]], { seg: 14 })
        g.use(M.proconnesian, 0xfaf4ea)
      }
      stone(g, 'white')
      const e = [0, ...holes.flatMap((h) => [h.x - r, h.x + r]), P.len]
      for (let i = 0; i < e.length; i += 2) g.surf(1, 1, (s, q) => P(lerp(e[i], e[i + 1], s), A.S, lerp(-t, 0, q)))
      if (!L) for (let i = 1; i < bays; i++) {
        g.use(pier(i) ? M.verde : M.porphyry)
        const q = P(i * step, 6.45, 0.012)
        g.at(q[0], q[1], q[2], P.angle, () => g.lathe([[0.2, 0], [0.2, 0.02], [0, 0.03]], { seg: 18 }), { pitch: PI / 2 })
      }
    } else {
      // From far away: a wall with dark openings.
      skin(g, P, 0, P.len, -0.2, A.wall)
      g.use(M.window, 0x3a342e)
      for (const h of holes) patch(g, P, h.x - r, h.x + r, 0, A.S + r * 0.8, 1, 1, { d: 0.06 })
    }
  }, 3)
}
function atrium(m) {
  const A = ATR
  column(m, 'c-atrium', { h: A.S - A.y, r: 0.3, shaft: M.proconnesian, base: 0.6, cap: 0.78, w: 0.98, d: 1.0, kind: 'impost', collars: false, interior: false, reach: 1400 })
  m.proto('p-atrium', [{ far: 70, build: (g) => {
    g.use(M.proconnesian, 0xfaf4ea)
    g.box(0, 0, 0, 1.24, 0.3, 1.24, { bevel: 0.03 })
    g.box(0, 0.3, 0, 1.0, 3.95, 0.95, { bevel: 0.015 })
    for (const s of [-1, 1]) frame(g, plane([-0.5 * s, 0.475 * s], [0.5 * s, 0.475 * s]), 0.14, 0.6, 0.86, 4.0, 0.1, 0.03)
    g.sweep([[0, 0], [0.04, 0.02], [0.04, 0.1], [0.14, 0.34], [0.18, 0.38], [0.18, 0.56], [0, 0.56]], [[-0.5, -0.475], [0.5, -0.475], [0.5, 0.475], [-0.5, 0.475]].reverse(), { y: 4.25, closed: true, crease: 0.3 })
  } }, { far: 1400, build: (g) => g.use(M.proconnesian, 0xfaf4ea).box(0, 0, 0, 1.0, 4.81, 0.95) }], { solid: 'box', solidScale: 0.85 })
  const p = A.xc
  walk(m, 's', [p, A.zc], [p, A.z0], 12)
  walk(m, 'n', [-p, A.z0], [-p, A.zc], 12)
  walk(m, 'w', [-p, A.zc], [p, A.zc], 15)
  for (const s of [-1, 1]) { const c = [s * (p + 0.475), A.zc + 0.475]; m.instance('p-atrium', c[0], A.y, c[1], 0, { scale: [1.15, 1, 1.15] }) }
  // Barrel vaults, back walls, roofs.
  ext(m, 'o-walks', (g, L) => {
    const seg = [16, 6, 2][L], rise = 1.85, y0 = 5.2, xi = p + 0.95, zi = A.zc + 0.95
    const line = (zz) => zz
    for (const s of [-1, 1])
      mirror(g, s, 1, () => {
        // Outer wall of the lateral walks, both faces, and its vault.
        const o = plane([A.xo, A.zo], [A.xo, A.z0]), i = plane([A.X, A.z0], [A.X, zi])
        g.use(...BRICK)
        const lit = Array.from({ length: 6 }, (_, k) => ({ x: 4.5 + k * 6.6, y: 3.4, w: 1.7, h: 1.6, arch: 1 }))
        face(g, L, o, 0, o.len, -2.5, 7.9, lit, { depth: 0.5, arch: 0.35 })
        if (L < 2) {
          course(g, L, [[A.xo, A.zo], [A.xo, A.z0]], -2.5, 3.0, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
          g.use(M.brick, 0xeed9c8).sweep([[0, -0.5], [0.12, -0.45], [0.12, -0.25], [0.26, -0.22], [0.26, 0], [0, 0.02]], [[A.xo, A.zo], [A.xo, A.z0]], { y: 7.9, crease: 0.2 })
          const wins = lit.map((h) => ({ ...h, x: o.len - h.x })), Z = [{ y0: -0.06, y1: 0.4, kind: 'band', a: 'white', d: 0.05 }, { y0: 0.4, y1: 2.9, kind: 'sheets', a: 'pro', len: 1.2 }, { y0: 2.9, y1: 3.2, kind: 'band', a: 'verde', fillet: false }]
          const end = i.len + (A.X - xi)
          if (!L) revet(g, i, 0, end, Z)
          g.use(M.plaster, 0xf3e6cf)
          skin(g, i, 0, end, L ? -0.06 : 3.2, 7.3, wins.filter((h) => h.x < end - 1))
          if (!L) for (const h of wins) reveal(g, i, h, -(A.xo - A.X - 0.5))
          // Vault, with ribs of brick over the piers.
          const c = (xi + A.X) / 2, r = (A.X - xi) / 2
          g.use(M.plaster, 0xf1e2c6)
          g.surf(seg, 6, (u, v) => { const a = PI * u; return [c + r * cos(a), y0 + rise * sin(a), lerp(A.z0, zi + r * (1 + cos(a)), v)] }, { flip: true })
          skin(g, plane([xi, zi], [xi, A.z0]), 0, zi - A.z0, A.wall - 0.4, 7.4)
        }
      })
    // West walk with the gates.
    const o = plane([-A.xo, A.zo], [A.xo, A.zo]), doors = GATES.map((d) => ({ x: d.x + A.xo, y: 0, w: d.w, h: d.h }))
    g.use(...BRICK)
    if (L) {
      skin(g, o, 0, 2 * A.xo, -2.5, 7.9)
      g.use(M.window, 0x4a4038)
      for (const h of doors) patch(g, o, h.x - h.w / 2, h.x + h.w / 2, 0, h.h, 1, 1, { d: 0.05 })
    } else {
      skin(g, o, 0, 2 * A.xo, -2.5, 7.9, doors)
      for (const h of doors) {
        portal(g, o, h, { w: 0.42, d: 0.2, hood: 0.35 })
        stone(g, 'pro')
        reveal(g, o, h, -(A.zo - A.z1), { sill: false })
        openDoors(m, h.x - A.xo, A.z1 + 0.35, h.w, h.h, -1, 0x8a6446, true)
        archivolt(g, o, h.x, h.h + 0.85, h.w / 2 + 0.2, [[0, 0], [0.02, 0.07], [0.2, 0.09], [0.25, 0.04], [0.4, 0]], { seg: 18 })
      }
      // Pilaster strips.
      g.use(...BRICK)
      for (let k = 0; k <= 8; k++) { const u = lerp(0.55, 2 * A.xo - 0.55, k / 8); if (doors.every((h) => abs(h.x - u) > h.w / 2 + 1.2)) bar(g, o, u - 0.5, u + 0.5, -2.5, 7.4, -0.1, 0.25, { back: false }) }
    }
    if (L < 2) {
      g.use(M.brick, 0xeed9c8).sweep([[0, -0.5], [0.12, -0.45], [0.12, -0.25], [0.26, -0.22], [0.26, 0], [0, 0.02]], [[-A.xo, A.zo], [A.xo, A.zo]], { y: 7.9, crease: 0.2 })
      const i = plane([A.X, A.z1], [-A.X, A.z1]), wd = GATES.map((d) => ({ x: A.X - d.x, y: -0.06, w: d.w, h: d.h + 0.06 }))
      if (!L) revet(g, i, 0, 2 * A.X, [{ y0: -0.06, y1: 0.4, kind: 'band', a: 'white', d: 0.05 }, { y0: 0.4, y1: 2.9, kind: 'sheets', a: 'pro', len: 1.2 }, { y0: 2.9, y1: 3.2, kind: 'band', a: 'verde', fillet: false }], wd)
      g.use(M.plaster, 0xf3e6cf)
      skin(g, i, 0, 2 * A.X, L ? -0.06 : 3.2, 7.3, L ? [] : wd.map((h) => ({ ...h, y: 3.2, h: h.h - 3.26 })))
      const c = (zi + A.z1) / 2, r = (A.z1 - zi) / 2
      g.use(M.plaster, 0xf1e2c6)
      g.surf(8, seg, (u, v) => { const a = PI * v, e = r * (1 + cos(a)); return [lerp(-xi - e, xi + e, u), y0 + rise * sin(a), c + r * cos(a)] }, { flip: true })
      skin(g, plane([xi, zi], [-xi, zi]).valueOf(), 0, 0.001, 7, 7.1)
    }
    void line
    // Marble cornice towards the court and tiled roofs.
    const court = [[-p, A.z0], [-p, A.zc], [p, A.zc], [p, A.z0]].reverse()
    if (L < 2) stone(g, 'white'), g.sweep(L ? [[0, 0], [0.4, 0.3], [0.4, 0.4], [0, 0.4]] : K.prof('cornice', 0.45, 0.42), court.slice().reverse().map((q) => q), { y: A.wall - 0.35, crease: 0.4, flip: false })
    g.use(M.rooftile)
    const yc = A.wall + 0.08, yr = 9.15, e = 0.42, xo = A.xo + 0.42, zo = A.zo + 0.42, mx = (p + A.xo) / 2 + 0.2, mz = (A.zc + A.zo) / 2 + 0.2
    for (const s of [-1, 1])
      mirror(g, s, 1, () => {
        g.quad([p - e, yc, A.z0], [p - e, yc, A.zc - e], [mx, yr, mz], [mx, yr, A.z0], [[A.z0, 0], [A.zc, 0], [mz, 4], [A.z0, 4]])
        g.quad([xo, 7.98, zo], [xo, 7.98, A.z0], [mx, yr, A.z0], [mx, yr, mz], [[zo, 0], [A.z0, 0], [A.z0, 4], [mz, 4]])
        g.use(...BRICK).poly([[p, yc, A.z0 + 0.02], [mx, yr, A.z0 + 0.02], [A.xo, 7.95, A.z0 + 0.02]].reverse())
        g.use(M.rooftile)
      })
    g.quad([p - e, yc, A.zc - e], [-(p - e), yc, A.zc - e], [-mx, yr, mz], [mx, yr, mz], [[p, 0], [-p, 0], [-mx, 4], [mx, 4]])
    g.quad([-xo, 7.98, zo], [xo, 7.98, zo], [mx, yr, mz], [-mx, yr, mz], [[-xo, 0], [xo, 0], [mx, 4], [-mx, 4]])
  })
  // Pavement.
  m.part('o-pavement', { far: 400, shadow: false }, (g) => {
    g.use(M.limestone, 0x5a5248).quad([-A.xo, A.y - 0.006, A.zo], [A.xo, A.y - 0.006, A.zo], [A.xo, A.y - 0.006, 55.4], [-A.xo, A.y - 0.006, 55.4])
    slabs(g, -p + 0.5, p - 0.5, 55.6, A.zc - 0.5, { y: A.y, along: 'x', L: 2.2, W: 1.1, holes: [[-5.2, 5.2, 68.8, 79.2]] })
    slabs(g, -5.2, 5.2, 68.8, 79.2, { y: A.y, along: 'z', L: 2.0, W: 0.95, mat: 'white' })
    for (const s of [-1, 1]) slabs(g, s < 0 ? -A.X - 0.05 : p - 0.5, s < 0 ? -p + 0.5 : A.X + 0.05, 55.6, A.z1 + 0.05, { y: A.y, along: 'z', L: 1.9, W: 1.0, mat: 'white' })
    slabs(g, -p + 0.5, p - 0.5, A.zc - 0.5, A.zo, { y: A.y, along: 'x', L: 1.9, W: 1.0, mat: 'white' })
  })
  m.collide((g) => {
    g.quad([-A.xo, A.y, A.zo + 0.3], [A.xo, A.y, A.zo + 0.3], [A.xo, A.y, 55.4], [-A.xo, A.y, 55.4])
    const w = (a, b, y1 = 7.5) => g.quad([a[0], -1, a[1]], [b[0], -1, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
    for (const s of [-1, 1]) for (const x of [A.X, A.xo]) w([s * x, A.z0], [s * x, A.zo])
    for (const z of [A.z1, A.zo]) {
      let x = -A.xo
      for (const d of GATES) w([x, z], [d.x - d.w / 2, z]), (x = d.x + d.w / 2)
      w([x, z], [A.xo, z])
    }
    for (const d of GATES) for (const s of [-1, 1]) w([d.x + (s * d.w) / 2, A.z1], [d.x + (s * d.w) / 2, A.zo], d.h)
    // Lids over the walks.
    for (const s of [-1, 1]) g.quad([s * p, 7.4, 55.6], [s * A.X, 7.4, 55.6], [s * A.X, 7.4, A.zo], [s * p, 7.4, A.zo])
    g.quad([-A.X, 7.4, A.zc], [A.X, 7.4, A.zc], [A.X, 7.4, A.zo], [-A.X, 7.4, A.zo])
  })
}
/** The phiale: a marble basin with a bronze pine cone under a dome on twelve columns. */
function phiale(m) {
  const z = 74, R = 3.7, y = ATR.y
  column(m, 'c-phiale', { h: 3.6, r: 0.17, shaft: M.verde, base: 0.34, cap: 0.46, w: 0.56, interior: false, collars: false, reach: 700 })
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; m.instance('c-phiale', R * sin(a), y + 0.34, z + R * cos(a), a) }
  ext(m, 'o-phiale', (g, L) =>
    g.at(0, y, z, 0, () => {
      const seg = [48, 24, 8][L]
      if (L === 2) { stone(g, 'white'); g.lathe([[3.9, 0], [3.9, 4.6]], { seg }); g.use(M.lead).lathe([[4.2, 4.6], [3, 6.4], [0, 7.2]], { seg }); return }
      stone(g, 'white')
      g.lathe([[4.75, 0], [4.75, 0.17], [4.4, 0.17], [4.4, 0.34], [0, 0.34]], { seg, crease: 0.2 })
      // Basin with fluted wall, water, stem and cone.
      g.use(M.proconnesian).lathe([[2.25, 0.34], [2.25, 0.46], [2.12, 0.5], [2.08, 1.0], [2.2, 1.08], [2.22, 1.2], [1.95, 1.2], [1.95, 0.6]], { seg, crease: 0.3 })
      g.use(M.blackmarble, 0xa8c4cc).lathe([[1.96, 1.04], [0, 1.04]], { seg })
      if (L < 2) {
        g.use(M.marble, 0xf1eadc).lathe([[0.42, 0.5], [0.34, 0.9], [0.2, 1.05], [0.17, 1.5], [0.24, 1.62], [0.62, 1.78], [0.7, 1.9], [0.62, 1.9], [0.3, 1.8], [0, 1.8]], { seg: 24 })
        g.use(M.bronze, 0xd9b27a)
        g.lathe(Array.from({ length: 9 }, (_, i) => [0.3 * sin(PI * lerp(0.14, 1, i / 8)) ** 0.75, 1.8 + 0.95 * (i / 8)]), { seg: 20 })
        if (!L) for (let k = 0; k < 9; k++) for (let j = 0; j < 12; j++) {
          const t = (k + 0.5) / 9, a = ((j + (k % 2) / 2) / 12) * TAU, r = 0.3 * sin(PI * lerp(0.14, 1, t)) ** 0.75
          g.at(r * sin(a), 1.8 + 0.95 * t, r * cos(a), a, () => g.lathe([[0.05 * (1.1 - t * 0.5), 0], [0, 0.055]], { seg: 5 }), { pitch: 1.0 })
        }
        // Closure slabs between the columns, open on the axis east and west.
        for (let i = 0; i < 12; i++) {
          const a0 = ((i + 0.5) / 12) * TAU, a1 = ((i + 1.5) / 12) * TAU, am = (a0 + a1) / 2
          if (i === 5 || i === 11 || i === 2 || i === 8) continue
          const l = 2 * R * sin(PI / 12) - 0.42
          g.at(R * cos(PI / 12) * sin(am), 0.34, R * cos(PI / 12) * cos(am), am, () => (L ? g.use(M.marble).box(0, 0, 0, l, 0.95, 0.1) : K.parapet(g, l, { h: 0.95, t: 0.12, every: 3 })))
        }
      }
      // Entablature and dome.
      stone(g, 'white')
      const y1 = 3.94, r1 = R + 0.3, r0 = R - 0.3
      g.lathe([[r0, y1], [r1, y1], [r1, y1 + 0.18], [r1 + 0.06, y1 + 0.2], [r1 + 0.06, y1 + 0.4], [r1 + 0.3, y1 + 0.55], [r1 + 0.3, y1 + 0.68]], { seg, crease: 0.3 })
      g.lathe([[r0, y1 + 0.68], [r0, y1]], { seg })
      g.use(M.mosaic, 0x3f6a9a).lathe(Array.from({ length: 8 }, (_, i) => [r0 * cos((PI / 2) * (i / 7)), y1 + 0.68 + 2.2 * sin((PI / 2) * (i / 7))]), { seg, flip: true })
      g.use(M.lead).lathe([[r1 + 0.36, y1 + 0.68], ...Array.from({ length: 10 }, (_, i) => [(r1 + 0.1) * cos((PI / 2) * (i / 9)), y1 + 0.78 + 2.5 * sin((PI / 2) * (i / 9))])], { seg })
      if (L < 2) g.at(0, y1 + 3.25, 0, PI / 2, () => K.cross(g, 1.3))
      if (!L) g.collider(() => {
        g.lathe([[4.75, 0], [4.4, 0.34], [0, 0.34]], { seg: 16 })
        g.lathe([[2.25, 0.3], [2.25, 1.6]], { seg: 16 })
        for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; g.box(R * sin(a), 0.3, R * cos(a), 0.36, 3, 0.36) }
      })
    }))
}
const ngon = (n, r, x = 0, z = 0, off = 0.5) => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * TAU; return [x + r * sin(a), z + r * cos(a)] })
/** The great baptistery: square outside, an octagon with four niches and a dome inside, porch on the west, apse on the east. */
export const BAP = { x: 54.8, z: 35.6, h: 7.45, top: 10.6 }
function baptistery(m) {
  const B = BAP, H = B.h
  const door = { x: H, y: 0, w: 2.4, h: 4.2 }
  ext(m, 'o-baptistery', (g, L) =>
    g.at(B.x, 0, B.z, 0, () => {
      const c = [[-H, H], [H, H], [H, -H], [-H, -H]]
      for (let k = 0; k < 4; k++) {
        const P = plane(c[k], c[(k + 1) % 4]), win = [H - 4.2, H + 4.2, ...(k === 2 ? [] : [])].map((x) => ({ x, y: 5.6, w: 1.3, h: 1.6, arch: 1 }))
        if (k === 0 || k === 2) win.length = 0
        if (k === 1 || k === 3) win.push({ x: H, y: 5.2, w: 1.9, h: 2.4, arch: 1 })
        const hs = k === 0 ? [door] : win
        if (k === 0 && !L) { g.use(...BRICK); skin(g, P, 0, 2 * H, -5, B.top, [door]) }
        else face(g, L, P, 0, 2 * H, -5, B.top, hs, { depth: 0.6, arch: 0.4 })
        if (!L) {
          // Blind arches in recessed brick.
          g.use(M.brick, 0xf0d9c6)
          for (const x of k === 2 ? [2.4, 2 * H - 2.4] : [2.6, H, 2 * H - 2.6]) if (k || x !== H) archivolt(g, P, x, 7.7, 1.75, [[0, 0.0], [0.02, 0.09], [0.5, 0.09], [0.52, 0]], { seg: 16 })
        }
      }
      const ring = [...c, c[0]]
      course(g, L, ring.slice(1), -5, 5.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
      if (L < 2) g.use(M.brick, 0xeed9c8).sweep([[0, -0.5], [0.12, -0.45], [0.12, -0.25], [0.26, -0.22], [0.26, 0], [0, 0.02]], c, { y: B.top, closed: true, crease: 0.2 })
      // Lead slope, octagonal drum with windows, dome.
      g.use(M.lead)
      const e = H + 0.36, o = ngon(8, 6.5), C = [[-e, e], [e, e], [e, -e], [-e, -e]]
      for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
        const a = 6.5 * sin(PI / 8), b = 6.5 * cos(PI / 8)
        g.quad([-e, B.top + 0.03, e], [e, B.top + 0.03, e], [a, 11.7, b], [-a, 11.7, b])
        g.poly([[e, B.top + 0.03, e], [b, 11.7, a], [a, 11.7, b]])
      })
      void C
      for (let k = 0; k < 8; k++) {
        const P = plane(o[k], o[(k + 1) % 8])
        face(g, L, P, 0, P.len, 11.2, 13.9, [{ x: P.len / 2, y: 12.0, w: 1.2, h: 0.9, arch: 1 }], { depth: 0.5, arch: 0.35 })
      }
      if (L < 2) g.use(M.brick, 0xeed9c8).sweep([[0, -0.4], [0.12, -0.35], [0.12, -0.2], [0.24, -0.16], [0.24, 0], [0, 0.02]], o, { y: 13.9, closed: true, crease: 0.2 })
      g.use(M.lead).lathe([[6.75, 13.92], ...Array.from({ length: 9 }, (_, i) => [6.55 * cos((PI / 2) * (i / 8)), 14.1 + 3.3 * sin((PI / 2) * (i / 8))])], { seg: [40, 20, 8][L] })
      g.use(M.brick, 0xeed9c8).lathe([[5.5, 13.88], [6.75, 13.9]], { seg: [40, 20, 8][L] })
      if (L < 2) g.at(0, 17.3, 0, PI / 2, () => K.cross(g, 1.5))
      // Eastern apse.
      const Q = drumOut(0, -H, 2.6, PI / 2, 1.5 * PI)
      const aw = [{ x: Q.len / 2, y: 3.6, w: 1.3, h: 2.0, arch: 1 }]
      face(g, L, Q, 0, Q.len, -5, 7.0, aw, { du: 0.7, depth: 0.5, arch: 0.35 })
      g.use(M.lead).lathe([[2.95, 7.0], [2.4, 7.7], [1.3, 8.4], [0, 8.75]], { z: -H, seg: [24, 12, 6][L], start: PI / 2, sweep: PI })
      // Western porch: two columns between pilasters.
      const pz = H + 3.1, pw = 3.9
      if (L < 2) {
        for (const s of [-1, 1]) g.use(M.proconnesian).box(s * (pw - 0.35), 0, pz - 0.35, 0.7, 4.3, 0.7, { bevel: L ? 0 : 0.02 })
        stone(g, 'white')
        g.sweep([[-0.35, 0], [0.35, 0], [0.35, 0.25], [0.42, 0.28], [0.42, 0.6], [0.62, 0.75], [0.62, 0.88], [-0.35, 0.88], [-0.35, 0]], [[-pw + 0.35, H], [-pw + 0.35, pz - 0.35], [pw - 0.35, pz - 0.35], [pw - 0.35, H]], { y: 4.3, crease: 0.3 })
        stone(g, 'pro').box(0, -0.4, H + 1.7, 2 * pw + 0.5, 0.4, 3.6, { bevel: 0.02 })
      } else g.use(M.proconnesian).box(0, 0, H + 1.55, 2 * pw, 5.1, 3.1)
      g.use(M.rooftile).quad([-pw - 0.35, 5.2, pz + 0.35], [pw + 0.35, 5.2, pz + 0.35], [pw + 0.35, 6.2, H], [-pw - 0.35, 6.2, H])
      for (const s of [-1, 1]) mirror(g, s, 1, () => g.use(...BRICK).poly([[pw, 5.18, pz], [pw, 5.18, H], [pw, 6.1, H]]))
      if (L < 2) g.use(M.planks, 0x9a7654).quad([-pw, 5.16, H], [pw, 5.16, H], [pw, 5.16, pz], [-pw, 5.16, pz])
      if (!L) {
        const P = plane([-H, H], [H, H])
        portal(g, P, door, { w: 0.4, d: 0.18, hood: 0.3 })
        stone(g, 'pro')
        reveal(g, P, door, -1.92, { sill: false })
      }
    }))
  for (const s of [-1, 1]) m.instance('c-atrium', B.x + s * 1.35, 0, B.z + H + 2.75, 0, { scale: [1, 4.3 / 4.81, 1] })
  m.part('o-baptistery-in', IN, (g) =>
    g.at(B.x, 0, B.z, 0, () => {
      const R = 6.0, o = ngon(8, R), zones = [
        { y0: 0, y1: 0.35, kind: 'band', a: 'white', d: 0.045 }, { y0: 0.35, y1: 1.4, kind: 'band', a: 'verde' }, { y0: 1.4, y1: 1.7, kind: 'band', a: 'gia' }, { y0: 1.7, y1: 4.1, kind: 'sheets', a: 'pro', b: 'ros' }, { y0: 4.1, y1: 4.8, kind: 'opus', fillet: false },
      ]
      for (let k = 0; k < 8; k++) {
        // Walls seen from inside run the other way round.
        const P = plane(o[(k + 1) % 8], o[k]), w = P.len, odd = k % 2 === 0, mid = ((k + 1) / 8) * TAU
        if (odd) {
          // Diagonal sides: tall niches.
          const h = { x: w / 2, y: 0, w: 3.0, h: 3.6, arch: 1 }
          revet(g, P, 0, w, zones.map((z) => ({ ...z })), [{ ...h, h: 6 }])
          stone(g, 'white')
          skin(g, P, 0, w, 4.8, 5.2, [])
          g.use(M.goldmosaic)
          skin(g, P, w / 2 - 1.5, w / 2 + 1.5, 3.6, 4.8, [{ ...h, y: 3.6, h: 0, arch: 0.79 }])
          const cx = R * cos(PI / 8) * sin(mid), cz = R * cos(PI / 8) * cos(mid)
          const N = (u, v, d = 0) => { const a = mid + PI / 2 - u / 1.5, r = 1.5 - d; return [cx + r * sin(a), v, cz + r * cos(a)] }
          revet(g, N, 0, PI * 1.5, zones.slice(0, 4).map((z) => ({ ...z, y1: min(z.y1, 3.6) })))
          g.use(M.goldmosaic)
          g.surf(16, 6, (u, v) => { const e = (v * PI) / 2, a = mid + PI / 2 - u * PI; return [cx + 1.5 * cos(e) * sin(a), 3.6 + 1.19 * sin(e), cz + 1.5 * cos(e) * cos(a)] })
        } else {
          const face4 = round((mid / TAU) * 4) % 4, dr = face4 === 0
          const h = dr ? { x: w / 2, y: 0, w: 2.4, h: 4.2 } : { x: w / 2, y: 5.2, w: 1.9, h: 2.4, arch: 1 }
          revet(g, P, 0, w, zones, dr ? [h] : [])
          if (dr) portal(g, P, h, { w: 0.34, hood: 0 })
          stone(g, 'white')
          skin(g, P, 0, w, 4.8, 5.2, [])
        }
        g.use(M.goldmosaic)
        const side = !odd && round((mid / TAU) * 4) % 2 === 1
        const hs = side ? [{ x: w / 2, y: 5.2, w: 1.9, h: 2.4, arch: 1 }] : []
        skin(g, P, 0, w, 5.2, 11.2, hs)
        if (side) reveal(g, P, hs[0], -(H - R * cos(PI / 8) - 0.6))
        const up = { x: w / 2, y: 12.0, w: 1.2, h: 0.9, arch: 1 }
        skin(g, P, 0, w, 11.2, 13.6, [up])
        reveal(g, P, up, -0.05)
      }
      g.use(M.goldmosaic).lathe(Array.from({ length: 12 }, (_, i) => [6.0 * cos((PI / 2) * (i / 11)), 13.6 + 3.2 * sin((PI / 2) * (i / 11))]), { seg: 40, flip: true })
      g.use(M.opusfloor).prism([[-7.3, 7.6], [7.3, 7.6], [7.3, -7.3], [-7.3, -7.3]], -0.1, 0.004)
      // Font: a great basin hewn from one block, with steps inside.
      g.at(0, 0, 0.3, 0, () => {
        g.use(M.proconnesian)
        const oval = (a, b) => Array.from({ length: 36 }, (_, i) => [a * sin((i / 36) * TAU), b * cos((i / 36) * TAU)])
        g.prism(oval(1.25, 1.75), 0, 1.15, { holes: [oval(1.0, 1.5)] })
        g.prism(oval(1.02, 1.52), 0.02, 0.32)
        g.collider(() => g.prism(oval(1.25, 1.75), 0, 1.15))
      })
    }))
  m.collide((g) =>
    g.at(B.x, 0, B.z, 0, () => {
      const o = ngon(8, 6.0), w = (a, b, y0, y1) => g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
      for (let k = 0; k < 8; k++) {
        const a = o[k], b = o[(k + 1) % 8]
        if (k !== 7) w(a, b, 0, 12)
        else { const t = 1.2 / hypot(b[0] - a[0], b[1] - a[1]), p = (s) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)]; w(a, p(0.5 - t), 0, 12); w(p(0.5 + t), b, 0, 12); w(p(0.5 - t), p(0.5 + t), 4.2, 12) }
      }
      const c = [[-H, H], [H, H], [H, -H], [-H, -H]]
      for (let k = 1; k < 4; k++) w(c[k], c[(k + 1) % 4], -1, 10)
      for (const s of [-1, 1]) w([s * 1.2, H], [s * H, H], -1, 10), w([s * 1.2, 5.5], [s * 1.2, H], 0, 4.2)
      g.quad([-pwOf, 0, H + 3.4], [pwOf, 0, H + 3.4], [pwOf, 0, -H], [-pwOf, 0, -H])
      g.dome(0, 13.6, 0, 6, { seg: 12, rows: 3 })
    }))
  K.polykandelon(m, 'pk-bap', { r: 0.9, n: 12, drop: 11.4 })
  K.placeLamp(m, 'pk-bap', B.x, 5.3, B.z, { n: 12 })
  // Water in the font. Where the engine draws real water it takes the plain sheet away.
  const pool = Array.from({ length: 36 }, (_, i) => [B.x + 1.01 * sin((i / 36) * TAU), B.z + 0.3 + 1.51 * cos((i / 36) * TAU)])
  m.extra('water', [{ poly: pool, y: 0.86, sky: false, ripple: 0.15, drips: false }])
  m.part('water', { shadow: false, interior: true, far: 60 }, (g) => { const p = pool.map(([x, z]) => [x, 0.84, z]); g.use(M.blackmarble, 0x4a6a66).poly(g.newell(p)[1] > 0 ? p : p.reverse()) })
  m.volume([B.x - 7, -0.5, B.z - 7], [B.x + 7, 17, B.z + 7.4], 0.9)
}
const pwOf = 4.1
/** The treasury, older than Justinian's church: a round building in two storeys under a dome. */
export const SKEUO = { x: -53.2, z: -29.5, r: 6.7, y: 0.35 }
function skeuophylakion(m) {
  const S = SKEUO
  ext(m, 'o-skeuophylakion', (g, L) =>
    g.at(S.x, S.y, S.z, 0, () => {
      const seg = [48, 24, 12][L], P = drumOut(0, 0, S.r, 0, TAU), at = (a) => ((a / TAU + 1) % 1) * P.len
      const door = { x: at(PI / 2), y: 0, w: 1.9, h: 3.0, arch: 1 }
      const low = Array.from({ length: 12 }, (_, i) => i).filter((i) => i % 3 === 1 || i % 3 === 2).map((i) => ({ x: at(((i + 0.0) / 12) * TAU), y: 3.6, w: 0.9, h: 1.3, arch: 1 }))
      const up = Array.from({ length: 12 }, (_, i) => ({ x: at(((i + 0.5) / 12) * TAU), y: 8.0, w: 1.0, h: 1.3, arch: 1 }))
      const clear = (h) => abs(h.x - door.x) > 2 && h.x > 0.8 && h.x < P.len - 0.8
      g.use(M.bands, 0xfff6ea)
      if (!L) skin(g, P, 0, P.len, -1.5, 3.55, [door], { du: 0.9, dv: 3 })
      else skin(g, P, 0, P.len, -1.5, 3.55, [], { du: 1.8, dv: 9 })
      face(g, L, P, 0, P.len, 3.55, 6.6, low.filter(clear), { mat: [M.bands, 0xfff6ea], du: 0.9, depth: 0.5, arch: 0.3 })
      face(g, L, P, 0, P.len, 6.6, 10.6, up.filter(clear), { du: 0.9, depth: 0.5, arch: 0.35 })
      if (!L) {
        g.use(M.brick, 0xf3dccb)
        reveal(g, P, door, -0.7, { sill: false })
        stone(g, 'white')
        archivolt(g, P, door.x, door.h, door.w / 2, [[0, 0], [0.02, 0.07], [0.2, 0.09], [0.26, 0.04], [0.32, 0]], { legs: door.h, seg: 16 })
        const q = P(door.x, 0, -0.55)
        g.at(q[0], 0, q[2], PI / 2, () => K.doors(g, 1.9, 3.95, { open: 0.02, mat: M.bronze, tint: 0xb8925f, panels: 4 }))
      }
      if (L < 2) {
        g.use(M.marble, 0xe4dccb).lathe([[S.r, 6.5], [S.r + 0.2, 6.6], [S.r + 0.2, 6.8], [S.r, 6.85]], { seg, crease: 0.3 })
        g.use(M.brick, 0xeed9c8).lathe([[S.r, 10.1], [S.r + 0.12, 10.15], [S.r + 0.12, 10.35], [S.r + 0.28, 10.4], [S.r + 0.28, 10.62], [S.r, 10.64]], { seg, crease: 0.2 })
      }
      g.use(M.lead).lathe([[S.r + 0.4, 10.62], ...Array.from({ length: 11 }, (_, i) => [(S.r + 0.05) * cos((PI / 2) * (i / 10)), 10.8 + 3.7 * sin((PI / 2) * (i / 10))])], { seg })
      if (L < 2) g.at(0, 14.4, 0, PI / 2, () => K.cross(g, 1.4))
      stone(g, 'pro').box(S.r + 0.6, -0.5, 0, 1.6, 0.5, 2.8, { bevel: L ? 0 : 0.02 })
      stone(g, 'pro').box(S.r + 1.2, -0.7, 0, 1.6, 0.5, 3.4, { bevel: L ? 0 : 0.02 })
      if (!L) g.collider(() => { g.lathe([[S.r, -1.5], [S.r, 10]], { seg: 20 }); g.box(S.r + 0.6, -0.5, 0, 1.6, 0.5, 2.8); g.box(S.r + 1.2, -0.7, 0, 1.6, 0.5, 3.4) })
    }))
}
export function outside(m) {
  atrium(m)
  phiale(m)
  baptistery(m)
  skeuophylakion(m)
}
