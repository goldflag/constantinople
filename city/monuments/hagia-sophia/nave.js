// The nave: piers and their revetment, side arcades, exedrae, cornices, window walls, and all vaults from the great arches up.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, acos, asin, atan2, ceil, clamp, cos, hypot, lerp, max, min, pow, round, sin, smooth, sqrt } from './math.js'
import { D, DOME, EXEDRA, BEMA, NAVE_COLS, GAL_COLS, EX_COLS, EX_GAL, exedra, semi } from './dims.js'
import { DOORS, WIN } from './openings.js'
import { annulus, archivolt, bar, crossOn, decal, disc, drumIn, fillet, four, halo, mirror, opus, patch, plane, reveal, skin, stone, tile, topOf, tunnel } from './lib.js'
import { column } from './columns.js'
import { basis, clip, revet } from './marbles.js'
import { field, fields } from './silver.js'
import { border, vine } from './mosaic.js'

const IN = { interior: true }
// ---------------------------------------------------------------- revetment schemes, from the skirting to each cornice
const LOW = [
  { y0: 0, y1: 0.34, kind: 'band', a: 'white', d: 0.05 },
  { y0: 0.34, y1: 1.5, kind: 'band', a: 'verde', len: 1.9 },
  { y0: 1.5, y1: 1.95, kind: 'band', a: 'gia', len: 1.6 },
  { y0: 1.95, y1: 4.35, kind: 'sheets', a: 'ros', b: 'pro' },
  { y0: 4.35, y1: 4.8, kind: 'band', a: 'gia', len: 1.6 },
  { y0: 4.8, y1: 7.7, kind: 'panels', a: 'por', b: 'pro', c: 'verde' },
  { y0: 7.7, y1: 8.15, kind: 'band', a: 'gia', len: 1.6 },
  { y0: 8.15, y1: 10.75, kind: 'sheets', a: 'ros', b: 'verde' },
  { y0: 10.75, y1: 11.2, kind: 'band', a: 'gia', len: 1.6 },
  { y0: 11.2, y1: D.C1, kind: 'opus', fillet: false },
]
const HIGH = [
  { y0: D.F2, y1: 13.85, kind: 'band', a: 'white' },
  { y0: 13.85, y1: 14.95, kind: 'band', a: 'verde', len: 1.9 },
  { y0: 14.95, y1: 17.6, kind: 'panels', a: 'verde', b: 'ros', c: 'por' },
  { y0: 17.6, y1: 18.0, kind: 'band', a: 'gia', len: 1.6 },
  { y0: 18.0, y1: 20.5, kind: 'sheets', a: 'pro', b: 'ros' },
  { y0: 20.5, y1: 20.9, kind: 'band', a: 'gia', len: 1.6 },
  { y0: 20.9, y1: D.C2, kind: 'opus', ground: 'blk', set: ['gia', 'verde', 'white'], fillet: false },
]
export const zonesLow = LOW, zonesHigh = HIGH

/** Plan of the nave wall for one quarter (x > 0, z > 0), walked from the cross axis outwards. */
export function navePath(west) {
  const p = [[D.AX, 0], [D.AX, D.CR], [D.CR, D.CR], [D.CR, D.PE]]
  p.push(semi(5))
  for (let i = 1; i < 20; i++) p.push(exedra((PI * i) / 20))
  p.push(semi(55), [D.BR, BEMA.z])
  if (west) p.push([D.BR, D.EZ], [0, D.EZ])
  else {
    p.push([D.BR, D.AZ - 0.3]) // cut across the small step before the apse; see bema() for the filling
    for (let i = 0; i <= 12; i++) p.push([D.AP * cos((i * PI) / 24), D.AZ + D.AP * sin((i * PI) / 24)])
  }
  return p
}
/** Carved cornice: bead and fascia, a slanting face with acanthus, a plain top edge that carries the lamplighters' walk. */
export function cornice(g, path, y, h, o = {}) {
  const e = o.out ?? h * 0.95
  stone(g, 'white')
  g.sweep([[-0.1, 0], [e * 0.1, 0], [e * 0.1, h * 0.09], [e * 0.16, h * 0.12], [e * 0.19, h * 0.17], [e * 0.16, h * 0.21], [e * 0.2, h * 0.24]], path, { y, ...o })
  g.use(M.carved, 0xf4eee2).sweep([[e * 0.2, h * 0.24], [e * 0.42, h * 0.44], [e * 0.8, h * 0.68]], path, { y, ...o })
  stone(g, 'white')
  g.sweep([[e * 0.8, h * 0.68], [e * 0.86, h * 0.7], [e * 0.86, h * 0.77], [e, h * 0.8], [e, h * 0.98], [e * 0.97, h], [-0.1, h]], path, { y, ...o, crease: 0.4 })
}
/** Arcade on a surface: arches springing at y0 from the capitals, wall up to y1, depth d. */
export function arcade(g, P, u0, u1, y0, y1, centres, r, d, { stilt = 0.12, front, back, soffit, rise = 1, du, seg = 18, band = true } = {}) {
  const holes = centres.map((c) => (Array.isArray(c) ? { x: c[0], y: y0, w: c[1] * 2, h: stilt, arch: c[2] ?? rise } : { x: c, y: y0, w: r * 2, h: stilt, arch: rise }))
  front(g)
  skin(g, P, u0, u1, y0, y1, holes, { du, dv: du ? 2 : undefined, seg })
  back(g)
  skin(g, P, u0, u1, y0, y1, holes, { du, dv: du ? 2 : undefined, seg, d: -d, flip: true })
  const edges = [u0, ...holes.flatMap((h) => [h.x - h.w / 2, h.x + h.w / 2]).sort((a, b) => a - b), u1]
  stone(g, 'white')
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 0.02) g.surf(P.flat ? 1 : 2, 1, (s, t) => P(lerp(edges[i], edges[i + 1], s), y0, lerp(-d, 0, t)))
  for (const h of holes) {
    soffit(g)
    reveal(g, P, h, -d, { sill: false, seg })
    if (!band) continue
    // Raised ribs on the soffit and a moulded archivolt.
    stone(g, 'white')
    const q = (f, k) => g.surf(seg, 1, (s, t) => {
      const a = PI * s, R = h.w / 2 - k, dd = -d * lerp(f - 0.05, f + 0.05, t)
      return P(h.x + R * cos(a), h.y + h.h + R * h.arch * sin(a), dd)
    })
    q(0.08, 0.025), q(0.36, 0.02), q(0.64, 0.02), q(0.92, 0.025)
    archivolt(g, P, h.x, h.y + h.h, h.w / 2, [[0, 0], [0.01, 0.05], [0.1, 0.055], [0.13, 0.03], [0.2, 0.035], [0.24, 0.07], [0.3, 0.06], [0.31, 0]], { seg, rise: h.arch })
  }
  return holes
}
/** Scrolls of inlaid marble spreading from a stem, for the spandrels over the gallery columns. */
function rinceau(g, P, u, y, w, h, d) {
  const curl = (x, yy, r, s, dir) => {
    const p = []
    for (let k = 0; k <= 13; k++) {
      const t = k / 13, a = dir * (PI * 0.5 + t * PI * 2.4), q = r * lerp(1, 0.18, t)
      p.push([x + s * q * cos(a), yy + q * sin(a)])
    }
    vine(g, P, p, (t) => lerp(r * 0.24, r * 0.14, t), d)
  }
  stone(g, 'white')
  vine(g, P, [[u, y], [u + 0.02, y + h * 0.5], [u, y + h * 0.95]], (t) => lerp(0.07, 0.03, t), d)
  for (const s of [-1, 1]) {
    curl(u + s * w * 0.24, y + h * 0.66, h * 0.2, s, 1)
    curl(u + s * w * 0.13, y + h * 0.3, h * 0.12, s, -1)
  }
  stone(g, 'gia')
  for (const s of [-1, 1]) disc(g, P, u + s * w * 0.24, y + h * 0.66, h * 0.05, d + 0.004, 8)
  stone(g, 'por')
  disc(g, P, u, y + h * 0.95, h * 0.07, d + 0.004, 10)
}

