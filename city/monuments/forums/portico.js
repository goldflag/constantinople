// Porticoes in modular bays: ground and upper order, ceilings, terraces, shops. One bay is a set of instanced prototypes,
// so that a street of several kilometres costs little. Used by the Mese, the forums and the court of the Stoa Basilica.
//
// Bay frame: x runs along the street from 0 to L, +Z points to the street, the column line is z = 0, the portico floor y = 0.
// Shop wall at z = −D, back of the building at z = −D − S; the rear wall and the roof over the shops are in rears.js.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, clamp, cos, floor, hypot, lerp, max, min, random, round, sin, sqrt } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as A from './arch.js'
import { FOOT, rears } from './rears.js'
import { beam } from './timber.js'

export const L = 3.7, D = 4.7, S = 4.6
export const MAXSTEPS = 10
export const H1 = 6.0, H2 = 10.3, TOP = 11.35 // upper floor, terrace, top of the terrace parapet
const near = [26, 95, 330] // where the levels of a bay change
const terra = 0xc9b79b

/** Three-fascia beam with frieze and dentil cornice along x from 0 to len; soffit at y, height h; half width w. */
export function entablature(g, len, y, h, w, level, { stone = M.marble, tint = 0xf0e8d9, carved = true, ends = false } = {}) {
  const a = h * 0.36, f = h * 0.3, c = h * 0.34
  if (level > 1) {
    g.use(stone, tint, 0.97)
    g.quad([0, y, w], [len, y, w], [len, y + a + f, w], [0, y + a + f, w])
    const o = w + c * 0.8
    g.quad([0, y + a + f, w], [len, y + a + f, w], [len, y + a + f + c * 0.45, o], [0, y + a + f + c * 0.45, o]).quad([0, y + a + f + c * 0.45, o], [len, y + a + f + c * 0.45, o], [len, y + h, o], [0, y + h, o])
    g.quad([0, y + h, o], [len, y + h, o], [len, y + h, 0], [0, y + h, 0])
    return g.use(stone, tint, 0.8, 0.5).quad([0, y, -w], [len, y, -w], [len, y, w], [0, y, w])
  }
  g.use(stone, tint)
  const path = [[0, 0], [len, 0]]
  if (level) g.sweep([[w, 0], [w, a * 0.9], [w + 0.07, a], [w, a], [w, a + f], [w + 0.1, a + f + 0.05], [w + c * 0.62, a + f + c * 0.42], [w + c * 0.62, a + f + c * 0.62], [w + c * 0.9, a + f + c * 0.94], [w + c * 0.9, h]], path, { y, caps: ends })
  else {
    g.sweep([[w, 0], [w, a * 0.24], [w + 0.022, a * 0.26], [w + 0.022, a * 0.52], [w + 0.045, a * 0.55], [w + 0.045, a * 0.8], [w + 0.07, a * 0.84], [w + 0.09, a * 0.95], [w + 0.09, a], [w, a]], path, { y, caps: ends })
    if (carved) g.with(M.carved, tint, () => g.quad([0, y + a, w], [len, y + a, w], [len, y + a + f, w], [0, y + a + f, w]))
    else g.quad([0, y + a, w], [len, y + a, w], [len, y + a + f, w], [0, y + a + f, w])
    g.sweep([[w, 0], [w + 0.05, 0.02], [w + 0.06, c * 0.12], [w + 0.06, c * 0.36], [w + c * 0.32, c * 0.4], [w + c * 0.36, c * 0.44], [w + c * 0.68, c * 0.46], [w + c * 0.68, c * 0.68], [w + c * 0.74, c * 0.72], [w + c * 0.82, c * 0.88], [w + c * 0.94, c * 0.95], [w + c * 0.94, c]], path, { y: y + a + f, caps: ends })
    const n = round(len / 0.2)
    for (let i = 0; i < n; i++) g.box((len * (i + 0.5)) / n, y + a + f + c * 0.13, w + 0.1, (len / n) * 0.6, c * 0.24, 0.09, { skip: 'back top' })
  }
  // closed on top: the parapets above stand back from its edge
  g.quad([0, y + h, w + c * 0.94], [len, y + h, w + c * 0.94], [len, y + h, -w], [0, y + h, -w])
  // soffit with a sunk panel, inner face
  g.use(stone, tint, 0.92, 0.6)
  g.quad([0, y, -w], [len, y, -w], [len, y, w], [0, y, w])
  g.quad([len, y, -w], [0, y, -w], [0, y + h, -w], [len, y + h, -w])
  return g
}
/** Joists across the portico under boards. y = underside of the boards. */
export function joists(g, len, z0, z1, y, level, ao = 0.42) {
  if (level > 1) return g.use(M.planks, 0xb0977c, 0.6, ao).quad([0, y, z0], [len, y, z0], [len, y, z1], [0, y, z1])
  g.use(M.planks, 0xbfa88c, 0.7, ao)
  g.quad([0, y, z0], [len, y, z0], [len, y, z1], [0, y, z1], [[z0, 0], [z0, len], [z1, len], [z1, 0]])
  g.use(M.timber, 0xb79c80, 0.85, ao)
  const n = 4
  for (let i = 0; i < n; i++) beam(g, [(len * (i + 0.5)) / n, y - 0.24, z0], [(len * (i + 0.5)) / n, y - 0.24, z1], 0.17, 0.24, { bevel: level ? 0 : 0.012, skip: 'top ends' })
  // wall plate on a corbel
  beam(g.use(M.timber, 0xa78d72, 0.8, ao), [0, y - 0.42, z0 + 0.1], [len, y - 0.42, z0 + 0.1], 0.18, 0.18, { skip: 'ends' })
  return g
}
/** Flat terrace: paved top, coping, carved or plain parapet towards the street. */
export function terrace(g, len, y, z0, z1, level, { stone = M.marble, tint = 0xf0e8d9, h = 1.02 } = {}) {
  g.use(M.marblefloor, 0xd8c7ad).quad([0, y, z1], [len, y, z1], [len, y, z0], [0, y, z0])
  if (level > 1) {
    g.use(stone, tint, 0.98).quad([0, y - 0.1, z1], [len, y - 0.1, z1], [len, y + h, z1], [0, y + h, z1]).quad([len, y, z1 - 0.2], [0, y, z1 - 0.2], [0, y + h, z1 - 0.2], [len, y + h, z1 - 0.2])
    return g.quad([0, y + h, z1], [len, y + h, z1], [len, y + h, z1 - 0.2], [0, y + h, z1 - 0.2])
  }
  g.use(stone, tint)
  const post = 0.34
  // course of stone under the parapet, down to the cornice
  g.box(len / 2, y - 0.1, z1 - 0.17, len, 0.1, 0.34, { bevel: 0, skip: 'left right top bottom' })
  g.box(0, y, z1 - 0.12, post, h * 1.02, 0.34, { bevel: level ? 0 : 0.02 })
  g.box(len / 2, y, z1 - 0.12, len - post, h * 0.9, 0.12, { bevel: 0, skip: 'left right bottom' })
  if (!level) for (const x of [0.27, 0.73]) g.box(len * x, y + 0.16, z1 - 0.12, len * 0.36, h * 0.56, 0.17, { bevel: 0.03 })
  g.box(len / 2, y + h * 0.9, z1 - 0.12, len, 0.12, 0.3, { bevel: level ? 0 : 0.025, skip: 'left right' })
  return g
}
/** Wall of the upper storey at the back of the walk. */
function backs(g, len, level, wall, tint, { h2 = H2, opening = true } = {}) {
  const z = -D
  g.at(0, 0, z, 0, () => {
    const o = opening ? [{ x: len * 0.5, y: H1, w: 1.15, h: 1.95, arch: 1 }] : []
    g.use(wall, tint, 0.95, 0.6)
    if (level > 1) {
      g.quad([0, H1, 0], [len, H1, 0], [len, h2, 0], [0, h2, 0])
      if (opening) g.use(M.timber, 0x3a2f28, 1, 0.4).quad([len * 0.5 - 0.57, H1, 0.01], [len * 0.5 + 0.57, H1, 0.01], [len * 0.5 + 0.5, H1 + 2.4, 0.01], [len * 0.5 - 0.5, H1 + 2.4, 0.01])
    } else {
      g.wall(len, H1, h2 - H1, 0.4, o, { caps: false, seg: level ? 6 : 12, mats: { back: [M.plaster, 0xb8a890] } })
      // half-open leaf and a dark room behind it
      if (opening) {
        g.use(M.planks, 0x8f6f52, 0.9, 0.7).at(len * 0.5 - 0.56, H1, -0.3, -0.55, () => g.box(0.54, 0, 0, 1.06, 2.35, 0.05))
        g.use(M.plaster, 0x4a4038, 1, 0.12).quad([len * 0.5 - 1.5, H1, -1.5], [len * 0.5 + 1.5, H1, -1.5], [len * 0.5 + 1.5, H1 + 3.3, -1.5], [len * 0.5 - 1.5, H1 + 3.3, -1.5]).quad([len * 0.5 - 1.5, H1 + 3.2, -1.5], [len * 0.5 + 1.5, H1 + 3.2, -1.5], [len * 0.5 + 1.5, H1 + 3.2, -0.39], [len * 0.5 - 1.5, H1 + 3.2, -0.39])
      }
    }
  })
}
/** Portico floor with its kerb: goes down far enough to meet a sloping street. */
function pavement(g, len, level, { mat = M.marblefloor, tint = 0xffffff, stone = M.marble } = {}) {
  g.use(mat, tint, 1, 1).quad([0, 0, -0.42], [len, 0, -0.42], [len, 0, -D - 0.2], [0, 0, -D - 0.2])
  g.use(stone, 0xe4d9c6)
  if (level) return g.quad([0, 0, 0.45], [len, 0, 0.45], [len, 0, -0.42], [0, 0, -0.42]).quad([0, -3.2, 0.45], [len, -3.2, 0.45], [len, 0, 0.45], [0, 0, 0.45])
  // stylobate blocks, slightly out of line with each other
  for (const [a, b, dy] of [[0, 0.52, 0], [0.52, 1, -0.006]]) g.box((len * (a + b)) / 2, -0.3 + dy, 0.015, len * (b - a) - 0.006, 0.3, 0.87, { bevel: 0.018, skip: 'bottom' })
  g.use(M.ashlar, 0xd6c8b2).quad([0, -3.2, 0.42], [len, -3.2, 0.42], [len, -0.29, 0.42], [0, -0.29, 0.42])
}
/** Far version: columns are flat posts in front of a dark recess. */
function farBay(g, len, { wall = terra, wallMat = M.plaster, arch = false, h1 = H1, h2 = H2, top = TOP, upper = true } = {}) {
  const front = (x0, x1, y0, y1, z) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
  g.use(M.marble, 0xe6dccb)
  front(0, len, h1 - 1.0, h1 + (upper ? 1 : 0), 0.32)
  front(0, len, -3.2, 0, 0.45)
  if (upper) front(0, len, h2 - 0.85, top, 0.32)
  for (const [y0, y1, r] of upper ? [[0, h1 - 1, 0.33], [h1 + 1, h2 - 0.85, 0.24]] : [[0, h1 - 1, 0.33]]) {
    front(-r, r, y0, y1, r * 0.8)
    g.quad([r, y0, r * 0.8], [r, y0, -r], [r, y1, -r], [r, y1, r * 0.8]).quad([-r, y0, -r], [-r, y0, r * 0.8], [-r, y1, r * 0.8], [-r, y1, -r])
  }
  g.use(wallMat, wall, 0.62, 0.5)
  front(0, len, 0, upper ? h2 : h1, -D + 1.4)
  g.use(M.marblefloor, 0xcfbea4).quad([0, h2, 0.3], [len, h2, 0.3], [len, h2, -D], [0, h2, -D])
}

