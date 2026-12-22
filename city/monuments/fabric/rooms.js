// Houses whose doors stand open: a tavern, a bakery, an icon painter, a glass workshop, a house with a courtyard.
// The ground floor is one simple furnished room. Furniture follows finds and pictures of the 10th–12th c.: jars let into a
// tavern counter (Corinth), domed bread ovens, tables on trestles, chests, glass furnaces with a tank and glory holes
// (Corinth, Serçe Limanı glass); the arrangement is invented.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, floor, hypot, lerp, max, min, round, sin } from '../../kit/geom.js'
import * as F from './parts.js'
import { WALL, house } from './house.js'
import { yard } from './catalog.js'
import { amphora, barrel, basket, table } from './props.js'

const { BEAM, WOOD, beam } = F
const f = (h, front = '', o = {}) => ({ h, front, ...o })
const FREE = [false, false]

// ------------------------------------------------------------------ shell

const sides = (b) => {
  const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z1 = b.z, z0 = b.z - b.d
  return [['front', x0, z1, 0, b.w], ['right', x1, z1, PI / 2, b.d], ['back', x1, z0, PI, b.w], ['left', x0, z0, -PI / 2, b.d]]
}
/** Inner faces of the walls, floor, beamed ceiling. */
function shell(g, level, b, { wall = 0xe9dcc4, floorOf = [M.dirt, 0xe0d0b8], foot = 0xa5583c } = {}) {
  const fl = b.floors[0], H = fl.h - 0.24, X0 = b.x - b.w / 2 + WALL, X1 = b.x + b.w / 2 - WALL, Z1 = b.z - WALL, Z0 = b.z - b.d + WALL
  for (const [key, x, z, yaw, L] of sides(b)) g.at(x, 0, z, yaw, () => g.at(L, 0, -WALL, PI, () => {
    const holes = fl.open[key].map((o) => F.outlineOf({ ...o, x: L - o.x, y: max(o.y, 0.003) }, level ? 5 : 9))
    g.use(M.plaster, wall, 1, 0.5).shape([[WALL, 0], [L - WALL, 0], [L - WALL, H], [WALL, H]], holes, (u, v) => [u, v, 0])
    // Painted dado
    let u = WALL
    const doors = fl.open[key].filter((o) => o.y < 0.5).map((o) => [L - o.x - o.w / 2, L - o.x + o.w / 2]).sort((p, q) => p[0] - q[0])
    for (const [p, q] of [...doors, [L - WALL, 0]]) {
      if (p > u) g.use(M.plaster, foot, 1, 0.45).quad([u, 0, 0.006], [p, 0, 0.006], [p, 0.62, 0.006], [u, 0.62, 0.006])
      u = q
    }
  }))
  const n = level ? 4 : 12
  g.use(...floorOf).surf(n, n, (u, v) => [lerp(X0, X1, u), 0.02, lerp(Z1, Z0, v)], { uv: (u, v) => [lerp(X0, X1, u), lerp(Z1, Z0, v)] })
  g.use(M.planks, 0x9a8468, 0.8).surf(level ? 2 : 8, level ? 2 : 8, (u, v) => [lerp(X0, X1, u), H, lerp(Z0, Z1, v)], { uv: (u, v) => [lerp(X0, X1, u), lerp(Z0, Z1, v)] })
  const k = round((X1 - X0) / 0.8)
  for (let i = 0; i <= k; i++) {
    const x = lerp(X0 + 0.1, X1 - 0.1, i / k)
    g.use(M.timber, BEAM[i % 4], 0.8)
    beam(g, [x, H - 0.09, Z0], [x, H - 0.09, Z1], 0.13, 0.18, { ends: false })
  }
  beam(g.use(M.timber, BEAM[1], 0.75), [X0, H - 0.3, (Z0 + Z1) / 2], [X1, H - 0.3, (Z0 + Z1) / 2], 0.24, 0.26, { ends: false })
  g.box((X0 + X1) / 2, 0, (Z0 + Z1) / 2, 0.22, H - 0.42, 0.22, { bevel: level ? 0 : 0.02 })
  return { X0, X1, Z0, Z1, H, post: [(X0 + X1) / 2, (Z0 + Z1) / 2] }
}
/** Daylight falls off away from doors and windows, lamps and fires brighten their surroundings. */
function daylight(g, from, b, lamps) {
  const p = g.b.pos, c = g.b.col, holes = []
  for (const [key, x, z, yaw] of sides(b)) for (const o of b.floors[0].open[key]) holes.push([x + o.x * cos(yaw), o.y + o.h / 2, z - o.x * sin(yaw), o.w * o.h])
  for (let i = from; i < p.length / 3; i++) {
    let k = 0.1
    for (const [x, y, z, a] of holes) k += (0.5 * a) / (1.4 + (p[i * 3] - x) ** 2 + (p[i * 3 + 1] - y) ** 2 + (p[i * 3 + 2] - z) ** 2)
    for (const [x, y, z, a] of lamps) {
      const q = a / (0.35 + (p[i * 3] - x) ** 2 + (p[i * 3 + 1] - y) ** 2 + (p[i * 3 + 2] - z) ** 2)
      k += q
      c[i * 4 + 2] = round(c[i * 4 + 2] * (1 - 0.4 * min(1, q)))
    }
    c[i * 4 + 3] = round(min(1, k) * c[i * 4 + 3])
  }
}

// ------------------------------------------------------------------ furniture

