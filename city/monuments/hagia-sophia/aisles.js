// Aisles and galleries: the same plan twice, columns under big domical bays, marble below, gold above.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, floor, lerp, max, min, sin, sqrt } from './math.js'
import { AI, D, EXEDRA, exedra } from './dims.js'
import { DOORS, SOUTH, WEST_ARCHES, WIN } from './openings.js'
import { archCorners } from './nave.js'
import { archivolt, crossOn, domical, four, halo, mirror, patch, plane, reveal, skin, stone, tile, topOf } from './lib.js'
import { column } from './columns.js'
import { flags, revet } from './marbles.js'
import { border, groin, wound } from './mosaic.js'

const IN = { interior: true }
const gold = (g) => g.use(M.goldmosaic)
const low = {
  id: 'a', y: 0, S: 7.4, f: 4.35, p: 4, lane: [11.62, 12.58],
  zones: [
    { y0: 0, y1: 0.3, kind: 'band', a: 'white', d: 0.045 }, { y0: 0.3, y1: 1.25, kind: 'band', a: 'verde', len: 1.9 },
    { y0: 1.25, y1: 1.6, kind: 'band', a: 'gia', len: 1.6 }, { y0: 1.6, y1: 4.1, kind: 'sheets', a: 'pro', b: 'ros', len: 1.05 },
    { y0: 4.1, y1: 4.45, kind: 'band', a: 'gia', len: 1.6 }, { y0: 4.45, y1: 6.45, kind: 'panels', a: 'verde', b: 'pro', c: 'ros', len: 2.6 },
    { y0: 6.45, y1: 7.1, kind: 'opus', fillet: false },
  ],
}
const high = {
  id: 'g', y: D.F2, S: 17.9, f: 4.15, p: 3, lane: [22.0, 22.5],
  zones: [
    { y0: D.F2, y1: 13.7, kind: 'band', a: 'white', d: 0.045 }, { y0: 13.7, y1: 14.5, kind: 'band', a: 'verde', len: 1.9 },
    { y0: 14.5, y1: 16.6, kind: 'sheets', a: 'pro', b: 'ros', len: 1.05 }, { y0: 16.6, y1: 16.9, kind: 'band', a: 'gia', len: 1.6 },
    { y0: 16.9, y1: 17.6, kind: 'opus', ground: 'white', fillet: false },
  ],
}
export const LEVELS = { low, high }
const X1 = [AI.x1 - 0.43, AI.x1 + 0.43], X2 = [AI.x2 - 0.43, AI.x2 + 0.43]
const Z0 = AI.z0 - 0.43, Z0b = AI.z0 + 0.43, Z1 = [AI.z1 - 0.43, AI.z1 + 0.43], Z2 = [AI.z2 - 0.43, AI.z2 + 0.43]