/**
 * Registers the prototypes of the bays and returns a kit of functions that place them.
 * types: which bay types to make ('marble', 'arcade', 'plain'); shops: with shop interiors. The kit's `two` and `plain` list the kinds of
 * rear part (rears.js): every bay needs one.
 */
export function porticoKit(m, { types = ['marble', 'arcade'], shops = true, prefix = '', last = 1e9 } = {}) {
  const n = (s) => prefix + s
  const lods = (f, far) => [{ far: near[0], build: f(0) }, { far: near[1], build: f(1) }, { far: near[2], build: f(2) }, { far: last, build: far }]
  const half = 0.3
  if (types.includes('marble'))
    m.proto(n('bay-marble'), lods((level) => (g) => {
      pavement(g, L, level)
      entablature(g, L, 5.0, 0.95, half, level, { ends: true })
      joists(g, L, -D, -half, H1 - 0.08, level)
      g.use(M.marblefloor, 0xd8cbb6, 1, 0.8).quad([0, H1, 0.34], [L, H1, 0.34], [L, H1, -D], [0, H1, -D])
      if (level > 1) g.use(M.marble, 0xf0e8d9).quad([0, H1, 0.1], [L, H1, 0.1], [L, H1 + 1, 0.1], [0, H1 + 1, 0.1])
      else {
        g.use(M.marble, 0xf0e8d9).box(L / 2, H1, 0, L - 0.4, 0.92, 0.11, { skip: 'left right bottom' }).box(L / 2, H1 + 0.92, 0, L - 0.36, 0.11, 0.22, { bevel: level ? 0 : 0.02, skip: 'left right' })
        if (!level) for (const f of [-1, 1]) for (const x of [0.28, 0.72]) g.at(L * x, H1 + 0.13, f * 0.056, f > 0 ? 0 : PI, () => g.with(M.carved, 0xf0e8d9, () => g.box(0, 0, 0, L * 0.38, 0.64, 0.05, { bevel: 0.012, skip: 'back' })))
      }
      entablature(g, L, H2 - 0.85, 0.78, 0.23, level, { carved: false, ends: true })
      joists(g, L, -D, -0.23, H2 - 0.1, level, 0.6)
      terrace(g, L, H2, -D, 0.34, level)
      backs(g, L, level, M.plaster, 0xe2c9a6)
    }, (g) => farBay(g, L, { wall: 0xc8a888 })), { shadow: 2 })
  if (types.includes('arcade'))
    m.proto(n('bay-arcade'), lods((level) => (g) => {
      pavement(g, L, level, { tint: 0xfff4e2 })
      // ground arcade: brick voussoirs over the impost blocks, plastered spandrels, groin vault behind
      const spring = 4.25, r = L / 2 - 0.3, seg = [20, 10, 6][level], top = H1 - 0.12
      const spandrel = (z, flip) => {
        const p = [[0, spring]]
        for (let i = 0; i <= seg; i++) p.push([L / 2 - r * cos((PI * i) / seg), spring + r * sin((PI * i) / seg)])
        p.push([L, spring], [L, top], [0, top])
        g.shape(p, [], (a, b) => [a, b, z], flip)
      }
      g.use(M.bands, 0xe8dcc8)
      spandrel(half, false)
      if (level < 2) {
        g.use(M.plaster, 0xcdbb9f, 1, 0.55)
        spandrel(-half, true)
        g.use(M.brick, 0xf0e0d0).arch(L / 2, spring, half - 0.2, r, 0.36, 0.44, { seg, soffit: false })
        g.use(M.marble, 0xefe6d6)
        const line = []
        for (let i = 0; i <= seg; i++) line.push(i / seg)
        if (!level) g.arch(L / 2, spring, half - 0.01, r + 0.36, 0.09, 0.14, { seg })
      }
      g.use(M.plaster, 0xc4b196, 1, 0.55).surf(seg, 1, (u, v) => [L / 2 + r * cos(PI * u), spring + r * sin(PI * u), lerp(half, -half, v)], { flip: false })
      g.use(M.plaster, 0xd8c8ae, 0.9, 0.42)
      if (level < 2) g.at(L / 2, spring, (-half - D) / 2, 0, () => {
        const q = level ? 3 : 6, w = L, d = D - half, R = r
        // groin of two unequal barrels, flattened to one height
        const h = (t) => R * sqrt(max(0, 1 - t * t))
        for (const s of [-1, 1]) {
          g.surf(q * 2, q, (u, v) => { const a = lerp(-1, 1, u) * v; return [(a * w) / 2, h(a), (s * v * d) / 2] }, { flip: s < 0 })
          g.surf(q * 2, q, (u, v) => { const a = lerp(-1, 1, u) * v; return [(s * v * w) / 2, h(a), (a * d) / 2] }, { flip: s > 0 })
        }
      })
      else g.quad([0, top, -D], [L, top, -D], [L, top, -half], [0, top, -half])
      // moulded band at the upper floor
      g.use(M.marble, 0xece2d1)
      if (level < 2) g.sweep(P.prof('string', 0.3, 0.32), [[0, half], [L, half]], { y: H1 - 0.16, caps: false })
      else g.quad([0, H1 - 0.16, half + 0.18], [L, H1 - 0.16, half + 0.18], [L, H1 + 0.14, half + 0.18], [0, H1 + 0.14, half + 0.18])
      g.use(M.marblefloor, 0xd8cbb6, 1, 0.8).quad([0, H1 + 0.02, half + 0.2], [L, H1 + 0.02, half + 0.2], [L, H1 + 0.02, -D], [0, H1 + 0.02, -D])
      // upper wall: a pair of round-headed windows over a parapet, divided by a colonnette
      const o = [{ x: L * 0.29, y: H1 + 1.0, w: 1.24, h: 1.5, arch: 1 }, { x: L * 0.71, y: H1 + 1.0, w: 1.24, h: 1.5, arch: 1 }]
      g.at(0, 0, half - 0.05, 0, () => {
        g.use(M.plaster, 0xe6cfae)
        if (level < 2) {
          g.wall(L, H1, H2 - H1 - 0.25, 0.5, o, { caps: false, seg: level ? 6 : 14, mats: { back: [M.plaster, 0xc8b496], reveal: [M.plaster, 0xd8c4a6] } })
          g.use(M.brick, 0xf0dccb)
          for (const q of o) g.arch(q.x, q.y + q.h, 0.0, 0.62, 0.2, 0.05, { seg: level ? 6 : 14, soffit: false })
          g.use(M.marble, 0xefe6d6)
          for (const q of o) g.box(q.x, H1 + 0.92, -0.2, 1.44, 0.1, 0.62, { bevel: level ? 0 : 0.015 })
          if (!level) for (const q of o) g.with(M.carved, 0xefe6d6, () => g.box(q.x, H1 + 0.2, 0.0, 1.2, 0.62, 0.06, { bevel: 0.015, skip: 'back' }))
        } else {
          g.quad([0, H1, 0], [L, H1, 0], [L, H2 - 0.25, 0], [0, H2 - 0.25, 0])
          g.use(M.plaster, 0x5a4c40, 1, 0.4)
          for (const q of o) g.poly([[q.x - 0.62, q.y, 0.012], [q.x + 0.62, q.y, 0.012], [q.x + 0.62, q.y + 1.5, 0.012], [q.x + 0.4, q.y + 1.98, 0.012], [q.x, q.y + 2.12, 0.012], [q.x - 0.4, q.y + 1.98, 0.012], [q.x - 0.62, q.y + 1.5, 0.012]])
        }
        // saw-tooth brick cornice
        g.use(M.brick, 0xeeddcc)
        if (!level) { const k = 22; for (let i = 0; i < k; i++) g.at((L * (i + 0.5)) / k, H2 - 0.25, 0.02, PI / 4, () => g.box(0, 0, 0, 0.12, 0.09, 0.12)) }
        if (level < 2) g.sweep([[0, 0], [0.1, 0], [0.1, 0.05], [0.18, 0.05], [0.18, 0.11], [0.24, 0.12], [0.24, 0.17], [0, 0.17]], [[0, 0], [L, 0]], { y: H2 - 0.17, caps: false })
        else g.quad([0, H2 - 0.25, 0.14], [L, H2 - 0.25, 0.14], [L, H2, 0.2], [0, H2, 0.2])
      })
      joists(g, L, -D, -0.3, H2 - 0.1, level, 0.4)
      terrace(g, L, H2, -D, 0.34, level, { stone: M.plaster, tint: 0xe2ceb0, h: 0.8 })
      backs(g, L, level, M.plaster, 0xd0b290)
    }, (g) => {
      farBay(g, L, { wall: 0xb89a7c })
      g.use(M.plaster, 0xe2cba8).quad([0.3, H1 + 0.6, 0.27], [L - 0.3, H1 + 0.6, 0.27], [L - 0.3, H2, 0.27], [0.3, H2, 0.27])
      g.use(M.plaster, 0x5a4c40, 1, 0.4)
      for (const x of [0.29, 0.71]) g.quad([L * x - 0.55, H1 + 1, 0.29], [L * x + 0.55, H1 + 1, 0.29], [L * x + 0.55, H1 + 2.9, 0.29], [L * x - 0.55, H1 + 2.9, 0.29])
    }), { shadow: 2 })
  if (types.includes('plain'))
    // One storey on brick piers and timber lintels under a tiled lean-to; an upper room of boards and plaster behind.
    m.proto(n('bay-plain'), lods((level) => (g) => {
      const y1 = 3.9, y2 = 5.6, y3 = 8.0
      pavement(g, L, level, { mat: M.limestone, tint: 0xf6e8d0, stone: M.limestone })
      g.use(M.timber, 0xb0977a, 0.95)
      beam(g, [0, y1, 0], [L, y1, 0], 0.34, 0.34, { bevel: level ? 0 : 0.02 })
      if (level < 2) for (const s of [0.09, 0.91]) beam(g, [L * s - 0.35, y1 - 0.18, 0], [L * s + 0.35, y1 - 0.18, 0], 0.3, 0.17, { bevel: level ? 0 : 0.02 })
      // rafters and roof
      if (level < 2) for (let i = 0; i < 6; i++) g.use(M.timber, 0xa88e72, 0.8, 0.5).at((L * (i + 0.5)) / 6, y2 - 0.12, -D, 0, () => g.frame([1, 0, 0, 0, 0, 1, (y1 + 0.28 - y2 + 0.12) / (D + 0.55), 0, 0, 0, 1, 0], () => g.box(0, 0, (D + 0.55) / 2, 0.1, 0.13, D + 0.55, { skip: 'top back' })))
      g.use(M.reed, 0xb8a27e, 0.7, 0.45).quad([0, y2, -D], [L, y2, -D], [L, y1 + 0.38, 0.6], [0, y1 + 0.38, 0.6], [[0, 0], [L, 0], [L, D], [0, D]])
      A.tiled(g.use(M.rooftile, 0xf2dccb), [0, y1 + 0.44, 0.68], [L, y1 + 0.44, 0.68], [L, y2 + 0.08, -D], [0, y2 + 0.08, -D], { relief: 2 - level })
      // upper room
      g.at(0, 0, -D, 0, () => {
        const w = { x: L * 0.5, y: y2 + 0.75, w: 0.9, h: 1.0 }
        g.use(M.plasterWorn, 0xdcc6a4)
        if (level < 2) {
          g.wall(L, y2 - 0.1, y3 - y2 + 0.27, 0.3, [w], { caps: false })
          g.use(M.timber, 0x8a7058, 0.9).box(w.x, w.y - 0.09, 0.02, 1.2, 0.1, 0.2).box(w.x, w.y + 1.0, 0.0, 1.2, 0.12, 0.12)
          g.use(M.planks, 0x9a7a5a, 0.9).at(w.x - 0.47, w.y, 0.05, -0.4, () => g.box(-0.24, 0, 0, 0.47, 1.0, 0.035))
          g.use(M.plaster, 0x4a4038, 1, 0.12).quad([w.x - 1.1, w.y - 0.9, -0.7], [w.x + 1.1, w.y - 0.9, -0.7], [w.x + 1.1, w.y + 1.7, -0.7], [w.x - 1.1, w.y + 1.7, -0.7]).quad([w.x - 1.1, w.y + 1.42, -0.7], [w.x + 1.1, w.y + 1.42, -0.7], [w.x + 1.1, w.y + 1.42, -0.29], [w.x - 1.1, w.y + 1.42, -0.29])
        } else {
          g.quad([0, y2 - 0.1, 0], [L, y2 - 0.1, 0], [L, y3, 0], [0, y3, 0])
          g.use(M.timber, 0x3a2f28, 1, 0.4).quad([w.x - 0.45, w.y, 0.01], [w.x + 0.45, w.y, 0.01], [w.x + 0.45, w.y + 1, 0.01], [w.x - 0.45, w.y + 1, 0.01])
        }
      })
    }, (g) => {
      const f = (x0, x1, y0, y1, z) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
      g.use(M.bands, 0xe0d2be); f(0, L, -3.2, 0, 0.45); f(-0.3, 0.3, 0, 3.9, 0.3)
      g.use(M.plaster, 0x8a7862, 1, 0.5); f(0, L, 0, 3.9, -D + 1.4)
      g.use(M.plasterWorn, 0xdcc6a4); f(0, L, 5.5, 8, -D)
      g.use(M.rooftile, 0xf2dccb)
      g.quad([0, 4.3, 0.68], [L, 4.3, 0.68], [L, 5.6, -D], [0, 5.6, -D])
    }), { shadow: 2 })
  // ---------------------------------------------------------------- piers, party walls, steps
  const pier = (name, w, mat, tint, h) => m.proto(n(name), [
    { far: 40, build: (g) => { g.use(mat, tint); g.box(0, 0, 0, w, h, w, { bevel: 0.02, skip: 'bottom' }); g.use(M.marble, 0xe8decd).box(0, 0, 0, w * 1.25, 0.28, w * 1.25, { bevel: 0.03 }).box(0, h - 0.24, 0, w * 1.28, 0.24, w * 1.28, { bevel: 0.03 }) } },
    { far: 330, build: (g) => g.use(mat, tint).box(0, 0, 0, w, h, w, { skip: 'bottom' }) },
  ], { solid: 'box', shadow: 1 })
  pier('pier-plain', 0.62, M.brick, 0xf0e2d2, 3.92)
  const tall = H2 + 1.25
  m.proto(n('pier-tall'), [
    { far: 40, build: (g) => {
      const r = random(31), k = 19, h = tall / k
      for (let i = 0; i < k; i++) g.use(M.marble, 0xece2d0, r.range(0.9, 1)).box(0, i * h, 0, 0.8, h - 0.004, 0.8, { bevel: 0.012, skip: 'bottom' })
      g.use(M.marble, 0xf0e6d6).box(0, 0, 0, 1.0, 0.3, 1.0, { bevel: 0.03 })
      for (const y of [4.95, 6.0, 9.45]) g.box(0, y, 0, 0.96, 0.16, 0.96, { bevel: 0.03 }).box(0, y + 0.16, 0, 1.06, 0.1, 1.06, { bevel: 0.02 })
      g.box(0, tall - 0.16, 0, 1.0, 0.2, 1.0, { bevel: 0.03 })
    } },
    { far: last, build: (g) => { g.use(M.marble, 0xe8decc).box(0, 0, 0, 0.8, tall, 0.8, { skip: 'bottom' }); for (const y of [5.0, 9.5]) g.box(0, y, 0, 1.02, 0.24, 1.02, { skip: 'bottom' }) } },
  ], { solid: 'box', shadow: 1, solidScale: 0.8 })
  // Cross wall at the end of a terrace (the rear parts bring one for every bay); also closes small wedges at bends.
  m.proto(n('party'), [{ far: last, build: (g) => g.use(M.brick, 0xdccbb8).box(0, FOOT, -D - S / 2, 0.42, 6.1 - FOOT, S - 0.06, { skip: 'bottom' }) }], { shadow: false })
  // End wall of a two-storey row: closes the section of portico, terrace and roof towards a side street, with an arch to walk through.
  const end = (level) => (g) => {
    g.at(-0.55, 0, 0.36, -PI / 2, () => {}) // keeps the seed stable
    // Faces ±X; drawn as a wall of 0.55 m along −Z.
    g.at(0, 0, 0.36, PI / 2, () => {
      const len = D + 0.36
      const o = [{ x: 0.36 + D / 2 + 0.1, y: 0, w: 2.7, h: 3.1, arch: 1 }, { x: 0.36 + D / 2 + 0.1, y: H1 + 1.0, w: 1.5, h: 1.5, arch: 1 }]
      g.use(M.bands, 0xeadfcd)
      if (level < 2) {
        g.wall(len, 0, H2 + 0.1, 0.55, o, { seg: level ? 6 : 14, mats: { reveal: [M.marble, 0xe2d6c4], back: [M.plaster, 0xd4c0a0] } })
        g.use(M.marble, 0xece2d0)
        if (!level) for (const z of [0.02, -0.57]) for (const q of o) g.arch(q.x, q.y + q.h, z, q.w / 2, 0.3, 0.1, { seg: 16 })
      } else {
        g.quad([0, 0, 0], [len, 0, 0], [len, H2 + 0.1, 0], [0, H2 + 0.1, 0]).quad([len, 0, -0.55], [0, 0, -0.55], [0, H2 + 0.1, -0.55], [len, H2 + 0.1, -0.55])
        g.use(M.plaster, 0x5a4c40, 1, 0.4)
        for (const z of [0.015, -0.565]) z > 0 ? g.quad([1.4, 0, z], [4.0, 0, z], [3.9, 4.2, z], [1.5, 4.2, z]) : g.quad([4.0, 0, z], [1.4, 0, z], [1.5, 4.2, z], [3.9, 4.2, z])
      }
    })
    g.use(M.ashlar, 0xd6c8b2).box(-0.275, -3.2, 0.36 - (D + S + 0.36) / 2, 0.56, 3.2, D + S + 0.36, { skip: 'top bottom' })
    // flank of the shops
    g.use(M.bands, 0xe6d8c4).box(-0.275, 0, -D - S / 2, 0.55, H2 + 0.5, S, { skip: 'bottom' })
    g.use(M.marble, 0xe8decd).box(-0.275, H2 + 0.1, -D / 2 + 0.18, 0.62, 0.8, D + 0.42, { bevel: level ? 0 : 0.02, skip: 'bottom' })
  }
  m.proto(n('end'), [{ far: 30, build: end(0) }, { far: 110, build: end(1) }, { far: last, build: end(2) }], { shadow: 2 })
  m.proto(n('end-plain'), [{ build: (g) => {
    // gable of the shops and the raking end of the lean-to
    g.use(M.rubble, 0xe0d2bc).box(-0.2, -3.2, -D - S / 2, 0.42, 11.2, S, { skip: 'bottom' })
    for (const [x, f] of [[-0.41, false], [0.01, true]]) g.shape([[-D, 8], [-D - S, 8], [-D - S / 2, 9.35]], [], (a, b) => [x, b, a], f)
    for (const [x, f] of [[-0.41, false], [0.01, true]]) g.use(M.plasterWorn, 0xdcc6a4).shape([[-D, 3.9], [0.1, 3.9], [0.1, 4.45], [-D, 5.6]], [], (a, b) => [x, b, a], f)
  } }], { shadow: 0 })
  // Flights of 1 to MAXSTEPS steps to the street, z = 0 at the kerb: solid down into the ground, with closed ends, so that nothing shows
  // under or beside a flight that stops at a change of level.
  for (let k = 1; k <= MAXSTEPS; k++) {
    const flight = (level) => (g) => {
      const deep = -0.18 * k - 0.9, z = 0.3 * (k - 1) + 0.357, profile = [[0, deep], [z, deep]]
      for (let s = 1; s <= k; s++) {
        const c = 0.3 * (s - 1) + 0.18, y = -0.18 * s - 0.18
        if (level) g.use(M.marble, 0xe0d5c2).box(L / 2, y, c, L, 0.18, 0.36, { skip: 'bottom back left right' })
        else for (const [a, b] of s % 2 ? [[0, 0.46], [0.46, 1]] : [[0, 0.62], [0.62, 1]]) g.use(M.marble, 0xe0d5c2).box((L * (a + b)) / 2, y - (b < 1 ? 0 : 0.003), c, L * (b - a) - 0.005, 0.18, 0.36, { bevel: 0.016, skip: 'bottom back' })
      }
      for (let s = k; s > 0; s--) profile.push([0.3 * (s - 1) + 0.338, -0.18 * (s + 1)], [0.3 * (s - 1) + 0.338, -0.18 * s - 0.022])
      profile.push([0, -0.202])
      g.use(M.limestone, 0xcabda8, 0.95)
      g.shape(profile, [], (z, y) => [0.004, y, z]).shape(profile, [], (z, y) => [L - 0.004, y, z], true)
      g.quad([0, deep, z - 0.004], [L, deep, z - 0.004], [L, -0.18 * (k + 1), z - 0.004], [0, -0.18 * (k + 1), z - 0.004])
    }
    m.proto(n('steps-' + k), [{ far: 45, build: flight(0) }, { far: 330, build: flight(1) }], { shadow: false })
  }
  // ---------------------------------------------------------------- where the floor of a row changes level (x = 0 is the joint)
  // One step across the walk, top at y = 0; the clear way beside the columns stays level.
  m.proto(n('cross-step'), [
    { far: 40, build: (g) => { for (const [a, b] of [[-D - 0.01, -3.1], [-3.1, -1.55], [-1.55, -0.44]]) g.use(M.marble, 0xe0d5c2).box(0, -1.9, (a + b) / 2, 0.316, 1.9, b - a - 0.004, { bevel: 0.014, skip: 'bottom' }) } },
    { far: 330, build: (g) => g.use(M.marble, 0xe0d5c2).box(0, -1.9, (-D - 0.45) / 2, 0.316, 1.9, D - 0.43, { skip: 'bottom back' }) },
  ], { shadow: false })
  // Edge of the higher floor: a sill of marble over a closed wall.
  m.proto(n('sill'), [
    { far: 40, build: (g) => { for (const [a, b] of [[-D - 0.01, -2.4], [-2.4, 0.4]]) g.use(M.marble, 0xe6dcca).box(0, -0.2, (a + b) / 2, 0.32, 0.205, b - a - 0.004, { bevel: 0.014, skip: 'bottom' }); g.use(M.ashlar, 0xd6c8b2).box(0, -3.2, (0.4 - D) / 2, 0.31, 3.01, D + 0.4, { skip: 'bottom top' }) } },
    { far: 330, build: (g) => g.use(M.marble, 0xe0d5c2).box(0, -3.2, (0.4 - D) / 2, 0.32, 3.205, D + 0.4, { skip: 'bottom back' }) },
  ], { shadow: false })
  // Foot of the pier at a change of level: 1 m high as drawn, scaled to reach over the higher floor.
  m.proto(n('pier-foot'), [{ far: 330, build: (g) => g.use(M.marble, 0xe8decc).box(0, 0, 0, 1.08, 1, 1.08, { skip: 'bottom' }) }], { shadow: false })
  // Wall between two ceilings of different height, 1 m high as drawn.
  m.proto(n('lintel-wall'), [{ far: 330, build: (g) => g.use(M.plaster, 0xd6c6ab, 0.95, 0.7).box(0, 0, (0.3 - D) / 2, 0.42, 1, D + 0.3, {}) }], { shadow: false })
  // Transverse arch under the ends of vaults; closes what lies between the arch and the upper floor.
  const rib = (seg) => (g) => {
    const zc = (-0.3 - D) / 2, a = (D - 0.3) / 2 - 0.1, b = L / 2 - 0.3 - 0.07, y = 4.25, o = [[-D, y], [zc - a, y]]
    for (let i = 1; i < seg; i++) o.push([zc - a * cos((PI * i) / seg), y + b * sin((PI * i) / seg)])
    o.push([zc + a, y], [0.28, y], [0.28, H1], [-D, H1])
    g.use(M.plaster, 0xdccdb2, 0.95, 0.6)
    g.shape(o, [], (z, y) => [-0.24, y, z]).shape(o, [], (z, y) => [0.24, y, z], true)
    g.use(M.brick, 0xe4d2c0, 0.9, 0.5).surf(seg, 1, (u, v) => [lerp(-0.24, 0.24, v), y + b * sin(PI * u), zc - a * cos(PI * u)], { flip: true })
    g.quad([-0.24, y, -D], [0.24, y, -D], [0.24, y, zc - a], [-0.24, y, zc - a]).quad([-0.24, y, zc + a], [0.24, y, zc + a], [0.24, y, 0.28], [-0.24, y, 0.28])
  }
  m.proto(n('rib'), [{ far: 40, build: rib(20) }, { far: 330, build: rib(8) }], { shadow: false })
  // Wall with a door across the upper walk where an open gallery meets closed rooms. y = 0 is the upper floor.
  m.proto(n('gallery-wall'), [{ far: 330, build: (g) => {
    const h = H2 - H1
    g.use(M.plaster, 0xdcc8a8).box(0, 0, (0.24 - D) / 2, 0.3, h, D + 0.24, { skip: 'bottom' })
    for (const s of [-1, 1]) { const x = s * 0.156, z = (e) => -D / 2 + s * -e; g.use(M.planks, 0x76583f, 0.9, 0.6).quad([x, 0, z(-0.45)], [x, 0, z(0.45)], [x, 2.05, z(0.45)], [x, 2.05, z(-0.45)]); g.use(M.marble, 0xe6dccb).box(s * 0.16, 2.05, -D / 2, 0.08, 0.16, 1.3) }
  } }], { shadow: false })
  // The same over a lean-to: a board between the higher and the lower roof, hung from the eave of the higher one and pitched like it. 1 m high as drawn.
  m.proto(n('barge'), [{ far: 330, build: (g) => g.use(M.planks, 0x9a7e62, 0.9).box(0, -1, -2.77, 0.09, 1, 5.54) }], { shadow: false })
  const kinds = rears(m, n, { L, D, S, H2 })
  if (shops) registerShops(m, n)
  return { L, D, S, n, ...kinds }
}

