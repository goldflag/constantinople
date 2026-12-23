// The Baths of Zeuxippos, c. AD 1000: a Roman bath block turned into silk workshop, barracks and prison (the Noumera).
//
// Frame: −Z is east, −X looks to the Augustaion, +X to the slope and the Hippodrome. y = 0 is the floor of the great hall.
//
// Sources: S. Casson, D. Talbot Rice et al., Second Report upon the Excavations carried out in and near the Hippodrome (1929);
// C. Mango, The Brazen House (1959); R. Guilland, Études de topographie de Constantinople byzantine (1969);
// W. Müller-Wiener, Bildlexikon zur Topographie Istanbuls (1977). Cited from memory, not checked against the books.
// Last named as a bath in 713; later silk was made and dyed here and part served as a prison.
// The two inscribed statue bases (Hekabe, Aischenes) were found in the excavations of 1927–28.
// The plan is not known. Three rows of rooms with a vaulted hall in the middle follow other large Roman baths: conjecture.
import { M } from '../kit/materials.js'
import { PI, abs, cos, lerp, max, random, sin, sqrt } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { props } from './imperial/props.js'
import { workshop } from './imperial/silk.js'
import { OLD, STONE, WHITE, brokenSlab, gable, hipped, lods, noise2, onWall, patch, pedestal, tufts, vary, wallOn } from './imperial/stone.js'

const HX = 7.5, HZ = 21, T = 1.5, OX = HX + T, OZ = HZ + T, SPRING = 9.2, RISE = 7.0, TOP = 17.4, SILL = 9.9
const bays = [-14, 0, 14], X0 = -26, X1 = 26, Z1 = 27, SIDE = 10, MID = 11.6, VX = -24.8, VZ = 5.2
const BRICK = [M.brick, 0xf4e6d8], BANDS = [M.bands, 0xf0e5d4]
const thermal = (x, r, y = SILL) => ({ x, y, w: r * 2, h: 0.02, arch: 1 })
const tall = (x, y, w, h, mat = [M.window, 0xe8e2d8]) => ({ x, y, w, h, arch: 1, back: false, depth: 0.7, mat })
const DARK = [M.dirt, 0x241e1a], WALLED = [M.brick, 0xd9c5b2], RUBBLE = [M.rubble, 0xdccfba]

/** Brick arch, sill and grille round windows of a wall; f as given to onWall. */
function dress(g, axis, dir, c, list, r, { sill = true } = {}) {
  for (const o of list) onWall(g, axis, dir, o.x, c, () => {
    g.use(M.brick, vary(r, 0xf6d8c4, 0.06)).arch(0, o.y + o.h, 0.0, o.w / 2, 0.5, 0.12, { seg: 26, rise: o.arch })
    g.use(M.brick, vary(r, 0xe8c8b4, 0.06)).arch(0, o.y + o.h, -0.01, o.w / 2 + 0.52, 0.16, 0.18, { seg: 26 })
    if (sill) g.use(M.limestone, vary(r, STONE)).box(0, o.y - 0.18, 0.04, o.w + 0.5, 0.2, 0.34, { bevel: 0.03 })
  })
}
/** Repairs, lost plaster and putlog holes on a wall seen from outside, x from a to b, y from c to d. avoid = openings. */
function scars(g, axis, dir, wall, a, b, c, d, r, { avoid = [], n = 4, holes = true } = {}) {
  const done = [], clear = (x, y, m) => avoid.every((o) => abs(x - o.x) > o.w / 2 + 0.8 + m || y < o.y - 0.5 - m || y > o.y + o.h + o.w / 2 + 0.8 + m)
  for (let i = 0, k = 0; i < n && k < 60; k++) {
    const w = r.range(0.7, 2.0), h = r.range(0.5, 1.5), x = r.range(a + w + 0.3, b - w - 0.3), y = r.range(c + h + 0.2, d - h - 0.2)
    if (!(b - a > 2 * w + 1) || !clear(x, y, max(w, h) * 0.8) || done.some(([p, q, u, v]) => abs(x - p) < (w + u) * 1.5 && abs(y - q) < (h + v) * 1.5)) continue
    i++
    done.push([x, y, w, h])
    const kind = r()
    // a crumbled mortar edge round the patch, so that it does not end like a cut-out
    const seed = 100 + i * 7 + done.length * 13, one = (k, l) => onWall(g, axis, dir, x, wall, () => g.at(0, y, l, 0, () => patch(g, random(seed), 0, 0, w * k, h * (1 + (k - 1) * w / h), 0, { n: 34, rough: 0.5 }), { pitch: PI / 2 }))
    g.use(M.plasterWorn, vary(r, 0xcdbda6)), one(1.09, 0.01)
    g.use(...(kind < 0.4 ? [M.rubble, vary(r, 0xdfd2bd)] : kind < 0.75 ? [M.plasterWorn, vary(r, 0xe0d2bc)] : [M.brick, vary(r, 0xd2b8a2)])), one(1, 0.016)
  }
  if (!holes) return
  g.use(M.dirt, 0x2a221d)
  for (let y = c + 1.1; y < d - 0.4; y += 1.75) for (let x = a + 0.9 + r() * 0.3; x < b - 0.5; x += 2.45) if (r() < 0.8 && clear(x, y, 0)) onWall(g, axis, dir, x, wall, () => g.quad([-0.07, y, 0.016], [0.07, y, 0.016], [0.07, y + 0.15, 0.016], [-0.07, y + 0.15, 0.016]))
}
const cornice = (g, path, y, o = {}) => g.use(M.brick, 0xf0dac8).sweep([[0, 0], [0.09, 0], [0.09, 0.08], [0.17, 0.08], [0.17, 0.16], [0.26, 0.16], [0.26, 0.24], [0, 0.26]], path, { y, ...o })
const loop = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]