// ---------------------------------------------------------------- arcades, both storeys

export const LOWCOL = 10.2, UPCOL = 20.69, UPBASE = D.F2 + 0.46, LOGE = 17.9
function columns(m) {
  column(m, 'c-nave', { h: LOWCOL, r: 0.55, shaft: M.verde, base: 1.0, cap: 1.17, w: 1.72, d: 1.6 })
  column(m, 'c-exedra', { h: LOWCOL, r: 0.47, shaft: M.porphyry, base: 1.98, pedestal: 1.15, cap: 1.2, w: 1.5, d: 1.5, rings: [4.1, 6.3] })
  column(m, 'c-gal-nave', { h: UPCOL - UPBASE, r: 0.36, shaft: M.verde, base: 0.6, cap: 0.95, w: 1.12, d: 1.25 })
  column(m, 'c-gal-exedra', { h: UPCOL - UPBASE, r: 0.34, shaft: M.verde, tint: 0xf2fff0, base: 0.95, pedestal: 0.4, cap: 0.95, w: 1.02, d: 1.2 })
  const xc = D.AX + D.AT / 2 - 0.02
  for (const sx of [-1, 1]) {
    for (const z of NAVE_COLS) m.instance('c-nave', sx * xc, 0, z, PI / 2)
    for (const z of GAL_COLS) m.instance('c-gal-nave', sx * xc, UPBASE, z, PI / 2)
  }
  four((sx, sz) => {
    const put = (name, t, y) => {
      const [x, z] = exedra(t, EXEDRA.r + 0.6)
      m.instance(name, sx * x, y, sz * z, atan2(sx * (x - EXEDRA.x), sz * (z - EXEDRA.z)))
    }
    EX_COLS.forEach((t) => put('c-exedra', t, 0))
    EX_GAL.forEach((t) => put('c-gal-exedra', t, UPBASE))
  })
}
const gold = (g) => g.use(M.goldmosaic)
const carved = (g) => g.use(M.carved, 0xf6f0e4)
const exWall = () => drumIn(EXEDRA.x, EXEDRA.z, EXEDRA.r, EXEDRA.yaw - PI / 2, EXEDRA.yaw + PI / 2)

function parapet(g, P, u0, u1, y) {
  // Closure slab between two columns, on a low stylobate; the carved fields are repeated pieces (silver.js).
  const n = P.flat ? 1 : 10, H = 1.17
  stone(g, 'white')
  const box = (a, b, c, e, d0, d1) => {
    g.surf(n, 1, (s, t) => P(lerp(a, b, s), lerp(c, e, t), d1))
    g.surf(n, 1, (s, t) => P(lerp(b, a, s), lerp(c, e, t), d0))
    g.surf(n, 1, (s, t) => P(lerp(a, b, s), e, lerp(d1, d0, t)))
  }
  box(u0, u1, y, y + 0.12, -0.66, -0.46)
  g.surf(n, 1, (s, t) => P(lerp(u0, u1, s), y + H - 0.13, lerp(-0.5, -0.62, t)))
  box(u0, u1, y + H - 0.13, y + H, -0.68, -0.44)
  for (const f of [1, -1]) {
    const Q = f > 0 ? (u, v, d = 0) => P(u, v, -0.5 + d) : (u, v, d = 0) => P(u0 + u1 - u, v, -0.62 - d)
    // The slab, sunk by 2 cm behind the carved fields, so that no two surfaces share a plane.
    const k = fields(u1 - u0 - 0.2), w = (u1 - u0 - 0.2) / k, holes = Array.from({ length: k }, (_, i) => ({ x: u0 + 0.1 + (i + 0.5) * w, y: y + 0.12 + (H - 0.25) / 2 - 0.28, w: w - 0.06, h: 0.56 })), flat = (r, d) => { const m = P.flat ? 1 : max(1, ceil((r[2] - r[0]) / 0.2)); g.surf(m, 1, (s, t) => Q(lerp(r[0], r[2], s), lerp(r[1], r[3], t), d)) }
    for (const r of clip([u0, y + 0.12, u1, y + H - 0.13], holes)) flat(r, 0)
    for (const h of holes) flat([h.x - h.w / 2, h.y, h.x + h.w / 2, h.y + h.h], -0.02)
    field(g, Q, u0 + 0.1, u1 - 0.1, y + 0.12 + (H - 0.25) / 2, P.flat ? 0.001 : 0.003, P.flat ? 0 : f, (u, v) => basis(Q, u, v).n)
  }
}
function sideArcades(m) {
  for (const sx of [-1, 1]) {
    const id = sx < 0 ? 'n' : 's'
    m.part('n-arcade-' + id, IN, (g) =>
      mirror(g, sx, 1, () => {
        const P = plane([D.AX, -D.PZ], [D.AX, D.PZ]), L = 2 * D.PZ, c = [0, ...NAVE_COLS.map((z) => z + D.PZ), L]
        const mid = c.slice(1).map((v, i) => (v + c[i]) / 2)
        mid[0] += 0.24
        mid[4] -= 0.24
        const holes = arcade(g, P, 0, L, LOWCOL, D.C1 + 0.1, mid, 1.68, D.AT, { front: carved, back: (q) => gold(q), soffit: carved })
        // Discs of coloured marble in the spandrels.
        for (const u of c.slice(1, -1)) {
          stone(g, 'white')
          archivolt(g, P, u, 11.86, 0.3, [[0, 0.02], [0.03, 0.05], [0.09, 0.05], [0.12, 0]], { a0: 0, a1: TAU, seg: 24 })
          stone(g, 'por')
          disc(g, P, u, 11.86, 0.31, 0.02)
        }
        stone(g, 'white')
        fillet(g, P, 0, L, D.C1 - 0.12, 0.12, 0.06)
        for (const h of holes) crossOnMarble(g, P, h.x, h.y + h.h + h.w / 2 + 0.17, 0.2)
        // Upper arcade.
        const up = [-3, -2, -1, 0, 1, 2, 3].map((k) => k * 3.135 + D.PZ)
        arcade(g, P, 0, L, UPCOL, D.C2 + 0.1, up, 1.17, D.AT, { front: (q) => stone(q, 'blk', 0.8), back: gold, soffit: (q) => gold(q), seg: 14 })
        for (const z of GAL_COLS) rinceau(g, P, z + D.PZ, UPCOL + 0.18, 2.9, 1.5, 0.008)
        // Gallery stylobate and closure slabs.
        stone(g, 'white')
        g.surf(1, 1, (s, t) => P(L * s, lerp(D.F2, UPBASE, t), 0))
        g.surf(1, 1, (s, t) => P(L * s, UPBASE, lerp(0, -D.AT, t)))
        g.surf(1, 1, (s, t) => P(L * (1 - s), lerp(D.F2, UPBASE, t), -D.AT))
        const e = [0, ...GAL_COLS.map((z) => z + D.PZ), L]
        for (let i = 0; i < e.length - 1; i++) parapet(g, P, e[i] + (i ? 0.38 : 0), e[i + 1] - (i < 6 ? 0.38 : 0), UPBASE)
      }))
  }
  four((sx, sz, id) =>
    m.part('n-exedra-' + id, IN, (g) =>
      mirror(g, sx, sz, () => {
        const P = exWall(), L = P.len, c = [0.42, ...EX_COLS.map((t) => t * EXEDRA.r), L - 0.42]
        const mid = c.slice(1).map((v, i) => (v + c[i]) / 2)
        arcade(g, P, 0, L, LOWCOL, D.C1 + 0.12, mid.map((v, i) => [v, (c[i + 1] - c[i]) / 2 - (i === 1 ? 0.62 : 0.52), 0.8]), 0, D.AT, { front: carved, back: gold, soffit: carved, du: 0.5, seg: 20, stilt: 0.1 })
        for (const u of c.slice(1, -1)) {
          stone(g, 'white')
          archivolt(g, P, u, 11.75, 0.34, [[0, 0.02], [0.03, 0.05], [0.09, 0.05], [0.12, 0]], { a0: 0, a1: TAU, seg: 24 })
          stone(g, 'verde')
          disc(g, P, u, 11.75, 0.35, 0.02)
        }
        fillet(g, P, 0, L, D.C1 - 0.12, 0.12, 0.06)
        const e = [0.09 * EXEDRA.r, ...EX_GAL.map((t) => t * EXEDRA.r), L - 0.09 * EXEDRA.r]
        const up = e.slice(1).map((v, i) => (v + e[i]) / 2)
        arcade(g, P, 0, L, UPCOL, D.C2 + 0.12, up, (e[2] - e[1]) / 2 - 0.34, D.AT, { front: (q) => stone(q, 'blk', 0.8), back: gold, soffit: gold, du: 0.45, seg: 12, rise: 1.05 })
        for (const u of e.slice(1, -1)) rinceau(g, P, u, UPCOL + 0.18, 2.4, 1.5, 0.012)
        stone(g, 'white')
        g.surf(20, 1, (s, t) => P(L * s, lerp(D.F2, UPBASE, t), 0))
        g.surf(20, 1, (s, t) => P(L * s, UPBASE, lerp(0, -D.AT, t)))
        g.surf(20, 1, (s, t) => P(L * (1 - s), lerp(D.F2, UPBASE, t), -D.AT))
        for (let i = 0; i < e.length - 1; i++) parapet(g, P, e[i] + (i ? 0.32 : 0.3), e[i + 1] - (i < 6 ? 0.32 : 0.3), UPBASE)
        // Responds: flat pilasters where the arcade meets the piers.
        const plain = (Z, top) => Z.filter((z) => z.y0 < top - 0.02).map((z) => ({ ...z, y1: min(z.y1, top), kind: z.kind === 'panels' || z.kind === 'opus' ? 'sheets' : z.kind, a: z.kind === 'opus' ? 'white' : z.a }))
        for (const [w, Z, top, h0] of [[0.42, LOW, LOWCOL, 0.9], [0.09 * EXEDRA.r + 0.3, HIGH, UPCOL, 0.7]])
          for (const s of [0, 1]) {
            const a = s ? L - w : -0.02, b = s ? L + 0.02 : w, e = s ? a : b, zz = plain(Z, top)
            revet(g, P, a, b, zz)
            revet(g, (u, v, d = 0) => P(b - (u - a), v, -D.AT - d), a, b, zz)
            // Return into the opening.
            const R0 = s ? (u, v, d = 0) => P(e - d, v, u - D.AT) : (u, v, d = 0) => P(e + d, v, -u)
            revet(g, Object.assign(R0, { flat: true }), 0, D.AT, zz)
            stone(g, 'white')
            const o = 0.07, A = a - (s ? o : 0), B = b + (s ? 0 : o)
            g.surf(2, 1, (i, j) => P(lerp(A, B, i), lerp(top - h0 * 0.3, top, j), o))
            g.surf(2, 1, (i, j) => P(lerp(a, b, i), lerp(top - h0 * 0.42, top - h0 * 0.3, j), o * j))
            g.surf(1, 1, (i, j) => P(s ? A : B, lerp(top - h0 * 0.3, top, j), s ? lerp(-D.AT - o, o, i) : lerp(o, -D.AT - o, i)))
          }
      })))
}
function crossOnMarble(g, P, u, v, r) {
  stone(g, 'white')
  for (const [w, h] of [[0.05, r], [r, 0.05]]) bar(g, P, u - w, u + w, v - h, v + h, 0, 0.05, { back: false, ends: true })
}