/** Wall inside the aisles: revetment to the springing, a small cornice, gold above. holes are windows, cut are doors and arches. */
export function wall(g, T, P, top, { holes = [], cut = [], u0 = 0, u1 = P.len, glass = 0.5 } = {}) {
  const all = [...holes, ...cut]
  revet(g, P, u0, u1, T.zones, all)
  // Cornice, broken by arched openings.
  let runs = [[u0, u1]]
  for (const h of all) if (topOf(h) > T.S - 0.35 && h.y < T.S) runs = runs.flatMap(([a, b]) => (h.x + h.w / 2 <= a || h.x - h.w / 2 >= b ? [[a, b]] : [[a, h.x - h.w / 2], [h.x + h.w / 2, b]].filter(([p, q]) => q - p > 0.03)))
  const e = [[0, 0], [0.04, 0], [0.05, 0.05], [0.17, 0.2], [0.2, 0.21], [0.2, 0.29], [0, 0.3]]
  for (const [a, b] of runs)
    for (let i = 0; i < e.length - 1; i++) {
      if (i === 2) g.use(M.carved, 0xf4eee2)
      else stone(g, 'white')
      // Mitred at the corners of the wall; behind an inner corner the overlap is hidden.
      g.surf(P.flat ? 1 : 8, 1, (s, t) => {
        const q = lerp(e[i][0], e[i + 1][0], t)
        return P(lerp(a === u0 ? a - q : a, b === u1 ? b + q : b, s), T.S - 0.3 + lerp(e[i][1], e[i + 1][1], t), q)
      })
      // Ends beside the windows.
      const cap = (u) => [P(u, T.S - 0.3 + e[i][1], -0.02), P(u, T.S - 0.3 + e[i][1], e[i][0]), P(u, T.S - 0.3 + e[i + 1][1], e[i + 1][0]), P(u, T.S - 0.3 + e[i + 1][1], -0.02)]
      if (i < e.length - 2) { if (a !== u0) g.poly(cap(a)); if (b !== u1) g.poly(cap(b).reverse()) }
    }
  for (const [a, b] of runs) stone(g, 'white'), skin(g, P, a, b, T.S - 0.32, T.S, [], { d: -0.005 })
  if (T.plain) g.use(M.plaster, 0xf2e5cc)
  else gold(g)
  skin(g, P, u0, u1, T.S, top, all.filter((h) => topOf(h) > T.S + 0.02).map((h) => ({ ...h, y: max(T.S, h.y), h: h.y + h.h - max(T.S, h.y) })), { seg: 14 })
  for (const h of holes) {
    stone(g, 'pro')
    reveal(g, P, h, -glass, { seg: 14 })
    if (topOf(h) < T.S) archCorners(g, P, h)
    else if (!T.plain) halo(g, P, h, [['red', 0.06], ['white', 0.05], ['blue', 0.14], ['white', 0.05]], { legs: false })
    stone(g, 'white')
    // Moulded jambs and sill.
    for (const s of [-1, 1]) g.surf(1, 1, (a, t) => P(h.x + s * (h.w / 2 + (s > 0 ? a : 1 - a) * 0.12), lerp(h.y, h.y + h.h, t), 0.04))
    g.surf(1, 1, (a, t) => P(h.x + lerp(-0.5, 0.5, a) * (h.w + 0.3), h.y - 0.1 + 0.1 * t, 0.07))
    g.surf(1, 1, (a, t) => P(h.x + lerp(-0.5, 0.5, a) * (h.w + 0.3), h.y, 0.07 * (1 - t)))
  }
}
/** Thin wall on columns with arched openings [[centre, radius]…], gold on both faces with borders round the arches. */
export function screen(g, T, P, u0, u1, top, arches, { t = 0.86, stiltTo = 0 } = {}) {
  // The arches stay below the edges of the vaults behind them.
  const hs = arches.map(([x, r]) => (stiltTo ? { x, y: T.S, w: r * 2, h: max(0.1, min(0.9, stiltTo - r)), arch: 1 } : { x, y: T.S, w: r * 2 - 0.14, h: 0.1, arch: min(1, (T.f - 0.3) / (r - 0.07)) }))
  gold(g)
  skin(g, P, u0, u1, T.S, top, hs, { d: t / 2, seg: 16 })
  skin(g, P, u0, u1, T.S, top, hs, { d: -t / 2, flip: true, seg: 16 })
  for (const h of hs) {
    const r = h.w / 2, L = PI * r
    gold(g)
    reveal(g, P, h, -t / 2, { d0: t / 2, sill: false, seg: 16 })
    // Soffit with the depth as v, so that the border runs round the arch.
    const S = (u, v, d = 0) => { const a = u / r, q = r - d; return P(h.x + q * cos(a), h.y + h.h + q * sin(a), lerp(t / 2, -t / 2, v / t)) }
    border(g, S, 0, L, 0.15, t - 0.15, { kind: h.w > 5 ? 'scroll' : 'lozenge', ground: h.w > 5 ? 'deep' : 'green', du: 0.6 })
    const bands = [['red', 0.05], ['white', 0.04], ['blue', 0.09]]
    halo(g, (u, v, d = 0) => P(u, v, d + t / 2), h, bands, { legs: false, seg: 14 })
    halo(g, (u, v, d = 0) => P(2 * h.x - u, v, -d - t / 2), h, bands, { legs: false, seg: 14 })
  }
  // Undersides between the arches, resting on the capitals.
  const e = [u0, ...hs.flatMap((h) => [h.x - h.w / 2, h.x + h.w / 2]).sort((a, b) => a - b), u1]
  stone(g, 'white')
  for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > 0.02) g.surf(1, 1, (s, q) => P(lerp(e[i], e[i + 1], s), T.S, lerp(-t / 2, t / 2, q)))
}
/** One vaulted bay: gold with diagonal garlands and a medallion. */
export function bay(g, T, x0, x1, z0, z1, { rich = true } = {}) {
  gold(g)
  const seg = min(x1 - x0, z1 - z0) > 5 ? 16 : 10
  domical(g, x0, x1, T.S, z0, z1, T.f, { p: T.p, seg })
  if (!rich) return
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, H = (a) => sqrt(max(0, 1 - a * a))
  // Height on the facets of the vault as it is built, so that the bands lie on it.
  const node = (i) => sin((i / seg - 0.5) * PI), cell = (a) => { const i = min(seg - 1, max(0, floor((Math.asin(min(1, max(-1, a))) / PI + 0.5) * seg + 1e-6))); return [i, (a - node(i)) / (node(i + 1) - node(i))] }
  const knot = (i, j) => T.S + T.f * (H(node(i)) ** T.p + H(node(j)) ** T.p) ** (1 / T.p)
  const Y = (x, z) => { const [i, s] = cell((x - cx) / hx), [j, t] = cell((z - cz) / hz); const a = knot(i, j), c = knot(i + 1, j + 1); return s > t ? a + s * (knot(i + 1, j) - a) + t * (c - knot(i + 1, j)) : a + t * (knot(i, j + 1) - a) + s * (c - knot(i, j + 1)) }
  const F = (u, v, d = 0) => [cx + u, Y(cx + u, cz + v) - d, cz + v] // seen from below
  const R = min(hx, hz) * 0.34
  let q = R
  for (const [n, w] of [['red', 0.07], ['white', 0.05], ['green', 0.14], ['white', 0.05], ['gold', 0.1], ['blue', 0.3 * R]]) {
    tile(g, n)
    const a = q, b = q - w
    g.surf(22, 1, (s, t) => { const k = lerp(b, a, t), an = -s * 2 * PI; return F(k * cos(an), k * sin(an), 0.03) })
    q -= w
  }
  crossOn(g, F, 0, 0, q * 0.86, 0.038, 'red', 1, null)
  if (min(hx, hz) < 2.5) return
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const k = (R * 1.06) / sqrt(hx * hx + hz * hz), e = 0.975, knots = [0, ...Array.from({ length: seg }, (_, i) => node(i)).filter((a) => a > k + 0.02 && a < e - 0.01).map((a) => (a - k) / (e - k)), 1]
    groin(g, F, [sx * hx * k, sz * hz * k], [sx * hx * e, sz * hz * e], { w: 0.34, knots })
  }
  // Here and there the old mosaic has come away and been made good with plaster.
  if (g.rand() < 0.3) { const a = g.rand() < 0.5 ? 1 : -1, b = g.rand() < 0.5; wound(g, F, b ? a * hx * 0.62 : (g.rand() - 0.5) * hx * 0.3, b ? (g.rand() - 0.5) * hz * 0.3 : a * hz * 0.62, 0.28 + g.rand() * 0.35, 0.02) }
}
/** Quarter-round lane vault beside the nave arcade: from the column screen up to the head of the nave arches. */
const laneY = (T, x) => { const q = min(1, max(0, (X1[0] - x) / 3.5)); return T.lane[0] + (T.lane[1] - T.lane[0]) * sqrt(1 - (1 - q) ** 2) }
/** Inner edge of the irregular space behind an exedra at depth z. */
export const inner = (z) => {
  const a = exedra(0.12, 7.5), dz = z - EXEDRA.z
  if (z < a[1]) return lerp(D.PX, a[0], max(0, (z - D.PE) / (a[1] - D.PE)))
  if (abs(dz) < 7.5 && z < 32.64) return EXEDRA.x + sqrt(max(0.06, 7.3 ** 2 - dz * dz))
  return 11.9
}
// Walls reach just above the edges of the vaults; any higher and they would stick out of the lead.
const TOP = (T) => T.S + (T.id === 'a' ? T.f * 1.3 : T.f + 0.1)