const flame = (g, x, y, z, s = 1) => g.use(M.flame, 0xff9b40).lathe([[0, 0], [0.012 * s, 0.018 * s], [0.008 * s, 0.045 * s], [0, 0.075 * s]], { x, y, z, seg: 7 })
function lamp(g, level, x, y, z, H) {
  if (level) return
  g.use(M.iron, 0x7a6e62).tube([[x, H, z], [x, y + 0.12, z]], 0.006, { seg: 4 })
  g.use(M.terracotta, 0xc08a66).lathe([[0, 0], [0.05, 0.005], [0.075, 0.03], [0.07, 0.045], [0.02, 0.05]], { x, y, z, seg: 14 })
  flame(g, x + 0.06, y + 0.045, z, 1.1)
}
const bench = (g, level, x, z, yaw, w = 1.6) => g.at(x, 0.02, z, yaw, () => {
  g.use(M.planks, WOOD[2]).box(0, 0.4, 0, w, 0.05, 0.3, { bevel: level ? 0 : 0.012 })
  g.use(M.timber, BEAM[1])
  for (const s of [-1, 1]) for (const q of [-1, 1]) beam(g, [s * (w / 2 - 0.12), 0, q * 0.13], [s * (w / 2 - 0.2), 0.4, q * 0.08], 0.05, 0.05, { ends: false })
})
const stool = (g, x, z) => (g.use(M.planks, WOOD[0]).cyl(x, 0.44, z, 0.17, 0.045, { seg: 14 }), [0, 1, 2].forEach((i) => beam(g.use(M.timber, BEAM[1]), [x + 0.19 * cos(i * 2.1), 0.02, z + 0.19 * sin(i * 2.1)], [x + 0.09 * cos(i * 2.1), 0.45, z + 0.09 * sin(i * 2.1)], 0.035, 0.035, { ends: false })))
const jug = (g, x, y, z, h = 0.22, tint = 0xd89a76) => g.use(M.terracotta, tint).lathe([[0, 0], [h * 0.22, 0], [h * 0.36, h * 0.35], [h * 0.3, h * 0.62], [h * 0.14, h * 0.8], [h * 0.18, h], [h * 0.14, h * 0.98]], { x, y, z, seg: 14, crease: 1 }).tube([[x + h * 0.15, y + h * 0.92, z], [x + h * 0.4, y + h * 0.85, z], [x + h * 0.33, y + h * 0.5, z]], h * 0.035, { seg: 5 })
const bowl = (g, x, y, z, r = 0.09, tint = 0xc6b98c) => g.use(M.terracotta, tint).lathe([[0, 0.012], [r * 0.45, 0], [r * 0.5, 0.012], [r, r * 0.55], [r * 0.95, r * 0.57], [r * 0.4, 0.025], [0, 0.022]], { x, y, z, seg: 16, crease: 1 })
const loaf = (g, x, y, z, r = 0.11) => (g.use(M.plaster, 0xb87f43, 0.8 + g.rand() * 0.35).ball(x, y + r * 0.42, z, r, { seg: 12, sy: 0.5 }))
const shelf = (g, level, x, y, z, w, yaw = 0, things = null) => g.at(x, y, z, yaw, () => {
  g.use(M.planks, WOOD[1], 0.85).box(0, 0, 0.16, w, 0.035, 0.3, { bevel: level ? 0 : 0.006 })
  g.use(M.timber, BEAM[1])
  for (const s of [-1, 1]) beam(g, [s * (w / 2 - 0.15), -0.22, 0.01], [s * (w / 2 - 0.15), -0.01, 0.24], 0.035, 0.035)
  if (!level) things?.(g, w)
})
const chest = (g, level, x, z, yaw, w = 1.1) => g.at(x, 0.02, z, yaw, () => {
  g.use(M.planks, WOOD[2], 0.85).box(0, 0.08, 0.26, w, 0.42, 0.5, { bevel: level ? 0 : 0.012 }).box(0, 0.51, 0.26, w + 0.04, 0.07, 0.54, { bevel: level ? 0 : 0.02 })
  if (level) return
  g.use(M.iron, 0x8a7c70)
  for (const s of [-0.32, 0.32]) g.box(s * w, 0.08, 0.26, 0.05, 0.505, 0.516, { skip: 'bottom' })
  g.box(0, 0.4, 0.52, 0.1, 0.13, 0.015)
})
const garlic = (g, x, y, z) => { g.use(M.reed, 0xb9a57c).tube([[x, y, z], [x, y - 0.7, z]], 0.008, { seg: 4 }); for (let i = 0; i < 15; i++) g.use(M.plaster, 0xe8dcc8, 0.8 + g.rand() * 0.25).ball(x + 0.04 * cos(i * 2.4), y - 0.12 - i * 0.04, z + 0.04 * sin(i * 2.4), 0.028, { seg: 6 }) }
const logs = (g, level, x, z, yaw, n = 9) => g.at(x, 0.02, z, yaw, () => { for (let i = 0; i < n; i++) g.use(M.timber, 0xc9b299, 0.75 + g.rand() * 0.4), beam(g, [-0.35, 0.06 + floor(i / 4) * 0.11, 0.1 + (i % 4) * 0.13], [0.35 + g.rand() * 0.1, 0.06 + floor(i / 4) * 0.11, 0.1 + (i % 4) * 0.13], 0.1, 0.1) })
function hearth(g, level, x, z, yaw, w = 1.3) {
  g.at(x, 0.02, z, yaw, () => {
    g.use(M.brick, 0xe8cfc0, 0.8).box(0, 0, 0.45, w, 0.42, 0.9, { bevel: level ? 0 : 0.015 })
    g.use(M.plaster, 0x5f5348, 0.6).box(0, 1.5, 0.4, w, 0.14, 0.8).quad([-w / 2, 1.64, 0.8], [w / 2, 1.64, 0.8], [w * 0.25, 2.9, 0.12], [-w * 0.25, 2.9, 0.12]).quad([w / 2, 1.64, 0.8], [w / 2, 1.64, 0], [w * 0.25, 2.9, 0], [w * 0.25, 2.9, 0.12]).quad([-w / 2, 1.64, 0], [-w / 2, 1.64, 0.8], [-w * 0.25, 2.9, 0.12], [-w * 0.25, 2.9, 0])
    if (level) return
    g.use(M.soil, 0x9a9088, 0.7).lathe([[0.36, 0], [0.24, 0.05], [0, 0.07]], { y: 0.42, z: 0.45, seg: 12 })
    for (let i = 0; i < 5; i++) g.at(0, 0.45, 0.45, i * 1.25, () => (g.use(M.timber, 0x4a3a2e, 0.7), beam(g, [0.05, 0.05, 0], [0.32, 0.02, 0], 0.05, 0.05)))
    for (let i = 0; i < 6; i++) flame(g, 0.12 * cos(i * 1.7), 0.49, 0.45 + 0.1 * sin(i * 1.7), 2.4 + (i % 3))
    g.use(M.bronze, 0xb58d6a).lathe([[0, 0], [0.13, 0.02], [0.19, 0.12], [0.18, 0.22], [0.21, 0.24], [0.17, 0.23]], { y: 0.78, z: 0.45, seg: 18, crease: 1 })
    g.use(M.iron, 0x7a6e62).tube([[0, 1.5, 0.45], [0, 1.18, 0.45]], 0.008, { seg: 4 }).tube(Array.from({ length: 9 }, (_, i) => [0.19 * cos((PI * i) / 8), 1.0 + 0.18 * sin((PI * i) / 8), 0.45]), 0.007, { seg: 4 })
  })
}
function icon(g, x, y, z, w, h, lean = 0.12, saint = 0) {
  // Panel with a gilded ground, painted border and a half-length figure
  g.at(x, y, z, 0, () => {
    g.use(M.planks, 0x8f7450).box(0, 0, -0.012, w, h, 0.024)
    const q = (a, b, c, d, k = 0.001) => [[a, b, k], [c, b, k], [c, d, k], [a, d, k]]
    g.use(M.fresco, [0x8c2f22, 0x5b3324, 0x7d4a24][saint % 3]).quad(...q(-w / 2, 0, w / 2, h, 0.0015))
    g.use(M.gilt, 0xe8c070, 0.9).quad(...q(-w * 0.41, h * 0.07, w * 0.41, h * 0.93, 0.003))
    const e = (cx, cy, rx, ry, k, n = 14) => g.shape(Array.from({ length: n }, (_, i) => [cx + rx * cos((i / n) * 2 * PI), cy + ry * sin((i / n) * 2 * PI)]), [], (a, b) => [a, b, k])
    g.use(M.fresco, [0x34435f, 0x5e2a33, 0x3f5538][saint % 3], 0.85).shape([[-w * 0.33, h * 0.07], [w * 0.33, h * 0.07], [w * 0.29, h * 0.36], [w * 0.1, h * 0.5], [-w * 0.1, h * 0.5], [-w * 0.29, h * 0.36]], [], (a, b) => [a, b, 0.0045])
    g.use(M.goldmosaic, 0xffe0a0), e(0, h * 0.63, w * 0.21, w * 0.21, 0.0045, 20)
    g.use(M.fresco, 0x4a3022, 0.8), e(0, h * 0.64, w * 0.115, h * 0.13, 0.006)
    g.use(M.fresco, 0xd9a878), e(0, h * 0.62, w * 0.08, h * 0.1, 0.0075)
  }, { pitch: -lean })
}