// ---------------------------------------------------------------- piers

function piers(m) {
  four((sx, sz, id) =>
    m.part('n-pier-' + id, IN, (g) =>
      mirror(g, sx, sz, () => {
        const west = sz > 0
        const faces = [
          plane([D.AX, D.PZ], [D.AX, D.CR]), plane([D.AX, D.CR], [D.CR, D.CR]), plane([D.CR, D.CR], [D.CR, D.PE]), plane([D.CR, D.PE], semi(5)),
          drumIn(0, D.PE, D.SD, PI / 2 - (61.1 * PI) / 180, PI / 2 - (55 * PI) / 180),
        ]
        for (const P of faces) {
          revet(g, P, 0, P.len, LOW)
          revet(g, P, 0, P.len, HIGH, [], { bare: 0 })
        }
        // Behind the sharp corner of the lesser pier, where a curved and a flat face meet.
        stone(g, 'pro')
        skin(g, plane([7.4, 31.3], [7.17, 31.55]), 0, 0.33, 0, D.S2 + 0.7)
        // Side wall of the bema or of the western bay, with the passage through the lesser pier.
        const zE = west ? D.EZ : D.AZ, W = plane([D.BR, BEMA.z], [D.BR, zE])
        const pass = { x: 34.2 - BEMA.z, y: 0, w: 1.7, h: 2.9, arch: 1 }
        revet(g, W, 0, W.len, LOW, [pass])
        revet(g, W, 0, W.len, HIGH, [], { bare: 0 })
        archCorners(g, W, pass)
        stone(g, 'white')
        archivolt(g, W, pass.x, pass.y + pass.h, pass.w / 2, [[0, 0], [0.02, 0.07], [0.12, 0.08], [0.15, 0.04], [0.24, 0.05], [0.26, 0]], { legs: pass.h })
        stone(g, 'pro')
        reveal(g, W, pass, -4.75, { sill: false })
        // Responds at the ends of the side arcades, both storeys, projecting from the pier.
        for (const [y0, y1, e, Z] of [[0, LOWCOL, 0.72, LOW], [UPBASE, UPCOL, 0.4, HIGH]]) {
          const zz = Z.filter((z) => z.y0 < y1 - 0.02).map((z) => ({ ...z, y1: min(z.y1, y1), kind: z.kind === 'panels' || z.kind === 'opus' ? 'sheets' : z.kind, a: z.kind === 'opus' ? 'white' : z.a }))
          const z0 = D.PZ - e, xb = D.AX + D.AT
          for (const Q of [plane([D.AX, z0], [D.AX, D.PZ]), plane([xb, z0], [D.AX, z0]), plane([xb, D.PZ], [xb, z0])]) revet(g, Q, 0, Q.len, zz)
          stone(g, 'white')
          const h = y0 ? 0.9 : 1.1
          g.sweep([[0, 0], [0.03, 0.02], [0.05, 0.1], [0.04, 0.5 * h], [0.13, 0.82 * h], [0.16, 0.86 * h], [0.16, h], [0, h]], [[D.AX, D.PZ], [D.AX, z0], [xb, z0], [xb, D.PZ]], { y: y1 - h, caps: false, flip: true })
        }
      })))
}
/** Fill between a round arch and the box that was cut out of the revetment around it. */
export function archCorners(g, P, h, name = 'white', d = 0) {
  const r = h.w / 2, y = h.y + h.h, k = h.arch || 1
  stone(g, name)
  for (const s of [-1, 1]) {
    const p = [[h.x + s * r, y], [h.x + s * r, y + r * k], [h.x, y + r * k], [h.x, y + r * 0.988 * k]]
    for (let i = 1; i < 8; i++) p.push([h.x + s * r * 0.988 * sin((i * PI) / 16), y + r * 0.988 * k * cos((i * PI) / 16)])
    decal(g, P, p, d)
  }
}
function cornices(m) {
  four((sx, sz, id) =>
    m.part('n-cornice-' + id, IN, (g) =>
      mirror(g, sx, sz, () => {
        const p = navePath(sz > 0)
        cornice(g, p, D.C1, D.F2 - D.C1, { out: 0.72, caps: false })
        cornice(g, p, D.C2, D.S2 - D.C2, { out: 0.72, caps: false })
      })))
}