function middle(m, T, sx) {
  const Z = D.PZ, tier = WIN.tiers[T.id === 'a' ? 0 : 1]
  m.part(T.id + '-mid-' + (sx < 0 ? 'n' : 's'), IN, (g) =>
    mirror(g, sx, 1, () => {
      const O = plane([D.WX, -Z], [D.WX, Z])
      const holes = [[Z, 2.2], [Z - 6.85, 5.2], [Z + 6.85, 5.2]].map(([x, w]) => ({ x, y: tier.y, w, h: tier.h, arch: 1 }))
      wall(g, T, O, TOP(T), { holes, cut: sx > 0 && T.id === 'a' ? [{ x: Z + SOUTH.z, y: 0, w: SOUTH.w, h: SOUTH.h }] : [] })
      for (const sz of [-1, 1])
        mirror(g, 1, sz, () => {
          wall(g, T, plane([D.WX, Z], [D.BX, Z]), TOP(T))
          wall(g, T, plane([D.PX, Z], [D.AX + D.AT, Z]), T.lane[1] + 0.1)
          const Q = plane([X2[0], AI.z0], [X1[1], AI.z0]), Q2 = plane([D.WX, AI.z0], [X2[1], AI.z0])
          screen(g, T, Q, 0, Q.len, TOP(T), [[Q.len / 2, 3.58]], { stiltTo: T.f - 0.3 })
          screen(g, T, Q2, 0, Q2.len, TOP(T), [[Q2.len / 2 + 0.1, 1.95]], { stiltTo: 2.6 })
          bay(g, T, X1[1], X2[0], Z0b, Z)
          bay(g, T, X2[1], D.WX, Z0b, Z)
        })
      bay(g, T, X1[1], X2[0], -Z0, Z0)
      bay(g, T, X2[1], D.WX, -Z0, Z0)
      for (const x of [AI.x1, AI.x2]) {
        const S = plane([x, -Z], [x, Z]), r = (Z - Z0b - 0.36) / 2
        screen(g, T, S, 0, 2 * Z, x === AI.x1 ? T.lane[0] : TOP(T), [[Z, Z0 - 0.02], [Z - Z0b - r, r], [Z + Z0b + r, r]])
      }
      gold(g)
      g.surf(8, 8, (u, v) => { const x = lerp(X1[0], D.AX + D.AT, 1 - (1 - u) ** 1.6); return [x, laneY(T, x), lerp(-Z, Z, v)] }, { flip: true, uv: (u, v) => [u * 4, v * 22] })
      // Timber ties from the columns to the arcade.
      g.use(M.timber, 0xcbb9a0)
      for (const s of [-1, 1]) g.box((D.AX + D.AT + X1[0]) / 2, T.S - 0.02, s * AI.z0, X1[0] - D.AX - D.AT + 0.4, 0.24, 0.3, { bevel: 0.01 })
    }))
}
function passage(m, T, sx, sz, name) {
  // Between the main pier and the buttress pier: a deep barrel, a little narrower than the passage.
  m.part(T.id + '-pass-' + name, IN, (g) =>
    mirror(g, sx, sz, () => {
      const a = D.PZ, b = D.PE, r = T.f - 0.1, c = (D.PX + D.BX) / 2, half = (D.BX - D.PX) / 2
      wall(g, T, plane([D.BX, a], [D.BX, b]), T.S + 0.1)
      wall(g, T, plane([D.PX, b], [D.PX, a]), T.S + 0.1)
      const S = (u, v, d = 0) => { const t = v / r; return [c + (r - d) * cos(t), T.S + (r - d) * sin(t), a + u] }
      gold(g)
      patch(g, S, 0, b - a, 0, PI * r, 1, 24)
      stone(g, 'white')
      for (const [p, q] of [[c + r, D.BX], [D.PX, c - r]]) g.surf(1, 1, (s, t) => [lerp(p, q, s), T.S, lerp(a, b, t)])
      for (const f of [false, true]) {
        // The opening stays inside the edge of the bay in front of it, otherwise one looks over that vault into the roof.
        const Q = f ? plane([D.PX, b], [D.BX, b]) : plane([D.BX, a], [D.PX, a]), h = { x: half, y: T.S, w: 7.0, h: 0, arch: (r - 0.02) / 3.5 }
        gold(g)
        skin(g, Q, 0, 2 * half, T.S, TOP(T), [h], { seg: 24 })
        skin(g, Q, 0, 2 * half, T.S - 0.02, TOP(T), [{ ...h, y: T.S - 0.02 }], { seg: 24, d: -0.05, flip: true })
        reveal(g, Q, h, -0.05, { sill: false, seg: 24 })
        halo(g, Q, h, [['red', 0.06], ['white', 0.05], ['blue', 0.12]], { legs: false, seg: 24 })
      }
      const B = (u, v, d) => S(v, PI * r - u, d)
      border(g, B, 0, PI * r, 0.2, 1.0, { kind: 'scroll', ground: 'deep', du: 0.7 })
      border(g, B, 0, PI * r, b - a - 1.0, b - a - 0.2, { kind: 'scroll', ground: 'deep', du: 0.7 })
      for (let k = 1; k < 4; k++) crossOn(g, B, (PI * r * k) / 4, (b - a) / 2, 0.75, 0.012, k === 2 ? 'blue' : 'red', 1)
    }))
}
function ends(m, T, sx, sz, name) {
  const west = sz > 0, ground = T.id === 'a', tier = WIN.tiers[ground ? 0 : 1], top = TOP(T)
  m.part(T.id + '-end-' + name, IN, (g) =>
    mirror(g, sx, sz, () => {
      const a = D.PE, b = D.EZ
      wall(g, T, plane([D.BX, a], [D.WX, a]), top)
      // The walls run up to the responds of the exedra, which are narrower on the ground floor.
      const q0 = ground ? 0.055 : 0.12, e = exedra(q0, 7.5), f = exedra(PI - q0, 7.5)
      wall(g, T, plane(e, [D.PX, a]), T.lane[1] + 0.1)
      const O = plane([D.WX, a], [D.WX, b])
      const win = WIN.side.slice(2).map((w) => ({ x: w.z - a, y: tier.y, w: w.w, h: tier.h, arch: 1 }))
      // At the west corners the last window gives way to the ramp: a door in the gallery, a blank wall below.
      if (west) win.pop()
      const door = { x: 34.5 - a, y: T.y, w: 1.5, h: 2.1, arch: 1 }, ramp = west && !ground
      wall(g, T, O, top, { holes: win, cut: ramp ? [door] : [] })
      if (ramp) doorway(g, O, door, D.OX - D.WX + 0.05)
      const E = plane([D.WX, b], [11.9, b])
      if (!west) wall(g, T, E, top, { holes: WIN.end.map((w) => ({ x: D.WX - w.x, y: tier.y, w: w.w, h: tier.h, arch: 1 })), glass: 0.82 })
      else if (ground) wall(g, T, E, top, { cut: DOORS.church.filter((q) => q.x > 8).map((q) => ({ x: D.WX - q.x, y: 0, w: q.w, h: q.h })) })
      else {
        const d = WEST_ARCHES.map((q) => ({ x: D.WX - q.x, y: T.y, w: q.w, h: T.S - T.y, arch: q.arch }))
        wall(g, T, E, top, { cut: d })
        for (const q of d) {
          stone(g, 'pro')
          reveal(g, E, q, -(D.NZ0 - D.EZ), { sill: false, seg: 18 })
          halo(g, E, q, undefined, { legs: false, seg: 18 })
        }
      }
      // Under the higher vault beside the nave the end wall goes on a little.
      if (T.lane[1] + 0.1 > top) gold(g), skin(g, E, D.WX - X1[1], E.len, top - 0.01, T.lane[1] + 0.12)
      const W = plane([11.9, b], [11.9, 32.9]), pass = { x: b - 34.2, y: 0, w: 1.7, h: 2.9, arch: 1 }
      wall(g, T, W, T.lane[1] + 0.1, { cut: ground ? [pass] : [] })
      if (ground) archCorners(g, W, pass)
      wall(g, T, plane([11.9, 32.9], f), T.lane[1] + 0.1)
      // Ceiling of the narrow wedge between this wall and the exedra.
      gold(g)
      g.shape([...Array.from({ length: 9 }, (_, i) => exedra(lerp(PI - 0.04, 1.98, i / 8), 7.25)), [12.3, 33], [11.8, 33], exedra(PI - 0.04, 7.7)], [], (x, z) => [x, T.lane[1] - 0.01, z])
      for (const z of [AI.z1, AI.z2]) {
        const Q = plane([X2[0], z], [X1[1], z]), Q2 = plane([D.WX, z], [X2[1], z])
        screen(g, T, Q, 0, Q.len, top, [[Q.len / 2, 3.58]], { stiltTo: T.f - 0.3 })
        screen(g, T, Q2, 0, Q2.len, top, [[Q2.len / 2 + 0.1, 1.95]], { stiltTo: 2.6 })
      }
      for (const x of [AI.x1, AI.x2]) {
        const S = plane([x, a], [x, b]), arch = (p, q) => [(p + q) / 2 - a, (q - p) / 2]
        screen(g, T, S, 0, b - a, x === AI.x1 ? T.lane[0] : top, [arch(a + 0.25, Z1[0]), arch(Z1[1], Z2[0]), arch(Z2[1], b - 0.25)])
      }
      for (const [p, q] of [[a, Z1[0]], [Z1[1], Z2[0]], [Z2[1], b]]) {
        bay(g, T, X1[1], X2[0], p, q)
        bay(g, T, X2[1], D.WX, p, q)
      }
      gold(g)
      g.surf(9, 40, (u, v) => { const z = lerp(a, b, v), x = lerp(X1[0], inner(z), 1 - (1 - u) ** 1.6); return [x, laneY(T, x), z] }, { flip: true, uv: (u, v) => [u * 7, v * 18] })
    }))
}
/** Plain marble-framed doorway through a wall t thick, with an arched head. */
export function doorway(g, P, h, t) {
  archCorners(g, P, h)
  stone(g, 'pro')
  reveal(g, P, h, -t, { sill: false })
  stone(g, 'white')
  archivolt(g, P, h.x, h.y + h.h, h.w / 2, [[0, 0], [0.02, 0.06], [0.1, 0.07], [0.16, 0.04], [0.2, 0]], { legs: h.h })
}