// ------------------------------------------------------------------ the rooms

const rooms = {
  tavern(g, l, R) {
    const { X0, X1, Z0, Z1, H } = R, y = 0.02
    // Counter with jars let into it
    g.at(X0 + 1.9, y, Z1 - 2.3, () => {
      g.use(M.rubble, 0xe9d8c0).box(0, 0, 0, 3.0, 0.92, 0.62, { bevel: l ? 0 : 0.02 })
      g.use(M.marble, 0xd9cfbf).box(0, 0.92, 0, 3.1, 0.06, 0.72, { bevel: l ? 0 : 0.01 })
      if (l) return
      for (let i = 0; i < 4; i++) {
        g.use(M.terracotta, 0xc48a68).lathe([[0.15, 0.965], [0.2, 0.985], [0.2, 1.005], [0.14, 1.0], [0.13, 0.96]], { x: -1.15 + i * 0.62, seg: 18, crease: 1 })
        F.inside(g).lathe([[0.135, 0.985], [0, 0.985]], { x: -1.15 + i * 0.62, seg: 14 })
      }
      jug(g, 1.05, 0.98, 0.1, 0.27), jug(g, 1.28, 0.98, -0.12, 0.2, 0x9fae8c), bowl(g, 0.84, 0.98, -0.18), bowl(g, 0.84, 1.02, -0.18, 0.088)
    })
    for (let i = 0; i < (l ? 2 : 5); i++) g.at(X0 + 0.35, y, Z0 + 0.6 + i * 0.68, () => barrel(g, l, 0.29, 0.86))
    // Rack of wine amphorae along the back
    g.use(M.timber, BEAM[0])
    const rx = X0 + 1.2, rw = 3.4
    for (const s of [0, 0.5, 1]) for (const q of [0.1, 0.55]) beam(g, [rx + rw * s, y, Z0 + q], [rx + rw * s, 1.75, Z0 + q], 0.08, 0.08)
    for (const h of [0.3, 1.15]) {
      for (const q of [0.1, 0.55]) beam(g.use(M.timber, BEAM[1]), [rx, h, Z0 + q], [rx + rw, h, Z0 + q], 0.06, 0.08)
      for (let i = 0; i < (l ? 5 : 11); i++) g.at(rx + 0.18 + i * (rw - 0.36) / (l ? 4 : 10), h + 0.04, Z0 + 0.32, g.rand() * 3, () => amphora(g, l, 0.52, [0xd9a585, 0xe0b491, 0xc78f6c][i % 3]))
    }
    for (const [x, z, a] of [[X1 - 1.5, Z1 - 1.7, 0], [X1 - 1.5, Z1 - 4.2, 0.08], [X1 - 1.6, Z0 + 2.2, -0.05]]) g.at(x, y, z, a, () => {
      table(g, l, 1.7, 0.75, 0.74, WOOD[floor(abs(z * 7)) % 5])
      bench(g, l, 0, 0.68, 0), bench(g, l, 0, -0.68, 0)
      if (l) return
      jug(g, 0.1, 0.77, 0.05, 0.25)
      for (const [u, v] of [[-0.55, 0.2], [-0.4, -0.22], [0.5, 0.22], [0.6, -0.16]]) bowl(g, u, 0.77, v, 0.075, 0xb9c09a)
      loaf(g, -0.12, 0.77, -0.12), loaf(g, 0.3, 0.77, -0.02, 0.09)
    })
    hearth(g, l, X1 - 0.75, Z0, 0, 1.3)
    if (!l) for (const x of [X0 + 0.7, X0 + 1.5, X0 + 2.3]) garlic(g, x, H - 0.2, Z1 - 2.9)
    lamp(g, l, X1 - 1.5, 1.75, Z1 - 3, H), lamp(g, l, X0 + 1.9, 1.75, Z1 - 2.3, H)
    return { solids: [[X0 + 1.9, Z1 - 2.3, 1.55, 0.36, 1], [X0 + 0.35, Z0 + 2, 0.32, 1.75, 0.9], [rx + rw / 2, Z0 + 0.33, rw / 2, 0.33, 1.8], [X1 - 1.5, Z1 - 1.7, 0.85, 0.85, 0.75], [X1 - 1.5, Z1 - 4.2, 0.85, 0.85, 0.75], [X1 - 1.6, Z0 + 2.2, 0.85, 0.85, 0.75], [X1 - 0.75, Z0 + 0.45, 0.65, 0.45, 2]], lamps: [[X1 - 1.5, 1.75, Z1 - 3, 0.22], [X0 + 1.9, 1.75, Z1 - 2.3, 0.22], [X1 - 0.75, 0.7, Z0 + 0.6, 0.5]] }
  },
  bakery(g, l, R) {
    const { X0, X1, Z0, Z1, H } = R, y = 0.02, ox = X0 + 1.65, oz = Z0 + 1.35, seg = l ? 10 : 28
    // The oven: brick base, plastered dome, glowing mouth
    g.use(M.brick, 0xf0d8c8, 0.9).box(ox, y, oz, 3.2, 0.85, 2.6, { bevel: l ? 0 : 0.015 })
    g.use(M.plaster, 0xcbb89c, 0.85).lathe([[1.24, 0.85], [1.2, 1.25], [0.98, 1.65], [0.6, 1.92], [0, 2.02]], { x: ox, y, z: oz - 0.05, seg, crease: 1 })
    g.at(ox, y, oz + 1.31, () => {
      g.use(M.brick, 0xe0c4b2, 0.8).box(-0.52, 0.85, -0.2, 0.24, 0.5, 0.42).box(0.52, 0.85, -0.2, 0.24, 0.5, 0.42)
      g.arch(0, 1.35, 0.01, 0.4, 0.24, 0.42, { seg: l ? 6 : 14 })
      g.use(M.plaster, 0x1c1410, 0.6, 0.3).quad([-0.42, 0.85, -0.09], [0.42, 0.85, -0.09], [0.42, 1.78, -0.12], [-0.42, 1.78, -0.12])
      if (!l) for (let i = 0; i < 9; i++) flame(g, -0.28 + i * 0.07, 0.88, -0.05, 2 + (i * 7) % 4)
      g.use(M.limestone, 0xcabda9).box(0, 0.79, 0.12, 1.3, 0.07, 0.3, { bevel: l ? 0 : 0.012 })
    })
    g.use(M.brick, 0xe8cfc0, 0.75).box(ox, 1.8, Z0 + 0.35, 0.7, H - 1.8, 0.55)
    // Kneading trough and table with loaves
    g.at(X1 - 1.2, y, Z1 - 3.1, PI / 2, () => {
      table(g, l, 2.4, 0.9, 0.8, WOOD[0])
      if (!l) for (let i = 0; i < 17; i++) loaf(g, -1 + (i % 6) * 0.29 + g.rand() * 0.04, 0.83, -0.26 + floor(i / 6) * 0.27, 0.115)
    })
    g.at(X1 - 1.0, y, Z0 + 1.5, PI / 2, () => {
      g.use(M.planks, WOOD[1])
      for (const s of [-1, 1]) g.quad([-1 * s, 0.5, s * 0.2], [1 * s, 0.5, s * 0.2], [1.05 * s, 0.86, s * 0.38], [-1.05 * s, 0.86, s * 0.38]).quad([1.05 * s, 0.86, s * 0.34], [-1.05 * s, 0.86, s * 0.34], [-1 * s, 0.52, s * 0.16], [1 * s, 0.52, s * 0.16])
      for (const s of [-1, 1]) g.box(s * 1.02, 0.45, 0, 0.05, 0.42, 0.74)
      g.use(M.plaster, 0xf1e6d0).surf(8, 4, (u, v) => [lerp(-0.98, 0.98, u), 0.7 + 0.05 * sin(u * 9) * sin(v * 5), lerp(0.3, -0.3, v)])
      g.use(M.timber, BEAM[2])
      for (const s of [-1, 1]) for (const q of [-1, 1]) beam(g, [s * 0.8, 0, q * 0.34], [s * 0.8, 0.52, q * 0.12], 0.07, 0.07, { ends: false })
    })
    const bread = (g, w) => { for (let i = 0; i < w / 0.25; i++) if (g.rand() > 0.12) loaf(g, -w / 2 + 0.14 + i * 0.25, 0.035, 0.16, 0.11) }
    for (const h of [1.15, 1.6, 2.05]) shelf(g, l, X1, h, Z1 - 3.1, 2.4, -PI / 2, bread)
    for (const [x, z] of [[X0 + 0.4, Z1 - 0.7], [X0 + 0.45, Z1 - 1.35], [X0 + 1.05, Z1 - 0.6]]) g.at(x, y, z, g.rand() * 6, () => g.use(M.cloth, 0xcfbd98).lathe([[0.2, 0], [0.27, 0.08], [0.28, 0.35], [0.2, 0.58], [0.08, 0.66], [0.13, 0.75]], { seg: l ? 7 : 14, crease: 1 }))
    logs(g, l, X0 + 0.55, oz + 1.9, PI / 2, 12)
    g.use(M.timber, BEAM[2]), beam(g, [ox + 1.8, y, oz + 1.5], [ox + 1.72, 2.3, oz + 1.1], 0.04, 0.04)
    for (const [x, z, r] of [[X0 + 2.3, Z1 - 0.6, 0.26], [X1 - 2.3, Z1 - 2.2, 0.3], [X1 - 2.4, Z1 - 3.4, 0.27], [X1 - 2.2, Z0 + 2.8, 0.3]]) g.at(x, y, z, () => basket(g, l, r, 0.34, 0xb8803f))
    for (const z of [0.5, 1.2]) g.at(X1 - 0.45, y, Z1 - z, () => barrel(g, l, 0.3, 0.86))
    for (let i = 0; i < 3; i++) g.at(ox + 2.0 + i * 0.36, y, Z0 + 0.3, i, () => amphora(g, l, 0.56))
    if (!l) garlic(g, X1 - 2.6, H - 0.2, Z0 + 0.8), garlic(g, X1 - 2.9, H - 0.2, Z0 + 0.8)
    lamp(g, l, 0.6, 1.8, Z1 - 3.4, H)
    return { solids: [[ox, oz, 1.6, 1.3, 2], [X1 - 1.2, Z1 - 3.1, 0.45, 1.2, 0.8], [X1 - 1, Z0 + 1.5, 0.4, 1.05, 0.8], [X0 + 0.65, Z1 - 0.9, 0.6, 0.65, 0.6], [X0 + 0.55, oz + 1.9, 0.4, 0.5, 0.5]], lamps: [[ox, 1.1, oz + 1.6, 0.8], [0.6, 1.8, Z1 - 3.4, 0.22]] }
  },
  painter(g, l, R) {
    const { X0, X1, Z0, Z1, H } = R, y = 0.02
    // Worktable under the window with a panel in progress
    g.at(X1 - 1.6, y, Z1 - 1.0, () => {
      table(g, l, 2.2, 0.8, 0.76, WOOD[3])
      if (l) return
      const pig = [0x9e2f1f, 0xc98f2c, 0x2f4a7a, 0x3f6238, 0xe8dcc4, 0x2c2320, 0x7a3a5a, 0xd6b45c]
      pig.forEach((c, i) => { const px = -0.95 + (i % 4) * 0.17, pz = -0.22 + floor(i / 4) * 0.19; bowl(g, px, 0.79, pz, 0.062, 0xd9c8ae), g.use(M.plaster, c).lathe([[0.045, 0.024], [0, 0.028]], { x: px, y: 0.79, z: pz, seg: 12 }) })
      g.at(0.35, 0.8, 0, 0.1, () => icon(g, 0, 0, 0.2, 0.42, 0.56, 0, 0), { pitch: -PI / 2 + 0.12 })
      for (let i = 0; i < 6; i++) g.use(M.timber, 0xd8c6b0), beam(g, [-0.2 + i * 0.03, 0.8, 0.24], [-0.17 + i * 0.045, 0.805, -0.02], 0.008, 0.008)
      jug(g, 0.92, 0.79, -0.2, 0.16, 0x9fae8c)
    })
    stool(g, X1 - 1.3, Z1 - 1.85)
    // Easel with a large panel, finished panels leaning along the wall
    g.at(X0 + 1.5, y, Z0 + 2.6, 0.5, () => {
      g.use(M.timber, BEAM[2])
      for (const s of [-1, 1]) beam(g, [s * 0.42, 0, 0.12], [s * 0.1, 1.9, -0.2], 0.05, 0.05)
      beam(g, [0, 0, -0.75], [0, 1.85, -0.2], 0.05, 0.05), beam(g, [-0.42, 0.72, 0.06], [0.42, 0.72, 0.06], 0.05, 0.06)
      if (!l) icon(g, 0, 0.76, 0.05, 0.72, 0.98, 0.16, 1)
      else g.use(M.gilt, 0xe8c070).quad([-0.36, 0.76, 0.06], [0.36, 0.76, 0.06], [0.36, 1.7, -0.1], [-0.36, 1.7, -0.1])
    })
    for (let i = 0; i < (l ? 0 : 5); i++) g.at(X0 + 0.12, y, Z1 - 1.1 - i * 0.62, PI / 2, () => icon(g, 0, 0, 0.12, 0.4 + (i % 3) * 0.08, 0.52 + (i % 2) * 0.2, 0.16, i))
    const jars = (g, w) => { for (let i = 0; i < w / 0.2; i++) g.rand() < 0.5 ? bowl(g, -w / 2 + 0.12 + i * 0.2, 0.035, 0.16, 0.07, [0xd9c8ae, 0xb9c09a, 0xd89a76][i % 3]) : jug(g, -w / 2 + 0.12 + i * 0.2, 0.035, 0.16, 0.13 + g.rand() * 0.06) }
    for (const h of [1.2, 1.65]) shelf(g, l, X1 - 1.8, h, Z0, 2.6, 0, jars)
    chest(g, l, X1 - 1.8, Z0, 0, 1.3)
    for (let i = 0; i < 2; i++) g.at(X0 + 0.45 + i * 0.6, y, Z1 - 0.4, () => basket(g, l, 0.22, 0.3, 0xe8dcc4))
    g.at(X1 - 0.5, y, (Z0 + Z1) / 2 - 0.2, PI / 2, () => { table(g, l, 1.7, 0.7, 0.78, WOOD[1]); if (!l) for (let i = 0; i < 3; i++) g.at(-0.55 + i * 0.55, 0.81, 0, 0.1 * i, () => icon(g, 0, 0, 0.17, 0.32, 0.42, 0, i), { pitch: -PI / 2 + 0.03 }) })
    // Icon corner
    if (!l) icon(g, X0 + 1.4, 1.55, Z0 + 0.05, 0.5, 0.66, 0.05, 2), lamp(g, l, X0 + 1.4, 1.4, Z0 + 0.35, H)
    g.at(X0 + 0.55, y, Z0 + 1.0, PI / 2, () => { for (let i = 0; i < 7; i++) g.use(M.planks, WOOD[i % 5], 0.9), beam(g, [-0.5, 0.04 + i * 0.045, 0], [0.55 + (i % 3) * 0.06, 0.04 + i * 0.045, 0], 0.34, 0.035) })
    return { solids: [[X1 - 1.6, Z1 - 1, 1.1, 0.4, 0.8], [X0 + 1.5, Z0 + 2.5, 0.42, 0.42, 1.8], [X1 - 1.8, Z0 + 0.27, 0.65, 0.27, 0.6], [X0 + 0.55, Z0 + 1, 0.2, 0.55, 0.5], [X1 - 0.5, (Z0 + Z1) / 2 - 0.2, 0.35, 0.85, 0.8]], lamps: [[X0 + 1.4, 1.45, Z0 + 0.45, 0.3]] }
  },
  glass(g, l, R) {
    const { X0, X1, Z0, Z1, H } = R, y = 0.02, x = X0 + 2.0, z = Z0 + 2.0, seg = l ? 12 : 32
    // Beehive furnace: fire below, crucibles behind the glory holes
    g.use(M.brick, 0xe6cbbb, 0.8).lathe([[1.4, 0], [1.4, 0.75], [1.3, 0.8]], { x, y, z, seg, crease: 0.4 })
    g.use(M.plaster, 0xa98e74, 0.75).lathe([[1.3, 0.8], [1.24, 1.3], [1.0, 1.8], [0.55, 2.15], [0.28, 2.25], [0.28, H]], { x, y, z, seg, crease: 1 })
    for (const a of [0.15, 1.1, 2.05]) g.at(x, y, z, a, () => g.at(0, 1.0, 1.27, () => {
      g.use(M.brick, 0xd9b9a6, 0.7).arch(0, 0.16, 0.05, 0.15, 0.1, 0.16, { seg: l ? 5 : 12 }).box(-0.2, 0, 0.0, 0.1, 0.16, 0.16).box(0.2, 0, 0, 0.1, 0.16, 0.16).box(0, -0.08, 0.04, 0.6, 0.08, 0.26)
      g.use(M.flame, 0xff8a30, 0.32).quad([-0.15, 0, 0.012], [0.15, 0, 0.012], [0.15, 0.29, -0.03], [-0.15, 0.29, -0.03])
    }))
    g.at(x, y, z, 0.6, () => g.at(0, 0.02, 1.4, () => (g.use(M.brick, 0xd9b9a6, 0.7).arch(0, 0.3, 0.02, 0.28, 0.12, 0.1, { seg: l ? 5 : 12 }), g.use(M.flame, 0xff6a1c, 0.2).quad([-0.28, 0, 0.012], [0.28, 0, 0.012], [0.28, 0.45, 0.012], [-0.28, 0.45, 0.012]))))
    // Bench with arms, marver, pipes
    bench(g, l, x + 2.4, z + 0.7, 0.3, 1.3)
    g.at(x + 1.2, y, z + 2.6, () => (g.use(M.limestone, 0xd6cab6).box(0, 0, 0, 0.7, 0.66, 0.5, { bevel: l ? 0 : 0.02 }), g.use(M.iron, 0x9a8c80).box(0, 0.66, 0, 0.8, 0.04, 0.55)))
    for (let i = 0; i < (l ? 2 : 6); i++) g.use(M.iron, 0x8a7c70), beam(g, [X0 + 0.5 + i * 0.12, y, Z1 - 0.35], [X0 + 0.45 + i * 0.12, 1.5, Z1 - 0.06], 0.02, 0.02)
    // Finished vessels, dark coloured glass
    const hue = [0x9fd8c8, 0x7fb0d8, 0xc8a0d0, 0xd8c890, 0x88c088], ware = (g, w) => {
      for (let i = 0; i < w / 0.17; i++) {
        const h = 0.12 + g.rand() * 0.16, q = -w / 2 + 0.1 + i * 0.17, r = 0.035 + g.rand() * 0.025
        g.use(M.verde, hue[floor(g.rand() * 5)], 1).lathe(g.rand() < 0.5 ? [[0, 0], [r * 0.8, 0], [r, h * 0.4], [r * 0.4, h * 0.65], [r * 0.35, h * 0.92], [r * 0.55, h]] : [[0, 0], [r * 0.6, 0], [r * 0.25, h * 0.2], [r * 0.9, h * 0.45], [r * 1.1, h * 0.8]], { x: q, y: 0.035, z: 0.15, seg: 12, crease: 1 })
      }
    }
    for (const h of [0.95, 1.4, 1.85]) shelf(g, l, X1, h, Z1 - 2.6, 2.8, -PI / 2, ware)
    g.at(X1 - 0.75, y, Z1 - 5.2, PI / 2, () => { table(g, l, 1.8, 0.8, 0.8, WOOD[2]); if (!l) g.at(0, 0.83, -0.1, () => ware(g, 1.6)) })
    // Heaps of broken glass and sand
    for (const [hx, hz, t, m] of [[X1 - 0.8, Z0 + 0.7, 0xa8dcc8, M.verde], [X1 - 2.1, Z0 + 0.6, 0xffffff, M.sand]]) g.use(m, t).surf(l ? 8 : 18, l ? 3 : 7, (u, v) => { const a = u * 2 * PI, r = (1 - v) * (0.62 + 0.07 * sin(a * 3)); return [hx + r * cos(a), y + 0.42 * v * (2 - v) * 0.8 + (l ? 0 : 0.02 * sin(a * 17 + v * 20)), hz - r * sin(a) * 0.8] })
    logs(g, l, X0 + 0.4, Z1 - 2.2, PI / 2, 16)
    for (let i = 0; i < 6; i++) g.at(X0 + 0.35 + (i % 2) * 0.36, y, Z1 - 3.4 - floor(i / 2) * 0.38, i, () => amphora(g, l, 0.58, 0xcf9a78))
    for (const [x, z] of [[X1 - 2.3, Z1 - 4.7], [X1 - 2.2, Z1 - 5.6]]) g.at(x, y, z, () => basket(g, l, 0.28, 0.32, 0x7fa898))
    g.at(X1 - 0.5, y, Z1 - 0.55, () => barrel(g, l, 0.31, 0.9))
    lamp(g, l, X1 - 1.6, 1.85, Z1 - 2.6, H)
    return { solids: [[x, z, 1.25, 1.25, 2.4], [x + 1.2, z + 2.6, 0.4, 0.28, 0.7], [X1 - 0.75, Z1 - 5.2, 0.4, 0.9, 0.8], [X1 - 1.4, Z0 + 0.6, 1.3, 0.45, 0.5], [X0 + 0.4, Z1 - 2.2, 0.3, 0.45, 0.5]], lamps: [[x + 0.9, 1.1, z + 1.7, 1.1], [x + 1.4, 1.1, z + 0.6, 0.8], [X1 - 1.6, 1.85, Z1 - 2.6, 0.2]] }
  },
  home(g, l, R) {
    const { X0, X1, Z0, Z1, H } = R, y = 0.02
    // Low table with cushions on a carpet, a bed, a loom, chests, the icon corner to the east
    g.use(M.cloth, 0x8a3a2c).box(2.6, y, Z0 + 3.4, 3.0, 0.012, 2.0)
    if (!l) for (const s of [-1, 1]) g.use(M.cloth, 0xc79a52).box(2.6, y + 0.012, Z0 + 3.4 + s * 0.85, 2.8, 0.004, 0.12).box(2.6 + s * 1.35, y + 0.012, Z0 + 3.4, 0.12, 0.004, 1.6)
    g.at(2.6, y, Z0 + 3.4, () => { table(g, l, 1.5, 0.8, 0.42, WOOD[4]); if (!l) { jug(g, 0.2, 0.45, 0.1, 0.24, 0x9fae8c); for (const u of [-0.5, -0.1, 0.5]) bowl(g, u, 0.45, u * 0.3, 0.09); loaf(g, -0.3, 0.45, -0.2) } })
    for (const [u, v, c] of [[1.4, 2.35, 0x7d8f66], [3.7, 2.45, 0x5f7488], [4.0, 3.6, 0xb5563f], [1.15, 3.9, 0xc79a52]]) g.use(M.cloth, c).at(u, y, Z0 + v, u, () => g.box(0, 0, 0, 0.55, 0.14, 0.5, { bevel: l ? 0 : 0.055 }))
    g.at(X0 + 0.55, y, Z0 + 1.35, () => {
      // Bed on turned legs
      g.use(M.timber, BEAM[1])
      for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * 0.45, 0, q * 0.95, 0.09, q < 0 ? 0.95 : 0.6, 0.09, { bevel: l ? 0 : 0.012 })
      for (const s of [-1, 1]) beam(g, [s * 0.45, 0.4, -0.95], [s * 0.45, 0.4, 0.95], 0.06, 0.1)
      beam(g, [-0.45, 0.8, -0.95], [0.45, 0.8, -0.95], 0.05, 0.14)
      g.use(M.cloth, 0xe6dfcf).box(0, 0.42, 0, 0.84, 0.16, 1.84, { bevel: l ? 0 : 0.05 })
      g.use(M.cloth, 0x6d8296).box(0, 0.5, 0.3, 0.92, 0.1, 1.2, { bevel: l ? 0 : 0.04 })
      g.use(M.cloth, 0xf2ecdf).box(0, 0.57, -0.7, 0.6, 0.12, 0.34, { bevel: l ? 0 : 0.05 })
    })
    g.at(X1 - 0.7, y, Z1 - 1.5, -PI / 2, () => {
      // Upright loom
      g.use(M.timber, BEAM[2])
      for (const s of [-1, 1]) beam(g, [s * 0.75, 0, 0], [s * 0.75, 1.9, 0], 0.09, 0.09), beam(g, [s * 0.75, 0.05, -0.35], [s * 0.75, 0.05, 0.35], 0.08, 0.08)
      beam(g, [-0.85, 1.85, 0], [0.85, 1.85, 0], 0.1, 0.1), beam(g, [-0.85, 0.45, 0], [0.85, 0.45, 0], 0.09, 0.09)
      g.use(M.cloth, 0xb5563f).box(0, 0.5, 0, 1.3, 0.55, 0.012)
      if (!l) for (let i = 0; i < 44; i++) g.use(M.cloth, 0xe9e1cf).box(-0.65 + i * 0.0302, 1.05, 0, 0.006, 0.78, 0.006, { skip: 'top bottom' })
    })
    chest(g, l, X0 + 2.3, Z0, 0, 1.2), chest(g, l, X0 + 3.8, Z0, 0, 0.95)
    if (!l) icon(g, X1 - 1.2, 1.5, Z0 + 0.05, 0.42, 0.56, 0.05, 0), icon(g, X1 - 1.75, 1.55, Z0 + 0.05, 0.3, 0.4, 0.05, 1), lamp(g, l, X1 - 1.3, 1.38, Z0 + 0.35, H)
    shelf(g, l, X0 + 3, 1.55, Z0, 2.4, 0, (g, w) => { for (let i = 0; i < 9; i++) i % 3 ? bowl(g, -w / 2 + 0.2 + i * 0.25, 0.035, 0.16, 0.09, [0xb9c09a, 0xd9c8ae][i % 2]) : jug(g, -w / 2 + 0.2 + i * 0.25, 0.035, 0.16, 0.2) })
    return { solids: [[2.6, Z0 + 3.4, 0.75, 0.4, 0.45], [X0 + 0.55, Z0 + 1.35, 0.5, 1, 0.7], [X1 - 0.7, Z1 - 1.5, 0.35, 0.85, 1.9], [X0 + 3, Z0 + 0.27, 1.3, 0.27, 0.6]], lamps: [[X1 - 1.3, 1.45, Z0 + 0.45, 0.3]] }
  },
}