// ---------------------------------------------------------------- above the second cornice

/** Soffit surface of an arch spanning x (axis along z) or spanning z (axis along x). u = depth, v = arc length. */
const soffitX = (r, z0, y = D.AY) => (u, v, d = 0) => [(r - d) * cos(v / r), y + (r - d) * sin(v / r), z0 + u]
const soffitZ = (r, x0, y = D.AY) => (u, v, d = 0) => [x0 + u, y + (r - d) * sin(v / r), -(r - d) * cos(v / r)]
/** Turns a surface so that borders run along its v direction. */
const along = (S, len) => (u, v, d) => S(v, len - u, d)

function tympana(m, art) {
  for (const sx of [-1, 1])
    m.part('n-tympanum-' + (sx < 0 ? 'n' : 's'), IN, (g) =>
      mirror(g, sx, 1, () => {
        const R = D.CR, P = plane([D.AX, -R], [D.AX, R]), cy = D.AY
        const holes = WIN.tymp.flatMap((t) => Array.from({ length: t.n }, (_, i) => ({ x: R + (i - (t.n - 1) / 2) * t.step, y: t.y, w: t.w, h: t.h, arch: 1 })))
        const niches = Array.from({ length: 7 }, (_, i) => ({ x: R + (i - 3) * 2.62, y: 24.15, w: 1.6, h: 1.75, arch: 1 }))
        const line = (h) => [[h.x - h.w / 2, h.y], [h.x + h.w / 2, h.y], ...Array.from({ length: 13 }, (_, i) => [h.x + (h.w / 2) * cos((PI * i) / 12), h.y + h.h + (h.w / 2) * sin((PI * i) / 12)])]
        const arc = Array.from({ length: 41 }, (_, i) => [R - (R + 0.05) * cos((PI * i) / 40), cy + (R + 0.05) * sin((PI * i) / 40)])
        gold(g)
        g.shape([[0, D.S2], [2 * R, D.S2], ...arc.reverse()], [...holes, ...niches].map(line), (u, v) => P(u, v))
        for (const h of holes) {
          gold(g)
          reveal(g, P, h, -0.67)
          halo(g, P, h, [['red', 0.06], ['white', 0.05], ['green', 0.12], ['white', 0.05], ['red', 0.05]])
        }
        for (const [i, h] of niches.entries()) {
          gold(g)
          reveal(g, P, h, -0.35)
          patch(g, P, h.x - h.w / 2, h.x + h.w / 2, h.y, (u) => h.y + h.h + sqrt(max(0, (h.w / 2) ** 2 - (u - h.x) ** 2)), 12, 1, { d: -0.35, cosu: true })
          halo(g, P, h, [['blue', 0.09], ['gold', 0.05], ['red', 0.06]])
          art?.father(g, (u, v, d = 0) => P(u, v, d - 0.35), h, i + (sx < 0 ? 7 : 0))
        }
        // Bands between the rows and along the arch.
        border(g, P, 1.0, 2 * R - 1.0, 27.0, 27.42, { kind: 'step', ground: 'blue', b: 'red' })
        border(g, P, 3.3, 2 * R - 3.3, 31.72, 32.14, { kind: 'lozenge', ground: 'green' })
        for (const x of [-7.4, 7.4]) crossOn(g, P, R + x, 34.0, 0.9, 0.012, 'white', 1.25, 'red')
        for (const x of [-2.6, 0, 2.6]) crossOn(g, P, R + x, 37.2 + (x ? -0.35 : 0), x ? 0.5 : 0.85, 0.012, 'white', 1.2, 'blue')
        // Shallow great arch in front of the window wall.
        const S = soffitZ(R, D.CR), L = PI * R
        gold(g)
        patch(g, S, 0, D.AX - D.CR, 0, L, 1, 48)
        border(g, along(S, L), 0, L, 0.12, D.AX - D.CR - 0.12, { kind: 'lozenge', ground: 'green', du: 1.1 })
      }))
}
/** Pendentive: a = angle from the cross axis (0..π/2), v = 0 on the arches, 1 on the ring. */
function pendentive(a, v, d = 0) {
  const h = D.CR, rb = h / max(cos(a), sin(a)), q = lerp(rb, h, v), R = h * Math.SQRT2
  const y = D.AY + sqrt(max(0, R * R - q * q)) + (D.RING - D.AY - h) * v * v
  const k = 1 - d / R
  return [q * k * cos(a), y - (d * (y - D.AY)) / R, q * k * sin(a)]
}
/** Same surface in arc lengths: u along the ring, v up from the point p0 (angle above the springing) on the diagonal. */
const onPendentive = (p0) => (u, v, d = 0) => {
  const R = D.CR * Math.SQRT2, p = p0 + v / R, q = R * cos(p), a = PI / 4 + u / q, rb = D.CR / max(cos(a), sin(a))
  return pendentive(a, clamp((rb - q) / (rb - D.CR), 0, 1), d)
}
/** Plain gold with a cross in a medallion. The six-winged angels seen today are of the fourteenth century and later;
 *  what stood here about 1000 is unknown, and crosses in medallions are the usual ornament of the church's older vaults. */