// ------------------------------------------------------------------ shops

const pots = [
  [[0.05, 0], [0.09, 0.02], [0.16, 0.16], [0.15, 0.26], [0.07, 0.34], [0.06, 0.4], [0.085, 0.42]],
  [[0.08, 0], [0.13, 0.03], [0.17, 0.12], [0.18, 0.15]],
  [[0.05, 0], [0.1, 0.06], [0.12, 0.2], [0.075, 0.3], [0.05, 0.34], [0.07, 0.36]],
  [[0.09, 0], [0.15, 0.1], [0.19, 0.24], [0.17, 0.36], [0.1, 0.43], [0.12, 0.47]],
]
export const pot = (g, k, x, y, z, s, level) => g.lathe(level ? pots[k].filter((_, i) => i % 2 === 0) : [...pots[k], [pots[k].at(-1)[0] * 0.8, pots[k].at(-1)[1]], [pots[k].at(-1)[0] * 0.7, pots[k].at(-1)[1] * 0.75]], { x, y, z, seg: level ? 7 : 16, crease: 1 }) && g
/** Byzantine globular amphora (Günsenin I): 0.45 m high, short neck, two handles. */
export function amphora(g, x, y, z, s, level, { yaw = 0, pitch = 0, roll = 0, tint = 0xe8c4a0 } = {}) {
  g.use(M.terracotta, tint).at(x, y, z, yaw, () => {
    g.lathe(level ? [[0.02, 0], [0.18, 0.12], [0.19, 0.3], [0.06, 0.46], [0.07, 0.54]] : [[0.02, 0], [0.09, 0.03], [0.16, 0.1], [0.195, 0.2], [0.19, 0.3], [0.13, 0.41], [0.06, 0.46], [0.05, 0.5], [0.07, 0.535], [0.055, 0.54], [0.04, 0.5]], { seg: level ? 7 : 16, crease: 1.2 })
    if (!level) for (const s of [-1, 1]) g.tube([[s * 0.15, 0.36, 0], [s * 0.17, 0.46, 0], [s * 0.12, 0.52, 0], [s * 0.055, 0.5, 0]], 0.016, { seg: 5, caps: false })
  }, { scale: s, pitch, roll })
  return g
}
export function basket(g, x, y, z, r, h, level, fill = null) {
  g.use(M.reed, 0xd2b483, 0.9).lathe([[r * 0.78, 0], [r * 0.95, h * 0.5], [r, h], [r * 1.05, h + 0.02], [r * 0.94, h + 0.02], [r * 0.9, h * 0.8]], { x, y, z, seg: level ? 8 : 18 })
  if (!fill) return g
  const [mat, tint, size] = fill
  if (level) return g.use(mat, tint, 0.9).lathe([[r * 0.93, h * 0.85], [r * 0.5, h * 1.12], [0, h * 1.2]], { x, y, z, seg: 8, crease: 2 })
  if (size < 0.02) return g.use(mat, tint).lathe([[r * 0.94, h * 0.86], [r * 0.7, h * 1.04], [r * 0.3, h * 1.18], [0, h * 1.2]], { x, y, z, seg: 16, crease: 2 })
  const q = g.rand
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, d = sqrt(i / 26) * (r * 0.86), c = 0.78 + 0.3 * q()
    g.use(mat, tint, c).ball(x + sin(a) * d, y + h * 0.92 + (1 - (d / r) ** 2) * size * 1.3, z + cos(a) * d, size * (0.85 + q() * 0.3), { seg: 8, sy: 0.85 })
  }
  return g
}
const dyes = [0x8c2f2a, 0x2f4a6b, 0xc79a3c, 0x5c2a4a, 0x46603c, 0xe8dcc4, 0xa4562e, 0x34505a]
const plain = 0xdcc8a6