// ------------------------------------------------------------------ outside
function shell(g, level) {
  const r = random(71), fine = level === 0, seg = fine ? 20 : 8, low = -3.4
  // clerestory of the great hall with its thermal windows
  const lights = bays.map((z) => thermal(z, 5.2)), ends = [thermal(0, 5.4, 10.2)]
  for (const s of [-1, 1]) {
    const doorway = s < 0 ? [{ x: 0, y: 0, w: 5, h: 4.4, arch: 1 }] : []
    g.use(...BRICK)
    wallOn(g, 'z', s, -OZ, OZ, s * OX, 0, TOP, T, [...lights, ...doorway], { seg, caps: false, mats: { back: [M.plasterWorn, 0xe4d8c4], reveal: [M.brick, 0xf0dccb] } })
    wallOn(g, 'x', s, -OX, OX, s * OZ, 0, TOP, T, ends, { seg, caps: false, mats: { back: [M.plasterWorn, 0xe0d3be], reveal: [M.brick, 0xf0dccb] } })
    for (const z of [-20.9, -7, 7, 20.9]) g.use(M.brick, vary(r, 0xf0e0d2)).box(s * (OX + 0.55), SIDE - 0.5, z, 1.2, TOP - SIDE - 1.6, 1.9, { bevel: fine ? 0.03 : 0, skip: 'bottom' }).use(M.rooftile, 0xffffff).at(s * (OX + 0.6), TOP - 2.1, z, s > 0 ? PI / 2 : -PI / 2, () => g.box(0, 0, 0, 2.1, 0.12, 1.5), { pitch: 0.5 })
    if (fine) { dress(g, 'z', s, s * OX, lights, r); dress(g, 'x', s, s * OZ, ends, r); scars(g, 'z', s, s * OX, -OZ, OZ, SIDE + 0.6, TOP - 0.7, r, { avoid: lights, n: 5 }) }
  }
  cornice(g, loop(-OX, OX, -OZ, OZ), TOP - 0.26, { closed: true })
  gable(g, 0, TOP, 0, OX * 2, OZ * 2, 3.0, { relief: fine ? 1 : 0, o: 0.35, ends: BRICK })

  // four corner rooms: square, with shallow domes; one dome has fallen and is replaced by a timber roof
  for (const [i, sx] of [-1, 1].entries()) for (const [j, sz] of [-1, 1].entries()) {
    const a = sx > 0 ? OX : X0, b = sx > 0 ? X1 : -OX, c = sz > 0 ? 8 : -Z1, d = sz > 0 ? Z1 : -8, n = i * 2 + j, mx = (a + b) / 2, mz = (c + d) / 2, xo = sx * X1, zo = sz * Z1
    const fillA = [WALLED, [M.window, 0xe8e2d8], RUBBLE, [M.window, 0xe8e2d8]][n]
    const wx = [tall(mz - 4.6, 3.6, 2.6, 2.9, fillA), tall(mz + 0.0, 3.6, 2.6, 2.9), tall(mz + 4.6, 3.6, 2.6, 2.9, n === 1 ? WALLED : [M.window, 0xe8e2d8])]
    const wz = [tall(mx - 4, 3.6, 2.6, 2.9, n === 2 ? RUBBLE : [M.window, 0xe8e2d8]), tall(mx + 4, 3.6, 2.6, 2.9, n === 3 ? WALLED : [M.window, 0xe8e2d8])]
    if (sx > 0) wx.push({ x: mz + 2.4, y: -0.2, w: 1.5, h: 2.1, arch: 0, back: false, depth: 0.4, mat: [M.planks, 0x8f775e] })
    const m1 = n % 2 ? BANDS : BRICK
    g.use(...m1)
    wallOn(g, 'z', sx, c, d, xo, low, SIDE - low, 1.2, wx, { seg, caps: false, mats: { reveal: BRICK } })
    wallOn(g, 'x', sz, a, b, zo, low, SIDE - low, 1.2, wz, { seg, caps: false, mats: { reveal: BRICK } })
    wallOn(g, 'x', -sz, a, b, sz * 8, low, SIDE - low, 1.2, [], { caps: false })
    wallOn(g, 'z', -sx, c, d, sx * OX, low, SIDE - low, 0.3, [], { caps: false })
    // buttresses
    for (const z of [c + 0.9, d - 0.9, mz - 2.3, mz + 2.3]) g.use(...m1).box(xo + sx * 0.3, low, z, 0.7, SIDE - low - 1.4, 1.3, { bevel: fine ? 0.025 : 0, skip: 'bottom' }).use(M.limestone, STONE).box(xo + sx * 0.32, SIDE - 1.4, z, 0.8, 0.22, 1.42, { bevel: fine ? 0.03 : 0 })
    for (const x of [a + 0.9, b - 0.9, mx]) g.use(...m1).box(x, low, zo + sz * 0.3, 1.3, SIDE - low - 1.4, 0.7, { bevel: fine ? 0.025 : 0, skip: 'bottom' }).use(M.limestone, STONE).box(x, SIDE - 1.4, zo + sz * 0.32, 1.42, 0.22, 0.8, { bevel: fine ? 0.03 : 0 })
    if (fine) {
      const ax = wx.filter((o) => o.arch), az = wz
      dress(g, 'z', sx, xo, ax, r), dress(g, 'x', sz, zo, az, r)
      scars(g, 'z', sx, xo, c, d, 0.4, SIDE - 0.5, r, { avoid: wx, n: 5 }), scars(g, 'x', sz, zo, a, b, 0.4, SIDE - 0.5, r, { avoid: wz, n: 4 })
      // iron bars before the windows of the prison
      if (n === 2 || n === 3) for (const o of ax) onWall(g, 'z', sx, o.x, xo, () => { g.use(M.iron, 0x6e6258); for (let k = 1; k < 8; k++) g.box(-o.w / 2 + (k * o.w) / 8, o.y, -0.25, 0.04, o.h + 0.9, 0.04); for (const y of [0.8, 2.0]) g.box(0, o.y + y, -0.25, o.w, 0.05, 0.05) })
      if (sx > 0) onWall(g, 'z', sx, mz + 2.4, xo, () => { g.use(M.limestone, STONE).box(0, 1.9, 0.04, 2.3, 0.3, 0.3, { bevel: 0.03 }); for (const q of [-1, 1]) g.box(q * 0.88, -0.2, 0.03, 0.28, 2.1, 0.24, { bevel: 0.02 }) })
    }
    cornice(g, loop(a, b, c, d), SIDE - 0.24, { closed: true })
    if (n === 3) hipped(g, mx, SIDE + 0.02, mz, b - a, d - c, 3.4, { relief: fine ? 1 : 0, o: 0.45 })
    else {
      hipped(g, mx, SIDE + 0.02, mz, b - a, d - c, 2.0, { relief: fine ? 1 : 0, o: 0.45 })
      const R = 6.7, y = SIDE + 0.7, s2 = fine ? 40 : 16
      g.use(...BRICK).lathe([[R + 0.25, -0.6], [R + 0.25, 1.15]], { x: mx, z: mz, y, seg: 8, start: PI / 8, crease: 0.1 })
      g.use(M.brick, 0xf0dac8).lathe([[R + 0.25, 1.1], [R + 0.5, 1.16], [R + 0.5, 1.3], [R - 0.1, 1.42]], { x: mx, z: mz, y, seg: 8, start: PI / 8, crease: 0.1 })
      g.use(n === 1 ? M.lead : M.plasterWorn, n === 1 ? 0xffffff : 0xd8ccb8).lathe(Array.from({ length: 12 }, (_, k) => { const t = (k / 11) * 1.02; return [R * sin(1.02 - t) / sin(1.02), 1.3 + (R / sin(1.02)) * (cos(1.02 - t) - cos(1.02))] }), { x: mx, z: mz, y, seg: s2, crease: 2 })
    }
  }
  // entrance block on the side of the Augustaion
  const door = [{ x: 0, y: -0.3, w: 3.6, h: 3.5, arch: 1 }, thermal(0, 2.3, 6.7)]
  g.use(...BANDS)
  wallOn(g, 'z', -1, -8, 8, VX, low, MID - low, 1.2, [{ ...door[0], y: low, h: 3.2 - low }, door[1], tall(-6, 3.2, 1.5, 2.2, DARK), tall(6, 3.2, 1.5, 2.2, WALLED)], { seg, caps: false, mats: { back: [M.plasterWorn, 0xdccfba], reveal: BRICK } })
  for (const s of [-1, 1]) wallOn(g, 'x', s, VX, -OX, s * 8, SIDE - 0.5, MID - SIDE + 0.5, 1, [], { caps: false })
  g.use(M.limestone, 0xc8bca8).box(VX + 0.6, low, 0, 1.3, -low - 0.02, 3.7, { skip: 'bottom' })
  gable(g, (VX - OX) / 2, MID, 0, 16, -OX - VX, 2.6, { turn: true, relief: fine ? 1 : 0, o: 0.35, ends: BANDS })
  cornice(g, [[-OX, 8], [VX, 8], [VX, -8], [-OX, -8]], MID - 0.24, { flip: true })
  if (fine) {
    dress(g, 'z', -1, VX, [door[1]], r), scars(g, 'z', -1, VX, -8, 8, 0.4, MID - 0.6, r, { avoid: [door[0], door[1], tall(-6, 3.2, 1.5, 2.2), tall(6, 3.2, 1.5, 2.2)], n: 4 })
    onWall(g, 'z', -1, 0, VX, () => {
      g.use(M.marble, 0xe6dac6).arch(0, 3.2, 0.05, 1.8, 0.5, 0.26, { seg: 26 })
      for (const s of [-1, 1]) g.box(s * 2.08, -0.1, 0.06, 0.58, 3.2, 0.3, { bevel: 0.025 }).box(s * 2.08, 3.04, 0.08, 0.74, 0.26, 0.4, { bevel: 0.06 })
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.use(M.planks, vary(r, 0x9d866c)).at(s * 1.78, 0, -0.75 - 0.29 * i, 0, () => g.box(0, -0.02, 0, 0.09, 3.3, 0.28, { bevel: 0.008 }))
    })
  }
  // hot room to the south: block with a large apse
  g.use(...BRICK)
  for (const s of [-1, 1]) wallOn(g, 'x', s, OX, 17.5, s * 8, SIDE - 0.5, 12.6 - SIDE + 0.5, 1, [], { caps: false })
  wallOn(g, 'z', 1, -8, 8, 17.5, low, 12.6 - low, 1, [], { caps: false })
  const AR = 7.8, arcs = [1, 2, 3, 4, 5].map((i) => ({ x: (i * PI * AR) / 6, y: 2.6, w: 2.5, h: 4.4, arch: 1, back: false, depth: 0.7, mat: [WALLED, [M.window, 0xe8e2d8], RUBBLE, [M.window, 0xe8e2d8], WALLED][i - 1] }))
  g.at(17.5, 0, 0, 0, () => {
    g.use(...BANDS).curvedWall(AR, 0, PI, low, SIDE + 0.4 - low, 1.2, arcs, { seg: fine ? 16 : 6, caps: false, mats: { reveal: BRICK } })
    g.use(M.brick, 0xf0dac8).lathe([[AR, 0], [AR + 0.1, 0], [AR + 0.1, 0.09], [AR + 0.2, 0.09], [AR + 0.2, 0.18], [AR + 0.3, 0.18], [AR + 0.3, 0.27], [AR - 0.5, 0.45]], { y: SIDE + 0.14, seg: fine ? 40 : 14, start: 0, sweep: PI })
    g.use(M.rooftile, 0xffffff).lathe(Array.from({ length: 9 }, (_, k) => { const t = (k / 8) * (PI / 2); return [(AR + 0.38) * cos(t) + 0.001, 4.6 * sin(t)] }), { y: SIDE + 0.42, seg: fine ? 36 : 14, start: 0, sweep: PI, crease: 2 })
    if (fine) for (const o of arcs) { const a = o.x / AR; g.at((AR + 0.02) * sin(a), 0, (AR + 0.02) * cos(a), a, () => g.use(M.brick, vary(r, 0xf6d8c4)).arch(0, o.y + o.h, 0.02, 1.25, 0.45, 0.16, { seg: 18 }).use(M.limestone, STONE).box(0, o.y - 0.18, 0.06, 2.9, 0.2, 0.36, { bevel: 0.03 })) }
    for (let i = 0; i <= 6; i++) { const a = (i * PI) / 6 + (i === 0 ? 0.09 : i === 6 ? -0.09 : 0); if (i % 6) g.at((AR + 0.3) * sin(a), 0, (AR + 0.3) * cos(a), a, () => g.use(...BRICK).box(0, low, 0, 1.0, SIDE - low - 1.0, 0.8, { bevel: fine ? 0.025 : 0, skip: 'bottom' }).use(M.limestone, STONE).box(0, SIDE - 1.0, 0.02, 1.12, 0.22, 0.9, { bevel: fine ? 0.03 : 0 })) }
  })
  gable(g, 13.2, 12.6, 0, 16, 8.6, 2.2, { turn: true, relief: fine ? 1 : 0, o: 0.3, ends: BRICK })
  // low ranges against both ends of the hall, added later
  for (const s of [-1, 1]) {
    const f = s * Z1 - s * 0.8, h = 5.4, list = [{ x: -5, y: -0.3, w: 1.6, h: 2.2, arch: 0, back: false, depth: 0.4, mat: [M.planks, 0x957d64] }, { x: -1.4, y: 1.7, w: 1.1, h: 1.0, arch: 1, back: false, depth: 0.4, mat: DARK }, { x: 2.2, y: 1.7, w: 1.1, h: 1.0, arch: 1, back: false, depth: 0.4, mat: DARK }, { x: 5.8, y: 1.7, w: 1.1, h: 1.0, arch: 1, back: false, depth: 0.4, mat: s > 0 ? WALLED : DARK }]
    g.use(M.rubble, 0xeadfcc)
    wallOn(g, 'x', s, -OX, OX, f, low, h - low, 0.7, list, { seg: fine ? 12 : 5, caps: false, mats: { reveal: BRICK } })
    g.use(M.rooftile, 0xffffff)
    const q = [[-OX, h + 0.05, f + s * 0.45], [OX, h + 0.05, f + s * 0.45], [OX, 7.6, s * OZ], [-OX, 7.6, s * OZ]]
    if (s > 0) g.tiles(...q, { relief: fine ? 1 : 0 })
    else g.tiles(q[1], q[0], q[3], q[2], { relief: fine ? 1 : 0 })
    if (fine) { scars(g, 'x', s, f, -OX, OX, 0.4, h - 0.3, r, { avoid: list, n: 3, holes: false }); onWall(g, 'x', s, -5, f, () => g.use(M.timber, 0xa88f74).box(0, 1.9, 0.02, 2.2, 0.24, 0.3, { bevel: 0.02 })) }
  }
}
function glass(g) {
  // half-round window with an even outline, so that no light slips past its edge
  const pane = (axis, dir, c, o, bars, z = -0.75) => onWall(g, axis, dir, o.x, c, () => {
    const R = o.w / 2 + 0.06, line = [[-R, o.y - 0.03], [R, o.y - 0.03], ...Array.from({ length: 33 }, (_, i) => [R * cos((PI * i) / 32), o.y + 0.02 + R * sin((PI * i) / 32)])]
    g.use(M.window).shape(line, [], (a, b) => [a, b, z + 0.02]).shape(line, [], (a, b) => [a, b, z - 0.02], true)
    g.use(M.limestone, 0xe6dcc8)
    for (let i = 1; i <= bars; i++) { const x = -o.w / 2 + (o.w * i) / (bars + 1); g.box(x, o.y, z, 0.42, sqrt(R * R - x * x) - 0.02, 0.5, { bevel: 0.03 }) }
    g.box(0, o.y - 0.02, z, o.w, 0.16, 0.3, { bevel: 0.02 })
  })
  for (const s of [-1, 1]) { for (const z of bays) if (!(s > 0 && z === 14)) pane('z', s, s * OX, thermal(z, 5.2), 2); pane('x', s, s * OZ, thermal(0, 5.4, 10.2), 2) }
  // one window has lost its panes and is boarded up in part
  onWall(g, 'z', 1, 14, OX, () => { g.use(M.limestone, 0xd8ccb8); for (const x of [-1.73, 1.73]) g.box(x, SILL, -0.75, 0.5, 4.85, 0.6, { bevel: 0.03 }); const r = random(4); for (let i = 0; i < 9; i++) g.use(M.planks, vary(r, 0x9d866c, 0.15)).box(-3.4 + i * 0.36, SILL, -0.7, 0.33, sqrt(27 - (-3.4 + i * 0.36) ** 2) - 0.1, 0.05, { bevel: 0.006 }) })
  pane('z', -1, VX, thermal(0, 2.3, 6.7), 2, -0.5)
}