function pendentives(m) {
  four((sx, sz, id) =>
    m.part('n-pendentive-' + id, IN, (g) =>
      mirror(g, sx, sz, () => {
        gold(g)
        g.surf(60, 26, (u, v) => pendentive((u * PI) / 2, v * 1.004), { uv: (u, v) => [u * 24, v * 17] })
        // Border along the two arches, mitred in the lower corner and running up under the ring.
        const h = D.CR, edge = (e, t, s, d) => {
          const a0 = acos(1 - e / h) + 1e-4, a = lerp(a0, PI / 4, t), v = e < 1e-4 ? 0 : min(1, e / (h * (1 - cos(a))))
          return pendentive(s ? PI / 2 - a : a, v, d)
        }
        for (const [name, w0, w1] of [['red', 0.0, 0.1], ['white', 0.1, 0.17], ['blue', 0.17, 0.5], ['white', 0.5, 0.57], ['red', 0.57, 0.67]]) {
          tile(g, name)
          for (const s of [0, 1]) g.surf(40, 1, (t, k) => edge(lerp(s ? w1 : w0, s ? w0 : w1, k), t, s, 0.016))
        }
        // Small gold lozenges on the blue band.
        for (const s of [0, 1])
          for (let k = 1; k < 34; k++) {
            const t = (k + 0.4) / 35, w = 0.0062, P = (dt, e) => edge(e, t + dt * w, s, 0.026)
            tile(g, k % 3 ? 'gold' : 'white')
            const q = [P(-1, 0.335), P(0, 0.225), P(1, 0.335), P(0, 0.445)]
            g.poly(s ? q.reverse() : q)
          }
        const S = onPendentive(0.605), rnd = g.rand
        // Rings of the medallion.
        let q = 2.32
        const d = 0.016
        for (const [name, w] of [['red', 0.09], ['white', 0.06], ['green', 0.3], ['white', 0.06], ['gold', 0.16], ['sky', 0.2], ['blue', 0.26]]) {
          tile(g, name)
          annulus(g, S, 0, 0, q - w, q, d, 48)
          q -= w
        }
        tile(g, 'deep')
        for (let k = 0; k < 3; k++) annulus(g, S, 0, 0, (q * k) / 3, (q * (k + 1)) / 3, d, 48)
        // Wreath of leaves on the green ring, stars on the blue ground.
        for (let k = 0; k < 40; k++)
          for (const s of [-1, 1]) {
            const a = (k / 40) * TAU, r = 2.02 + s * 0.065, da = 0.075, at = (b, e) => [(r + e) * sin(a + b), (r + e) * cos(a + b)]
            tile(g, k % 10 === 5 ? 'gold' : s > 0 ? 'leaf' : 'ochre')
            decal(g, S, [at(-da, -0.03 * s), at(0, -0.055), at(da, 0.05 * s), at(0, 0.045)], d + 0.01)
          }
        tile(g, 'gold')
        for (let k = 0; k < 26; k++) {
          const a = k * 2.39996, r = 1.12 * sqrt((k + 1.5) / 27.5), x = r * cos(a), y = r * sin(a), e = 0.035 + rnd() * 0.03
          if (min(abs(x), abs(y)) < 0.26) continue
          decal(g, S, Array.from({ length: 8 }, (_, i) => [x + (i % 2 ? 0.4 : 1) * e * cos((i * PI) / 4), y + (i % 2 ? 0.4 : 1) * e * sin((i * PI) / 4)]), d + 0.01)
        }
        crossOn(g, S, 0, 0.06, 0.98, d + 0.012, 'gold', 1.12, 'red')
        for (const [name, x, y] of [['red', 0, 0.06], ['blue', 0, 0.5], ['green', 0, 0.86], ['blue', 0, -0.42], ['green', 0, -0.86], ['blue', 0.45, 0.06], ['green', 0.82, 0.06], ['blue', -0.45, 0.06], ['green', -0.82, 0.06]]) tile(g, name), disc(g, S, x, y, 0.055, d + 0.03, 8)
      })))
  m.part('n-ring', IN, (g) => {
    const e = 0.55, h = D.DC - D.RING, r = D.CR
    gold(g)
    for (let k = 0; k < 4; k++) behind(g, r * sin((k * PI) / 2), r * cos((k * PI) / 2), (k * PI) / 2, r, 0.5)
    stone(g, 'white')
    g.lathe([[r + 0.12, 0], [r - 0.06, 0], [r - 0.06, h * 0.12], [r - 0.12, h * 0.18], [r - 0.12, h * 0.24]], { y: D.RING, seg: 96, flip: true, crease: 0.4 })
    g.use(M.carved, 0xf4eee2).lathe([[r - 0.12, h * 0.24], [r - 0.26, h * 0.46], [r - e * 0.82, h * 0.7]], { y: D.RING, seg: 96, flip: true })
    stone(g, 'white')
    g.lathe([[r - e * 0.82, h * 0.7], [r - e, h * 0.76], [r - e, h * 0.98], [r - e, h], [D.DR + 0.45, h]], { y: D.RING, seg: 96, flip: true, crease: 0.4 })
    // Iron rail of the lamplighters' walk.
    g.use(M.iron, 0x8f8478)
    for (const y of [0.5, 1.0]) g.tube(Array.from({ length: 96 }, (_, i) => [(r - e + 0.06) * sin((i / 96) * TAU), D.DC + y, (r - e + 0.06) * cos((i / 96) * TAU)]), 0.018, { seg: 4, closed: true })
    for (let i = 0; i < 80; i++) g.at(0, 0, 0, (i / 80) * TAU, () => g.box(0, D.DC, r - e + 0.06, 0.028, 1.0, 0.028))
  })
}
function dome(m, art) {
  const { R, y: C } = DOME, W = WIN.dome, n = W.n, S = TAU / n, r0 = D.DR
  const rib = (u) => {
    const f = abs((((u / (S * r0)) % 1) + 1) % 1 - 0.5) * 2 // 0 at a window, 1 on a rib
    return 1 - smooth(0.7, 0.84, f)
  }
  const web = (y) => 0.2 * smooth(54.6, 47, y)
  /** u = azimuth · r0, v = height */
  const P = (u, v, d = 0) => {
    const q = sqrt(max(0, R * R - (v - C) ** 2)) + rib(u) * web(v) - d, a = u / r0
    return [q * sin(-a), v, q * cos(a)]
  }
  const top = topOf({ ...W, arch: 1 }) + 0.55, seg = S * r0
  for (let k = 0; k < 4; k++)
    m.part('n-dome-' + k, IN, (g) => {
      const G = drumIn(0, 0, 16.0, 0, TAU)
      for (let i = k * 10; i < k * 10 + 10; i++) {
        const u0 = i * seg, c = u0 + seg / 2, h = { x: c, y: W.y, w: W.w, h: W.h, arch: 1 }
        gold(g)
        const e = 0.16 * seg
        // Rib halves, then the web with its window.
        for (const [a, b, t] of [[u0, u0 + e * 0.52, 1], [u0 + e * 0.52, u0 + e, 3], [u0 + seg - e, u0 + seg - e * 0.52, 3], [u0 + seg - e * 0.52, u0 + seg, 1]]) patch(g, P, a, b, D.DC, top, t, 6)
        skin(g, P, u0 + e, u0 + seg - e, D.DC, top, [h], { dv: 0.8, du: 2, seg: 10 })
        // Opening through the shell, turned towards the glass.
        const a = c / r0, B = (u, v) => [16.06 * sin(-(a + (u - c) / 16.35)), v, 16.06 * cos(a + (u - c) / 16.35)]
        gold(g)
        tunnel(g, P, h, B, h, { n: 4, seg: 10 })
        halo(g, P, h, [['red', 0.05], ['white', 0.04], ['green', 0.1]], { seg: 10, d: 0.02 })
      }
      gold(g)
      const v0 = top
      const T = (u, t, d = 0) => {
        const e0 = asin((v0 - C) / R), e = lerp(e0, PI / 2, t), y = C + R * sin(e)
        const q = R * cos(e) + rib(u) * web(y) * smooth(1, 0.6, t) - d, a = u / r0
        return [max(0, q) * sin(-a), y - d * sin(e), max(0, q) * cos(a)]
      }
      const q0 = k * 10 * seg
      // Uneven steps so that the edges of the ribs stay crisp.
      const F = [0, 0.08, 0.15, 0.3, 0.5, 0.7, 0.85, 0.92, 1]
      const U = (u) => { const w = u * 80, i = min(9, Math.floor(w / 8)), f = w - i * 8, j = min(7, Math.floor(f)); return q0 + (i + lerp(F[j], F[j + 1], f - j)) * seg }
      g.surf(80, 20, (u, v) => T(U(u), v), { uv: (u, v) => [U(u), v * R * 1.2] })
      // Behind the joint with the window zone.
      g.surf(80, 1, (u, v) => P(U(u), lerp(top - 0.12, top + 0.15, v), -0.03))
      // Coloured seams down both edges of every rib.
      const t1 = 0.78
      for (let i = 0; i < 10; i++)
        for (const [name, w0, w1] of [['red', 0.055, 0.075], ['white', 0.075, 0.09], ['green', 0.09, 0.125]])
          for (const s of [-1, 1]) {
            tile(g, name)
            const c = q0 + i * seg
            g.surf(1, 16, (u, v) => T(c + s * lerp(s > 0 ? w0 : w1, s > 0 ? w1 : w0, u) * seg, v * t1, 0.02))
          }
    })
  m.part('n-dome-crown', IN, (g) => {
    // Medallion with the cross, 11.4 m across, laid 3 cm under the shell. Plan coordinates.
    const P = (x, z, d = 0) => [x, C + sqrt(max(0, R * R - x * x - z * z)) - 0.03 - d, z]
    const ringAt = (a, b, name, d = 0) => (tile(g, name), g.surf(64, 1, (u, v) => { const q = lerp(a, b, v), t = u * TAU; return P(q * sin(t), q * cos(t), d) }))
    let q = 5.75
    for (const [name, w] of [['red', 0.14], ['white', 0.09], ['green', 0.3], ['white', 0.09], ['red', 0.1], ['gold', 0.26], ['sky', 0.45], ['blue', 0.75]]) {
      ringAt(q - w, q, name)
      q -= w
    }
    tile(g, 'deep')
    g.surf(48, 6, (u, v) => P(q * v * sin(u * TAU), q * v * cos(u * TAU)))
    const Q = (u, v, d = 0) => P(u, v, d)
    const rand = g.rand
    tile(g, 'gold')
    for (let i = 0; i < 90; i++) {
      const a = i * 2.39996, rr = 3.9 * sqrt((i + 0.5) / 90), x = rr * cos(a), z = rr * sin(a), s = 0.05 + rand() * 0.05
      const star = Array.from({ length: 8 }, (_, k) => [x + (k % 2 ? s * 0.4 : s) * cos((k * PI) / 4), z + (k % 2 ? s * 0.4 : s) * sin((k * PI) / 4)])
      decal(g, Q, star, 0.008, { flip: false })
    }
    // Upright for someone who faces the apse and looks up: the foot of the cross points east.
    crossOn(g, Q, 0, 0.15, 3.1, 0.012, 'gold', 1.3, 'red')
    const jewel = ['red', 'blue', 'white', 'green']
    for (let i = 1; i < 6; i++) for (const [x, y] of [[0, i * 0.55], [0, -i * 0.68], [i * 0.52, 0], [-i * 0.52, 0]]) tile(g, jewel[i % 4]), disc(g, Q, x, y + 0.15, 0.15, 0.026, 10)
  })
}

