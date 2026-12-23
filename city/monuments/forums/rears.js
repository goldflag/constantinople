// Backs of the shops along the Mese: the rear wall towards the yards and the roof over the shops, one prototype per bay and kind of
// building, so that neighbours differ in height, masonry and roof as houses of different owners do. Conjecture; the shops themselves
// follow Sardis. Small things (windows, doors with a stoop, lean-tos, buttresses, chimneys) are separate and stand on the real ground.
//
// Frame as in portico.js: x along the street 0…L, floor y = 0, shop wall z = −D, rear wall z = −D − S. The houses of the layout begin
// 0.85 m behind the rear wall; nothing here reaches further out than 0.8 m.
import { M } from '../../kit/materials.js'
import { PI, max, random } from '../../kit/geom.js'
import * as A from './arch.js'
import { beam } from './timber.js'

export const FOOT = -3.2
const reach = [34, 110, 380]

/**
 * Registers the prototypes. Returns { two, plain }: names of the kinds for two-storey and for one-storey bays, the first of each list
 * being the one whose outline matches the end walls of a row.
 */
export function rears(m, n, { L, D, S, H2 }) {
  const B = -D - S
  /** Draws in the plane of the rear wall: x to the right as seen from the yard, +z outwards. */
  const out = (g, f) => g.at(L, 0, B, PI, () => f())
  const plane = (g, y0, y1, z = 0) => g.quad([0, y0, z], [L, y0, z], [L, y1, z], [0, y1, z])
  /** Side walls up to the roof, on both sides of the bay; line = roof line [[z, y]…] from the rear to the front. */
  const sides = (g, mat, tint, line) => {
    const o = [[-D, 4.5], [B, 4.5], ...line]
    g.use(mat, tint, 0.96)
    g.shape(o, [], (z, y) => [0, y, z]).shape(o, [], (z, y) => [L, y, z], true)
  }
  /** Slope falling to the yard from [z1, y1] to the eave [z0, y0], with rafter ends under it. */
  const slope = (g, level, z0, y0, z1, y1) => {
    A.tiled(g.use(M.rooftile, 0xf0dccc), [L, y0, z0], [0, y0, z0], [0, y1, z1], [L, y1, z1], { relief: level < 2 ? 1 : 0 })
    if (level) return
    const k = (y1 - y0) / (z1 - z0)
    for (let i = 0; i < 6; i++) beam(g.use(M.timber, 0x9c8268, 0.85, 0.7), [(L * (i + 0.5)) / 6, y0 - 0.17, z0 + 0.06], [(L * (i + 0.5)) / 6, y0 - 0.17 + k * 0.6, z0 + 0.66], 0.1, 0.13, { skip: 'top' })
  }
  /** Slope falling to the street (seen from there only above the terrace). */
  const front = (g, level, z0, y0, z1, y1) => A.tiled(g.use(M.rooftile, 0xf0dccc), [0, y0, z0], [L, y0, z0], [L, y1, z1], [0, y1, z1], { relief: level < 2 ? 1 : 0 })
  /** Flat roof with a parapet towards the yard. */
  /** End faces of a parapet that stands on the rear wall, t thick: open where the next bay is lower. */
  const ends = (g, z, y, par, t = 0.24) => { const o = [[z, y - 0.1], [z + t, y - 0.1], [z + t, y + par], [z, y + par]]; g.shape(o, [], (z, y) => [0, y, z]).shape(o, [], (z, y) => [L, y, z], true) }
  const flat = (g, level, y, par, stone) => {
    g.use(M.marblefloor, 0xcdbba0).quad([0, y, -D], [L, y, -D], [L, y, B + 0.2], [0, y, B + 0.2])
    g.use(...stone, 0.9).quad([L, y, B + 0.24], [0, y, B + 0.24], [0, y + par, B + 0.24], [L, y + par, B + 0.24])
    if (level < 3) ends(g, B, y, par)
    g.use(M.limestone, 0xd8ccb8)
    if (level < 2) out(g, () => { for (const [a, b] of [[0, 0.36], [0.36, 0.7], [0.7, 1]]) g.box((L * (a + b)) / 2, y + par, -0.12, L * (b - a) - 0.008, 0.08, 0.36, { bevel: level ? 0 : 0.012 }) })
    else g.quad([0, y + par, B + 0.24], [L, y + par, B + 0.24], [L, y + par, B], [0, y + par, B])
  }
  /** Strip of wall over the terrace in front of a roof that rises above it. */
  const over = (g, y0, y1, mat = M.plaster, tint = 0xdcc4a2) => g.use(mat, tint, 0.95).quad([0, y0, -D + 0.01], [L, y0, -D + 0.01], [L, y1, -D + 0.01], [0, y1, -D + 0.01])
  const bands = (g, level, list, z = 0.012) => { if (level < 3) for (const y of list) g.use(M.brick, 0xe2cfbc).quad([0, y, z], [L, y, z], [L, y + 0.26, z], [0, y + 0.26, z]) }
  /** Timber-framed upper floor that overhangs the yard by t, from y0 to y1; boards or plaster between the posts. */
  const jetty = (g, level, y0, y1, t, boards) => out(g, () => {
    g.use(boards ? M.planks : M.plasterWorn, boards ? 0xa88a68 : 0xe0ccaa, 0.95)
    if (boards) g.quad([0, y0, t], [L, y0, t], [L, y1, t], [0, y1, t], [[0, y0], [L, y0], [L, y1], [0, y1]])
    else plane(g, y0, y1, t)
    g.use(M.planks, 0x8a7258, 0.7, 0.5).quad([0, y0, 0], [L, y0, 0], [L, y0, t], [0, y0, t])
    for (const [x, f] of [[0, true], [L, false]]) g.use(M.plasterWorn, 0xd8c4a2).shape([[0, y0], [t, y0], [t, y1], [0, y1]], [], (z, y) => [x, y, z], !f)
    if (level > 1) return
    g.use(M.timber, 0x9a7e62, 0.9)
    beam(g, [0, y0 - 0.02, t + 0.01], [L, y0 - 0.02, t + 0.01], 0.16, 0.2, { skip: 'ends' })
    beam(g, [0, y1 - 0.2, t + 0.01], [L, y1 - 0.2, t + 0.01], 0.14, 0.16, { skip: 'ends' })
    for (const x of [0.07, L * 0.36, L * 0.68]) g.box(x, y0 + 0.18, t, 0.14, y1 - y0 - 0.38, 0.1, { skip: 'top bottom back' })
    if (!boards && !level) beam(g, [L * 0.38, y0 + 0.2, t], [L * 0.66, y1 - 0.25, t], 0.08, 0.12, { skip: 'ends' })
    if (!level) for (let i = 0; i < 5; i++) g.box((L * (i + 0.5)) / 5, y0 - 0.2, t / 2 - 0.02, 0.15, 0.19, t + 0.12, { bevel: 0.012, skip: 'top back' })
  })
  const add = (name, f) => {
    // with the cross wall at the start of the bay; thick enough to close small wedges at bends
    const all = (level) => (g) => { f(level)(g); if (level < 3) g.use(M.brick, 0xdccbb8).box(0, FOOT, -D - S / 2, 0.42, 6.1 - FOOT, S - 0.06, { skip: level < 2 ? 'bottom' : 'bottom top front' }) }
    m.proto(n(name), [0, 1, 2, 3].map((l) => ({ far: reach[l] ?? 1e9, build: all(l) })), { shadow: 2 })
  }
  const dark = (g, x0, x1, y0, y1, z = 0.014) => g.use(M.timber, 0x2c231c, 1, 0.35).quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
  /** Windows of the rear wall [[x along L, sill height, kind]…]: 'w' shuttered with a stone sill, 'v' small and barred; z = face of the wall. */
  const holes = (g, level, list, z = 0) => { if (level < 3) out(g, () => { for (const [u, y, kind] of list) g.at(L * u, y, z, 0, () => (kind === 'v' ? vent : win)(g, level)) }) }
  const win = (g, level) => {
    dark(g, -0.36, 0.36, 0, 0.95)
    if (level > 1) return
    if (level) return g.use(M.planks, 0x97795a, 0.85).quad([-0.74, 0, 0.05], [-0.38, 0, 0.03], [-0.38, 0.95, 0.03], [-0.74, 0.95, 0.05]).quad([0.38, 0, 0.03], [0.7, 0, 0.12], [0.7, 0.95, 0.12], [0.38, 0.95, 0.03])
    g.use(M.timber, 0x9a8064, 0.95)
    for (const s of [-1, 1]) g.box(s * 0.4, -0.02, 0.03, 0.09, 1.0, 0.1, { skip: 'back' })
    g.box(0, 0.95, 0.04, 1.08, 0.12, 0.12, { bevel: 0.01, skip: 'back' }).use(M.limestone, 0xdcd0bc).box(0, -0.1, 0.05, 1.0, 0.1, 0.2, { bevel: 0.015, skip: 'back' })
    for (const [s, a] of [[-1, 0.16], [1, 0.75]]) g.at(s * 0.45, 0, 0.07, s * -a, () => { for (const k of [0, 1]) g.use(M.planks, 0x97795a, 0.82 + k * 0.1).box(s * (0.09 + k * 0.175), 0.01, 0, 0.17, 0.93, 0.03); g.use(M.timber, 0x7c644c).box(s * 0.18, 0.2, 0.025, 0.32, 0.07, 0.02).box(s * 0.18, 0.66, 0.025, 0.32, 0.07, 0.02) })
  }
  const vent = (g, level) => {
    dark(g, -0.24, 0.24, 0, 0.42)
    if (level) return
    g.use(M.limestone, 0xdacdb8)
    for (const s of [-1, 1]) g.box(s * 0.29, 0, 0.02, 0.11, 0.42, 0.06, { skip: 'back' })
    g.box(0, 0.42, 0.03, 0.72, 0.13, 0.08, { bevel: 0.012, skip: 'back' }).box(0, -0.1, 0.04, 0.74, 0.1, 0.12, { bevel: 0.012, skip: 'back' })
    for (const x of [-0.12, 0, 0.12]) g.use(M.iron, 0x5a4c40).box(x, 0, 0.03, 0.018, 0.42, 0.018, { skip: 'top bottom back' })
  }

  // ---------------------------------------------------------------- over two-storey porticoes, terrace at H2
  // plastered, flat roof
  add('rear-flat', (level) => (g) => {
    out(g, () => { plane(g.use(M.plaster, 0xe4d2b2), FOOT, H2 + 0.5); if (level < 2) g.use(M.terracotta, 0xd8a47c, 0.95).tube([[0.32, H2 + 0.15, 0.03], [0.32, H2 - 0.1, 0.09], [0.32, -0.6, 0.09]], 0.065, { seg: level ? 4 : 8, caps: false }) })
    flat(g, level, H2, 0.5, [M.plaster, 0xc4b498])
    holes(g, level, [[0.3, 7.2, 'w'], [0.72, 7.2, 'w'], [0.55, 2.7, 'v']])
  })
  // rubble with brick courses, tiles falling to the yard
  add('rear-shed', (level) => (g) => {
    const y0 = 8.35, y1 = H2 + 0.95, z0 = B - 0.36, z1 = -D - 0.02, at = (z) => y0 + ((z - z0) / (z1 - z0)) * (y1 - y0) - 0.05
    out(g, () => { plane(g.use(M.rubble, 0xe6d8c2), FOOT, at(B)); bands(g, level, [0.9, 3.5, 6.1]) })
    slope(g, level, z0, y0, z1, y1)
    over(g, H2, y1)
    sides(g, M.rubble, 0xdccdb6, [[B, at(B)], [z1, at(z1)]])
    holes(g, level, [[0.66, 6.6, 'w'], [0.35, 2.6, 'v']])
  })
  // brick with blind arches and a tall parapet
  add('rear-brick', (level) => (g) => {
    const top = H2 + 1.05
    out(g, () => {
      plane(g.use(M.brick, 0xe8d6c6), FOOT, top)
      if (level > 2) return
      g.use(M.brick, 0xf0e0d2)
      const r = L / 2 - 0.36, y = 6.6, seg = [18, 9, 5][level], t = 0.2
      const o = [[0, FOOT], [0.36, FOOT], [0.36, y]]
      for (let i = 1; i < seg; i++) o.push([L / 2 - r * Math.cos((PI * i) / seg), y + r * Math.sin((PI * i) / seg)])
      o.push([L - 0.36, y], [L - 0.36, FOOT], [L, FOOT], [L, 9.0], [0, 9.0])
      g.shape(o, [], (a, b) => [a, b, t])
      g.use(M.brick, 0xd8c4b2, 0.85, 0.7)
      g.quad([0.36, FOOT, t], [0.36, FOOT, 0], [0.36, y, 0], [0.36, y, t]).quad([L - 0.36, FOOT, 0], [L - 0.36, FOOT, t], [L - 0.36, y, t], [L - 0.36, y, 0])
      g.surf(seg, 1, (u, v) => [L / 2 + r * Math.cos(PI * u), y + r * Math.sin(PI * u), t * (1 - v)])
      g.use(M.brick, 0xf0e0d2).quad([0, 9.0, t], [L, 9.0, t], [L, 9.12, 0], [0, 9.12, 0])
      if (!level) for (let i = 0; i < 18; i++) g.at((L * (i + 0.5)) / 18, top - 0.16, 0.0, PI / 4, () => g.box(0, 0, 0, 0.13, 0.1, 0.13))
    })
    flat(g, level, H2, 1.05, [M.brick, 0xd0bca8])
    holes(g, level, [[0.5, 6.5, 'w'], [0.5, 2.9, 'v']])
  })
  // rubble below, a boarded floor overhanging the yard
  add('rear-jetty', (level) => (g) => {
    const y0 = 9.3, y1 = H2 + 0.85, z0 = B - 0.76, z1 = -D - 0.02, at = (z) => y0 + ((z - z0) / (z1 - z0)) * (y1 - y0) - 0.05
    out(g, () => { plane(g.use(M.rubble, 0xe0d2bc), FOOT, 6.1); bands(g, level, [2.4]) })
    if (level < 3) jetty(g, level, 6.1, at(B - 0.5), 0.5, true)
    else out(g, () => plane(g.use(M.planks, 0xa88a68), 6.1, at(B - 0.5), 0.5))
    slope(g, level, z0, y0, z1, y1)
    over(g, H2, y1)
    sides(g, M.plasterWorn, 0xdccab0, [[B, at(B)], [z1, at(z1)]])
    holes(g, level, [[0.52, 7.2, 'w']], 0.51)
    holes(g, level, [[0.3, 3.1, 'v'], [0.7, 3.1, 'v']])
  })
  // the back half only one floor high, under tiles
  add('rear-step', (level) => (g) => {
    const zw = -D - 1.7, y0 = 6.35, y1 = 7.85, z0 = B - 0.36, at = (z) => y0 + ((z - z0) / (zw - z0)) * (y1 - y0) - 0.05
    out(g, () => plane(g.use(M.plasterWorn, 0xe2ceac), FOOT, at(B)))
    slope(g, level, z0, y0, zw, y1)
    g.use(M.plasterWorn, 0xe2ceac).quad([L, y1 - 0.2, zw], [0, y1 - 0.2, zw], [0, H2 + 0.45, zw], [L, H2 + 0.45, zw])
    g.use(M.marblefloor, 0xcdbba0).quad([0, H2, -D], [L, H2, -D], [L, H2, zw + 0.2], [0, H2, zw + 0.2])
    g.use(M.plaster, 0xc4b498, 0.9).quad([L, H2, zw + 0.24], [0, H2, zw + 0.24], [0, H2 + 0.45, zw + 0.24], [L, H2 + 0.45, zw + 0.24])
    if (level < 3) ends(g, zw, H2, 0.45)
    g.use(M.limestone, 0xd8ccb8).quad([0, H2 + 0.45, zw + 0.24], [L, H2 + 0.45, zw + 0.24], [L, H2 + 0.45, zw], [0, H2 + 0.45, zw])
    sides(g, M.brick, 0xdccbb8, [[B, at(B)], [zw, at(zw)], [zw, H2], [-D, H2]])
    holes(g, level, [[0.7, 4.5, 'v'], [0.28, 2.7, 'v']])
  })
  // taller, with a ridge
  add('rear-ridge', (level) => (g) => {
    const zr = -D - S / 2, yr = H2 + 1.75, y0 = H2 + 0.25, z0 = B - 0.34, yf = H2 + 0.45, at = (z) => y0 + ((z - z0) / (zr - z0)) * (yr - y0) - 0.05
    out(g, () => { plane(g.use(M.bands, 0xeadfce), FOOT, at(B)) })
    slope(g, level, z0, y0, zr, yr)
    front(g, level, -D + 0.12, yf, zr, yr)
    over(g, H2, yf + 0.02)
    sides(g, M.bands, 0xe0d4c2, [[B, at(B)], [zr, yr - 0.05], [-D, yf]])
    holes(g, level, [[0.27, 7.9, 'w'], [0.73, 7.9, 'w'], [0.27, 4.6, 'w']])
  })

  // ---------------------------------------------------------------- over one-storey porticoes; the front wall of the upper room ends at 8.0
  const Y = 8.0, zr = -D - S / 2
  const gable = (g, level, z0 = B - 0.35, y0 = Y) => { front(g, level, -D + 0.35, Y, zr, Y + 1.35); slope(g, level, z0, y0, zr, Y + 1.35) }
  add('back-gable', (level) => (g) => {
    out(g, () => plane(g.use(M.rubble, 0xe6d8c2), FOOT, Y + 0.12))
    gable(g, level)
    sides(g, M.rubble, 0xdccdb6, [[B, Y + 0.1], [zr, Y + 1.3], [-D, Y + 0.1]])
    holes(g, level, [[0.4, 6.2, 'w'], [0.7, 2.7, 'v']])
  })
  // one slope rising to the yard: the tallest back
  add('back-tall', (level) => (g) => {
    const y1 = 9.75, zt = B - 0.14
    out(g, () => { plane(g.use(M.plaster, 0xe6d2ae), FOOT, y1 - 0.06); if (level < 2) g.use(M.timber, 0x8c735a, 0.8).box(L / 2, y1 - 0.24, 0.05, L, 0.18, 0.1, { skip: 'left right back' }) })
    front(g, level, -D + 0.35, Y, zt, y1)
    g.use(M.rooftile, 0xd8c0b0, 0.9).quad([L, y1 - 0.02, zt], [0, y1 - 0.02, zt], [0, y1 + 0.06, zt], [L, y1 + 0.06, zt])
    sides(g, M.plaster, 0xdcc6a4, [[B, y1 - 0.1], [-D, Y + 0.06]])
    holes(g, level, [[0.3, 7.6, 'w'], [0.7, 7.6, 'w'], [0.7, 4.7, 'w']])
  })
  // one slope falling to the yard behind a raised front
  add('back-shed', (level) => (g) => {
    const y1 = Y + 0.95, y0 = 7.05, z0 = B - 0.36, z1 = -D - 0.02, at = (z) => y0 + ((z - z0) / (z1 - z0)) * (y1 - y0) - 0.05
    out(g, () => { plane(g.use(M.plasterWorn, 0xe4d0b0), FOOT, at(B)) })
    slope(g, level, z0, y0, z1, y1)
    over(g, Y - 0.05, y1, M.plasterWorn, 0xdcc6a4)
    if (level < 2) g.use(M.limestone, 0xd8ccb8).box(L / 2, y1, -D - 0.05, L, 0.07, 0.28, { skip: 'left right' })
    sides(g, M.plasterWorn, 0xd8c4a4, [[B, at(B)], [z1, at(z1)]])
    holes(g, level, [[0.35, 5.2, 'v'], [0.6, 2.7, 'v']])
  })
  // timber-framed floor over the yard
  add('back-jetty', (level) => (g) => {
    const z0 = B - 0.74, y0 = 7.35, at = (z) => y0 + ((z - z0) / (zr - z0)) * (Y + 1.35 - y0) - 0.05
    out(g, () => plane(g.use(M.rubble, 0xe0d2bc), FOOT, 4.9))
    if (level < 3) jetty(g, level, 4.9, at(B - 0.46), 0.46, false)
    else out(g, () => plane(g.use(M.plasterWorn, 0xe0ccaa), 4.9, at(B - 0.46), 0.46))
    gable(g, level, z0, y0)
    sides(g, M.plasterWorn, 0xd8c4a4, [[B, at(B)], [zr, Y + 1.3], [-D, Y + 0.1]])
    holes(g, level, [[0.52, 5.7, 'w']], 0.47)
    holes(g, level, [[0.3, 2.8, 'v']])
  })

  // ---------------------------------------------------------------- small things. Frame: wall face z = 0, +z to the yard.
  const small = (name, far, f, o = {}) => m.proto(n(name), [{ far: 30, build: f(0) }, { far, build: f(1) }], { shadow: 1, ...o })
  // back door at floor height with a stoop along the wall and a small roof over it
  small('rear-door', 170, (level) => (g) => {
    g.use(M.planks, 0x86684c, 0.9).box(0, 0, 0.0, 0.92, 2.02, 0.07, { skip: 'back' })
    g.use(M.limestone, 0xd8ccb6)
    for (const s of [-1, 1]) g.box(s * 0.55, 0, 0.03, 0.18, 2.02, 0.14, { bevel: level ? 0 : 0.015, skip: 'back' })
    g.box(0, 2.02, 0.03, 1.36, 0.2, 0.16, { bevel: level ? 0 : 0.015, skip: 'back' })
    // landing and steps down along the wall; those below the ground stay hidden
    g.use(M.limestone, 0xdccfba).box(0, -1.9, 0.36, 1.3, 1.88, 0.7, { bevel: level ? 0 : 0.02, skip: 'back bottom' })
    for (let i = 1; i < 7; i++) g.box(0.65 + 0.27 * (i - 0.5), -1.9, 0.33, 0.27, 1.88 - 0.19 * i, 0.64, { bevel: level ? 0 : 0.016, skip: 'back bottom' })
    A.tiled(g.use(M.rooftile, 0xecd6c4), [-0.95, 2.42, 0.78], [0.95, 2.42, 0.78], [0.95, 2.85, 0], [-0.95, 2.85, 0], { relief: level ? 0 : 1 })
    if (!level) for (const s of [-0.8, 0.8]) beam(g.use(M.timber, 0x94795e), [s, 1.95, 0.02], [s, 2.42, 0.66], 0.08, 0.1)
  })
  // open lean-to against the wall for firewood and jars; y = 0 is the ground
  small('rear-leanto', 200, (level) => (g) => {
    const w = 2.7, r = random(17)
    A.tiled(g.use(M.rooftile, 0xe6cebc), [-w / 2 - 0.12, 1.95, 0.8], [w / 2 + 0.12, 1.95, 0.8], [w / 2 + 0.12, 2.42, 0], [-w / 2 - 0.12, 2.42, 0], { relief: level ? 0 : 1 })
    g.use(M.timber, 0x94795e, 0.9)
    for (const s of [-1, 0.1, 1]) g.box((s * w) / 2 * 0.96, -0.5, 0.66, 0.11, 2.4, 0.11, { skip: 'top bottom' })
    beam(g, [-w / 2, 1.82, 0.66], [w / 2, 1.82, 0.66], 0.1, 0.12)
    g.use(M.rubble, 0xd8cab4).box(-w / 2 + 0.05, -0.6, 0.34, 0.24, 1.7, 0.62, { skip: 'bottom back' })
    if (level) return g.use(M.timber, 0xb89a78, 0.8, 0.6).box(-0.45, 0, 0.3, 1.5, 1.05, 0.5, { skip: 'back bottom' })
    for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) if (j < 5 || r.chance(0.6)) g.use(M.timber, r.pick([0xc8a884, 0xb08e6a, 0xd4b690]), r.range(0.75, 1), 0.65).at(-1.12 + i * 0.165 + (j % 2) * 0.08, 0.08 + j * 0.15, 0.31 + r.range(-0.02, 0.04), 0, () => g.cyl(0, -0.25, 0, r.range(0.065, 0.085), 0.5, { seg: 6 }), { pitch: PI / 2 })
    g.use(M.terracotta, 0xd8a880, 0.95, 0.7).lathe([[0.12, 0], [0.26, 0.2], [0.29, 0.42], [0.2, 0.66], [0.13, 0.74], [0.17, 0.8]], { x: 0.75, z: 0.36, seg: 14, crease: 1.2 })
  }, { solid: 'box' })
  // buttress with a sloped head; y = 0 is its top, the foot is in the ground
  small('rear-buttress', 330, (level) => (g) => {
    g.use(M.ashlar, 0xdccfba).box(0, -6.4, 0.21, 0.9, 6, 0.44, { bevel: level ? 0 : 0.015, skip: 'back bottom top' })
    g.use(M.limestone, 0xd8ccb8).quad([-0.46, -0.41, 0.46], [0.46, -0.41, 0.46], [0.46, 0, 0], [-0.46, 0, 0]).quad([-0.46, -0.46, 0.46], [0.46, -0.46, 0.46], [0.46, -0.41, 0.46], [-0.46, -0.41, 0.46])
    for (const s of [-1, 1]) g.shape([[0, -0.45], [0.43, -0.45], [0.43, -0.4], [0, -0.01]], [], (z, y) => [s * 0.45, y, z], s > 0)
  }, { solid: 'box' })
  // latrine or closet of boards on two beams
  small('rear-closet', 260, (level) => (g) => {
    g.use(M.planks, 0xa08260, 0.92).box(0, 0, 0.32, 1.15, 1.95, 0.64, { skip: 'back' })
    A.tiled(g.use(M.rooftile, 0xe8d2c0), [-0.68, 1.93, 0.76], [0.68, 1.93, 0.76], [0.68, 2.3, 0], [-0.68, 2.3, 0], { relief: level ? 0 : 1 })
    if (level) return
    g.use(M.timber, 0x8a7058, 0.9)
    for (const s of [-1, 1]) g.box(s * 0.54, 0.02, 0.61, 0.09, 1.9, 0.09).at(s * 0.45, -0.52, 0, 0, () => beam(g, [0, 0, 0.02], [0, 0.5, 0.55], 0.1, 0.12)).box(s * 0.45, -0.14, 0.33, 0.12, 0.14, 0.74, { bevel: 0.01, skip: 'back' })
    dark(g, -0.14, 0.14, 1.25, 1.55, 0.645)
  })
  // chimney of bakers and smiths, standing through the roof
  small('rear-chimney', 330, (level) => (g) => {
    g.use(M.brick, 0xe4cfbc).box(0, 0, 0, 0.72, 2.9, 0.56, { skip: 'bottom top' }).box(0, 2.9, 0, 0.84, 0.12, 0.68, { bevel: level ? 0 : 0.015 })
    if (level) return
    for (const s of [-0.26, 0.26]) g.box(s, 3.02, 0, 0.14, 0.26, 0.5)
    g.use(M.rooftile, 0xe0c8b6).at(0, 3.28, 0, 0, () => { for (const s of [-1, 1]) g.at(0, 0.1, 0, 0, () => g.box(0, 0, s * 0.17, 0.8, 0.04, 0.42), { pitch: s * 0.5 }) })
  })
  return { two: ['rear-flat', 'rear-shed', 'rear-brick', 'rear-jetty', 'rear-step', 'rear-ridge'], plain: ['back-gable', 'back-tall', 'back-shed', 'back-jetty'] }
}