// ------------------------------------------------------------------ inside
const cross = (g, a, b, h, y, n) => {
  // four webs of a groin vault over 2a × 2b, seen from below
  for (const s of [-1, 1]) {
    g.surf(n, n, (u, v) => { const t = max(v, 1e-3), w = lerp(-1, 1, u) * s; return [a * t * w, y + h * sqrt(max(0, 1 - (t * w) ** 2)), s * b * t] })
    g.surf(n, n, (u, v) => { const t = max(v, 1e-3), w = lerp(1, -1, u) * s; return [s * a * t, y + h * sqrt(max(0, 1 - (t * w) ** 2)), b * t * w] })
  }
}
function hall(g) {
  const r = random(83), N = noise2(6)
  for (const [i, z] of bays.entries()) g.at(0, 0, z, 0, () => { g.use(M.plasterWorn, [0xe2d6c2, 0xd9ccb7, 0xe6dbc8][i]); cross(g, HX + 0.02, 7.02, RISE, SPRING, 24) })
  // ribs, piers with columns, springers
  for (const z of [-20.55, -7, 7, 20.55]) {
    const d = abs(z) > 10 ? 0.9 : 1.5
    g.at(0, 0, z, 0, () => g.use(M.brick, vary(r, 0xf0ddcc)).arch(0, SPRING, 0, HX - 0.42, 0.46, d, { seg: 40, rise: (RISE - 0.36) / (HX - 0.42) }))
  }
  for (const s of [-1, 1]) {
    for (const z of [-20.3, -7, 7, 20.3]) {
      g.use(M.marble, OLD).box(s * (HX - 0.65), 8.1, z, 1.4, 0.34, 1.7, { bevel: 0.03 }).box(s * (HX - 0.62), 8.44, z, 1.34, 0.5, 1.6, { bevel: 0.01 }).box(s * (HX - 0.7), 8.94, z, 1.6, 0.3, 1.9, { bevel: 0.07 })
      g.use(M.marble, OLD).box(s * (HX - 0.8), -0.02, z, 1.35, 0.5, 1.35, { bevel: 0.03, skip: 'bottom' })
    }
    // long walls: niches, marble facing mostly robbed, string course
    onWall(g, 'z', -s, 0, s * HX, () => {
      const at = (z) => (s > 0 ? z : -z)
      g.use(M.marble, 0xddd2bf).sweep(P.prof('string', 0.3, 0.26), [[-HZ, 0], [HZ, 0]], { y: 4.75 })
      for (const z of bays) for (const d of [-4.1, 4.1]) {
        const x = at(z + d)
        g.use(M.marble, WHITE).arch(x, 6.9, 0.02, 0.85, 0.24, 0.14, { seg: 18 }).box(x, 5.18, 0.08, 2.2, 0.18, 0.3, { bevel: 0.03 })
        for (const q of [-1, 1]) g.box(x + q * 0.97, 5.36, 0.02, 0.24, 1.54, 0.14, { bevel: 0.015 })
        g.use(M.brick, 0xb7a08c).shape([[x - 0.85, 5.36], [x + 0.85, 5.36], [x + 0.85, 6.9], ...Array.from({ length: 11 }, (_, i) => [x + 0.85 * cos((PI * (i + 1)) / 12), 6.9 + 0.85 * sin((PI * (i + 1)) / 12)]), [x - 0.85, 6.9]], [], (a, b) => [a, b, 0.008])
      }
      for (let x = -HZ + 0.1; x < HZ - 0.6; x += 1.05) for (const [y, h] of [[0.36, 2.0], [2.38, 2.3]]) {
        const near = abs(x + 0.5) < 3.3, q = N(x * 0.16 + s * 9, y * 0.4)
        if (near || r() < 0.12 || q < 0.47 + (y > 1 ? 0.08 : 0)) continue
        g.use(r() < 0.5 ? M.proconnesian : r() < 0.6 ? M.marble : M.rosso, vary(r, 0xd8cdba, 0.1)).box(x + 0.52, y, 0.03, 1.03, h, 0.05, { bevel: 0.008, skip: 'back' })
      }
      if (s > 0) for (const p of [[[-HZ, 0], [-0.95, 0]], [[0.95, 0], [HZ, 0]]]) g.use(M.marble, 0xcfc4b0).sweep(P.prof('base', 0.36, 0.14), p, { y: 0 })
      else for (const p of [[[-HZ, 0], [-2.55, 0]], [[2.55, 0], [HZ, 0]]]) g.use(M.marble, 0xcfc4b0).sweep(P.prof('base', 0.36, 0.14), p, { y: 0 })
      if (s < 0) { g.use(M.marble, 0xe2d8c6).arch(0, 4.4, 0.03, 2.5, 0.42, 0.2, { seg: 28 }); for (const q of [-1, 1]) g.box(q * 2.72, 0, 0.03, 0.42, 4.4, 0.2, { bevel: 0.02 }) }
      else {
        // the arch to the hot room, walled up with a small door
        g.use(M.marble, 0xe2d8c6).arch(0, 4.0, 0.03, 2.6, 0.42, 0.2, { seg: 28 })
        const f = [[-2.6, 0], [-0.8, 0], [-0.8, 2.2], [0.8, 2.2], [0.8, 0], [2.6, 0], [2.6, 4.0], ...Array.from({ length: 13 }, (_, i) => [2.6 * cos((PI * (i + 1)) / 14), 4.0 + 2.6 * sin((PI * (i + 1)) / 14)]), [-2.6, 4.0]]
        g.use(M.rubble, 0xd6cab4).shape(f, [], (a, b) => [a, b, 0.05]).use(M.planks, 0x957d64).box(0, 0, 0.03, 1.6, 2.2, 0.06).use(M.timber, 0xa88f74).box(0, 2.2, 0.08, 2.2, 0.26, 0.18, { bevel: 0.02 })
        g.use(M.iron, 0x7a6e62).box(0, 0.5, 0.065, 1.5, 0.09, 0.02).box(0, 1.6, 0.065, 1.5, 0.09, 0.02)
      }
    })
    // end walls: a tall niche with a half dome painted on, doors
    onWall(g, 'x', -s, 0, s * HZ, () => {
      g.use(M.marble, 0xddd2bf).sweep(P.prof('string', 0.3, 0.26), [[-HX, 0], [HX, 0]], { y: 4.75 }).sweep(P.prof('string', 0.36, 0.3), [[-HX, 0], [HX, 0]], { y: SPRING - 0.3 })
      g.use(M.marble, WHITE).arch(0, 3.0, 0.04, 1.5, 0.36, 0.2, { seg: 22 })
      for (const q of [-1, 1]) g.box(q * 1.68, 0, 0.04, 0.36, 3.0, 0.2, { bevel: 0.02 })
      const d = [[-1.5, 0], [1.5, 0], [1.5, 3], ...Array.from({ length: 11 }, (_, i) => [1.5 * cos((PI * (i + 1)) / 12), 3 + 1.5 * sin((PI * (i + 1)) / 12)]), [-1.5, 3]]
      g.use(M.planks, 0x957d64).shape(d, [], (a, b) => [a, b, 0.03]).use(M.iron, 0x7a6e62)
      for (const y of [0.6, 2.2]) g.box(0, y, 0.045, 2.8, 0.1, 0.03)
      g.use(M.dirt, 0x2a221d).box(0, 0, 0.034, 0.025, 4.4, 0.012)
      if (s > 0) for (let k = 1; k < 9; k++) g.use(M.iron, 0x6e6258).box(-1.5 + k / 3, 2.4, 0.07, 0.045, 1.6, 0.045)
    })
  }
  floors(g, r, N)
}
function floors(g, r, N) {
  const w = 1.25
  g.use(M.dirt, 0xa39482).quad([-HX, -0.012, HZ], [HX, -0.012, HZ], [HX, -0.012, -HZ], [-HX, -0.012, -HZ])
  g.use(M.opus, 0xd9cfbf).quad([-3.6, 0.002, 4.6], [3.6, 0.002, 4.6], [3.6, 0.002, -4.6], [-3.6, 0.002, -4.6])
  g.use(M.marble, 0xcfc4b0)
  for (const [x0, x1, z0, z1] of [[-3.9, 3.9, 4.6, 4.9], [-3.9, 3.9, -4.9, -4.6], [-3.9, -3.6, -4.6, 4.6], [3.6, 3.9, -4.6, 4.6]]) g.quad([x0, 0.003, z1], [x1, 0.003, z1], [x1, 0.003, z0], [x0, 0.003, z0])
  for (let x = -HX; x < HX - 0.1; x += w) for (let z = -HZ; z < HZ - 0.1; z += w * 1.2) {
    if (x > -4.6 && x < 3.7 && z > -5.7 && z < 4.8) continue
    const q = N(x * 0.3, z * 0.3), e = 0.006 + r() * 0.01, y = (r() - 0.5) * 0.01
    if (q < 0.36) { if (q > 0.3 || r() < 0.2) g.use(r() < 0.6 ? M.proconnesian : M.marblefloor, vary(r, 0xc0b4a0, 0.1)), brokenSlab(g, r, x + e, x + w - e, z + e, z + w * 1.2 - e, y, -0.012, r.range(0.2, 0.75)); continue }
    g.use(q > 0.6 ? M.marble : r() < 0.6 ? M.proconnesian : M.marblefloor, vary(r, 0xc6baa6, 0.1)).quad([x + e, y, z + w * 1.2 - e], [x + w - e, y, z + w * 1.2 - e], [x + w - e, y, z + e], [x + e, y, z + e])
  }
}
function vestibule(g) {
  const r = random(29), a = VX + 1.2, b = -OX
  g.use(M.plasterWorn, 0xe0d4bf).surf(30, 8, (u, v) => [lerp(a, b, v), 4.6 + VZ * sin(PI * u), VZ * cos(PI * u)], { flip: false })
  for (const s of [-1, 1]) {
    const niche = [-19.5, -13.5].map((x) => ({ x, y: 0.5, w: 2.4, h: 2.2, arch: 1, back: false, depth: 0.55, mat: [M.brick, 0xc9b5a2] }))
    g.use(M.plasterWorn, 0xd8cbb6), wallOn(g, 'x', -s, a, b, s * VZ, 0, 4.62, 0.6, niche, { seg: 16, caps: false, mats: { reveal: [M.brick, 0xe6d2c0] } })
    onWall(g, 'x', -s, 0, s * VZ, () => g.use(M.marble, 0xddd2bf).sweep(P.prof('string', 0.26, 0.2), s > 0 ? [[-b, 0], [-a, 0]] : [[a, 0], [b, 0]], { y: 4.4 }))
  }
  // inner side of the hall wall above and beside the arch
  g.use(M.plasterWorn, 0xdccfba)
  onWall(g, 'z', -1, 0, b - 0.012, () => {
    const o = [[-VZ, 0], [-2.5, 0], [-2.5, 4.4], ...Array.from({ length: 13 }, (_, i) => [-2.5 * cos((PI * (i + 1)) / 14), 4.4 + 2.5 * sin((PI * (i + 1)) / 14)]), [2.5, 4.4], [2.5, 0], [VZ, 0], [VZ, 4.62], ...Array.from({ length: 19 }, (_, i) => [VZ * cos((PI * (i + 1)) / 20), 4.6 + VZ * sin((PI * (i + 1)) / 20)]), [-VZ, 4.62]]
    g.shape(o, [], (x, y) => [x, y, 0])
    g.use(M.marble, 0xe2d8c6).arch(0, 4.4, 0.04, 2.5, 0.42, 0.2, { seg: 28 })
    for (const q of [-1, 1]) g.box(q * 2.72, 0, 0.04, 0.42, 4.4, 0.2, { bevel: 0.02 })
  })
  g.use(M.dirt, 0x85786a).quad([VX - 0.2, -0.015, VZ], [b + 1.6, -0.015, VZ], [b + 1.6, -0.015, -VZ], [VX - 0.2, -0.015, -VZ])
  for (let x = VX - 0.1; x < b + 1.5; x += 1.3) for (let z = -VZ; z < VZ - 0.1; z += 1.3) if (abs(z + 0.65) < (x < a - 0.2 ? 1.8 : x > b - 0.6 ? 2.5 : 9)) { const y = (r() - 0.5) * 0.008; if (r() > 0.05) g.use(r() < 0.6 ? M.marble : M.marblefloor, vary(r, 0xc6baa6, 0.1)).quad([x + 0.006, y, z + 1.294], [x + 1.294, y, z + 1.294], [x + 1.294, y, z + 0.006], [x + 0.006, y, z + 0.006]) }
}