/** Lowest elevation of a semidome at azimuth α from its axis, above the three arches that open into it. */
const semiMin = (a) => {
  let e = 0
  for (const [c, half] of [[-PI / 3, (25 * PI) / 180], [PI / 3, (25 * PI) / 180], [0, BEMA.half]]) {
    const k = cos(half) / cos(a - c)
    if (abs(a - c) < half) e = max(e, acos(min(1, k)))
  }
  return e
}
/** Strip of wall 5 cm behind the edge of an arch of radius r about (x,z), seen by someone who looks along yaw. */
const behind = (g, x, z, yaw, r, w = 0.55) => {
  const line = [[-1, D.S2 - 0.15], ...Array.from({ length: 33 }, (_, i) => [(PI * i) / 32]), [1, D.S2 - 0.15]]
  g.surf(line.length - 1, 1, (u, v) => {
    const p = line[round(u * (line.length - 1))], q = lerp(r - 0.02, r + w, v), side = p.length > 1 ? p[0] * q : -q * cos(p[0]), y = p.length > 1 ? p[1] : D.AY + q * sin(p[0])
    return [x - side * cos(yaw) + 0.05 * sin(yaw), y, z + side * sin(yaw) + 0.05 * cos(yaw)]
  })
}
function halfdomes(m, art) {
  for (const sz of [-1, 1]) {
    const east = sz < 0
    m.part('n-half-' + (east ? 'e' : 'w'), IN, (g) =>
      mirror(g, 1, sz, () => {
        const Z = D.PE, R = D.SD, Y = D.AY, w = WIN.semi
        // u = azimuth · R from left to right seen from the nave, v = height.
        const P = (u, v, d = 0) => {
          const e = asin(clamp((v - Y) / R, 0, 1)), a = u / R - PI / 2, k = R - d
          return [-k * cos(e) * sin(a), Y + k * sin(e), Z + k * cos(e) * cos(a)]
        }
        const E = (a, e, d = 0) => [-(R - d) * cos(e) * sin(a), Y + (R - d) * sin(e), Z + (R - d) * cos(e) * cos(a)]
        const y1 = 31.2, y2 = 35.1, e1 = asin((y1 - Y) / R), e2 = asin((y2 - Y) / R)
        gold(g)
        // Below the windows, over the arches of the exedrae and the bema.
        const cuts = [-PI / 2, -PI / 3 - 0.4363, -PI / 3, -PI / 3 + 0.4363, -BEMA.half, 0, BEMA.half, PI / 3 - 0.4363, PI / 3, PI / 3 + 0.4363, PI / 2]
        for (let i = 0; i < cuts.length - 1; i++) {
          const a = cuts[i], b = cuts[i + 1]
          if (b - a < 1e-3) continue
          g.surf(b - a > 0.2 ? 14 : 3, 6, (u, v) => {
            const q = lerp(a, b, (1 - cos(PI * u)) / 2)
            return E(q, lerp(semiMin(q), e1 + 0.005, v), -0.03 * v)
          }, { uv: (u, v) => [lerp(a, b, u) * R, v * 7] })
        }
        const holes = w.angles.map((d) => ({ x: ((d * PI) / 180 + PI / 2) * R, y: w.y, w: w.w, h: w.h, arch: 1 }))
        const LL = PI * R
        // Openings are laid out at the height of the sill, where the shell is narrower than at its foot.
        const k = 1 / cos(asin((w.y + 1 - Y) / R)), wide = holes.map((h) => ({ ...h, w: h.w * k, arch: 1 / k }))
        skin(g, P, 0, LL, y1, y2, wide, { du: 1.6, dv: 0.9 })
        for (const [i, h] of wide.entries()) {
          const a0 = holes[i].x / R - PI / 2, B = (u, v) => {
            const t = a0 + ((u - h.x) / k / 16) * 0.99
            return [-15.37 * sin(t), v, Z + 15.37 * cos(t)]
          }
          gold(g)
          tunnel(g, P, h, B, h, { n: ceil(h.h / 0.9) })
          halo(g, P, h, [['red', 0.1], ['white', 0.08], ['green', 0.2], ['white', 0.08]], { d: 0.02 })
        }
        gold(g)
        g.surf(56, 16, (u, v) => E(-PI / 2 + PI * u, lerp(e2 - 0.005, PI / 2, v), -0.03 * (1 - v)), { uv: (u, v) => [u * 30, v * (PI / 2 - e2) * R] })
        // Backing behind the joints of the vaults: the edges are cut into short chords that do not quite meet, and daylight would show.
        gold(g)
        behind(g, 0, BEMA.z, 0, D.BR)
        for (const s of [-1, 1]) behind(g, s * EXEDRA.x, EXEDRA.z, s * EXEDRA.yaw, EXEDRA.r, 1.2)
        // Border along the great arch and round the lower arches.
        const Bd = (u, v, d = 0) => { // u along the edge circle from left to right, v inwards
          const t = u / R, q = v / R
          const x = -cos(t) * cos(q), y = sin(t) * cos(q), z = sin(q)
          return [-(R - d) * -x, Y + (R - d) * y, Z + (R - d) * z]
        }
        border(g, (u, v, d) => Bd(u, v, d), 0, PI * R, 0.05, 0.95, { kind: east ? 'scroll' : 'lozenge', ground: 'deep', du: 1 })
        const capArch = (c, half, bw) => {
          // Small circle around a horizontal axis at azimuth c.
          const f = (u, v, d = 0) => {
            const t = u / (R * sin(half)), h = half + v / R, k = R - d
            const lx = cos(t) * sin(h), y = sin(t) * sin(h), lz = cos(h)
            const x = lx * cos(c) - lz * sin(c), z = lx * sin(c) + lz * cos(c)
            return [k * x, Y + k * y, Z + k * z]
          }
          border(g, (u, v, d) => f(u, v, d), 0.12, PI * R * sin(half) - 0.12, -0.03, bw, { kind: 'step', ground: 'blue', b: 'red', du: 0.7 })
        }
        capArch(0, BEMA.half, 0.62)
        capArch(PI / 3, (25 * PI) / 180, 0.55)
        capArch(-PI / 3, (25 * PI) / 180, 0.55)
        // Great arch in front of the half dome.
        const S = soffitX(D.CR, D.CR), L = PI * D.CR, dp = D.PE - D.CR
        gold(g)
        patch(g, S, 0, dp, 0, L, 1, 56)
        border(g, along(S, L), 0, L, 0.1, 0.65, { kind: 'lozenge', ground: 'green', du: 1 })
        border(g, along(S, L), 0, L, dp - 0.65, dp - 0.1, { kind: 'lozenge', ground: 'red', du: 1 })
        art?.greatArch(g, S, L, dp, east)
        tile(g, 'red')
        g.surf(56, 1, (u, v) => { const a = PI * (1 - u), q = lerp(D.CR + 0.05, R - 0.03, v); return [q * cos(a), Y + q * sin(a), D.PE] })
        // The foot of the half dome, between cornice and springing.
        gold(g)
        for (const s of [-1, 1]) mirror(g, s, 1, () => {
          skin(g, plane([D.CR, D.CR], [D.CR, D.PE]), 0, dp, D.S2, Y)
          skin(g, plane([D.CR, D.PE], semi(5)), 0, 1.4, D.S2, Y)
          skin(g, drumIn(0, D.PE, D.SD, PI / 2 - (61.1 * PI) / 180, PI / 2 - (55 * PI) / 180), 0, 1.58, D.S2, Y)
          skin(g, plane([D.AX, D.CR], [D.CR, D.CR]), 0, D.AX - D.CR, D.S2, Y)
          // Small ledge where the half dome stands inside the line of the pier.
          const q = semi(5)
          g.poly([[D.CR + 0.05, Y, D.PE - 0.05], [q[0] + 0.03, Y, q[1] + 0.03], [R - 0.03, Y, D.PE - 0.05]])
        })
      }))
    for (const sx of [-1, 1])
      m.part('n-conch-' + (east ? 'e' : 'w') + (sx < 0 ? 'n' : 's'), IN, (g) =>
        mirror(g, sx, sz, () => {
          const w = WIN.conch, R = EXEDRA.r, P = drumIn(EXEDRA.x, EXEDRA.z, R, EXEDRA.yaw - PI / 2, EXEDRA.yaw + PI / 2)
          conch(g, P, EXEDRA.x, EXEDRA.z, R, EXEDRA.yaw, w, 6.85, 27.2, east ? 'scroll' : 'disc')
        }))
  }
}
/** Quarter sphere over a half-round apse with a row of windows; yaw = direction of its axis. */
export function conch(g, wall, x, z, R, yaw, w, glassR, yTop, kind, dark = 'deep') {
  const Y = D.AY, L = PI * R
  const P = (u, v, d = 0) => {
    const e = v <= Y ? 0 : asin(min(1, (v - Y) / R)), a = yaw + PI / 2 - u / R, k = (R - d) * cos(e)
    return [x + k * sin(a), v <= Y ? v : Y + (R - d) * sin(e), z + k * cos(a)]
  }
  const k = 1 / cos(asin((w.y + 0.9 - Y) / R))
  const holes = w.angles.map((d) => ({ x: (PI / 2 + (d * PI) / 180) * R, y: w.y, w: w.w * k, h: w.h, arch: 1 / k }))
  gold(g)
  patch(g, P, 0, L, D.S2 - 0.12, Y + 0.05, 28, 1, { d: -0.012 })
  skin(g, P, 0, L, Y, yTop, holes, { du: 0.7, dv: 0.8, seg: 10 })
  const e0 = asin((yTop - Y) / R)
  g.surf(36, 12, (u, v) => {
    const e = lerp(e0 - 0.008, PI / 2, v), a = yaw + PI / 2 - u * PI, q = R + 0.015 * (1 - v)
    return [x + q * cos(e) * sin(a), Y + q * sin(e), z + q * cos(e) * cos(a)]
  }, { uv: (u, v) => [u * L * 0.7, v * (PI / 2 - e0) * R] })
  for (const h of holes) {
    const a = yaw + PI / 2 - h.x / R, q = glassR + 0.06, t = 0.985 / k / (glassR + 0.6), B = (u, v) => [x + q * sin(a - (u - h.x) * t), v, z + q * cos(a - (u - h.x) * t)]
    gold(g)
    tunnel(g, P, h, B, h, { n: ceil(h.h / 0.8), seg: 10 })
    halo(g, P, h, [['red', 0.06], ['white', 0.05], ['green', 0.12]], { seg: 10, d: 0.018 })
  }
  // Border on the front edge.
  const F = (u, v, d = 0) => {
    const t = u / R, q = v / R, k2 = R - d, lx = cos(t) * cos(q), y = sin(t) * cos(q), lz = sin(q)
    // lx to the left seen from the nave; axis lz points along yaw.
    const rx = -cos(yaw), rz = sin(yaw)
    return [x + k2 * (lx * -rx * -1 + lz * sin(yaw)), Y + k2 * y, z + k2 * (lx * rz + lz * cos(yaw))]
  }
  if (kind) border(g, F, 0, PI * R, -0.03, 0.6, { kind, ground: dark, du: 0.6 })
}