/** Ways worn into the gallery floor: down the middle, and along the parapets where people looked down. */
export const GWAYS = [...[-1, 1].flatMap((s) => [[[[s * 25.4, 37], [s * 25.4, -34]], 1.4, 0.9], [[[s * 18.6, -9], [s * 18.6, 9]], 0.7, 0.8], [[[s * 25.4, 34.5], [s * 34, 34.5]], 0.7, 0.9]]), [[[-30, 42.6], [30, 42.6]], 1.3, 0.8], [[[-6, 39.2], [6, 39.2]], 0.7, 0.6]]
const galleryFloor = (sz) => {
  const p = [[16.8, 0], [16.8, 11.2], [15.6, 17]], b = sz > 0 ? 37.4 : 36.95
  for (let i = 0; i <= 14; i++) p.push(exedra(0.06 + ((PI - 0.12) * i) / 14, 6.8))
  p.push([7.4, 32.6], [7.4, b], [34.7, b], [34.7, 0])
  return p
}
export function aisles(m) {
  column(m, 'c-aisle', { h: low.S, r: 0.42, shaft: M.verde, base: 0.85, cap: 0.95, w: 1.2, d: 1.2 })
  column(m, 'c-aisle-square', { h: low.S, r: 0.42, shaft: M.proconnesian, base: 0.85, cap: 0.95, w: 1.2, square: true })
  column(m, 'c-gallery', { h: high.S - high.y, r: 0.33, shaft: M.proconnesian, base: 0.62, cap: 0.86, w: 1.02, d: 1.02, kind: 'impost' })
  four((sx, sz) => {
    for (const x of [AI.x1, AI.x2]) {
      m.instance('c-aisle', sx * x, 0, sz * AI.z0)
      m.instance('c-aisle', sx * x, 0, sz * AI.z1)
      m.instance('c-aisle-square', sx * x, 0, sz * AI.z2)
      for (const z of [AI.z0, AI.z1, AI.z2]) m.instance('c-gallery', sx * x, D.F2, sz * z)
    }
  })
  for (const T of [low, high]) {
    for (const sx of [-1, 1]) middle(m, T, sx)
    four((sx, sz, name) => {
      passage(m, T, sx, sz, name)
      ends(m, T, sx, sz, name)
    })
  }
  four((sx, sz, name) => {
    // The bed lies 3 cm under the slabs; people walk on a plain sheet at their level.
    const bed = (y) => (g) => mirror(g, sx, sz, () => g.shape(galleryFloor(sz).map(([x, z]) => [x, -z]), [], (a, b) => [a, y, -b]))
    m.part('g-floor-' + name, { interior: true }, (g) => bed(D.F2 - 0.03)(g.use(M.proconnesian, 0xa79f92)))
    m.collide(bed(D.F2))
    // Slabs on top of it, cut to the curve behind the exedra under its stylobate.
    m.part('g-slabs-' + name, { interior: true, shadow: false }, (g) =>
      mirror(g, sx, sz, () => {
        const o = { y: D.F2, L: 2.9, W: 1.25, ways: GWAYS, field: 1.6, top: 0.006 }, b = sz > 0 ? 36.75 : 36.75
        flags(g, 17.2, 34.2, 0, 10.99, { ...o, along: 'z' })
        flags(g, 20.9, 29.95, 10.99, 18.43, { ...o, along: 'x' })
        const n = 14, z0 = 18.43
        for (let i = 0; i < n; i++) {
          const p = lerp(z0, b, i / n), q = lerp(z0, b, (i + 1) / n), dz = p < EXEDRA.z && q > EXEDRA.z ? 0 : min(abs(p - EXEDRA.z), abs(q - EXEDRA.z))
          const x = max(q < 19.6 ? 20.9 : q > 32.7 ? 11.95 : 0, EXEDRA.x + sqrt(max(0, 6.9 ** 2 - dz * dz)))
          flags(g, x, 34.2, p, q, { ...o, W: 5, along: 'x' })
        }
      }))
  })
  // Colliders: outer walls, buttress piers, and a lid that tells light shafts where the roof is.
  m.collide((g) =>
    four((sx, sz) =>
      mirror(g, sx, sz, () => {
        const west = sz > 0
        g.prism([[D.BX, D.PZ], [D.OX, D.PZ], [D.OX, D.PE], [D.BX, D.PE]], -0.5, 22.5, { top: false })
        const line = (a, b, y0, y1) => g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
        for (const x of [D.WX, D.OX]) {
          if (sx > 0 && west) {
            // Door to the patriarchal palace
            const a = SOUTH.z - SOUTH.w / 2, b = SOUTH.z + SOUTH.w / 2
            line([x, 0], [x, a], -0.5, 22.5)
            line([x, b], [x, D.PZ], -0.5, 22.5)
            line([x, a], [x, b], SOUTH.h, 22.5)
            if (x === D.WX) for (const z of [a, b]) line([D.WX, z], [D.OX, z], -0.5, SOUTH.h)
          } else line([x, 0], [x, D.PZ], -0.5, 22.5)
          if (west) {
            line([x, D.PE], [x, D.EZ], -0.5, D.F2 - 0.1)
            line([x, D.PE], [x, 33.75], D.F2 - 0.1, 22.5)
            line([x, 35.25], [x, D.EZ + 1.5], D.F2 - 0.1, 22.5)
            line([x, 33.75], [x, 35.25], 16.4, 22.5)
          } else line([x, D.PE], [x, D.EZ], -0.5, 22.5)
        }
        if (!west) for (const z of [D.EZ, 38.07]) line([8, z], [D.OX, z], -0.5, 22.5)
        g.quad([16, 23.4, 0], [35, 23.0, 0], [35, 23.0, 38], [16, 23.4, 38])
        g.quad([8, 23.4, 30], [16, 23.4, 30], [16, 23.4, 38], [8, 23.4, 38])
      })))
}