// ------------------------------------------------------------------ houses around them

const make = (o) => {
  const main = o.main ?? 0
  const inner = o.extra, h = house({
    weight: 1, zones: [], party: FREE, open: true, ...o,
    extra: (g, l, s, c) => {
      inner?.(g, l, s, c)
      if (l > 1) return
      const n = g.b.pos.length / 3, b = { x: 0, z: 0, ...c.blocks[main] }, R = shell(g, l, b, o.shell), r = rooms[o.room](g, l, R)
      daylight(g, n, b, r.lamps)
      if (o.fireplace) F.chimney(g, l, o.fireplace[0], c.H - 0.6, o.fireplace[1], { h: 1.3, w: 0.7 })
    },
  })
  // Collider: walls with their doorways, floor, upper storeys as a block, furniture
  const walls = (g) => {
    const box = (x, y0, z, w, y1, d) => g.use(M.plaster).box(x, y0, z, w, y1 - y0, d)
    h.spec.blocks.forEach((b0, i) => {
      const b = { x: 0, z: 0, ...b0 }, H = b.floors.reduce((a, q) => a + q.h, 0), low = b.floors[0].h - 0.24
      if (i !== main) return box(b.x, -3, b.z - b.d / 2, b.w, H, b.d)
      for (const [key, x, z, yaw, L] of sides(b)) g.at(x, 0, z, yaw, () => {
        let u = 0
        const doors = b.floors[0].open[key].filter((q) => q.door && 'OQ'.includes(q.k)).sort((p, q) => p.x - q.x)
        for (const q of [...doors, null]) {
          const e = q ? q.x - q.w / 2 : L
          box((u + e) / 2, -3, -WALL / 2, e - u, low, WALL)
          if (q) box(q.x, q.h, -WALL / 2, q.w, low, WALL), (u = q.x + q.w / 2)
        }
      })
      box(b.x, -3, b.z - b.d / 2, b.w, 0.02, b.d)
      box(b.x, low, b.z - b.d / 2, b.w, H, b.d)
      const R = { X0: b.x - b.w / 2 + WALL, X1: b.x + b.w / 2 - WALL, Z1: b.z - WALL, Z0: b.z - b.d + WALL, H: low }
      box((R.X0 + R.X1) / 2, 0, (R.Z0 + R.Z1) / 2, 0.24, low, 0.24)
      const r = rooms[o.room](ghost(), 1, R)
      for (const [x, z, a, d, t] of r.solids) box(x, 0, z, a * 2, t, d * 2)
    })
    o.walls?.(g, box)
  }
  return { ...h, info: { ...h.info, open: true, room: o.room }, walls }
}
/** Swallows drawing calls, so that a room can be asked for its solids alone. */
const ghost = () => {
  const g = new Proxy(() => g, { get: (t, k) => (k === 'rand' ? Object.assign(() => 0.5, { pick: (l) => l[0], range: (a) => a, chance: () => false }) : k === 'at' || k === 'frame' || k === 'with' ? (...a) => (a.filter((f) => typeof f === 'function').forEach((f) => f(g)), g) : g), apply: () => g })
  return g
}