// ---------------------------------------------------------------- east and west ends

function bema(m, art) {
  m.part('n-bema', IN, (g) =>
    mirror(g, 1, -1, () => {
      const R = D.BR, z0 = BEMA.z, z1 = D.AZ, S = soffitX(R, z0), L = PI * R, dp = z1 - z0
      gold(g)
      patch(g, S, 0, dp, 0, L, 2, 32)
      for (const s of [-1, 1]) mirror(g, s, 1, () => skin(g, plane([R, z0], [R, z1]), 0, dp, D.S2, D.AY))
      border(g, along(S, L), 0, L, 0.05, 0.6, { kind: 'lozenge', ground: 'green', du: 0.7 })
      border(g, along(S, L), 0, L, dp - 0.75, dp - 0.1, { kind: 'scroll', ground: 'deep', du: 0.7 })
      art?.archangels(g, S, L, dp)
      // Step to the narrower apse.
      stone(g, 'white')
      const r = D.AP
      for (const s of [-1, 1]) mirror(g, s, 1, () => {
        const Q = plane([R, z1], [r, z1])
        revet(g, Q, 0, R - r, LOW.map((z) => ({ ...z, kind: 'band', a: z.kind === 'opus' ? 'white' : z.a })))
        revet(g, Q, 0, R - r, HIGH.map((z) => ({ ...z, kind: 'band', a: z.kind === 'opus' ? 'white' : z.a })))
        gold(g)
        skin(g, Q, 0, R - r, D.S2, D.AY)
        // Backing of the two cornices, which cut this corner.
        stone(g, 'white')
        for (const [y0, y1] of [[D.C1, D.F2], [D.C2, D.S2]]) g.prism([[r, z1], [R, z1 - 0.3], [R + 0.05, z1], [R, z1 + 0.05]], y0 - 0.01, y1, { bottom: true })
      })
      gold(g)
      g.surf(36, 1, (u, v) => { const a = PI * (1 - u), q = lerp(R + 0.05, r - 0.02, v); return [q * cos(a), D.AY + q * sin(a), z1] })
      // Apse wall with three windows in each storey.
      const P = drumIn(0, z1, r, -PI / 2, PI / 2), A = WIN.apse
      const rows = A.tiers.map((t) => A.angles.map((d) => ({ x: ((90 - d) * PI * r) / 180, y: t.y, w: A.w, h: t.h, arch: 1 })))
      revet(g, P, 0, P.len, LOW, rows[0])
      stone(g, 'white')
      for (const y of [D.C1, D.C2]) skin(g, P, 0, P.len, y, y + 0.12)
      revet(g, P, 0, P.len, HIGH, rows[1], { bare: 0 })
      const ap = 8.15, RR = ap / cos(PI / 6), v = [-90, -30, 30, 90].map((d) => [RR * sin((d * PI) / 180), D.AZ + RR * cos((d * PI) / 180)])
      v[0][1] = v[3][1] = 37.5
      rows.flat().forEach((h, i) => {
        const j = i % 3 // angles −55, 0, 55 → faces 0, 1, 2
        const Q = plane(v[j], v[j + 1]), c = j === 1 ? Q.len / 2 : j === 0 ? Q.len - RR / 2 : RR / 2
        archCorners(g, P, h, 'white')
        stone(g, 'pro')
        tunnel(g, P, h, (u, y) => Q(c - (u - h.x), y, -0.94), h, { n: 1, seg: 16 })
        stone(g, 'white')
        archivolt(g, P, h.x, h.y + h.h, h.w / 2, [[0, 0], [0.02, 0.05], [0.12, 0.06], [0.2, 0.03], [0.24, 0]], { legs: h.h })
      })
      conch(g, P, 0, z1, r, 0, WIN.apseDome, 7.0, 26.75, null)
    }))
}
function westEnd(m, art) {
  m.part('n-west', IN, (g) => {
    const R = D.BR, z0 = BEMA.z, z1 = D.EZ, S = soffitX(R, z0), L = PI * R, dp = z1 - z0
    gold(g)
    patch(g, S, 0, dp, 0, L, 2, 32)
    border(g, along(S, L), 0, L, 0.05, 0.6, { kind: 'lozenge', ground: 'green', du: 0.7 })
    border(g, along(S, L), 0, L, dp - 0.75, dp - 0.15, { kind: 'step', ground: 'red', du: 0.7 })
    for (const s of [-1, 1]) mirror(g, s, 1, () => (gold(g), skin(g, plane([R, z0], [R, z1]), 0, dp, D.S2, D.AY)))
    // Lunette round the great window.
    const P = plane([R, z1], [-R, z1]), w = WIN.west, h = { x: R, y: w.y, w: w.w, h: w.h, arch: 1 }
    const arc = Array.from({ length: 33 }, (_, i) => [R + R * cos((PI * i) / 32), D.AY + R * sin((PI * i) / 32)])
    const hole = [[R - h.w / 2, h.y], [R + h.w / 2, h.y], ...Array.from({ length: 33 }, (_, i) => [R + (h.w / 2) * cos((PI * i) / 32), h.y + h.h + (h.w / 2) * sin((PI * i) / 32)])]
    gold(g)
    g.shape([[0, D.S2], [2 * R, D.S2], ...arc], [hole], (u, v) => P(u, v))
    reveal(g, P, h, -0.9, { seg: 28 })
    halo(g, P, h, [['red', 0.08], ['white', 0.06], ['green', 0.28], ['white', 0.06], ['red', 0.08]], { seg: 32 })
    // Ground floor: revetment round the three royal doors.
    const doors = DOORS.church.slice(0, 3).map((d) => ({ ...d, y: 0, x: R - d.x }))
    revet(g, P, 0, 2 * R, LOW.map((z) => (z.kind === 'panels' ? { ...z, len: 1.6 } : z)), doors)
    // Gallery level: three wide openings on paired columns.
    const y0 = LOGE
    revet(g, P, 0, 2 * R, [{ y0: 20.35, y1: 21.6, kind: 'sheets', a: 'ros', b: 'pro' }, { y0: 21.6, y1: D.C2, kind: 'opus', ground: 'blk', set: ['gia', 'verde', 'white'], fillet: false }])
    arcade(g, P, 0, 2 * R, y0, 20.35, [[R, 2.45, 0.85], [R - 4.9, 1.85, 1], [R + 4.9, 1.85, 1]], 0, 1.5, { front: (q) => stone(q, 'pro'), back: (q) => stone(q, 'pro'), soffit: gold, seg: 22 })
    stone(g, 'white')
    g.surf(1, 1, (s, t) => P(2 * R * s, lerp(D.F2, UPBASE, t), 0))
    g.surf(1, 1, (s, t) => P(2 * R * s, UPBASE, lerp(0, -1.5, t)))
    g.surf(1, 1, (s, t) => P(2 * R * (1 - s), lerp(D.F2, UPBASE, t), -1.5))
    for (const [a, b] of [[R - 2.6, R + 2.6], [0.05, R - 3.25], [R + 3.25, 2 * R - 0.05]]) parapet(g, P, a, b, UPBASE)
  })
  column(m, 'c-loge', { h: LOGE - UPBASE, r: 0.25, shaft: M.verde, base: 0.5, cap: 0.75, w: 0.78, d: 0.72, kind: 'impost', collars: false })
  for (const s of [-1, 1]) for (const k of [0, 1]) m.instance('c-loge', s * 2.95, UPBASE, D.EZ + 0.38 + k * 0.74, 0)
}