export default function build(m) {
  lods(m, 'shell', [[80, (g) => shell(g, 0)], [420, (g) => shell(g, 1)], [1e9, (g) => {
    g.use(...BRICK).box(0, 0, 0, OX * 2, TOP, OZ * 2, { skip: 'bottom' }), gable(g, 0, TOP, 0, OX * 2, OZ * 2, 3, { relief: 0, ends: BRICK })
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * 17.5, z = sz * 17.5; g.use(...BANDS).box(x, -3, z, 17, SIDE + 3, 19, { skip: 'bottom' }); hipped(g, x, SIDE, z, 17, 19, 2.4, { relief: 0 }); if (sx < 0 || sz < 0) g.use(M.plasterWorn, 0xd8ccb8).lathe([[6.9, 0.4], [6.7, 2], [4, 4], [0, 5]], { x, z, y: SIDE, seg: 8 }) }
    g.use(...BANDS).box(-16.9, -3, 0, 15.8, MID + 3, 16, { skip: 'bottom' }).box(17, -3, 0, 16, 13, 15.6, { skip: 'bottom' }), gable(g, -16.9, MID, 0, 16, 15.8, 2.6, { turn: true, relief: 0, ends: BANDS })
    g.use(M.dirt, 0x4a4038)
    for (const s of [-1, 1]) for (const z of bays) g.quad(...(s > 0 ? [[OX + 0.1, SILL, z + 5], [OX + 0.1, SILL, z - 5], [OX + 0.1, 14.4, z - 2.4], [OX + 0.1, 14.4, z + 2.4]] : [[-OX - 0.1, SILL, z - 5], [-OX - 0.1, SILL, z + 5], [-OX - 0.1, 14.4, z + 2.4], [-OX - 0.1, 14.4, z - 2.4]]))
  }]])
  m.part('glass', { far: 420 }, glass)
  m.part('hall', { interior: true }, hall)
  m.part('vestibule', { interior: true }, vestibule)
  P.column(m, 'bath-column', { h: 7.62, r: 0.46, shaft: M.limestone, tint: 0xbdb2a6, kind: 'corinthian', stone: M.marble, interior: true })
  for (const s of [-1, 1]) for (const z of [-20.1, -7, 7, 20.1]) m.instance('bath-column', s * (HX - 0.8), 0.48, z, z)
  // the two bases of the excavation, their statues long gone
  m.part('bases', { interior: true, solid: true }, (g) => {
    g.at(5.6, 0, -2.9, -PI / 2, () => pedestal(g, 1.0, 0.95, 1.35, { inscription: ['ΕΚΑΒΗ'], tint: 0xe0d6c4 }))
    g.at(5.6, 0, 2.9, -PI / 2, () => pedestal(g, 1.0, 0.95, 1.35, { inscription: ['ΑΙΣΧΗΝΗΣ'], tint: 0xdcd2c0 }))
  })
  workshop(m)
  props(m)
  for (const [n, x, z, yaw] of [['jar', -6.3, 11, 0], ['jar', -6.5, 11.6, 1], ['jar', -6.1, 12.1, 2], ['planks', 6.4, 17, 0.03], ['bench', -6.6, -12, PI / 2], ['rubbish', 6.6, -18.6, 1], ['bench', -20, 4.7, 0], ['jar', -11, -4.6, 0], ['jar', -11.6, -4.7, 1], ['hay', -22, -4.2, 0]]) m.instance(n, x, 0, z, yaw)
  P.polykandelon(m, 'bath-lamp', { r: 0.55, n: 8, drop: 9.5 })
  for (const z of [-14, 0, 14]) P.placeLamp(m, 'bath-lamp', 0, 6.2, z, { n: 12 })
  m.lamp(-17, 3.2, 0, 8)
  tufts(m, 'tuft', { h: 0.34, seed: 5, mat: M.drygrass, tint: 0xf4ecc8 })
  const r = random(66)
  for (let i = 0; i < 220; i++) { const u = r(), s = r() < 0.5 ? -1 : 1, k = r.range(0.5, 1.4); u < 0.35 ? m.instance('tuft', s * (X1 + 0.35 + r() * 0.8), -0.16, r.range(-27, 27), r() * 6, { scale: k }) : u < 0.65 ? m.instance('tuft', r.range(-26, 26), -0.16, s * (Z1 + 0.3 + r() * 0.8), r() * 6, { scale: k }) : m.instance('tuft', s * (OX + 0.05 + r() * 0.2), TOP + 0.03, r.range(-22, 22), r() * 6, { scale: k * 0.8 }) }
  for (const [n, p] of m.protos) if (!p.instances.length) m.protos.delete(n)

  m.collide((g) => {
    const b = (x0, x1, z0, z1, y0, y1) => g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0)
    g.quad([-OX - 0.1, 0, HZ], [HX, 0, HZ], [HX, 0, -HZ], [-OX - 0.1, 0, -HZ]).quad([VX - 0.1, 0, VZ], [-OX, 0, VZ], [-OX, 0, -VZ], [VX - 0.1, 0, -VZ])
    g.quad([VX - 0.9, -0.35, 1.8], [VX - 0.1, 0, 1.8], [VX - 0.1, 0, -1.8], [VX - 0.9, -0.35, -1.8])
    b(HX, X1, -Z1, Z1, -4, 9), b(-OX, HX, HZ, Z1 - 0.8, -4, 9), b(-OX, HX, -Z1 + 0.8, -HZ, -4, 9)
    b(X1, X1 + 0.0 - 0.5, -7.5, 7.5, -4, 9)
    for (const s of [-1, 1]) {
      const B = (x0, x1, z0, z1, ...y) => (s > 0 ? b(x0, x1, z0, z1, ...y) : b(x0, x1, -z1, -z0, ...y))
      B(X0, -OX, 8, Z1, -4, 9), B(VX, -OX, VZ, 8, -4, 9), B(-OX, -HX, 2.5, HZ, -1, 9), B(VX, VX + 1.2, 1.78, VZ, -1, 9)
    }
    for (const sx of [-1, 1]) for (const z of [-20.3, -7, 7, 20.3]) g.box(sx * (HX - 0.8), 0, z, 1.35, 0.5, 1.35)
    b(-HX, HX, -HZ, HZ, SPRING + 6, SPRING + 6.2)
  })
  m.volume([VX - 2, -0.7, -HZ - 0.9], [HX + 1, 17.2, HZ + 0.9], 1)
  m.zone('Baths of Zeuxippos', [[X0, -Z1], [X1, -Z1], [X1, Z1], [X0, Z1]])
  m.stop('outside', { title: 'Baths of Zeuxippos', x: -46, y: 0.1, z: 12, yaw: PI / 2 + 0.2, pitch: 0.1, note: 'A Roman bath rebuilt by Justinian and last named as a bath in 713. By the year 1000 it housed a silk workshop and a prison.' })
  m.stop('hall', { title: 'The great hall', x: -1, y: 0, z: 17.5, yaw: 0.05, pitch: 0.12, note: 'Silk was woven and dyed here for the court. The plan of the hall is conjecture, after other large Roman baths.' })
  m.stop('bases', { title: 'Two statue bases', x: 1.6, y: 0, z: 0, yaw: PI / 2, pitch: -0.05, note: 'The bath was famous for some eighty bronze statues, lost in the fire of 532. Two bases, for Hekabe and Aischenes, were found in 1928.' })
}
