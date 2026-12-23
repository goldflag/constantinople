// Middle Byzantine church of the four-column, cross-in-square type, for the Nea Ekklesia, the Pharos church and the chapel
// over the Chalke. Local frame: −Z = apse, floor y = 0, origin under the main dome.
//   c = half width of the dome bay, s = thickness of the arches, a = width of the corner bays, e = depth of the sanctuary bay,
//   hc = height of the columns to the springing of the small arches.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, hypot, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as I from './icons.js'
import { PURPLE, carpet, furnish } from './court.js'
import { archBands, band, domeSkin, doorFrame, drum, plinth, revetment, sawtooth, scheme, side } from './lib.js'
import { archFace, conch, crown, cylinder, roundel, frameFloor } from './pictures.js'

// Side of a barrel vault along local Z, standing on its springing: px to the right of the viewer, py up the curve.
const vaultSide = (r, y) => (px, py, l) => [(r - l) * cos(py / r), y + (r - l) * sin(py / r), px]
const SAINTS = [
  (s) => I.saint(s, { name: 'ΠΕΤ|ΡΟΣ', mantle: 0xc09a5a, robe: 0xdfe6ea, old: true, hair: 0xc9c3b4, beard: 0xd6d0c2, attribute: 'cross' }),
  (s) => I.saint(s, { name: 'ΠΑΥ|ΛΟΣ', mantle: 0x7c4a5a, robe: 0xd4dfe4, hair: 0x4a3222, beard: 0x4a3222, long: true }),
  (s) => I.soldier(s, { tunic: 0x3f6a5a, cloak: 0x8c2f2a, sign: 1, helmet: false }),
  (s) => I.saint(s, { name: 'ΒΑΣΙ|ΛΕΙΟΣ', mantle: 0xe9e2d2, robe: 0xb9a27c, hair: 0x33221a, beard: 0x33221a, long: true, stripe: 0x7c2620 }),
  (s) => I.saint(s, { name: 'ΑΝΔ|ΡΕΑΣ', mantle: 0x7f8f62, robe: 0xe6dcc4, old: true, hair: 0xb9b2a2, beard: 0xc9c3b4, attribute: 'cross' }),
  (s) => I.saint(s, { name: 'ΕΛΕ|ΝΗ', mantle: 0x6a3a6a, robe: 0xe6d6b8, female: true, beard: 0, attribute: 'cross' }),
  (s) => I.soldier(s, { tunic: 0x9a3a30, cloak: 0x35557a, helmet: false, beard: 0x5a3a26, shield: 0x2f4a7c }),
  (s) => I.saint(s, { name: 'ΙΩΑΝ|ΝΗΣ', mantle: 0x5f7f9f, robe: 0xe9e4d6, old: true, hair: 0xd2cbbb, beard: 0xd6d0c2, long: true, attribute: 'scroll' }),
]
export function church(L, o) {
  const { c, s, a, e, hc, narthex = 3.4, t = 0.95, corner = false, roofMat = [M.lead, 0xc4cad0], skin = [M.bands, 0xf0dcc8], drumH = 2.6, shaft = M.verde, shaft2 = M.porphyry, name = 'ch', doors = 1, rich = 1, far = 900, floorDrop = 1, sideDoors = false, finials = true, drumOut, gate = null, shell = false } = o
  const m = L.m, H = c + s + a, hs = hc + a / 2 + 0.32, hd = hs + c + 0.12, ZE = gate ? -H : -(H + s + e), ZW = H + t, NZ = narthex ? ZW + narthex : ZW, eaves = hc + a / 2 + 1.1, X = H + t
  const gold = [M.goldmosaic, 0xe9efff], pale = [M.proconnesian, 0xf6efe2], R = c * 0.94, RS = a * 0.36, cx = c + s + a / 2
  const top = hd + drumH + c
  const box = (g, x0, z0, x1, z1, y0, y1) => g.prism([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], y0, y1, { top: false })
  // ---------------------------------------------------------------- columns
  if (!gate && !shell) P.column(m, name + '-col', { h: hc, r: hc * 0.056, shaft, kind: 'byzantine', cap: hc * 0.14, impost: hc * 0.07, base: hc * 0.06, interior: true })
  for (const x of [-1, 1]) for (const z of [-1, 1]) if (!gate && !shell) L.instance(name + '-col', x * (c + s / 2), 0, z * (c + s / 2))
  // ---------------------------------------------------------------- structure seen from inside
  if (!shell) L.part('vaults', { interior: true }, (g) => {
    g.use(...gold)
    g.pendentives(0, hs, 0, c, { seg: 22 })
    // Walls over the columns: small arches below, barrels springing on top.
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      g.use(...gold).barrel(0, hs, c + (H - c) / 2, c, H - c, { seg: 22 })
      for (const q of [-1, 1]) {
        // Wall between arm and corner bay, x = q·c … q·(c+s), over the arch of span a.
        g.at(q * c, 0, q > 0 ? c + s : H, (q * PI) / 2 + PI, () => g.use(...pale).wall(a, hc, hs - hc, s, [{ x: a / 2, y: hc, w: a - 0.02, h: 0.01, arch: corner ? 0.97 : 0.875 }], { mats: { back: gold, reveal: gold }, caps: false, seg: 16 }))
      }
    })
    // Blocks on the columns.
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.use(...pale).box(x * (c + s / 2), hc, z * (c + s / 2), s, hs - hc + 0.02, s)
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const X0 = x * cx, Z0 = z * cx, h = a / 2
      g.use(...gold)
      if (corner) {
        g.pendentives(X0, hc, Z0, h, { seg: 16 })
        g.dome(X0, hc + h + corner, Z0, h, { seg: 24, rows: 10 })
      } else g.sail(X0, hc, Z0, a, a, { seg: 10, rise: (a / 2) * 1.25 })
    }
    g.use(...gold).dome(0, hd + drumH, 0, c + 0.01, { seg: 48, rows: 16 })
    g.use(M.marble, 0xf6f0e2).lathe(P.prof('string', 0.18, 0.16).map(([p, y]) => [c + 0.03 - p, y]), { y: hd + drumH - 0.12, seg: 48, flip: true })
    if (gate) return
    // Bema: barrel over the sanctuary bay, sail vaults over the side chapels.
    g.use(...gold).barrel(0, hs, (ZE - H) / 2, c, abs(ZE + H), { seg: 22 })
    for (const x of [-1, 1]) g.sail(x * cx, hc, (-H - s + ZE) / 2, a, e, { seg: 8, rise: a * 0.6 })
  })
  // ---------------------------------------------------------------- walls
  const win = (w, y, h) => ({ y, w, h, arch: 1 })
  const armR = c + 0.55
  const line = (len, mid) => {
    const p = [[0, eaves], [mid - armR, eaves]], a0 = Math.asin((eaves - hs) / armR)
    for (let i = 0; i <= 14; i++) { const q = PI - a0 - ((PI - 2 * a0) * i) / 14; p.push([mid + armR * cos(q), hs + armR * sin(q)]) }
    return [...p, [mid + armR, eaves], [len, eaves]]
  }
  // Triple light in the end of each arm, single lights in the corner bays.
  const big = (x) => [{ ...win(c * 0.5, hs - 0.7, c * 0.42 + 0.7), x }, { ...win(c * 0.34, hs - 0.7, c * 0.16 + 0.7), x: x - c * 0.52 }, { ...win(c * 0.34, hs - 0.7, c * 0.16 + 0.7), x: x + c * 0.52 }]
  const small = (x) => ({ ...win(a * 0.32, hc * 0.52, hc * 0.24), x })
  const LS = ZW - (ZE - t) // length of the flanks
  const flankX = (z) => ZW - z // x along the south wall for a given z
  const south = [...big(flankX(0)), small(flankX(cx)), small(flankX(-cx)), ...(sideDoors ? [{ x: flankX(0), y: 0, w: 1.7, h: hc * 0.55 }] : [{ ...win(c * 0.34, hc * 0.45, hc * 0.26), x: flankX(0) - c * 0.45 }, { ...win(c * 0.34, hc * 0.45, hc * 0.26), x: flankX(0) + c * 0.45 }])]
  const north = south.map((q) => ({ ...q, x: LS - q.x }))
  const front = [...big(X).map((q) => ({ ...q, y: Math.max(q.y, hs + 0.1), h: Math.max(0.3, q.h - 0.8) })), { x: X, y: 0, w: c * 0.72, h: hc * 0.72 }, ...(doors > 1 ? [-1, 1].map((q) => ({ x: X + q * cx, y: 0, w: a * 0.42, h: hc * 0.6 })) : [])]
  const back = gate ? front : [{ x: X, y: 0, w: 2 * R, h: hs, arch: 1 }, ...[-1, 1].map((q) => ({ x: X + q * cx, y: 0, w: 2 * RS, h: hc * 0.72, arch: 1 }))]
  const wallMats = { back: pale, reveal: pale, front: skin }
  L.part('walls', { far, solid: true }, (g) => {
    g.use(...skin)
    const D = -floorDrop
    g.at(X, 0, ZW, PI / 2, () => g.wall(LS, 0, eaves, t, south, { mats: wallMats, topline: line(LS, flankX(0)) }))
    g.at(-X, 0, ZE - t, -PI / 2, () => g.wall(LS, 0, eaves, t, north, { mats: wallMats, topline: line(LS, LS - flankX(0)) }))
    g.at(-X, 0, ZW, 0, () => g.wall(2 * X, 0, eaves, t, front, { mats: wallMats, topline: line(2 * X, X) }))
    g.at(X, 0, ZE - t, PI, () => g.wall(2 * X, 0, eaves, t, back, { mats: { ...wallMats, reveal: gold }, topline: line(2 * X, X) }))
    // Footings.
    g.use(M.ashlar, 0xe9dfcf)
    box(g, -X - 0.12, ZE - t - 0.12, X + 0.12, NZ + (narthex ? t : 0) + 0.12, D, 0)
    // Walls between the sanctuary and the side chapels, pilasters facing the columns.
    g.use(...pale)
    if (gate) for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (c + s / 2), 0, z * (c + s / 2), s, hc, s)
    else for (const q of [-1, 1]) {
      g.at(q * c, 0, q > 0 ? ZE : -H, (q * PI) / 2 + PI, () => g.wall(abs(ZE + H), 0, hs, s, [{ x: abs(ZE + H) / 2 - (q * s) / 2, y: 0, w: Math.min(1.1, e * 0.5), h: hc * 0.5, arch: 1 }], { mats: { front: pale, back: pale } }))
      // Wall of the side chapel towards the corner bay with a door.
      g.at(q > 0 ? c + s : -H, 0, -H, 0, () => g.wall(a, 0, hc + a, s, [{ x: a / 2, y: 0, w: a * 0.5, h: hc * 0.6, arch: 1 }], { mats: { front: pale, back: pale }, caps: false }))
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const p = s * 0.42
      g.use(...pale)
      g.box(x * (c + s / 2), 0, z * (H - p / 2), s, hc, p, { bevel: 0.015 }).box(x * (H - p / 2), 0, z * (c + s / 2), p, hc, s, { bevel: 0.015 })
      g.use(M.marble, 0xf4eddf).box(x * (c + s / 2), hc - 0.24, z * (H - p / 2), s + 0.16, 0.24, p + 0.16, { bevel: 0.03 }).box(x * (H - p / 2), hc - 0.24, z * (c + s / 2), p + 0.16, 0.24, s + 0.16, { bevel: 0.03 })
    }
  })
  // ---------------------------------------------------------------- apses
  if (!gate) L.part('apses-far', { near: 150, far }, (g) => {
    for (const [x, r, h, n] of [[0, R, hs, 5], [-cx, RS, hc * 0.72, 3], [cx, RS, hc * 0.72, 3]]) {
      const ro = (r + t * 0.75) / cos(PI / n / 2), arc = { x, z: ZE - t, start: PI / 2, sweep: PI, seg: n, crease: 0.1 }
      g.use(...skin).lathe([[ro, -floorDrop], [ro, h + r * 0.75]], arc)
      g.use(...roofMat).lathe([[ro * 1.12, h + r * 0.75], [0, h + r * 1.37]], arc)
    }
  })
  if (!gate) L.part('apses', { far: 150, solid: true }, (g) => {
    const ap = (x, r, h, wins, sides) => g.at(x, 0, ZE, () => {
      const ro = r + t * 0.75, wy = h * 0.3, wh = h * 0.3
      const ow = Array.from({ length: wins }, (_, i) => PI + (i - (wins - 1) / 2) * 0.72)
      const holes = (rr) => ow.map((f) => ({ x: (f - PI / 2) * rr, y: wy, w: r * 0.4, h: wh, arch: 1 }))
      // Jambs and arch through the east wall belong to the wall; the hollow starts behind it.
      g.at(0, 0, -t + 0.02, () => {
        g.use(...pale).curvedWall(r + 0.3, PI / 2, PI * 1.5, 0, h, 0.3, holes(r + 0.3), { mats: { front: [M.brick], reveal: pale, back: pale }, seg: 10, caps: false })
        g.use(...gold).dome(0, h, 0, r, { a0: PI / 2, sweep: PI, seg: 24, rows: 12 })
        g.use(M.brick).dome(0, h, 0, r + 0.3, { a0: PI / 2, sweep: PI, seg: 12, rows: 6, outside: true })
        // Many-sided outside with tall niches.
        const ring = Array.from({ length: sides + 1 }, (_, i) => { const f = PI / 2 + (i * PI) / sides, q = ro / cos(PI / sides / 2); return [q * sin(f), i % sides ? q * cos(f) : 0.25] })
        const top = h + r * 0.75
        for (let i = 0; i < sides; i++) {
          const A = ring[i], B = ring[i + 1], len = hypot(B[0] - A[0], B[1] - A[1]), f = PI / 2 + ((i + 0.5) * PI) / sides, hit = ow.some((w) => abs(w - f) < 0.2)
          const q = [{ x: len / 2, y: wy, w: Math.min(r * 0.42, len * 0.6), h: wh, arch: 1, ...(hit ? {} : { back: false, depth: 0.16, mat: [M.brick, 0xe6bfa4] }) }, { x: len / 2, y: wy + wh + r * 0.75, w: Math.min(r * 0.42, len * 0.6), h: Math.max(0.3, top - (wy + wh + r * 0.75) - 0.9), arch: 1, back: false, depth: 0.16, mat: [M.brick, 0xe6bfa4] }]
          g.use(...skin).wallBetween(A, B, 0, top, 0.4, q, { mats: { reveal: [M.brick, 0xf0cdb4] } })
          side(g, ring.slice(i, i + 2), 0, () => { archBands(g, q, { w: 0.2, sill: false, seg: 10 }); if (hit) P.glazing(g, q[0], -0.25, { bars: 0 }) })
          g.use(M.ashlar, 0xe9dfcf).wallBetween([A[0] * 1.03, A[1] * 1.03], [B[0] * 1.03, B[1] * 1.03], -floorDrop, floorDrop + 0.02, 0.5)
        }
        sawtooth(g, ring, top - 0.3, { closed: false, near: true })
        for (let i = 0; i < sides; i++) { const k = (p) => [p[0] * 1.14, p[1] * 1.14 - 0.02], A = k(ring[i]), B = k(ring[i + 1]); g.use(...roofMat).poly([[A[0], top, A[1]], [B[0], top, B[1]], [0, top + r * 0.62, 0]]) }
        g.use(M.marblefloor, 0xf4ecdd).lathe([[r + 0.05, 0.3], [0, 0.3]], { start: PI / 2, sweep: PI, seg: 16 })
      })
    })
    ap(0, R, hs, 3, 5)
    for (const q of [-1, 1]) ap(q * cx, RS, hc * 0.72, 1, 3)
    g.use(M.marblefloor, 0xf4ecdd).box(0, 0.1, ZE - t / 2, 2 * R, 0.2, t + 0.1, { skip: 'bottom' })
    for (const q of [-1, 1]) g.box(q * cx, 0.1, ZE - t / 2, 2 * RS, 0.2, t + 0.1, { skip: 'bottom' })
  })
  // ---------------------------------------------------------------- narthex
  const hn = hc * 0.86, NR = narthex / 2, endW = [{ y: hc * 0.42, w: 0.9, h: 1.1, arch: 1 }]
  const frontO = [{ x: X, y: 0, w: c * 0.7, h: hc * 0.68 }, ...(doors > 1 ? [-1, 1].map((q) => ({ x: X + q * cx, y: 0, w: a * 0.42, h: hc * 0.58 })) : [-1, 1].map((q) => ({ x: X + q * cx, y: hc * 0.36, w: a * 0.3, h: hc * 0.22, arch: 1 })))]
  if (narthex) {
    L.part('narthex', { far, solid: true }, (g) => {
      const Hn = hn + NR + 0.55, len = 2 * X
      g.at(-X, 0, NZ + t, () => g.use(...skin).wall(len, 0, Hn, t, frontO, { mats: { back: pale, reveal: pale, front: o.facade ?? skin } }))
      g.at(X, 0, NZ + t, PI / 2, () => g.use(...skin).wall(narthex + t, 0, Hn, t, endW.map((q) => ({ ...q, x: narthex / 2 + t })), { mats: { back: pale, reveal: pale } }))
      g.at(-X, 0, ZW, -PI / 2, () => g.use(...skin).wall(narthex + t, 0, Hn, t, endW.map((q) => ({ ...q, x: narthex / 2 })), { mats: { back: pale, reveal: pale } }))
      g.at(0, 0, ZW + NR, PI / 2, () => {
        g.use(...gold).barrel(0, hn, 0, NR + 0.01, 2 * H, { seg: 16 })
        for (const z of [-c - s / 2, c + s / 2]) g.use(...pale).surf(16, 1, (u, v) => [(NR - 0.12) * cos(u * PI), hn + (NR - 0.12) * sin(u * PI), z - 0.3 + v * 0.6], { flip: true })
      })
      for (const q of [-1, 1]) g.use(...gold).shape(Array.from({ length: 15 }, (_, i) => [ZW + NR + NR * cos((i * PI) / 14), hn + NR * sin((i * PI) / 14)]), [], (u, v) => [q * (H + 0.005), v, u], q < 0)
      for (const x of [-1, 1]) for (const z of [ZW + 0.13, NZ - 0.13]) g.use(...pale).box(x * (c + s / 2), 0, z, 0.6, hn, 0.26, { bevel: 0.015 })
    })
    L.part('narthex-trim', { far: 160 }, (g) => {
      const Hn = hn + NR + 0.55, v = 0.3
      sawtooth(g, [[-X, ZW], [-X, NZ + t], [X, NZ + t], [X, ZW]], Hn - 0.32, { closed: false })
      g.use(...roofMat).poly([[-X - v, Hn, NZ + t + v], [X + v, Hn, NZ + t + v], [X + v, Hn + 0.75, ZW - 0.1], [-X - v, Hn + 0.75, ZW - 0.1]])
      for (let i = 0; i <= (2 * X) / 0.75; i++) { const x = -X - 0.2 + i * 0.75; g.use(...roofMat).tube([[x, Hn + 0.03, NZ + t + v], [x, Hn + 0.78, ZW - 0.1]], 0.035, { seg: 5, caps: false }) }
      for (const q of [-1, 1]) g.use(...skin).poly(q > 0 ? [[X, Hn, NZ + t], [X, Hn, ZW], [X, Hn + 0.75, ZW]] : [[-X, Hn, ZW], [-X, Hn, NZ + t], [-X, Hn + 0.75, ZW]])
      side(g, [[-X, NZ + t], [X, NZ + t]], 0, () => {
        for (const q of frontO) {
          if (q.y < 0.1) doorFrame(g, q, 0.02, { t: q.x === X ? 0.34 : 0.28 })
          else { archBands(g, [q], { w: 0.24 }); P.glazing(g, q, -0.4) }
        }
        // Tall blind arches in recessed brick over the doors.
        if (!o.facade) archBands(g, [{ x: X, y: 0, w: c * 1.5, h: hn - 0.1, arch: 0.8 }, ...[-1, 1].map((q) => ({ x: X + q * cx, y: 0, w: a * 0.86, h: hn * 0.92, arch: 1 }))], { w: 0.3, sill: false, double: true })
        plinth(g, 2 * X, frontO.filter((q) => q.y < 0.1), { h: 0.35 })
        g.at(X, 0, -t * 0.55, () => P.doors(g, c * 0.7, hc * 0.68, { open: 1.42, mat: o.doorMat ?? M.bronze, tint: o.doorTint ?? 0xc9a070 }))
        if (doors > 1) for (const q of [-1, 1]) g.at(X + q * cx, 0, -t * 0.55, () => P.doors(g, a * 0.42, hc * 0.58, { open: 1.42, mat: o.doorMat ?? M.bronze, tint: o.doorTint ?? 0xc9a070 }))
      })
      for (const [r, f] of [[[[X, NZ + t], [X, ZW]], t], [[[-X, ZW], [-X, NZ + t]], 0]]) side(g, r, 0, () => { const w = [{ ...endW[0], x: narthex / 2 + f }]; archBands(g, w); P.glazing(g, w[0], -0.4) })
    })
  }
  // ---------------------------------------------------------------- trim outside
  L.part('trim', { far: 150 }, (g) => {
    for (const [r, w] of [[[[X, ZW], [X, ZE - t]], south], [[[-X, ZE - t], [-X, ZW]], north]]) side(g, r, 0, (len) => {
      const mid = r[0][0] > 0 ? flankX(0) : LS - flankX(0), k = r[0][0] > 0 ? 1 : -1, ws = w.filter((q) => q.y > 0.1)
      archBands(g, ws, { w: 0.24, seg: 12 })
      for (const q of ws) P.glazing(g, q, -t * 0.55, { bars: 0 })
      // Recessed brick arches that mirror the vaults behind them.
      archBands(g, [{ x: mid, y: 0, w: 2 * c + 0.2, h: hs, arch: 1 }], { w: 0.34, sill: false, seg: 24, double: true })
      for (const z of [cx, -cx]) archBands(g, [{ x: mid - k * z, y: 0, w: a + 0.1, h: hc, arch: 1 }], { w: 0.28, sill: false, seg: 14 })
      for (const z of [c + s / 2, -c - s / 2, H + t / 2, -H - s * 0.5, ZE - t / 2]) g.use(M.brick, 0xe9c9b0).box(mid - k * z, 0, 0.02, s * 0.8, hc, 0.2, { skip: 'back bottom' })
      band(g, [[0, 0], [len, 0]], hc - 0.08, 0.2, { closed: false })
      plinth(g, len, w.filter((q) => q.y < 0.1), { h: 0.35 })
      if (sideDoors) { doorFrame(g, { x: mid, w: 1.7, h: hc * 0.55 }); g.at(mid, 0, -t * 0.5, () => P.doors(g, 1.7, hc * 0.55, { open: 1.42 })) }
    })
    side(g, [[-X, ZW], [X, ZW]], 0, () => { for (const q of front.filter((w) => w.y > 0.1)) { archBands(g, [q], { w: 0.24 }); P.glazing(g, q, -t * 0.55) } })
    side(g, [[X, ZE - t], [-X, ZE - t]], 0, () => archBands(g, [{ x: X, y: 0, w: 2 * c + 0.2, h: hs, arch: 1 }], { w: 0.34, sill: false, seg: 24, double: true }))
    // Eaves: level over the corners, following the arch over the arms.
    for (const [r, len] of [[[[X, ZW], [X, ZE - t]], LS], [[[-X, ZE - t], [-X, ZW]], LS], [[[-X, ZW], [X, ZW]], 2 * X], [[[X, ZE - t], [-X, ZE - t]], 2 * X]]) side(g, r, 0, () => {
      const mid = r[0][0] === r[1][0] ? (r[0][0] > 0 ? flankX(0) : LS - flankX(0)) : X, a0 = Math.asin((eaves - hs) / armR)
      sawtooth(g, [[-0.2, 0], [mid - armR - 0.05, 0]], eaves - 0.34, { closed: false })
      sawtooth(g, [[mid + armR + 0.05, 0], [len + 0.2, 0]], eaves - 0.34, { closed: false })
      g.use(M.marble, 0xe6dfd0).arch(mid, hs, 0.02, armR - 0.06, 0.16, 0.36, { seg: 24, start: a0, sweep: PI - 2 * a0 })
      g.use(M.brick, 0xe3b99e).arch(mid, hs, 0.0, armR - 0.22, 0.16, 0.2, { seg: 24, start: a0, sweep: PI - 2 * a0 })
    })
  })
  // ---------------------------------------------------------------- roofs and domes
  const roofs = (lod) => (g) => {
    const v = 0.28
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const ox = sx * (X + v), ix = sx * c, oz = sz > 0 ? ZW + v : ZE - t - v, iz = sz * c, y0 = eaves + 0.04, y1 = eaves + 0.5
      const p = [[ox, y0, oz], [ox, y0, iz], [ix, y1, iz], [ix, y0 + 0.25, oz]]
      g.use(...roofMat).poly(sx * sz > 0 ? p : p.reverse())
    }
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      const end = k === 0 ? ZW + v : k === 2 ? -(ZE - t) + v : X + v, r = armR + 0.08, a0 = Math.asin((eaves - hs - 0.1) / r)
      g.use(...roofMat).barrel(0, hs, c * 0.6 + (end - c * 0.6) / 2, r, end - c * 0.6, { seg: lod ? 20 : 8, outside: true, start: a0, sweep: PI - 2 * a0 })
      if (lod > 1) for (let z = c + 0.9; z < end - 0.2; z += 0.85) g.tube(Array.from({ length: 13 }, (_, i) => { const q = a0 + ((PI - 2 * a0) * i) / 12; return [r * cos(q), hs + r * sin(q), z] }), 0.035, { seg: 5, caps: false })
    })
    // Square base of the drum.
    g.use(M.brick, 0xf0d3bc).box(0, eaves - 0.4, 0, 2 * c + 1.1, hd - eaves + 0.45, 2 * c + 1.1, { skip: 'bottom top' })
    g.use(...roofMat).lathe([[(c + 0.62) * Math.SQRT2, hd], [c + 0.4, hd + 0.4]], { seg: 4, start: PI / 4, crease: 0.1 })
  }
  L.part('roof', { far: 90 }, roofs(2))
  L.part('roof-mid', { near: 90, far: 400 }, roofs(1))
  L.part('roof-far', { near: 400 }, roofs(0))
  const n = c > 3.4 ? 12 : 8, ro = c + 0.55
  const drums = (lod) => (g) => {
    drum(g, ro, hd - 0.05, drumH + 0.05, 0.57, n, { ww: ((TAU * ro) / n) * 0.42, wy: drumH * 0.24, wh: drumH * 0.4, inner: gold, outer: drumOut ?? [M.brick, 0xe9c9b0], lod })
    if (corner) for (const x of [-1, 1]) for (const z of [-1, 1]) g.at(x * cx, 0, z * cx, () => {
      const r = a / 2 + 0.42, y = hc + a / 2
      drum(g, r, y - 0.05, corner + 0.05, 0.44, 8, { ww: ((TAU * r) / 8) * 0.38, wy: corner * 0.42, wh: corner * 0.28, inner: gold, outer: drumOut ?? [M.brick, 0xe9c9b0], lod })
    })
  }
  L.part('drum', { far: 150 }, drums(1))
  L.part('drum-far', { near: 150, far }, drums(0))
  const domes = (lod) => (g) => {
    domeSkin(g, 0, hd + drumH + 0.04, 0, ro + 0.1, { rise: 0.94, ribs: n * 2, lod, mat: roofMat[0], tint: roofMat[1], seg: 40, finial: finials })
    if (corner) for (const x of [-1, 1]) for (const z of [-1, 1]) domeSkin(g, x * cx, hc + a / 2 + corner + 0.04, z * cx, a / 2 + 0.5, { rise: 0.94, ribs: 16, lod, mat: roofMat[0], tint: roofMat[1], seg: 28, rows: 8, finial: finials })
  }
  L.part('domes', { far: 200 }, domes(2))
  L.part('domes-far', { near: 200 }, domes(0))
  L.collide((g) => g.box(0, eaves + 0.5, (ZE + ZW) / 2, 2 * X, 0.4, ZW - ZE).lathe([[ro, hd], [ro, hd + drumH], [0, hd + drumH + c]], { seg: 10 }))
  L.part('far', { near: far }, (g) => {
    g.use(...skin).prism([[-X, NZ + (narthex ? t : 0)], [X, NZ + (narthex ? t : 0)], [X, ZE - t], [-X, ZE - t]], -floorDrop, eaves, { top: false })
    g.use(M.brick).cyl(0, hd, 0, ro, drumH, { seg: 12 })
    if (corner) for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * cx, eaves, z * cx, a / 2 + 0.42, hc + a / 2 + corner - eaves, { seg: 8 })
  })
  const plan = { X, ZE, ZW: NZ + (narthex ? t : 0), H, hs, hd, top, cx, R, eaves, apse: ZE - R - 2 * t }
  if (shell) {
    // Outside only: a dark core keeps the windows from showing an empty box.
    L.part('core', { far: 200, shadow: false }, (g) => g.use(M.brick, 0x1c1613).box(0, 0, (ZE + NZ) / 2, 2 * H - 0.3, eaves - 0.5, NZ - ZE - 0.3, { skip: 'bottom' }).cyl(0, eaves - 0.5, 0, c - 0.1, hd + drumH - eaves + 0.5, { seg: 16 }))
    return plan
  }
  // ---------------------------------------------------------------- interior finish
  const cover = hs - 0.36 // height of the marble
  if (gate) L.part('piers', { interior: true }, (g) => {
    // Marble round the four piers.
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (let k = 0; k < 4; k++) g.at(x * (c + s / 2), 0, z * (c + s / 2), (k * PI) / 2, () => g.at(-s / 2, 0, s / 2, () => { revetment(g, s, 0, scheme(hc - 0.05, 0), [], { fillet: 'light' }); g.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.4, 0.26), [[-0.0, 0], [s, 0]], { y: hc - 0.38, caps: false }) }))
  })
  if (gate) L.part('gate-trim', { far: 200 }, (g) => {
    for (const r of [[[-X, ZW], [X, ZW]], [[X, ZE - t], [-X, ZE - t]]]) side(g, r, 0, (len) => {
      const d = front.find((q) => q.y < 0.1)
      doorFrame(g, d, 0.02, { t: 0.55, out: 0.26 })
      g.at(d.x, 0, -t * 0.55, () => P.doors(g, d.w, d.h, { open: 1.42, panels: 5, thick: 0.14 }))
      for (const q of front.filter((w) => w.y > 0.1)) { archBands(g, [q], { w: 0.24 }); P.glazing(g, q, -t * 0.55) }
      archBands(g, [{ x: X, y: 0, w: 2 * c + 0.2, h: hs, arch: 1 }], { w: 0.4, sill: false, seg: 28, double: true })
      for (const z of [cx, -cx]) archBands(g, [{ x: X + z, y: 0, w: a * 0.7, h: hc, arch: 1 }], { w: 0.3, sill: false })
      for (const z of [c + s / 2, -c - s / 2, H + t / 2, -H - t / 2]) g.use(M.brick, 0xe9c9b0).box(X + z, 0, 0.02, Math.min(1.3, s * 0.8), hc, 0.22, { skip: 'back bottom' })
      band(g, [[0, 0], [len, 0]], hc - 0.08, 0.24, { closed: false })
      plinth(g, len, [d], { h: 0.4, pad: 0.55 })
    })
  })
  L.part('marble', { interior: true }, (g) => {
    const cor = (len, y) => g.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.36, 0.24), [[0, 0], [len, 0]], { y, caps: false })
    // Flanks, seen from inside.
    for (const q of [-1, 1]) for (const [z0, z1, h, k] of [[-c, c, cover, 0], [c + s, H, hc - 0.05, 1], [-H, -c - s, hc - 0.05, 1]]) {
      const len = z1 - z0, ops = south.map((w) => ({ ...w, zc: ZW - w.x })).filter((w) => w.zc > z0 - 0.3 && w.zc < z1 + 0.3 && w.y < h)
      g.at(q * H, 0, q > 0 ? z0 : z1, (-q * PI) / 2, () => { revetment(g, len, 0, scheme(h, k), ops.map((w) => ({ ...w, x: q > 0 ? w.zc - z0 : z1 - w.zc })), { clear: 0.1 }); if (!k) cor(len, cover) })
    }
    // West wall inside, narthex both sides.
    g.at(H, 0, ZW - t, PI, () => {
      const ds = front.filter((w) => w.y < 0.1).map((w) => ({ ...w, x: 2 * X - w.x - t }))
      revetment(g, 2 * H, 0, scheme(hc - 0.05, 1), ds, { clear: 0.34 })
      for (const w of ds) doorFrame(g, w, 0.02, { t: 0.26, hood: false })
    })
    if (gate) g.at(-H, 0, ZE, () => { const ds = front.filter((w) => w.y < 0.1).map((w) => ({ ...w, x: w.x - t })); revetment(g, 2 * H, 0, scheme(hc - 0.05, 1), ds, { clear: 0.34 }); for (const w of ds) doorFrame(g, w, 0.02, { t: 0.26, hood: false }) })
    if (narthex) {
      g.at(-H, 0, ZW, () => { const ds = front.filter((w) => w.y < 0.1).map((w) => ({ ...w, x: w.x - t })); revetment(g, 2 * H, 0, scheme(hn, 0), ds, { clear: 0.38 }); for (const w of ds) doorFrame(g, w, 0.02, { t: 0.3 }); cor(2 * H, hn - 0.3) })
      g.at(H, 0, NZ, PI, () => { revetment(g, 2 * H, 0, scheme(hn, 0), frontO.map((q) => ({ ...q, x: 2 * X - q.x - t }))); cor(2 * H, hn - 0.3) })
    }
    // Sanctuary: walls and apse.
    if (!gate) for (const q of [-1, 1]) g.at(q * c, 0, q > 0 ? ZE : -H, (-q * PI) / 2, () => { const len = abs(ZE + H); revetment(g, len, 0.3, scheme(cover - 0.3, 2), [{ x: len / 2 - (q * s) / 2, y: 0, w: Math.min(1.1, e * 0.5), h: hc * 0.5, arch: 1 }], { clear: 0.08 }); cor(len, cover) })
    const len = PI * R
    if (!gate) g.at(0, 0, ZE - t + 0.02, () => g.warp(([x, y, z]) => { const f = PI * 1.5 - x / R; return [(R - z) * sin(f), y, (R - z) * cos(f)] }, 0.45, (g2) => {
      revetment(g2, len, 0.3, scheme(cover - 0.3, 2), [-0.72, 0, 0.72].map((f) => ({ x: (PI / 2 + f) * R, y: hs * 0.3, w: R * 0.4, h: hs * 0.3, arch: 1 })), { fillet: 'light', clear: 0.08 })
      g2.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.36, 0.24), [[0, 0], [len, 0]], { y: cover, caps: false })
    }))
    // Cornices along the arms at the springing and round the drum.
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => { for (const q of [-1, 1]) g.use(M.marble, 0xf6f0e2).box(q * (c - 0.04), hs - 0.16, c + (H - c) / 2, 0.2, 0.16, H - c, { bevel: 0.03 }) })
    g.use(M.marble, 0xf6f0e2).lathe(P.prof('string', 0.2, 0.2).map(([p, y]) => [c + 0.02 - p, y]), { y: hd - 0.12, seg: 40, flip: true })
  })
  // ---------------------------------------------------------------- mosaics
  /** Picture that comes several times: drawn once, with a light version from 26 m on. */
  const repeat = (key, map, fn, opt, x, z, yaw) => {
    const id = `${name}-${key}`
    if (!m.protos.has(id)) m.proto(id, [[26, 1], [120, 3.5]].map(([to, k]) => ({ far: to, build: (g) => { const sh = new I.Sheet(); fn(sh); I.lay(g, sh, map, { ...opt, tol: opt.tol * k }) } })), { interior: true, shadow: 0 })
    L.instance(id, x, 0, z, yaw)
  }
  L.part('mosaics', { interior: true, shadow: false }, (g) => {
    const put = (map, fn, opt) => { const sh = new I.Sheet(); fn(sh); I.lay(g, sh, map, opt) }
    if (gate) return gate(g, put, { c, H, hs, hd, drumH, n: c > 3.4 ? 12 : 8, X, ZW, ZE, t, hc })
    put(crown(c, hd + drumH, 1), (sh) => {
      const r = c * 0.66
      sh.ellipse(0x7c2620, 0, 0, r * 1.14, r * 1.14, 0, 60).ellipse(0xf6efdf, 0, 0, r * 1.09, r * 1.09, 0, 60).ellipse(0x2f4f8f, 0, 0, r * 1.05, r * 1.05, 0, 60).ellipse(I.LIGHT, 0, 0, r, r, 0, 60)
      sh.at(0, 0, r * 0.98, () => I.pantokrator(sh))
      sh.text(0x7c2620, 'ΙΣ', -r * 0.82, r * 0.12, r * 0.17, r * 0.028).text(0x7c2620, 'ΧΣ', r * 0.55, r * 0.12, r * 0.17, r * 0.028)
    }, { R: c, tol: 0.006, per: 0.0036 })
    const pro = [['ΗΣΑΙΑΣ', 0xb9a27c], ['ΔΑΥΙΔ', 0x8c3f3a], ['ΣΟΛΟΜΩΝ', 0x5f7f9f], ['ΜΩΣΗΣ', 0x7f8f62], ['ΗΛΙΑΣ', 0xa3703a], ['ΔΑΝΙΗΛ', 0x8c6a8a]], hf = drumH * 0.84
    for (let i = 0; i < n; i++) repeat(rich > 1 && i % 3 === 0 ? 'angel' : 'prophet' + (i % 6), cylinder(c - 0.02, 0, hd + drumH * 0.12), (sh) => sh.at(0, 0, hf, () => { if (rich > 1 && i % 3 === 0) I.angel(sh); else { const [nm, mantle] = pro[i % 6]; I.saint(sh, { mantle, old: i % 2 === 0, beard: i % 2 ? 0x4a3222 : 0xd2cbbb, hair: i % 2 ? 0x4a3222 : 0xc3bcac, attribute: 'scroll', name: nm }) } }), { R: c, round: true, tol: 0.006 }, 0, 0, ((i + 0.5) * TAU) / n)
    // Apostles, martyrs and bishops on the vaults of the four arms, over a jewelled band.
    if (rich > 1) for (let k = 0; k < 4; k++) for (const q of [-1, 1]) {
      const yaw = (k * PI) / 2, turn = yaw + (q < 0 ? PI : 0), len = H - c, mid = c + len / 2, h = c * 0.72, count = Math.max(2, Math.round(len / 1.45)), V = { R: c, lift: 0.014, per: 0.0004, round: 'y', tol: 0.005 }
      const at = (z) => [z * sin(yaw), z * cos(yaw), turn]
      repeat('vault', vaultSide(c, hs), (sh) => { I.gemBand(sh, -len / 2 + 0.05, len / 2 - 0.05, 0.13, 0.17, { base: 0x2f4f8f }); I.vine(sh, -len / 2 + 0.08, len / 2 - 0.08, c * 1.26, 0.2, { stem: 0x3d6a45, leaf: 0x6f9a56 }) }, V, ...at(mid))
      for (let i = 0; i < count; i++) { const v = (k * 3 + (q > 0 ? 5 : 0) + i * 2 + (i > 1 ? 1 : 0)) % SAINTS.length; repeat('saint' + v, vaultSide(c, hs), (sh) => { sh.at(0, 0.36, h, () => { if (v === 2 || v === 6) I.halo(sh, 0, 0.905, 0.093); SAINTS[v](sh); if (v === 2) I.label(sh, 'ΓΕΩΡ|ΓΙΟΣ', 0.905); if (v === 6) I.label(sh, 'ΔΗΜΗ|ΤΡΙΟΣ', 0.905) }) }, V, ...at(mid + q * ((i + 0.5) / count - 0.5) * len * 0.96)) }
    }
    // Seraphim in the pendentives.
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      const RP = c * Math.SQRT2
      repeat('seraph', (px, py, l) => { const el = 0.6 + py / RP, az = PI / 4 - px / (RP * cos(el)), r = RP - l; return [r * cos(el) * sin(az), hs + r * sin(el), r * cos(el) * cos(az)] }, (sh) => sh.at(0, 0, c * 0.52, () => I.seraph(sh)), { R: RP, lift: 0.02, per: 0.0004, tol: 0.005 }, 0, 0, (k * PI) / 2)
      repeat('arch', archFace(c, 0, hs, c - 0.004), (sh) => I.gemBand(sh, 0, PI * c, 0.13, 0.22, { base: 0x2f4f8f }), { step: 0.5, lift: 0.02, tol: 0.003 }, 0, 0, (k * PI) / 2)
    })
    // The Virgin with raised hands in the apse between two angels.
    g.at(0, 0, ZE - t + 0.02, PI, () => {
      put(conch(R, hs, 0, 0.02), (sh) => {
        I.gemBand(sh, -R * 1.4, R * 1.4, 0.1, 0.16)
        sh.at(0, 0.2, R * 1.12, () => { I.virgin(sh); I.label(sh, 'ΜΡ|ΘΥ', 0.95, 0.2, 0.06) })
        for (const q of [-1, 1]) sh.at(q * R * 0.8, 0.2, R * 0.9, () => I.angel(sh, { robe: 0xe6ddc8 }), { flip: q > 0 })
      }, { R, lift: 0.012, per: 0.003, tol: 0.0045 })
    })
    g.at(0, 0, ZE, PI, () => put(archFace(R + 0.15, 0, hs, 0), (sh) => I.gemBand(sh, 0, PI * (R + 0.15), 0, 0.24, { base: 0x2f4f8f }), { step: 0.3, lift: 0.012 }))
    // Medallions with apostles in the corner bays.
    const mantles = [0xb9a27c, 0x8c3f3a, 0x5f7f9f, 0x7f8f62]
    let j = 0
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const mantle = mantles[j++], q = a * 0.7071, map = corner ? crown(a / 2, hc + a / 2 + corner, 1) : (px, py, l) => [px, hc - l + (a / 2) * 1.25 * Math.sqrt(Math.max(0, 1 - (px * px + py * py) / (q * q))), py]
      g.at(x * cx, 0, z * cx, () => put(map, (sh) => {
        const r = a * 0.27
        sh.ellipse(0x7c2620, 0, 0, r * 1.12, r * 1.12, 0, 36).ellipse(0x3f6b45, 0, 0, r * 1.04, r * 1.04, 0, 36).ellipse(I.LIGHT, 0, 0, r * 0.94, r * 0.94, 0, 36)
        sh.at(0, -r * 0.25, r * 1.5, () => { sh.blob(mantle, [[-0.45, -0.3], [-0.38, 0], [0, 0.1], [0.38, 0], [0.45, -0.3], [0, -0.42]]); I.face(sh, 0, 0.3, 0.62, { beard: 0x5a3a26 }) })
      }, { R: a / 2, lift: 0.014, per: 0.0003, tol: 0.004 }))
    }
  })
  // ---------------------------------------------------------------- floor
  L.part('floor', { interior: true, solid: true, shadow: false }, (g) => {
    g.use(M.marblefloor, 0xf4ecdd).prism([[-X + 0.1, NZ + (narthex ? t : 0)], [X - 0.1, NZ + (narthex ? t : 0)], [X - 0.1, ZE], [-X + 0.1, ZE]], -0.4, 0)
    if (gate) return
    g.use(M.marble, 0xf4eddf).prism([[-c, -H], [c, -H], [c, ZE - 0.2], [-c, ZE - 0.2]], 0, 0.3)
    g.box(0, 0, -H + 0.15, 2 * c, 0.15, 0.3, { bevel: 0.02 })
  })
  L.part('inlay', { interior: true, shadow: false }, (g) => {
    const y = 0.004, q = c - 0.25
    frameFloor(g, -q, -q, q, q, 0.16, M.verde)
    frameFloor(g, -q + 0.3, -q + 0.3, q - 0.3, q - 0.3, 0.1, M.porphyry)
    roundel(g, 0, 0, [[c * 0.6, M.marble], [c * 0.57, M.verde], [c * 0.5, M.opus], [c * 0.34, M.marble], [c * 0.31, M.giallo], [c * 0.27, M.porphyry]], y + 0.002, 56)
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      roundel(g, x * c * 0.63, z * c * 0.63, [[c * 0.17, M.marble], [c * 0.155, x * z > 0 ? M.porphyry : M.verde], [c * 0.07, M.giallo]], y + 0.004, 32)
      const w = a / 2 - 0.25
      frameFloor(g, x * cx - w, z * cx - w, x * cx + w, z * cx + w, 0.12, x * z > 0 ? M.verde : M.rosso)
      g.use(M.opus).quad([x * cx - w * 0.72, y, z * cx + w * 0.72], [x * cx + w * 0.72, y, z * cx + w * 0.72], [x * cx + w * 0.72, y, z * cx - w * 0.72], [x * cx - w * 0.72, y, z * cx - w * 0.72])
    }
    for (const k of gate ? [0, 1, 2, 3] : [0, 1, 3]) g.at(0, 0, 0, (k * PI) / 2, () => { const z0 = c + s + 0.1, z1 = H - 0.2; frameFloor(g, -c + 0.3, z0, c - 0.3, z1, 0.12, M.porphyry); g.use(k ? M.proconnesian : M.rosso).quad([-c + 0.55, y, z1 - 0.25], [c - 0.55, y, z1 - 0.25], [c - 0.55, y, z0 + 0.25], [-c + 0.55, y, z0 + 0.25]) })
    if (narthex) { frameFloor(g, -H + 0.25, ZW + 0.25, H - 0.25, NZ - 0.25, 0.12, M.verde); for (let i = 0; i < 5; i++) roundel(g, ((i - 2) * H) / 2.8, ZW + narthex / 2, [[narthex * 0.26, M.marble], [narthex * 0.23, i % 2 ? M.porphyry : M.verde], [narthex * 0.1, M.giallo]], y, 32) }
  })
  // ---------------------------------------------------------------- furniture and light
  if (!gate) L.part('templon', { interior: true }, (g) => {
    const z = -H + 0.12, hh = hc * 0.62
    g.at(0, 0.3, z, () => {
      for (const q of [-1, 1]) { const w = c - 0.62; g.at(q * (0.62 + w / 2), 0, 0, () => P.parapet(g, w - 0.05, { h: 0.95, every: 1.3 })) }
      for (const x of c > 3.4 ? [-c + 0.12, -c * 0.6, -0.62, 0.62, c * 0.6, c - 0.12] : [-c + 0.12, -0.6, 0.6, c - 0.12]) { g.use(shaft2).cyl(x, 0, 0, 0.085, hh - 0.32, { seg: 14, top: 0.075 }); g.at(x, hh - 0.34, 0, () => P.capital(g, 0.08, 0.34, 'impost', M.marble, 1)); g.use(M.silver, 0xffffff).cyl(x, 0, 0, 0.11, 0.1, { seg: 14 }) }
      g.use(M.silver, 0xffffff).box(0, hh, 0, 2 * c, 0.42, 0.3, { bevel: 0.02 })
      const sh = new I.Sheet()
      for (let i = 0, k = Math.round(c * 2.4); i < k; i++) sh.at(-c + ((i + 0.5) * 2 * c) / k, 0.07, 0.3, () => { sh.ellipse(0x7c2620, 0, 0.45, 0.62, 0.62, 0, 20).ellipse(0x2f4f8f, 0, 0.45, 0.55, 0.55, 0, 20); sh.blob([0x8c3f3a, 0x5f7f9f, 0xb9a27c][i % 3], [[-0.42, 0.05], [0, 0.2], [0.42, 0.05], [0.3, -0.05], [-0.3, -0.05]]); I.face(sh, 0, 0.5, 0.62, { beard: i % 2 ? 0x5a3a26 : 0 }) })
      I.lay(g, sh, (x, y, l) => [x, hh + y, 0.152 + l], { step: 1 })
      // Curtains behind the parapets.
      for (const q of [-1, 1]) g.at(q * (c * 0.55), 0, -0.12, () => g.use(M.cloth, 0x7a2a3c).surf(30, 1, (u, v) => [(u - 0.5) * (c * 0.8), 0.95 + v * (hh - 0.98), sin(u * TAU * 7) * 0.035]))
    })
    g.at(0, 0.3, ZE + 0.4, () => {
      const w = Math.min(1.5, c * 0.45), q = w * 0.85, hp = hh * 0.92
      g.use(M.marble, 0xf6f0e2).box(0, 0, 0, w, 0.95, w * 0.7, { bevel: 0.02 }).box(0, 0.95, 0, w * 1.2, 0.1, w * 0.85, { bevel: 0.03 })
      g.use(M.cloth, 0xa8842c).box(0, 0.1, 0, w * 1.04, 0.97, w * 0.74, { bevel: 0.02 })
      g.at(0, 1.05, 0, () => P.cross(g, 0.55))
      for (const x of [-1, 1]) g.use(M.gilt, 0xffe2a4).lathe([[0.06, 0], [0.07, 0.02], [0.02, 0.06], [0.02, 0.25], [0.05, 0.3]], { x: x * w * 0.4, y: 1.05, seg: 10 })
      for (const x of [-1, 1]) for (const z2 of [-1, 1]) g.use(M.silver, 0xffffff).cyl(x * q, 0, z2 * q * 0.82, 0.07, hp, { seg: 12 })
      for (let k = 0; k < 4; k++) g.at(0, hp, 0, (k * PI) / 2, () => g.at(-q - 0.08, 0, (k % 2 ? q : q * 0.82) + 0.04, () => g.use(M.silver, 0xffffff).wall(2 * q + 0.16, 0, 0.5, 0.08, [{ x: q + 0.08, y: 0, w: (k % 2 ? q * 0.82 : q) * 1.7, h: 0.01, arch: 0.5 }])))
      g.use(M.silver, 0xffffff).lathe([[q * 1.3, 0], [q * 0.8, 0.4], [0, 1.05]], { y: hp + 0.5, seg: 8, start: PI / 8, crease: 0.1 })
      g.at(0, hp + 1.5, 0, () => P.cross(g, 0.4))
    })
  })
  if (!gate && rich > 1) {
    // Icons in marble frames on the piers beside the templon, candelabra, the emperor's place on the south side, benches in the narthex.
    const p = s * 0.42, zf = -H + p, w = s * 0.74, y0 = 0.95, h = w * 1.9
    L.part('proskynetaria', { interior: true }, (g) => {
      for (const q of [-1, 1]) g.at(q * (c + s / 2), 0, zf, () => {
        const stone = [M.marble, 0xf6f0e2]
        g.use(...stone).box(0, y0 - 0.14, 0.03, w + 0.2, 0.14, 0.18, { bevel: 0.02, skip: 'back' }).box(0, y0 - 0.5, 0.015, w * 0.8, 0.34, 0.04, { bevel: 0.01, skip: 'back' })
        for (const e of [-1, 1]) { g.use(M.verde).cyl(e * (w / 2 + 0.03), y0, 0.05, 0.034, h, { seg: 12 }); g.use(...stone).box(e * (w / 2 + 0.03), y0, 0.05, 0.1, 0.05, 0.1, { bevel: 0.01 }); g.at(e * (w / 2 + 0.03), y0 + h - 0.02, 0.05, () => P.capital(g, 0.034, 0.12, 'impost', M.marble, 1)) }
        g.use(...stone).arch(0, y0 + h + 0.1, -0.02, w / 2 - 0.02, 0.13, 0.12, { seg: 18 }).box(0, y0 + h + 0.03, 0.03, w + 0.2, 0.07, 0.14, { bevel: 0.01, skip: 'back' })
        const sh = new I.Sheet(), r = w / 2 - 0.02
        sh.fill(I.GOLD, [[-r, 0], [r, 0], [r, h + 0.1], ...Array.from({ length: 9 }, (_, i) => [r * cos(((i + 1) * PI) / 10), h + 0.1 + r * sin(((i + 1) * PI) / 10)]), [-r, h + 0.1]])
        sh.at(0, 0.03, h * 1.02, () => { if (q < 0) { I.virgin(sh, { child: true }); I.label(sh, 'ΜΡ|ΘΥ', 0.95, 0.14, 0.05) } else { I.saint(sh, { robe: 0x7c3f52, mantle: 0x33508c, hair: 0x5a3a22, beard: 0x5a3a22, long: true, holy: false }); I.halo(sh, 0, 0.905, 0.1, { christ: true }); I.face(sh, 0, 0.905, 0.108, { hair: 0x5a3a22, beard: 0x5a3a22, long: true }); I.label(sh, 'ΙΣ|ΧΣ', 0.95, 0.14, 0.05) } })
        I.lay(g, sh, (x, y, l) => [x, y0 + y, 0.018 + l], { step: 1, tol: 0.0012 })
      })
      for (const q of [-1, 1]) for (const [u, v] of [[c * 0.45, cx - a * 0.32], [cx + a * 0.32, H - 0.1]]) if (narthex && v - u > 0.6) g.use(M.marble, 0xefe7d8).box((q * (u + v)) / 2, 0, ZW + 0.24, v - u, 0.42, 0.44, { bevel: 0.02 })
      g.at(c * 0.52, 0.004, c * 0.1, -PI / 2, () => carpet(g, 1.3, 1.9, { lod: 1 }))
    })
    const f = Math.min(1, hc / 5.6)
    for (const q of [-1, 1]) furnish(L, 'candelabrum', q * 1.15, 0, -H + 0.75, 0, { near: 10, far: 60, scale: f })
    furnish(L, 'faldstool', c * 0.62, 0, c * 0.1, -PI / 2, { near: 10, far: 50, cloth: PURPLE, scale: 0.95 })
  }
  P.polykandelon(m, name + '-crown', { r: c * 0.36, n: c > 3.4 ? 20 : 12, drop: top - hc * 0.8 - 0.5 })
  P.placeLamp(L, name + '-crown', 0, hc * 0.8, 0, { n: c > 3.4 ? 20 : 12 })
  P.polykandelon(m, name + '-lamp', { r: 0.3, n: 6, drop: hs + c - hc * 0.72 })
  for (const [x, z] of [[0, cx], [cx, 0], [-cx, 0], gate ? [0, -cx] : [0, ZE + e * 0.4]]) P.placeLamp(L, name + '-lamp', x, hc * 0.72, z, { n: 6 })
  if (narthex) { P.polykandelon(m, name + '-nl', { r: 0.28, n: 6, drop: hn + NR - hn * 0.72 }); for (const x of [-c * 1.1, c * 1.1]) P.placeLamp(L, name + '-nl', x, hn * 0.72, ZW + narthex / 2, { n: 6 }) }
  L.volume([-X - 0.2, -0.4, gate ? ZE - t - 0.8 : ZE - R - 2 * t - 0.4], [X + 0.2, top + 0.4, NZ + (narthex ? t : 0) + 0.8], c > 3.4 ? 0.85 : 0.65)
  return plan
}