/** Invisible solids: piers, and shells overhead so that light shafts know where the roof is. */
function solids(m) {
  m.collide((g) => {
    four((sx, sz) =>
      mirror(g, sx, sz, () => {
        const e = (t, r) => exedra(t, r)
        g.prism([[D.AX, D.PZ], [D.AX, D.CR], [D.CR, D.CR], [D.CR, D.PE], semi(5), e(0.12, 6.25), e(0.12, 7.5), [D.PX, D.PE], [D.PX, D.PZ]], 0, 22.5, { top: false })
        // Lesser pier in two halves around its passage.
        g.prism([semi(55), [D.BR, BEMA.z], [D.BR, 33.35], [11.9, 33.35], [11.9, 32.9], e(PI - 0.12, 7.5), e(PI - 0.12, 6.25)], 0, 22.5, { top: false })
        g.prism([[D.BR, 35.05], [D.BR, D.EZ + 0.2], [11.9, D.EZ + 0.2], [11.9, 35.05]], 0, 22.5, { top: false })
        g.prism([semi(55), [D.BR, BEMA.z], [D.BR, D.EZ + 0.2], [11.9, D.EZ + 0.2], [11.9, 32.9], e(PI - 0.12, 7.5), e(PI - 0.12, 6.25)], 3.8, 22.5, { top: false })
        // Gallery parapets.
        const P = plane([D.AX + 0.6, 0], [D.AX + 0.6, D.PZ])
        skin(g, P, 0, P.len, D.F2, D.F2 + 1.65)
        const Q = exWall()
        g.surf(16, 1, (s, t) => Q(Q.len * s, lerp(D.F2, D.F2 + 1.65, t), -0.6))
      }))
    g.box(0, D.F2, D.EZ + 0.75, 14.3, 1.65, 0.6)
    mirror(g, 1, -1, () => {
      const P = drumIn(0, D.AZ, D.AP, -PI / 2, PI / 2)
      g.surf(16, 1, (s, t) => P(P.len * s, lerp(0, 22, t)))
    })
    g.dome(0, DOME.y, 0, DOME.R, { e0: 0.1, seg: 20, rows: 5 })
    for (const sz of [-1, 1]) {
      mirror(g, 1, sz, () => {
        g.dome(0, D.AY, D.PE, D.SD, { a0: -PI / 2, sweep: PI, seg: 10, rows: 4 })
        g.surf(8, 1, (u, v) => soffitX(D.BR, BEMA.z)(v * 7, u * PI * D.BR))
        g.surf(10, 1, (u, v) => soffitX(D.CR, D.CR)(v * 3.2, u * PI * D.CR))
        for (const s of [-1, 1]) g.dome(s * EXEDRA.x, D.AY, EXEDRA.z, EXEDRA.r, { a0: s * EXEDRA.yaw - PI / 2, sweep: PI, seg: 8, rows: 3 })
        if (sz < 0) g.dome(0, D.AY, D.AZ, D.AP, { a0: -PI / 2, sweep: PI, seg: 8, rows: 3 })
      })
    }
    four((sx, sz) => mirror(g, sx, sz, () => g.surf(6, 3, (u, v) => pendentive((u * PI) / 2, v))))
  })
}

export function nave(m, art) {
  columns(m)
  sideArcades(m)
  piers(m)
  cornices(m)
  tympana(m, art)
  pendentives(m)
  dome(m, art)
  halfdomes(m, art)
  bema(m, art)
  westEnd(m, art)
  solids(m)
}