function registerShops(m, n) {
  const W = L - 0.42, z0 = -D, z1 = -D - S + 0.1
  // The shell: front wall with a wide opening and a mezzanine window, inside walls, floor, ceiling.
  const shell = (g, level, { arch = false, tint = plain, shut = false, inner = 0xcdb898, lintel = true } = {}) => {
    const w = 2.5, x = L / 2, h = arch ? 2.35 : 2.95
    const o = [{ x, y: 0, w, h, arch: arch ? 1 : 0 }, { x, y: 4.35, w: 0.85, h: 0.75 }]
    g.at(0, 0, z0, 0, () => {
      g.use(M.plaster, tint, 1, 0.6)
      if (level < 2) {
        g.wall(L, 0, H1 - 0.05, 0.38, o, { caps: false, seg: level ? 6 : 14, mats: { reveal: [M.plaster, tint, 0.95, 0.55], back: [M.plaster, inner, 1, 0.4] } })
        // painted dado, threshold with the groove for the shutters, timber or stone lintel
        g.use(M.plaster, 0xa8584a, 1, 0.6)
        for (const [a, b] of [[0, x - w / 2 - 0.02], [x + w / 2 + 0.02, L]]) g.quad([a, 0, 0.006], [b, 0, 0.006], [b, 1.05, 0.006], [a, 1.05, 0.006])
        g.use(M.marble, 0xd8ccb8, 1, 0.7).box(x, 0, -0.19, w, 0.09, 0.42, { bevel: level ? 0 : 0.015 })
        if (!arch && lintel) beam(g.use(M.timber, 0xb89c7c, 1, 0.7), [x - w / 2 - 0.35, h, 0.02], [x + w / 2 + 0.35, h, 0.02], 0.12, 0.26, { bevel: level ? 0 : 0.015 })
        if (arch && !level) g.use(M.brick, 0xe8d6c4, 1, 0.6).arch(x, h, 0.0, w / 2, 0.24, 0.05, { seg: 16, soffit: false })
        g.use(M.iron, 0x4a4038, 1, 0.5)
        for (let i = 1; i < 5; i++) g.box(x - 0.425 + i * 0.17, 4.35, -0.12, 0.022, 0.75, 0.022, { skip: 'top bottom' })
      } else {
        g.quad([0, 0, 0], [x - w / 2, 0, 0], [x - w / 2, H1 - 0.1, 0], [0, H1 - 0.1, 0]).quad([x + w / 2, 0, 0], [L, 0, 0], [L, H1 - 0.1, 0], [x + w / 2, H1 - 0.1, 0]).quad([x - w / 2, h + 0.3, 0], [x + w / 2, h + 0.3, 0], [x + w / 2, H1 - 0.1, 0], [x - w / 2, H1 - 0.1, 0])
        if (shut) return
        g.use(M.plaster, 0x6a5a48, 1, 0.22).quad([x - w / 2, 0, -1.2], [x + w / 2, 0, -1.2], [x + w / 2, h + 0.3, -1.2], [x - w / 2, h + 0.3, -1.2])
        // sides and ceiling, or one would look past the back at an angle
        const p = x - w / 2, q = x + w / 2, t = h + 0.3
        g.quad([p, 0, 0], [p, 0, -1.2], [p, t, -1.2], [p, t, 0]).quad([q, 0, -1.2], [q, 0, 0], [q, t, 0], [q, t, -1.2]).quad([p, t, -1.2], [q, t, -1.2], [q, t, 0], [p, t, 0])
      }
    })
    if (level > 1) return
    // dark loft behind the grated window
    g.use(M.plaster, 0x4a4038, 1, 0.1).quad([x - 1.1, 3.95, z0 - 1.0], [x + 1.1, 3.95, z0 - 1.0], [x + 1.1, H1 - 0.05, z0 - 1.0], [x - 1.1, H1 - 0.05, z0 - 1.0]).quad([x - 1.1, H1 - 0.06, z0 - 1.0], [x + 1.1, H1 - 0.06, z0 - 1.0], [x + 1.1, H1 - 0.06, z0 - 0.3], [x - 1.1, H1 - 0.06, z0 - 0.3])
    const y = 3.9, a = 0.2, b = L - 0.2
    g.use(M.plaster, inner, 1, 0.42)
    g.quad([a, 0, z1], [b, 0, z1], [b, y, z1], [a, y, z1])
    g.use(M.plaster, inner, 1, 0.48)
    g.quad([a, 0, z0 - 0.38], [a, 0, z1], [a, y, z1], [a, y, z0 - 0.38]).quad([b, 0, z1], [b, 0, z0 - 0.38], [b, y, z0 - 0.38], [b, y, z1])
    g.use(M.marblefloor, 0xc4b298, 1, 0.55).quad([a, 0.005, z0 - 0.3], [b, 0.005, z0 - 0.3], [b, 0.005, z1], [a, 0.005, z1])
    g.use(M.planks, 0x9a8068, 0.7, 0.22).quad([a, y, z1], [b, y, z1], [b, y, z0 - 0.38], [a, y, z0 - 0.38])
    if (!level) for (let i = 0; i < 4; i++) g.use(M.timber, 0x9a8068, 0.75, 0.24).box(L * (0.16 + i * 0.227), y - 0.18, (z0 + z1) / 2 - 0.2, 0.15, 0.18, S - 0.5, { skip: 'top front back' })
  }
  // Fold-back plank shutters on both sides of the opening.
  const leaves = (g, level, tint) => {
    for (const s of [-1, 1]) g.at(L / 2 + s * 1.27, 0.09, z0 + 0.03, s * -0.12, () => {
      for (let i = 0; i < (level ? 1 : 3); i++) g.use(M.planks, tint, 0.88 + 0.08 * ((i * 7) % 3), 0.6).box(s * (level ? 0.27 : 0.09 + i * 0.18), 0, 0.03, level ? 0.54 : 0.172, 2.75, 0.045, { bevel: level ? 0 : 0.006 })
      if (!level) for (const y of [0.4, 2.2]) g.use(M.iron, 0x6a5a4c, 1, 0.6).box(s * 0.27, y, 0.058, 0.5, 0.05, 0.012)
    })
  }
  const counter = (g, level, len = 1.55, x = L / 2 - 0.45, { top = M.marble, tint = 0xe2d8c6 } = {}) => {
    g.use(M.plaster, 0xb86a52, 1, 0.6).box(x, 0, z0 - 0.42, len, 0.86, 0.55, { bevel: level ? 0 : 0.02 })
    g.use(top, tint, 1, 0.75).box(x, 0.86, z0 - 0.4, len + 0.1, 0.075, 0.68, { bevel: level ? 0 : 0.012 })
    return 0.935
  }
  const shelves = (g, level, z, ys, len = W - 0.5, x = L / 2) => {
    for (const y of ys) {
      g.use(M.planks, 0xa2845f, 0.85, 0.45).at(x, y, z, PI / 2, () => g.box(0, 0, 0, 0.36, 0.04, len))
      if (!level) for (const s of [-0.42, 0, 0.42]) g.use(M.timber, 0x8f7458, 0.85, 0.4).box(x + s * len, y - 0.16, z - 0.06, 0.05, 0.16, 0.2)
    }
  }
  const kinds = [[M.terracotta, 0xc4c25a, 0.035], [M.terracotta, 0x5a2a3a, 0.028], [M.terracotta, 0xb0442e, 0.042], [M.gravel, 0xf0d8a0, 0.01], [M.terracotta, 0x6a7a3a, 0.018], [M.gravel, 0xc89858, 0.01], [M.terracotta, 0xd89850, 0.05], [M.terracotta, 0xf0e8d0, 0.03]]
  const loaf = (g, level, r, x, yy, z) => g.use(M.terracotta, r.pick([0xe8b070, 0xd89a58, 0xf0c080]), r.range(0.85, 1), 0.75).lathe(level ? [[0.12, 0], [0.1, 0.06], [0, 0.075]] : [[0.1, 0], [0.128, 0.02], [0.12, 0.05], [0.08, 0.072], [0.03, 0.066], [0, 0.058]], { x, y: yy, z, seg: level ? 7 : 14, crease: 2 })
  const shops = {
    pottery: (g, level) => {
      shell(g, level, { tint: 0xe0c8a0 })
      if (level > 1) return
      const r = random(5), y = counter(g, level)
      shelves(g, level, z1 + 0.22, [0.8, 1.45, 2.1])
      for (const h of [0.84, 1.49, 2.14]) for (let i = 0; i < (level ? 7 : 11); i++) { const c = r.pick([0xe0a070, 0xd08a5a, 0xf0d8b0, 0x9ab08a, 0xe8c890]); g.use(M.terracotta, c, 0.95, 0.5); pot(g, r.int(4), 0.55 + i * (level ? 0.4 : 0.25), h, z1 + 0.22 + r.range(-0.03, 0.05), 1, level) }
      for (let i = 0; i < 7; i++) { g.use(M.terracotta, r.pick([0xe0a070, 0xf0d8b0, 0x9ab08a, 0xd8b070]), 1, 0.75); pot(g, r.int(4), L / 2 - 1.1 + i * 0.22, y, z0 - 0.4 + r.range(-0.16, 0.16), 1, level) }
    },
    cloth: (g, level) => {
      shell(g, level, { arch: true, tint: 0xe6d6b8 })
      if (level > 1) return
      const r = random(6), y = counter(g, level, 1.7, L / 2 - 0.35, { top: M.planks, tint: 0xb8976c })
      shelves(g, level, z1 + 0.24, [0.7, 1.2, 1.7, 2.2])
      for (const h of [0.74, 1.24, 1.74, 2.24]) for (let i = 0; i < 6; i++) for (let k = 0; k < (level ? 1 : 3); k++) g.use(M.cloth, r.pick(dyes), 0.9, 0.5).box(0.62 + i * 0.49, h + k * 0.1, z1 + 0.26, r.range(0.36, 0.44), level ? 0.28 : 0.095, r.range(0.26, 0.33), { bevel: level ? 0 : 0.03 })
      for (let i = 0; i < 5; i++) g.use(M.cloth, r.pick(dyes), 1, 0.8).at(L / 2 - 1.05 + i * 0.3, y + 0.07, z0 - 0.4, r.range(-0.1, 0.1), () => g.lathe([[0.0, 0], [0.07, 0], [0.07, 0.56], [0, 0.56]], { seg: level ? 6 : 14 }), { pitch: PI / 2 - 0.0001 })
    },
    bread: (g, level) => {
      shell(g, level, { tint: 0xe8ccA0 })
      if (level > 1) return
      const r = random(7), y = counter(g, level, 1.8, L / 2 - 0.3)
      for (let i = 0; i < 14; i++) loaf(g, level, r, L / 2 - 1.05 + (i % 7) * 0.25, y + (i > 9 ? 0.07 : 0), z0 - 0.52 + (i > 6 ? 0.26 : 0) + r.range(-0.02, 0.02))
      // domed oven against the back wall
      g.use(M.brick, 0xd8b8a0, 1, 0.45).lathe([[1.0, 0], [1.0, 0.85], [0.92, 1.25], [0.62, 1.62], [0.2, 1.78], [0, 1.8]], { x: L / 2 + 0.3, z: z1 + 1.03, seg: level ? 9 : 20, crease: 1 })
      g.use(M.brick, 0x2a1a12, 1, 0.15).at(L / 2 + 0.3, 0.9, z1 + 2.04, 0, () => g.poly([[-0.26, 0, 0], [0.26, 0, 0], [0.26, 0.2, 0], [0.13, 0.36, 0], [-0.13, 0.36, 0], [-0.26, 0.2, 0]]))
      g.use(M.flame, 0x5a1c08).at(L / 2 + 0.3, 0.92, z1 + 2.048, 0, () => g.poly([[-0.18, 0, 0], [0.18, 0, 0], [0.1, 0.07, 0], [-0.08, 0.08, 0]]))
      g.use(M.planks, 0xb09470, 0.9, 0.5).at(0.55, 0, z1 + 0.5, 0, () => g.box(0, 0, 0, 0.07, 2.3, 0.03).box(0, 2.3, 0, 0.3, 0.5, 0.025), { pitch: -0.12 })
      for (const x of [0.7, 1.15]) g.use(M.cloth, 0xd8c8a4, 0.85, 0.45).lathe([[0.2, 0], [0.27, 0.12], [0.26, 0.45], [0.16, 0.6], [0.09, 0.66], [0.13, 0.74]], { x: L - x + 0.3, z: z1 + 0.55 + x * 0.6, seg: level ? 7 : 12, crease: 1.4 })
    },
    metal: (g, level) => {
      shell(g, level, { arch: true, tint: 0xd8c2a0, inner: 0xa8937a })
      if (level > 1) return
      const r = random(8), y = counter(g, level, 1.6)
      shelves(g, level, z1 + 0.22, [1.0, 1.7], W - 0.6)
      const vessel = (x, yy, z, s, k) => g.use(M.bronze, r.pick([0xffc890, 0xf0b070, 0xe8c088, 0xffd8a0]), 1, 0.7).at(x, yy, z, 0, () => pot(g, k, 0, 0, 0, 1, level), { scale: s })
      for (const h of [1.04, 1.74]) for (let i = 0; i < 9; i++) vessel(0.6 + i * 0.3, h, z1 + 0.22, r.range(0.7, 1.15), r.int(4))
      for (let i = 0; i < 6; i++) vessel(L / 2 - 1.05 + i * 0.25, y, z0 - 0.4 + r.range(-0.15, 0.15), r.range(0.6, 0.95), r.int(4))
      // pans and jugs on hooks from the lintel
      for (let i = 0; i < 7; i++) { const x = 0.75 + i * 0.37, h = 2.9 - r() * 0.3; g.use(M.iron, 0x5a4c40).tube([[x, 3.15, z0 + 0.14], [x, h, z0 + 0.14]], 0.006, { seg: 3, caps: false }); g.use(M.bronze, r.pick([0xffc890, 0xf0b070]), 1, 0.8).at(x, h - 0.16, z0 + 0.14, r() * 3, () => g.lathe([[0, -0.02], [0.13, 0], [0.15, 0.05], [0.14, 0.05], [0.11, 0.01], [0, 0]], { seg: level ? 8 : 18, crease: 1 }), { pitch: PI / 2 }) }
      // hearth and anvil
      g.use(M.brick, 0x9a7a68, 0.8, 0.4).box(0.95, 0, z1 + 0.6, 1.2, 0.8, 0.9, { bevel: level ? 0 : 0.02 })
      g.use(M.flame, 0x481404).box(0.95, 0.78, z1 + 0.6, 0.4, 0.05, 0.3)
      g.use(M.timber, 0x8a7058, 0.8, 0.5).cyl(2.35, 0, z1 + 1.6, 0.24, 0.55, { seg: level ? 7 : 14 })
      g.use(M.iron, 0xa09488, 1, 0.6).box(2.35, 0.55, z1 + 1.6, 0.16, 0.14, 0.16).box(2.35, 0.69, z1 + 1.6, 0.42, 0.1, 0.17, { bevel: 0.015 })
    },
    wine: (g, level) => {
      shell(g, level, { tint: 0xdcb890, inner: 0xb89a7c })
      if (level > 1) return
      const r = random(9), y = counter(g, level, 1.5, L / 2 - 0.5)
      for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) amphora(g, 0.55 + i * 0.4 + (row % 2) * 0.2, 0.02 + row * 0.42, z1 + 0.35 + row * 0.03, 1.02, level, { yaw: r() * 3, tint: r.pick([0xe8c4a0, 0xe0b48c, 0xf0d2ac]) })
      for (let i = 0; i < 4; i++) { g.use(M.terracotta, 0xd89868, 1, 0.75); pot(g, 2, L / 2 - 1 + i * 0.24, y, z0 - 0.36, 1, level) }
    },
    grocer: (g, level) => {
      shell(g, level, { tint: 0xe2d0ac })
      if (level > 1) return
      const r = random(10), y = counter(g, level, 1.4, L / 2 - 0.55, { top: M.planks, tint: 0xb8976c })
      for (let i = 0; i < 4; i++) basket(g, L / 2 - 1.05 + i * 0.32, y, z0 - 0.4, 0.14, 0.1, level, kinds[(i * 3 + 1) % 8])
      for (const x of [0.6, 1.1, 2.7]) g.use(M.cloth, r.pick([0xd8c8a4, 0xc8b48c]), 0.9, 0.45).lathe([[0.2, 0], [0.28, 0.12], [0.27, 0.42], [0.2, 0.56], [0.24, 0.6], [0.16, 0.54], [0, 0.55]], { x, z: z1 + 0.5, seg: level ? 7 : 12, crease: 1.4 })
      // strings of garlic and onions
      for (const x of [0.35, L - 0.35]) for (let i = 0; i < (level ? 5 : 12); i++) g.use(M.terracotta, i % 2 ? 0xf0e4d0 : 0xd8905c, 1, 0.75).ball(x + 0.03 * sin(i * 2), 2.75 - i * (level ? 0.16 : 0.068), z0 + 0.09 + 0.03 * cos(i * 2), 0.036, { seg: 6 })
    },
    shut: (g, level) => {
      shell(g, level, { tint: 0xdac4a4, shut: true })
      const x = L / 2
      if (level > 1) return g.use(M.planks, 0x8a6a4c, 0.85, 0.6).quad([x - 1.25, 0, z0 - 0.05], [x + 1.25, 0, z0 - 0.05], [x + 1.25, 3.25, z0 - 0.05], [x - 1.25, 3.25, z0 - 0.05])
      for (let i = 0; i < 10; i++) g.use(M.planks, 0x96745a, 0.8 + 0.12 * ((i * 5) % 4) / 3, 0.65).box(x - 1.125 + i * 0.25, 0.09, z0 - 0.14, 0.244, 2.86, 0.05, { bevel: level ? 0 : 0.006 })
      for (const y of [0.75, 2.05]) g.use(M.timber, 0x8a7058, 0.85, 0.65).box(x, y, z0 - 0.07, 2.5, 0.14, 0.08, { bevel: level ? 0 : 0.012 })
      if (!level) g.use(M.iron, 0x6a5a4c).box(x, 1.28, z0 - 0.09, 0.16, 0.22, 0.05, { bevel: 0.01 })
    },
  }
  const shutters = { pottery: 0x8f6a48, bread: 0x7c5c40, wine: 0x8f6a48, grocer: 0x6c5a44 }
  // What stands out in the walk in front of the shops: stacked bowls and big jars, cloth on a pole, baskets of loaves, a stand of baskets.
  const goods = {
    pottery: (g, level) => {
      for (const [x, k] of [[0.42, 6], [0.72, 4]]) for (let i = 0; i < k; i++) g.use(M.terracotta, 0xdc9c68, 0.9 + 0.03 * i, 0.75).lathe([[0, 0], [0.07, 0], [0.16, 0.05], [0.18, 0.085], [0.165, 0.085], [0.13, 0.05], [0.05, 0.03]], { x, y: 0.0 + i * 0.036, z: z0 + 0.32, seg: level ? 8 : 18, crease: 1 })
      amphora(g, L - 0.5, 0, z0 + 0.36, 1.5, level, { yaw: 0.4 })
      amphora(g, L - 0.95, 0, z0 + 0.3, 1.25, level, { yaw: 1.2, tint: 0xf0d0a8 })
    },
    cloth: (g, level) => {
      // lengths of cloth hung from a pole across the opening
      g.use(M.timber, 0x9c7f5e, 0.9, 0.7).tube([[0.35, 3.05, z0 + 0.3], [L - 0.35, 3.05, z0 + 0.3]], 0.03, { seg: 6 })
      for (const [x, w, h, c] of [[0.62, 0.5, 1.95, 0], [L - 0.95, 0.42, 1.55, 2], [L - 0.5, 0.36, 2.1, 1]]) {
        const f = (o) => (u, v) => [x + (u - 0.5) * w * (1 - 0.12 * v), 3.07 - v * h, z0 + 0.3 + o + 0.035 * sin(u * 19 + v * 2) * (0.3 + v)]
        g.use(M.cloth, dyes[c], 1, 0.85).surf(level ? 6 : 18, level ? 2 : 8, f(0.012), { flip: true }).surf(level ? 6 : 18, level ? 2 : 8, f(-0.012))
        g.use(M.cloth, 0xe0c070, 1, 0.85).surf(level ? 6 : 18, 1, (u, v) => f(0.018)(u, 0.9 + v * 0.06), { flip: true })
      }
    },
    bread: (g, level) => {
      const r = random(70)
      for (const [x, z] of [[0.55, z0 + 0.38], [L - 0.62, z0 + 0.4]]) { basket(g, x, 0, z, 0.3, 0.34, level); for (let i = 0; i < 9; i++) loaf(g, level, r, x + sin(i * 2.4) * 0.16, 0.3 + (i > 5 ? 0.07 : 0), z + cos(i * 2.4) * 0.16) }
    },
    wine: (g, level) => {
      const r = random(90)
      for (let i = 0; i < 3; i++) amphora(g, 0.45 + i * 0.36, 0, z0 + 0.32 + (i % 2) * 0.1, 1.05, level, { yaw: r() * 3, roll: i === 2 ? 0.08 : 0 })
      g.use(M.planks, 0xa08058, 0.85, 0.6).at(L - 0.75, 0.42, z0 + 0.42, PI / 2, () => g.box(0, 0, 0, 0.32, 0.05, 1.1, { bevel: 0.01 })); for (const s of [-0.42, 0.42]) g.use(M.timber, 0x8a7058, 0.8, 0.6).box(L - 0.75 + s, 0, z0 + 0.42, 0.06, 0.42, 0.28)
    },
    grocer: (g, level) => {
      // a stepped stand of baskets in front of the shop
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { const x = 0.5 + i * 0.9 + (row ? 0 : 0.02), z = z0 + 0.72 - row * 0.45; if (row) g.use(M.planks, 0xa08058, 0.8, 0.7).box(x, 0, z, 0.86, 0.36, 0.42); basket(g, x, row * 0.36, z, 0.24, 0.2, level, kinds[(row * 4 + i) % 8]) }
    },
  }
  for (const [name, f] of Object.entries(shops)) {
    const all = (level) => (g) => { f(g, level); if (level < 2) { if (shutters[name]) leaves(g, level, shutters[name]); goods[name]?.(g, level) } }
    m.proto(n('shop-' + name), [{ far: 16, build: all(0) }, { far: 60, build: all(1) }, { far: near[2], build: all(2) }], { shadow: 2 })
  }
  // The house door beside steps that cross the walk: stairs to the upper floor behind it. Door on the right (a) or on the left (b).
  for (const [name, x] of [['stair-a', L - 0.78], ['stair-b', 0.78]]) {
    const door = (level) => (g) => {
      const wall = (z, a, b, y0, y1) => g.quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]), w = 0.46, h = 2.15
      const front = (y0, y1, mat, tint, z) => { g.use(mat, tint, 1, 0.6); wall(z, 0, x - w, y0, y1); wall(z, x + w, L, y0, y1) }
      g.use(M.plaster, 0xe0ccaa, 1, 0.6)
      if (level > 1) wall(z0, 0, L, 0, H1)
      else {
        front(0, h, M.plaster, 0xe0ccaa, z0); wall(z0, 0, L, h, H1)
        front(0, 1.05, M.plaster, 0xa8584a, z0 + 0.006)
        g.use(M.marble, 0xdcd2c0, 1, 0.6)
        for (const s of [-1, 1]) g.box(x + s * (w + 0.06), 0, z0 - 0.08, 0.2, h, 0.32, { bevel: level ? 0 : 0.012, skip: 'back' })
        g.box(x, h, z0 - 0.06, 2 * w + 0.5, 0.2, 0.34, { bevel: level ? 0 : 0.015, skip: 'back' }).box(x, -0.02, z0 - 0.1, 2 * w, 0.1, 0.4, { skip: 'back bottom' })
        for (const [a, b, y, k] of [[0, x - w - 0.16, 1.05, 0], [x + w + 0.16, L, 1.05, 0]]) if (b - a > 0.1) g.box((a + b) / 2, y, z0 + 0.02, b - a, 0.07, 0.06, { skip: 'left right back' })
        g.use(M.plaster, 0xb8a68a, 0.8, 0.35).box(x, h + 0.62, z0 + 0.008, 0.5, 0.62, 0.02, { skip: 'back' })
        g.use(M.timber, 0x2a221c, 1, 0.3).quad([x - 0.2, h + 0.68, z0 + 0.021], [x + 0.2, h + 0.68, z0 + 0.021], [x + 0.2, h + 1.18, z0 + 0.021], [x - 0.2, h + 1.18, z0 + 0.021])
      }
      const zd = level > 1 ? z0 + 0.01 : z0 - 0.17
      if (level) return g.use(M.planks, 0x7c5e44, 0.9, 0.55).quad([x - w, 0.06, zd], [x + w, 0.06, zd], [x + w, h, zd], [x - w, h, zd])
      for (let i = 0; i < 4; i++) g.use(M.planks, 0x7c5e44, 0.85 + 0.05 * ((i * 3) % 4), 0.55).box(x - w + (i + 0.5) * (w / 2), 0.08, zd, w / 2 - 0.006, h - 0.08, 0.05, { bevel: 0.006, skip: 'back' })
      for (const y of [0.45, 1.7]) { g.use(M.iron, 0xa89c8c, 1, 0.6).box(x, y, zd + 0.032, 2 * w - 0.06, 0.06, 0.014, { skip: 'back' }); for (let i = 0; i < 4; i++) g.ball(x - w + (i + 0.5) * (w / 2), y + 0.03, zd + 0.045, 0.02, { seg: 6 }) }
      g.use(M.bronze, 0xe0b070).at(x + 0.28, 1.12, zd + 0.04, 0, () => g.lathe([[0.05, -0.008], [0.066, 0], [0.05, 0.008], [0.04, 0], [0.05, -0.008]], { seg: 12 }), { pitch: PI / 2 })
    }
    m.proto(n(name), [{ far: 20, build: door(0) }, { far: 70, build: door(1) }, { far: near[2], build: door(2) }], { shadow: false })
  }
  // plain wall for bays without a shop
  m.proto(n('blank'), [
    { far: 60, build: (g) => { g.use(M.plaster, 0xe0ccaa, 1, 0.6).quad([0, 0, -D], [L, 0, -D], [L, H1, -D], [0, H1, -D]); g.use(M.plaster, 0xa8584a, 1, 0.6).quad([0, 0, -D + 0.006], [L, 0, -D + 0.006], [L, 1.05, -D + 0.006], [0, 1.05, -D + 0.006]); g.use(M.marble, 0xe4d9c6, 1, 0.6).box(L / 2, 1.05, -D + 0.02, L, 0.07, 0.06, { skip: 'left right back' }) } },
    { far: near[2], build: (g) => g.use(M.plaster, 0xe0ccaa, 1, 0.6).quad([0, 0, -D], [L, 0, -D], [L, H1, -D], [0, H1, -D]) },
  ], { shadow: false })
}
export const shopNames = ['pottery', 'cloth', 'bread', 'metal', 'wine', 'grocer', 'shut']

/** Colliders of one bay in its own frame (call inside g.at of the bay). open: shop can be entered. */
export function bayCollider(g, len, { shop = null, depth = 1.2, upper = false } = {}) {
  const z = -D, zb = -D - S + 0.1
  g.quad([0, 0, 0.45], [len, 0, 0.45], [len, 0, zb], [0, 0, zb])
  const v = (a, b, h = 3) => g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]])
  if (!shop || shop === 'shut') return v([0, z], [len, z])
  const x0 = (len - 2.5) / 2, x1 = len - x0
  v([0, z], [x0, z]); v([x1, z], [len, z]); 
  v([0.2, z], [0.2, zb]); v([len - 0.2, z], [len - 0.2, zb]); v([0, zb], [len, zb])
  // the counter leaves a way in on the right-hand side
  v([x0, z - 0.12], [x0 + 1.47, z - 0.12], 1); v([x0 + 1.47, z - 0.12], [x0 + 1.47, z - 0.72], 1); v([x0 + 1.47, z - 0.72], [x0, z - 0.72], 1)
}
