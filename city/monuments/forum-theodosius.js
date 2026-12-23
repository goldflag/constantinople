// Forum of Theodosius or Forum Tauri, the largest square of the city, dedicated in 393 on the third hill.
// Local axes: −Z north. The Mese comes in at the east side (+X) and leaves through the triumphal arch in the west.
// Sources: Naumann, "Neue Beobachtungen am Theodosiusbogen und Forum Tauri", IstMitt 26 (1976); Bauer (1996), 187–203; Müller-Wiener, Bildlexikon
// (1977), 258–65; Berger, Patria (1988), 323–32; Theophanes (fall of the statue 478/480); Mango, Développement urbain (1985), 43–4.
// Fixed points: arch fragments at the west side, column site after the plan. Outline of the square, basilica and fountain are conjecture.
import { leaves } from './forums/bronze.js'
import { M } from '../kit/materials.js'
import { PI, abs, min, random } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as A from './forums/arch.js'
import * as S from './forums/sculpt.js'
import { basin, historiated, one, pavement, pool, surface, BED, jet, mask } from './forums/monument.js'
import { stoa, stoaCourt } from './forums/stoa.js'
import { turned } from './forums/turn.js'
import { statue } from './forums/figures.js'
import { blocks, faced } from './walls/marble.js'

export default function build(model) {
  const m = turned(model, 0, 0.34), rand = random(393), Y = -0.34
  const kit = stoa(m, 'stoa', { L: 4, D: 9, h: 8.0, r: 0.45, steps: 2, drop: 5, kinds: ['wall', 'door', 'gate'], shaft: M.proconnesian, dado: [M.verde, M.rosso], paint: 0xd8b48c, last: 3000 })
  const every = (n, k, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 'door']).filter(([i]) => i % k === f))
  const none = (a, b) => Object.fromEntries(Array.from({ length: b - a }, (_, i) => [a + i, null]))
  const X = 72, Z = 60
  // north: gate to the road at x = −6, fountain wall between x = 24 and 60; south: basilica in the west half, gate at x = 20
  stoaCourt(m, kit, [-X, -Z, X, Z], {
    n: { ...every(36, 6, 2), 16: 'gate', ...none(24, 33) },
    s: { ...every(36, 6, 3), 12: 'gate', ...none(15, 36) },
    e: { ...every(30, 6, 4), ...none(18, 24) },
    w: { ...every(30, 6, 1), ...none(0, 8) },
  })
  pavement(m, 'paving', [-81.6, -Z - 0.4, 81.8, Z + 0.4], Y, { cell: 15, band: 0.8, line: M.rosso, lineTint: 0xc4bab4 })
  // ---------------------------------------------------------------- the arch: sixteen columns shaped like the club of Hercules, gripped by hands
  const xa = -76, za = 44, H = 11.4, up = 11.9
  const eyes = A.peacock(13, 8, 0.075, { taper: -0.07, tint: 0xf0e8da })
  A.column(m, 'club', { h: H, r: 0.62, pedestal: 1.5, cap: 1.5, kind: 'fine', taper: -0.07, last: 1500, reach: [13, 55, 240], pattern: (g, r, y0, h, level) => {
    eyes(g, r, y0, h, level)
    if (level < 2) { const c = level ? 0.1 : 0.036; g.at(0, y0 + 1.55, 0, 0, () => S.sculpt(g.use(M.marble, 0xf2eadc), S.grip(r * 1.05, 0.52), [-1.25, -0.95, -1.3], [1.25, 0.85, 1.25], c)) }
  } })
  const us = [-12.9, -5.3, 5.3, 12.9], W = 29.8, T = 6.4
  for (const u of us) for (const a of [-1, 1]) for (const b of [-1, 1]) m.instance('club', xa + b * 2.05, Y, za + u + a * 1.25, b > 0 ? PI / 2 : -PI / 2)
  const body = (level) => (g) => {
    const seg = [26, 12, 6][level], top = 6.3
    g.use(M.marble, 0xf0e8da)
    for (const u of us) { // foundations and blocks over each group of four columns
      g.box(u, 0, 0, 4.7, 0.3, 6.3, { bevel: level ? 0 : 0.03 })
      g.box(u, H, 0, 4.4, up - H + 0.04, T + 0.24, { bevel: level ? 0 : 0.03 })
    }
    const o = [{ x: W / 2, y: up, w: 6.4, h: 0.02, arch: 1 }, { x: W / 2 - 9.1, y: up, w: 3.4, h: 0.02, arch: 1 }, { x: W / 2 + 9.1, y: up, w: 3.4, h: 0.02, arch: 1 }]
    g.at(-W / 2, 0, T / 2, 0, () => faced(g, W, up, top, T, o, { L: level, back: false, seed: 393, soil: 0, seg, mats: { reveal: [M.marble, 0xece4d6, 0.95, 0.85] } }))
    g.at(W / 2, 0, -T / 2, PI, () => blocks(g, W, up, up + top, { L: level, holes: o.map((q) => ({ ...q, x: W - q.x, y: q.y - 1, h: q.h + 1 })), seed: 394, soil: 0 }))
    g.use(M.marble, 0xf2eadc)
    for (const u of us) g.quad([u - 2.2, H, T / 2 + 0.1], [u - 2.2, H, -T / 2 - 0.1], [u + 2.2, H, -T / 2 - 0.1], [u + 2.2, H, T / 2 + 0.1])
    for (const f of [0, PI]) g.at(0, 0, 0, f, () => {
      const z = T / 2
      if (level < 2) {
        for (const q of o) { g.use(M.marble, 0xf2eadc).arch(q.x - W / 2, up, z, q.w / 2, q.w > 5 ? 0.75 : 0.5, 0.16, { seg, soffit: false }).arch(q.x - W / 2, up, z, q.w / 2 + (q.w > 5 ? 0.75 : 0.5), 0.13, 0.26, { seg, soffit: false }); g.box(q.x - W / 2, up + q.w / 2 - 0.1, z + 0.12, 0.6, 1.05, 0.5, { bevel: 0.05, skip: 'back' }) }
        for (const u of [-14.2, -5.6, 5.6, 14.2]) g.box(u, up, z + 0.05, 0.9, top - 1.9, 0.22, { bevel: level ? 0 : 0.03, skip: 'back' })
        // reliefs of soldiers in the spandrels
        for (const s of [-1, 1]) g.with(M.carved, 0xf0e8da, () => g.box(s * 9.1, up + 2.35, z + 0.05, 5.6, 1.7, 0.14, { bevel: 0.03, skip: 'back' }))
      }
    })
    const ring = [[-W / 2, T / 2], [W / 2, T / 2], [W / 2, -T / 2], [-W / 2, -T / 2]]
    g.use(M.marble, 0xf2eadc)
    if (level < 2) {
      g.sweep(P.prof('architrave', 0.55, 0.3), ring, { y: up + top - 1.75, closed: true })
      g.with(M.carved, 0xf0e8da, () => g.sweep([[0.03, 0], [0.03, 0.5]], ring, { y: up + top - 1.2, closed: true }))
      g.sweep(P.prof('cornice', 0.72, 0.85), ring, { y: up + top - 0.72, closed: true })
    } else g.box(0, up + top - 0.9, 0, W + 1.3, 0.9, T + 1.3)
    g.box(0, up + top, 0, W - 1.2, 2.5, T - 1.0, { bevel: level ? 0 : 0.04 })
    if (level < 2) { g.sweep(P.prof('cornice', 0.4, 0.4), ring.map(([a, b]) => [a * 0.96, b * 0.843]), { y: up + top + 2.1, closed: true }); for (const f of [0, PI]) g.at(0, 0, 0, f, () => g.box(0, up + top + 0.35, T / 2 - 0.46, 12, 1.6, 0.14, { bevel: 0.03, skip: 'back' })) }
    // coffers
    if (!level) for (const q of o) { const r = q.w / 2, n = 9; for (let i = 0; i <= n; i++) { const a = (PI * i) / n; g.at(q.x - W / 2 + r * Math.cos(a) * 0.985, up + r * Math.sin(a) * 0.985, 0, 0, () => g.box(0, -0.06, 0, 0.14, 0.12, T - 0.08, { bevel: 0.02 }), { roll: a - PI / 2 }) } for (let j = 0; j < 6; j++) g.at(q.x - W / 2, up, -T / 2 + 0.1 + j * ((T - 0.2) / 5), 0, () => g.arch(0, 0, 0.07, r - 0.12, 0.13, 0.14, { seg: 24 })) }
  }
  one(m, 'arch', xa, Y, za, PI / 2, [[70, body(0)], [280, body(1)], [1e9, body(2)]], { shadow: 1 })
  statue(m, 'cuirass', 'cuirass', { tint: 0xd0b888 })
  statue(m, 'orator', 'orator', { mat: M.marble, tint: 0xf0e8da })
  statue(m, 'sage', 'sage', { tint: 0xc4ae84 })
  statue(m, 'nude', 'nude', { mat: M.marble, tint: 0xf2eadc })
  for (const u of [-11, 0, 11]) m.instance('cuirass', xa, Y + up + 8.8, za + u, PI / 2, { scale: u ? 2.0 : 2.4 }) // Arcadius, Theodosius, Honorius
  // ---------------------------------------------------------------- column of Theodosius
  historiated(m, 'column', -12, Y, -22, { ped: 8.2, pw: 6.2, H: 29, r0: 2.2, r1: 1.95, n: 12, seed: 393, steps: 4, door: 2 })
  // ---------------------------------------------------------------- the bronze horseman of the Tauros
  statue(m, 'horseman', 'rider', { tint: 0xc8b080, reach: [30, 90, 280] })
  m.instance('horseman', 32, Y + 6.3, -12, -PI / 2 + 0.3, { scale: 2.1 })
  one(m, 'horse-base', 32, Y, -12, -PI / 2 + 0.3, [0, 1].map((l) => [l ? 1e9 : 60, (g) => { g.use(M.marble, 0xe8dcca).box(0, 0, 0, 5.4, 0.34, 7.8, { bevel: l ? 0 : 0.03 }).box(0, 0.34, 0, 4.6, 0.34, 7.0, { bevel: l ? 0 : 0.03 }); g.at(0, 0.68, 0, 0, () => S.pedestal(g, 2.6, 5.62, 4.9, { mat: M.marble, tint: 0xece2d2 })) }]))
  m.collide((g) => g.at(32, Y, -12, -PI / 2 + 0.3, () => g.box(0, 0, 0, 5.4, 0.34, 7.8).box(0, 0.34, 0, 4.6, 5.9, 7.0)))
  // ---------------------------------------------------------------- nymphaeum: end of the line from the aqueduct of Valens
  const nx = 42, nw = 35.6
  A.column(m, 'nym-low', { h: 6.2, r: 0.36, shaft: M.verde, kind: 'fine', last: 900, reach: [14, 45, 160] })
  A.column(m, 'nym-up', { h: 4.6, r: 0.26, shaft: M.giallo, tint: 0xf4e8d4, last: 900, solid: null })
  statue(m, 'nymph', 'lady', { mat: M.marble, tint: 0xf0e8da })
  statue(m, 'muse', 'muse', { mat: M.marble, tint: 0xeee4d4 })
  const n = 9, step = nw / n, zf = -Z - 3.5
  const front = (level) => (g) => {
    const o = Array.from({ length: n }, (_, i) => [{ x: (i + 0.5) * step, y: 2.0, w: 2.1, h: 2.5, arch: i % 2 ? 0.35 : 1, back: false, depth: 1.0, mat: [M.mosaic, 0x6a98a8] }, { x: (i + 0.5) * step, y: 9.2, w: 1.7, h: 1.9, arch: i % 2 ? 1 : 0.35, back: false, depth: 0.8, mat: [M.mosaic, 0xb89a60] }]).flat()
    g.use(M.marble, 0xf0e8da).at(-nw / 2, 0, 0, 0, () => faced(g, nw, 0, 13.4, 2.2, o, { L: level, seed: 368, seg: level ? 6 : 14, mats: { back: [M.bands, 0xeadfcd], reveal: [M.mosaic, 0xc8b070] } }))
    g.use(M.marble, 0xf4ecde)
    for (const [y, h, d] of [[6.9, 1.0, 1.5], [12.4, 0.9, 1.1]]) {
      if (level < 2) g.sweep([[0, 0], [d, 0], [d, h * 0.3], [d + 0.06, h * 0.34], [d + 0.06, h * 0.6], [d + 0.3, h * 0.72], [d + 0.34, h * 0.86], [d + 0.42, h], [0, h]], [[-nw / 2, 0], [nw / 2, 0]], { y })
      else g.box(0, y, d / 2 + 0.1, nw, h, d + 0.2)
    }
    if (level < 2) {
      g.use(M.rosso, 0xffffff).quad([-nw / 2, 1.0, 0.02], [nw / 2, 1.0, 0.02], [nw / 2, 1.75, 0.02], [-nw / 2, 1.75, 0.02])
      for (let i = 0; i < n; i++) {
        const x = -nw / 2 + (i + 0.5) * step
        g.use(M.marble, 0xf6eee0).box(x, 1.82, 0.12, 2.6, 0.18, 0.4, { bevel: 0.03, skip: 'back' }).box(x, 9.02, 0.1, 2.2, 0.18, 0.34, { bevel: 0.03, skip: 'back' })
        g.use(M.marble, 0xe6dccb).box(x, 2.0, -0.47, 0.98, 0.14, 0.86, { bevel: level ? 0 : 0.02, skip: 'bottom' }).box(x, 9.2, -0.38, 0.84, 0.1, 0.72, { bevel: level ? 0 : 0.02, skip: 'bottom' })
        mask(g, x, 1.38, 0.03, 1.2, level)
        jet(g, [[x, 1.28, 0.23], [x, 1.22, 0.48], [x, 1.02, 0.72], [x, 0.72, 0.88]], 0.014)
      }
    }
    // podium under the columns, long basin with overflow kerb
    for (let i = 0; i <= n; i++) g.use(M.marble, 0xece2d2).box(-nw / 2 + 0.4 + (i * (nw - 0.8)) / n, 0, 0.95, 1.15, 0.98, 1.1, { bevel: level ? 0 : 0.03 })
    g.use(M.marble, 0xeee4d4).box(0, 0, 4.4, nw, 1.0, 0.5, { bevel: level ? 0 : 0.04 }).box(0, 0, 4.8, nw, 0.36, 0.7, { bevel: level ? 0 : 0.04 })
    for (const s of [-1, 1]) g.box(s * (nw / 2 - 0.25), 0, 2.2, 0.5, 1.0, 4.4, { bevel: level ? 0 : 0.04 })
    g.use(M.marble, BED, 1, 1).quad([-nw / 2 + 0.4, 0.74, 4.2], [nw / 2 - 0.4, 0.74, 4.2], [nw / 2 - 0.4, 0.74, 0], [-nw / 2 + 0.4, 0.74, 0])
  }
  one(m, 'nymphaeum', nx, Y, zf, 0, [[60, front(0)], [240, front(1)], [1e9, front(2)]], { shadow: 1 })
  for (let i = 0; i <= n; i++) { const x = nx - nw / 2 + 0.4 + (i * (nw - 0.8)) / n; m.instance('nym-low', x, Y + 0.98 - 0.28, zf + 0.95).instance('nym-up', x, Y + 7.9, zf + 0.8) }
  for (let i = 0; i < n; i++) { const x = nx - nw / 2 + (i + 0.5) * step; m.instance(i % 2 ? 'nymph' : 'muse', x, Y + 2.14, zf - 0.47, 0, { scale: 1.15 }).instance(i % 2 ? 'nude' : 'nymph', x, Y + 9.3, zf - 0.38, 0, { scale: 0.98 }) }
  m.collide((g) => { g.box(nx, Y, zf + 2.4, nw, 1.0, 5.2).box(nx, Y, zf - 1.1, nw, 6, 2.2) })
  // ---------------------------------------------------------------- basilica of Theodosius on the south side: long hall with clerestory behind a tall porch
  A.column(m, 'bas-col', { h: 8.6, r: 0.55, shaft: M.rosso, tint: 0xf0e4dc, kind: 'composite', last: 1500, reach: [18, 60, 220] })
  const bx = -26, bw = 68, bd = 20, zb = 48.6, k = 12
  const hall = (level) => (g) => {
    const h1 = 10.8, h2 = 17.2, zw = -5.2, seg = level ? 6 : 12 // frame: +Z to the square, porch columns at z = 0
    g.use(M.marblefloor, 0xf4eadb).quad([-bw / 2 - 0.35, 0.52, 0.8], [bw / 2 + 0.35, 0.52, 0.8], [bw / 2 + 0.35, 0.52, zw], [-bw / 2 - 0.35, 0.52, zw])
    for (let i = 0; i < 3; i++) g.use(M.marble, 0xece2d1).box(0, i * 0.173, 0.6 + (2 - i) * 0.18, bw + 0.7 + (2 - i) * 0.7, 0.173, 0.9 + (2 - i) * 0.36, { bevel: level ? 0 : 0.014, skip: 'bottom' })
    const doors = [-22, -11, 0, 11, 22].map((x) => ({ x: x + bw / 2, y: 0.53, w: x ? 2.2 : 3.2, h: x ? 4.2 : 5.6 }))
    const win = Array.from({ length: 12 }, (_, i) => ({ x: (i + 0.5) * (bw / 12), y: 7.0, w: 1.6, h: 1.4, arch: 1 })).filter((q) => doors.every((d) => abs(d.x - q.x) > 0.3))
    g.use(M.marble, 0xf0e8da).at(-bw / 2, 0, zw, 0, () => faced(g, bw, 0.52, h1 - 0.5, 0.9, [...doors, ...win], { L: level, seed: 401, seg, mats: { back: [M.plaster, 0x8a7a66] } }))
    for (const d of doors) { const x = d.x - bw / 2; g.at(x, 0.53, zw - 0.45, 0, () => leaves(g, d.w, d.h, { rows: 4, level })); if (level < 2) { for (const s of [-1, 1]) { g.use(M.porphyry, 0xd0b4b0).box(x + s * (d.w / 2 + 0.2), 0.53, zw + 0.06, 0.4, d.h, 0.24, { skip: 'back' }); } g.use(M.marble, 0xf6eee0).box(x, 0.53 + d.h, zw + 0.1, d.w + 1.2, 0.5, 0.4, { bevel: 0.05, skip: 'back' }) } }
    for (const q of win) g.use(M.window, 0xf0f4f0).quad([q.x - bw / 2 - 0.8, 7, zw - 0.3], [q.x - bw / 2 + 0.8, 7, zw - 0.3], [q.x - bw / 2 + 0.8, 9.2, zw - 0.3], [q.x - bw / 2 - 0.8, 9.2, zw - 0.3])
    if (level < 2) for (let i = 0; i < k; i++) { const x = -bw / 2 + ((i + 0.5) * bw) / k; if (doors.some((d) => abs(d.x - bw / 2 - x) < d.w / 2 + 1.3)) continue; g.use(i % 2 ? M.verde : M.rosso, 0xffffff).box(x, 1.4, zw + 0.02, 1.9, 3.6, 0.06, { skip: 'back' }) }
    // porch
    g.use(M.marble, 0xf4ecde).sweep([[0.55, 0], [0.55, 0.3], [0.62, 0.32], [0.62, 0.62], [0.72, 0.74], [0.64, 0.76], [0.64, 1.2], [0.8, 1.26], [0.9, 1.42], [1.3, 1.5], [1.3, 1.66], [1.5, 1.9], [-0.55, 1.9], [-0.55, 0]], [[-bw / 2 + 0.55, zw], [-bw / 2 + 0.55, 0], [bw / 2 - 0.55, 0], [bw / 2 - 0.55, zw]], { y: 9.12, crease: 0.4 })
    g.use(M.planks, 0xe0c8a8, 1, 0.8).quad([-bw / 2, 9.7, zw], [bw / 2, 9.7, zw], [bw / 2, 9.7, 0], [-bw / 2, 9.7, 0])
    A.tiled(g.use(M.rooftile, 0xf2dccb), [-bw / 2 - 0.4, 11.05, 1.5], [bw / 2 + 0.4, 11.05, 1.5], [bw / 2 + 0.4, 13.1, zw - 2.2], [-bw / 2 - 0.4, 13.1, zw - 2.2], { relief: 1 - min(1, level) })
    // nave walls with clerestory, back aisle, gables and roof
    const za0 = zw - 2.2, za1 = -bd + 1
    g.use(M.bands, 0xeadfcd)
    const cl = Array.from({ length: 14 }, (_, i) => ({ x: (i + 0.5) * (bw / 14), y: 13.7, w: 1.9, h: 1.3, arch: 1, back: false, depth: 0.25, mat: [M.window, 0xf0f4f0] }))
    g.at(-bw / 2, 0, za0, 0, () => g.wall(bw, 10, h2 - 10, 0.8, cl, { seg, caps: false }))
    g.at(bw / 2, 0, za1, PI, () => g.wall(bw, -5, h2 + 5, 0.8, cl, { seg, caps: false }))
    for (const s of [-1, 1]) {
      g.use(M.bands, 0xeadfcd).shape([[za0 + 2.2, -5], [za1, -5], [za1, h2], [(za0 + za1) / 2, h2 + 3.2], [za0, h2], [za0, 13.0], [za0 + 2.2, 12.4]].map(([z, y]) => [-s * z, y]), [], (a, b) => [s * (bw / 2), b, -s * a])
      g.use(M.marble, 0xf0e8da).at(s * (bw / 2 + 0.05), h2, (za0 + za1) / 2, (s * PI) / 2, () => g.sweep([[0, 0], [0.5, 0.05], [0.6, 0.3], [0, 0.35]], [[(za0 - za1) / -2 - 0.3, 0], [(za0 - za1) / 2 + 0.3, 0]], { y: -0.2 }))
    }
    g.use(M.rooftile, 0xf2dccb)
    const zr = (za0 + za1) / 2
    A.tiled(A.tiled(g, [-bw / 2 - 0.5, h2 + 0.05, za0 + 0.7], [bw / 2 + 0.5, h2 + 0.05, za0 + 0.7], [bw / 2 + 0.5, h2 + 3.5, zr], [-bw / 2 - 0.5, h2 + 3.5, zr], { relief: 1 - min(1, level) }), [bw / 2 + 0.5, h2 + 0.05, za1 - 0.7], [-bw / 2 - 0.5, h2 + 0.05, za1 - 0.7], [-bw / 2 - 0.5, h2 + 3.5, zr], [bw / 2 + 0.5, h2 + 3.5, zr], { relief: 1 - min(1, level) })
    if (level < 2) g.use(M.marble, 0xf0e8da).sweep(P.prof('cornice', 0.5, 0.45), [[-bw / 2, za0], [bw / 2, za0]], { y: h2 - 0.45 })
  }
  one(m, 'basilica', bx, Y, zb, PI, [[70, hall(0)], [280, hall(1)], [1e9, hall(2)]], { shadow: 1 })
  for (let i = 0; i <= k; i++) m.instance('bas-col', bx + bw / 2 - 0.55 - (i * (bw - 1.1)) / k, Y + 0.52, zb, PI)
  m.collide((g) => g.at(bx, Y, zb, PI, () => { for (let i = 0; i < 3; i++) g.box(0, i * 0.173, -2.3 + (2 - i) * 0.18, bw + 0.7 + (2 - i) * 0.7, 0.173, 6.7 + (2 - i) * 0.36); g.box(0, 0.52, -12.6, bw, 8, 14.8) }))
  // the corner between the arch and the basilica
  m.part('corner-wall', { solid: true, far: 2500 }, (g) => g.use(M.bands, 0xeadfcd).box(-70.4, -5, 64.5, 20.8, 14, 0.9).use(M.marble, 0xece2d1).box(-70.4, 9, 64.5, 21, 0.25, 1.2).box(-80.6, -5, 61.8, 0.6, 14.2, 4.6))
  // ---------------------------------------------------------------- statues
  m.proto('base', [{ far: 60, build: (g) => S.pedestal(g, 0.95, 1.5, 0.95, { mat: M.marble, tint: 0xeee5d6 }) }, { build: (g) => g.use(M.marble, 0xeee5d6).box(0, 0, 0, 0.95, 1.5, 0.95) }], { solid: 'box' })
  const put = (x, z, yaw) => { m.instance('base', x, Y, z, yaw); m.instance(rand.pick(['orator', 'cuirass', 'nude', 'nymph', 'sage']), x, Y + 1.5, z, yaw + rand.range(-0.2, 0.2), { scale: 1.1 }) }
  for (let x = -64; x < 20; x += 14) if (abs(x + 6) > 5) put(x, -Z + 3.2, 0)
  for (let z = -48; z < 20; z += 14) put(-X + 3.2, z, PI / 2)
  for (let z = -48; z < 8; z += 14) put(X - 3.2, z, -PI / 2)
  one(m, 'fountain', 30, Y, 26, 0, [0, 1, 2].map((l) => [[45, 160, 900][l], (g) => { basin(g, 4.4, 0.9, { level: l }); g.use(M.marble, 0xe4d8c4).lathe([[0.55, 0.3], [0.4, 0.8], [0.3, 1.6], [0.5, 1.9], [1.5, 2.2], [1.6, 2.32], [1.45, 2.3], [0.3, 2.05], [0.2, 2.7], [0.12, 2.9], [0, 2.9]], { seg: l ? 12 : 36 }) }]))
  m.collide((g) => g.lathe([[4.6, 0], [4.6, 3]], { x: 30, y: Y, z: 26, seg: 16 }))
  m.extra('water', [pool(30, Y, 26, 4.4, 0.9), surface([[nx - nw / 2 + 0.5, zf], [nx + nw / 2 - 0.5, zf], [nx + nw / 2 - 0.5, zf + 4.15], [nx - nw / 2 + 0.5, zf + 4.15]], Y + 0.77)])
  m.zone('Forum of Theodosius', [[-81, -69], [81, -69], [81, 69], [-81, 69]], -3, 70)
  m.stop('forum', { title: 'Forum Tauri', x: 58, y: Y, z: 22, yaw: -PI / 2 + 0.24, pitch: 0.1, note: 'Theodosius I rebuilt this square, the largest in the city, on the model of the Forum of Trajan in Rome.' })
  m.stop('arch', { title: 'Arch of Theodosius', x: -56, y: Y, z: 40, yaw: -PI / 2 - 0.16, pitch: 0.2, note: 'The columns are carved as clubs of Hercules held by a fist; blocks of them still lie beside the modern street.' })
  m.stop('column', { title: 'Column of Theodosius', x: 0, y: Y, z: -10, yaw: -PI / 4, pitch: 0.5, note: 'Reliefs of the wars against the Goths wind up the shaft; the emperor on top fell in an earthquake about 480.' })
}