export const open = () => [
  make({ name: 'tavern-01', kind: 'open', room: 'tavern', w: 9.4, d: 10, skin: 'limeold', roof: { kind: 'gx' }, floors: [f(3.3, 'i Q W', { room: true, left: '', right: '. i .', back: 'o . o' }), f(2.7, 'w w w w', { jut: 0.4 })], shell: { wall: 0xe6d3b0 } }),
  make({ name: 'bakery-01', kind: 'open', room: 'bakery', w: 9, d: 10.4, skin: 'limestone', roof: { kind: 'gx' }, floors: [f(3.4, 'W O W', { room: true, left: '', right: 'o . o', back: '. . o' }), f(2.6, 'w w w')], shell: { wall: 0xe0d3ba, foot: 0x8d7a62 }, fireplace: [-2.4, -9.7] }),
  make({ name: 'painter-01', kind: 'open', room: 'painter', w: 7.8, d: 9.2, skin: 'lime', roof: { kind: 'gx' }, floors: [f(3.2, 'O W W', { room: true, left: '', right: '. W', back: '. . o' }), f(2.7, 'w B w')], shell: { wall: 0xefe6d2, foot: 0x6f7f8f, floorOf: [M.brick, 0xd9b9a4] } }),
  make({ name: 'glass-01', kind: 'open', room: 'glass', w: 10, d: 11, skin: 'rubble', roof: { kind: 'gx' }, floors: [f(3.7, 'Q . W', { room: true, left: '', right: 'o . o', back: '. o' })], cornice: 'dentil', shell: { wall: 0xb9a587, foot: 0x7a6650 }, fireplace: [-2.55, -8.6] }),
  make({
    name: 'yard-01', kind: 'open', room: 'home', w: 13.6, d: 15, gate: -3.6, skin: 'limeold', main: 0,
    blocks: [
      { x: 0, z: -7.4, w: 13.6, d: 7.6, party: FREE, roof: { kind: 'gx' }, floors: [f(3.1, 'W O W i', { room: true, left: '. o', right: '', back: 'o . o' }), f(2.6, 'w B w w')] },
      { x: 4.5, z: 0, w: 4.6, d: 7.2, party: FREE, roof: { kind: 'gz' }, floors: [f(2.9, 'i', { left: 'd w' })] },
    ],
    extra: (g, l, s, c) => yard(g, l, s, 13.6, 15, 2.7, -3.6, [-6.8, 2.2], { ...c, swing: 1.5 }, {}),
    shell: { wall: 0xede2cc, foot: 0x9c5a44, floorOf: [M.brick, 0xdcbda8] },
    walls: (g, box) => {
      box(-5.575, -3, -0.21, 2.45, 2.7, 0.42), box(-0.325, -3, -0.21, 5.05, 2.7, 0.42), box(-3.6, 2.1, -0.21, 1.5, 2.7, 0.42)
      box(-6.6, -3, -3.7, 0.4, 2.4, 7.4)
      box(0, -3, -3.7, 13.6, 0.03, 7.4)
      const wx = lerp(-6.8, 2.2, 0.7), wz = -7.4 * 0.45
      box(wx, 0, wz, 1.3, 0.92, 1.3)
    },
  }),
]
