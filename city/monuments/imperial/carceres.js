// The starting gates at the north end: twelve vaulted stalls, a passage in the middle, the gilded horses above it.
//
// Nothing stands today. Number and place of the gates, the passage and the slight curve: Golvin & Fauquet 2007, Dagron 2011.
// The horses "with curved necks" over the gates: Niketas Choniates, De signis; they are usually taken to be the four now in Venice.
// The storey over the gates, the end towers and all details of the front are conjecture after Roman circuses and the Istanbul drawings.
// The front bows by 3 m, its ends nearer to the track; the back is straight. R = back wall, F = front at the middle.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, lerp, max, min, random, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { S } from './cavea.js'
import { chariot } from './props.js'
import { drawSculpture } from './sculpture.js'
import { OLD, STONE, WHITE, band, hipped, lods, patch, statue, vary, wallOn } from './stone.js'

export const C = { F: -203, R: -214.6, bow: 3, half: 40, gate: 2.6, spring: 4.2, ent: 7.0, up: 8.05, top: S.promY, attic: 14.7 }
const { F, R } = C
const slide = (x, z) => C.bow * min(1, abs(x) / C.half) ** 2 * ((z - R) / (F - R))
const bow = (g, fn, step = 1.6) => g.warp(([x, y, z]) => [x, y, z + slide(x, z)], step, fn)
/** Place for an instance standing before the bowed front. */
const spot = (x, z) => [x, z + slide(x, z), -Math.atan2(2 * C.bow * min(1, abs(x) / C.half) * Math.sign(x), C.half)]
export const stalls = [-1, 1].flatMap((s) => [0, 1, 2, 3, 4, 5].map((i) => s * (6.0 + 5.5 * i))).sort((a, b) => a - b)
const piers = [-1, 1].flatMap((s) => [3.25, 8.75, 14.25, 19.75, 25.25, 30.75, 36.25].map((x) => s * x))
const openStalls = [-11.5, 6.0, 22.5]
const W = 2.1, IW = 2.25, SP = 3.6

function front(g, level) {
  const r = random(17), fine = level === 0, seg = fine ? 18 : 7, bev = fine ? 0.016 : 0
  g.use(M.marble, 0xe9dfcd)
  wallOn(g, 'x', 1, -C.half, C.half, F, 0, C.up, 1, [...stalls.map((x) => ({ x, y: 0, w: W * 2, h: SP, arch: 1 })), { x: 0, y: 0, w: C.gate * 2, h: C.spring, arch: 1 }], { seg, caps: false, mats: { reveal: [M.proconnesian, 0xd6ccba], back: [M.plasterWorn, 0xd2c6b2] } })
  for (const x of stalls) if (fine) g.use(M.marble, vary(r, WHITE, 0.05)).arch(x, SP, F + 0.02, W, 0.36, 0.16, { seg: 22 }).box(x, SP + W - 0.05, F + 0.08, 0.42, 0.62, 0.3, { bevel: 0.03 })
  if (fine) g.use(M.marble, WHITE).arch(0, C.spring, F + 0.03, C.gate, 0.42, 0.2, { seg: 28 })
  for (const x of piers) {
    const w = abs(x) < 4 ? 1.24 : 1.22
    g.use(M.marble, vary(r, OLD, 0.06)).box(x, 0, F + 0.62, w, 0.16, 1.24, { bevel: bev, skip: 'bottom back' }).box(x, 0.16, F + 0.6, w - 0.16, 0.62, 1.08, { bevel: bev, skip: 'bottom back top' }).box(x, 0.78, F + 0.62, w, 0.14, 1.24, { bevel: fine ? 0.03 : 0, skip: 'back' })
    if (fine) g.use(M.marble, WHITE).box(x, SP - 0.12, F + 0.04, w + 0.14, 0.2, 0.16, { bevel: 0.03, skip: 'back' }).box(x, 0.92, F + 0.03, w - 0.36, 5.6, 0.1, { bevel: 0.015, skip: 'back' }).box(x, 6.5, F + 0.05, w - 0.2, 0.44, 0.18, { bevel: 0.05, skip: 'back' })
  }
  // entablature carried by the columns
  g.use(M.marble, 0xe6dcc9).box(0, C.ent, F + 0.49, C.half * 2, C.up - C.ent, 0.98, { skip: 'left right back' })
  const line = [[-C.half, F + 0.98], [C.half, F + 0.98]]
  if (fine) {
    g.use(M.marble, WHITE).sweep([...P.prof('architrave', 0.44, 0.16).slice(0, -1), [0.03, 0.45]], line, { y: C.ent, caps: false }).sweep(P.prof('cornice', 0.4, 0.4), line, { y: C.up - 0.4, caps: false })
    for (let x = -C.half + 0.2; x < C.half; x += 0.42) g.box(x, C.up - 0.32, F + 1.09, 0.2, 0.12, 0.16, { skip: 'top back' })
    g.use(M.carved, 0xe6dccb).quad([-C.half, C.ent + 0.46, F + 0.996], [C.half, C.ent + 0.46, F + 0.996], [C.half, C.up - 0.4, F + 0.996], [-C.half, C.up - 0.4, F + 0.996])
  } else g.use(M.marble, WHITE).box(0, C.up - 0.3, F + 0.7, C.half * 2, 0.3, 1.3, { skip: 'left right' })
  // upper storey
  const lights = stalls.flatMap((x) => [-1, 1].map((s) => ({ x: x + s * 0.92, y: 8.75, w: 1.36, h: 1.35, arch: 1, back: false, depth: 0.42, mat: [M.window, 0xffffff] })))
  g.use(M.bands, 0xf6ecdc)
  wallOn(g, 'x', 1, -C.half, C.half, F, C.up, C.top - C.up, 0.8, lights, { seg: fine ? 12 : 5, caps: false, mats: { reveal: [M.marble, OLD] } })
  for (const x of stalls) if (fine) {
    for (const s of [-1, 1]) g.use(M.brick, vary(r, 0xf4dac8)).arch(x + s * 0.92, 10.1, F + 0.02, 0.68, 0.24, 0.08, { seg: 14 })
    g.use(M.marble, WHITE).box(x, 8.6, F + 0.06, 3.7, 0.15, 0.28, { bevel: 0.02 })
    g.use(M.verde, 0xd6dcd2).lathe([[0.13, 8.75], [0.13, 8.83], [0.1, 8.87], [0.09, 9.95], [0.12, 10.0], [0.17, 10.16]], { x, z: F + 0.02, seg: 14 })
  }
  for (const x of piers) if (abs(x) > 5) {
    g.use(M.marble, vary(r, OLD, 0.06)).box(x, C.up, F + 0.09, 0.7, 3.35, 0.2, { bevel: bev, skip: 'back' })
    if (fine) g.box(x, C.up, F + 0.12, 0.84, 0.24, 0.28, { bevel: 0.03, skip: 'back' }).box(x, 11.3, F + 0.14, 0.9, 0.34, 0.32, { bevel: 0.07, skip: 'back' })
  }
  const up = [[-C.half, F], [C.half, F]]
  g.use(M.marble, WHITE)
  if (fine) g.sweep(P.prof('cornice', 0.62, 0.5), up, { y: C.top - 0.6, caps: false })
  else g.box(0, C.top - 0.45, F + 0.2, C.half * 2, 0.45, 0.7, { skip: 'left right' })
  // attic over the passage
  attic(g, level)
  for (const s of [-1, 1]) {
    const n = 6, a = 4.3, w = (C.half - a) / n
    for (let i = 0; i < n; i++) g.at(s * (a + (i + 0.5) * w), C.top, F - 0.18, 0, () => (fine ? P.parapet(g, w, { every: 1.9 }) : g.use(M.marble, OLD).box(0, 0, 0, w, 1.05, 0.2)))
  }
}
function attic(g, level) {
  const fine = level === 0, a = 4.2, z1 = F + 0.62, z0 = F - 6.2
  g.use(M.marble, 0xe8decc).box(0, C.up, (z0 + z1) / 2, a * 2, C.attic - C.up, z1 - z0, { bevel: fine ? 0.02 : 0, skip: 'bottom' })
  if (!fine) return g.use(M.marble, WHITE).box(0, C.attic - 0.4, (z0 + z1) / 2, a * 2 + 0.7, 0.4, z1 - z0 + 0.7)
  g.use(M.marble, WHITE)
  band(g, 'base', a * 2, z1 - z0, C.up, 0.4, 0.14, 0, (z0 + z1) / 2), band(g, 'cornice', a * 2, z1 - z0, C.attic - 0.5, 0.48, 0.4, 0, (z0 + z1) / 2), band(g, 'string', a * 2, z1 - z0, 11.7, 0.3, 0.2, 0, (z0 + z1) / 2)
  g.box(0, C.attic - 0.03, (z0 + z1) / 2, a * 2 + 0.72, 0.06, z1 - z0 + 0.72, { bevel: 0.01 })
  g.use(M.porphyry, 0xf0e2e2).box(0, 8.9, z1 + 0.02, 5.2, 2.3, 0.06, { bevel: 0.015, skip: 'back' })
  g.use(M.marble, WHITE)
  for (const s of [-1, 1]) g.box(s * 2.72, 8.76, z1 + 0.05, 0.24, 2.6, 0.16, { bevel: 0.03 }).box(s * 3.75, C.up + 0.4, z1 + 0.05, 0.7, 3.3, 0.16, { bevel: 0.02 })
  g.box(0, 8.74, z1 + 0.05, 5.4, 0.2, 0.16, { bevel: 0.03 }).box(0, 11.16, z1 + 0.05, 5.4, 0.22, 0.16, { bevel: 0.03 })
  g.use(M.carved, 0xeee4d3).quad([-3.9, 12.15, z1 + 0.012], [3.9, 12.15, z1 + 0.012], [3.9, 14.1, z1 + 0.012], [-3.9, 14.1, z1 + 0.012])
  g.at(0, 9.25, z1 + 0.06, 0, () => P.cross(g, 1.6))
}
function back(g, level) {
  const r = random(29), fine = level === 0, seg = fine ? 14 : 6
  const doors = stalls.map((x) => ({ x, y: -0.6, w: 2.2, h: 3.0, arch: 1, back: false, depth: 0.45, mat: [M.planks, vary(r, 0x9b8468)] }))
  const lights = stalls.map((x) => ({ x, y: 8.7, w: 1.2, h: 1.3, arch: 1, back: false, depth: 0.4, mat: [M.dirt, 0x2a2520] }))
  g.use(M.bands, 0xf2e8d8)
  wallOn(g, 'x', -1, -C.half, C.half, R, -0.6, C.top + 0.6, 0.8, [...doors, ...lights, { x: 0, y: -0.6, w: C.gate * 2, h: C.spring + 0.6, arch: 1 }], { seg, caps: false, mats: { reveal: [M.brick, 0xf0dccb] } })
  g.at(0, 0, R, PI, () => {
    for (const x of piers) {
      g.use(M.bands, vary(r, 0xeee3d2, 0.05)).box(x, -0.6, 0.18, 0.95, 7.9, 0.4, { bevel: fine ? 0.02 : 0, skip: 'back bottom' })
      if (fine) g.use(M.limestone, STONE).box(x, -0.6, 0.2, 1.1, 1.2, 0.52, { bevel: 0.03, skip: 'back bottom' }).box(x, 7.1, 0.2, 1.12, 0.26, 0.54, { bevel: 0.04, skip: 'back' })
    }
    const line = [[-C.half, 0], [C.half, 0]]
    g.use(M.marble, 0xdcd1be).sweep(P.prof('string', 0.34, 0.34), line, { y: 7.36, caps: false }).sweep(P.prof('cornice', 0.55, 0.42), line, { y: C.top - 0.5, caps: false })
    g.use(M.limestone, 0xd8ccb6).box(0, C.top + 0.02, -0.24, C.half * 2, 0.95, 0.44, { bevel: fine ? 0.03 : 0, skip: 'left right' })
    if (!fine) return
    for (const x of stalls) {
      g.use(M.brick, vary(r, 0xf6dac8)).arch(-x, 2.4, 0.01, 1.1, 0.36, 0.1, { seg: 18 }).arch(-x, 10.0, 0.01, 0.6, 0.26, 0.08, { seg: 12 })
      g.use(M.limestone, STONE).box(-x, 8.56, 0.05, 1.6, 0.14, 0.24, { bevel: 0.02 })
      g.use(M.iron, 0x70645a)
      for (const y of [0.7, 1.9]) g.box(-x, y, -0.41, 2.1, 0.09, 0.03)
      for (let i = 1; i < 7; i++) g.use(M.dirt, 0x2a2119).box(-x - 1.1 + (i * 2.2) / 7, 0, -0.446, 0.02, 2.9, 0.008)
    }
    // marble gate in the middle
    g.use(M.marble, WHITE).arch(0, C.spring, 0.06, C.gate, 0.5, 0.3, { seg: 30 }).box(0, C.spring + C.gate - 0.05, 0.16, 0.6, 0.85, 0.5, { bevel: 0.05 })
    for (const s of [-1, 1]) g.box(s * (C.gate + 0.3), 0, 0.12, 0.6, C.spring - 0.1, 0.45, { bevel: 0.02 }).box(s * (C.gate + 0.3), C.spring - 0.14, 0.14, 0.76, 0.3, 0.56, { bevel: 0.06 }).box(s * (C.gate + 0.3), -0.1, 0.14, 0.8, 0.55, 0.6, { bevel: 0.04 })
  })
}
function stallRooms(g) {
  const r = random(51), z0 = R + 0.8, z1 = F - 1
  const lane = (x, w, sp, mat, tint) => {
    g.use(mat, vary(r, tint, 0.05))
    g.surf(22, 6, (u, v) => [x + w * cos(PI * u), sp + w * sin(PI * u), lerp(z0, z1, v)], { flip: true })
    g.quad([x - w, -0.05, z1], [x - w, -0.05, z0], [x - w, sp, z0], [x - w, sp, z1]).quad([x + w, -0.05, z0], [x + w, -0.05, z1], [x + w, sp, z1], [x + w, sp, z0])
  }
  for (const x of stalls) {
    lane(x, IW, SP + 0.05, r() < 0.5 ? M.plasterWorn : M.rubble, 0xd6c9b4)
    g.use(M.plasterWorn, vary(r, 0xcfc2ad)).quad([x - IW, -0.05, z0 + 0.01], [x + IW, -0.05, z0 + 0.01], [x + IW, SP + IW, z0 + 0.01], [x - IW, SP + IW, z0 + 0.01])
    g.use(M.dirt, vary(r, 0xb7a68e)).quad([x - IW, 0.004, F + 0.15], [x + IW, 0.004, F + 0.15], [x + IW, 0.02, z0], [x - IW, 0.02, z0])
    // door to the yard, manger, hitching rail, straw
    g.use(M.planks, vary(r, 0xa08a70)).box(x - 0.6, 0, z0 + 0.05, 1.7, 2.7, 0.08, { bevel: 0.01 }).use(M.iron, 0x6e6258).box(x - 0.6, 0.6, z0 + 0.1, 1.6, 0.08, 0.02).box(x - 0.6, 2.0, z0 + 0.1, 1.6, 0.08, 0.02)
    g.use(M.timber, 0xb99f82).box(x + IW - 0.32, 0.5, (z0 + z1) / 2, 0.5, 0.42, 4.2, { bevel: 0.02 })
    for (const q of [-1.8, 0, 1.8]) g.box(x + IW - 0.32, 0, (z0 + z1) / 2 + q, 0.3, 0.5, 0.14, { bevel: 0.01 })
    g.box(x - IW + 0.08, 1.15, (z0 + z1) / 2, 0.12, 0.12, 5, { bevel: 0.015 })
    g.use(M.reed, vary(r, 0xe9d8b0)), patch(g, r, x + r.range(-0.5, 0.5), lerp(z0, z1, 0.4), 1.4, 2.6, 0.03, { rough: 0.5 })
  }
  lane(0, C.gate + 0.12, C.spring + 0.02, M.plasterWorn, 0xe0d4c0)
  // paved ramp from the street down to the sand
  const w = C.gate + 0.12
  for (let i = 0; i < 7; i++) {
    const p = lerp(R - 1.3, F + 1.2, i / 7), q = lerp(R - 1.3, F + 1.2, (i + 1) / 7) - 0.012
    let x = -w
    while (x < w - 0.05) { let e = min(w, x + r.range(0.8, 1.5)); if (w - e < 0.5) e = w; g.use(r() < 0.7 ? M.limestone : M.marble, vary(r, 0xc4b8a4, 0.1)).quad([x, ramp(q), q], [e - 0.01, ramp(q), q], [e - 0.01, ramp(p), p], [x, ramp(p), p]); x = e }
  }
  g.use(M.dirt, 0x85776a).quad([-w, ramp(F + 1.2) - 0.02, F + 1.2], [w, ramp(F + 1.2) - 0.02, F + 1.2], [w, ramp(R - 1.3) - 0.02, R - 1.3], [-w, ramp(R - 1.3) - 0.02, R - 1.3])
  g.use(M.limestone, 0xc4b8a4).box(0, -0.2, R - 1.32, w * 2 + 1.4, 0.5, 0.1)
  // the great leaves stand open against the walls
  for (const s of [-1, 1]) g.at(s * (C.gate + 0.02), 0.02, R + 1.0, (s * PI) / 2, () => {
    for (let i = 0; i < 8; i++) g.use(M.planks, vary(r, 0xa58c70, 0.1)).box(-s * (0.17 + i * 0.31), 0, 0.02 - s * 0, 0.3, 4.1, 0.08, { bevel: 0.008 })
    g.use(M.iron, 0x7a6e62)
    for (const y of [0.5, 1.9, 3.4]) g.box(-s * 1.25, y, 0.02, 2.5, 0.12, 0.13, { bevel: 0.01 })
  })
}
const ramp = (z) => lerp(0.3, 0, max(0, min(1, (z - R - 0.6) / 3.4)))
/** Masses at both ends, with the towers. The promenade runs over them to the terrace. */
function ends(g, level) {
  const r = random(63), fine = level === 0, seg = fine ? 14 : 6, x1 = S.outer
  for (const s of [-1, 1]) {
    const a = s > 0 ? C.half : -x1, b = s > 0 ? x1 : -C.half, low = -1.6
    const niche = (x, y, w, h) => ({ x, y, w, h, arch: 1, back: false, depth: 0.5, mat: [M.brick, vary(r, 0xe0cfbe)] })
    g.use(M.bands, 0xf4eadb)
    wallOn(g, 'x', 1, a, b, F, 0, C.top, 0.5, [], { caps: false })
    wallOn(g, 'x', -1, a, b, R, low, C.top - low, 0.9, [46, 55].flatMap((x) => [niche(s * x, 0.3, 4.6, 2.6), niche(s * x, 8.6, 1.4, 1.5)]), { seg, caps: false })
    wallOn(g, 'z', s, R, F, s * x1, low, C.top - low, 0.9, [niche((R + F) / 2, 0.3, 5.6, 3), niche((R + F) / 2 - 2, 8.6, 1.4, 1.5), niche((R + F) / 2 + 2, 8.6, 1.4, 1.5)], { seg, caps: false })
    g.use(M.marblefloor, 0xd2c8b6).quad([a, C.top, F], [b, C.top, F], [b, C.top, R], [a, C.top, R])
    const out = s > 0 ? [[x1, F], [x1, R], [C.half, R]] : [[-C.half, R], [-x1, R], [-x1, F]]
    g.use(M.marble, 0xdcd1be).sweep(P.prof('string', 0.34, 0.34), out, { y: 7.36, caps: false }).sweep(P.prof('cornice', 0.55, 0.42), out, { y: C.top - 0.5, caps: false })
    g.use(M.limestone, 0xd8ccb6).box((a + b) / 2, C.top + 0.02, R + 0.24, b - a, 0.95, 0.44, { bevel: fine ? 0.03 : 0 }).box(s * (x1 - 0.24), C.top + 0.02, (F + R) / 2, 0.44, 0.95, F - R, { bevel: fine ? 0.03 : 0 })
    const L = 57.2 - C.half
    g.at(s * (C.half + L / 2), C.top, F - 0.18, 0, () => (fine ? P.parapet(g, L, { every: 2 }) : g.use(M.marble, OLD).box(0, 0, 0, L, 1.05, 0.2)))
    // tower
    const p = 43, q = 53, z1 = R + 7.6, tt = 21.4, ta = s > 0 ? p : -q, tb = s > 0 ? q : -p, c = (ta + tb) / 2
    const pair = (x) => [-1.5, 1.5].map((d) => ({ x: x + d, y: 16.9, w: 1.5, h: 1.8, arch: 1, back: false, depth: 0.55, mat: [M.dirt, 0x2b2621] }))
    g.use(M.bands, 0xfaf0e2)
    wallOn(g, 'x', 1, ta, tb, z1, C.top, tt - C.top, 0.8, [{ x: c, y: C.top, w: 1.5, h: 2.1, arch: 1, back: false, depth: 0.4, mat: [M.planks, 0x9a8268] }, ...pair(c)], { seg, caps: false })
    wallOn(g, 'x', -1, ta, tb, R - 0.12, 7.6, tt - 7.6, 0.8, pair(c), { seg, caps: false })
    for (const d of [-1, 1]) wallOn(g, 'z', d, R - 0.12, z1, d > 0 ? tb : ta, C.top, tt - C.top, 0.8, pair((R + z1) / 2), { seg, caps: false })
    for (const d of [-1, 1]) wallOn(g, 'z', d, R - 0.12, R + 0.1, d > 0 ? tb : ta, 7.6, C.top - 7.6, 0.1, [], { caps: false })
    hipped(g, c, tt + 0.3, (R + z1) / 2, tb - ta, z1 - R, 2.6, { relief: fine ? 1 : 0, o: 0.5 })
    g.use(M.marble, WHITE)
    for (const [y, h, o, n] of [[15.4, 0.3, 0.24, 'string'], [tt - 0.35, 0.6, 0.44, 'cornice']]) g.sweep(P.prof(n, h, o), [[ta, z1], [tb, z1], [tb, R - 0.12], [ta, R - 0.12]], { y, closed: true })
    if (fine) for (const [x, z, yaw] of [[c, z1, 0], [c, R - 0.12, PI], [tb, (R + z1) / 2, PI / 2], [ta, (R + z1) / 2, -PI / 2]]) g.at(x, 0, z, yaw, () => {
      for (const d of [-1.5, 1.5]) g.use(M.brick, vary(r, 0xf6dac8)).arch(d, 18.7, 0.01, 0.75, 0.32, 0.1, { seg: 16 })
      g.use(M.marble, WHITE).box(0, 16.74, 0.06, 5.2, 0.16, 0.3, { bevel: 0.02 })
      if (yaw === 0) { g.arch(0, C.top + 2.1, 0.02, 0.75, 0.28, 0.16, { seg: 16 }); for (const d of [-1, 1]) g.box(d * 0.9, C.top, 0.02, 0.28, 2.1, 0.16, { bevel: 0.015 }) }
    })
  }
}
function terrace(g) {
  const r = random(70)
  for (let x = -C.half; x < C.half - 0.1; x += 2) for (const [a, b] of [[R + 0.4, -211], [-211, -207], [-207, F - 0.05]]) if (!(abs(x + 1) < 4 && b > -209)) g.use(M.marblefloor, vary(r, 0xd0c6b4, 0.1)).quad([x + 0.006, C.top, b - 0.01], [x + 1.994, C.top, b - 0.01], [x + 1.994, C.top, a], [x + 0.006, C.top, a])
  g.use(M.dirt, 0x77695a).quad([-C.half, C.top - 0.02, F], [C.half, C.top - 0.02, F], [C.half, C.top - 0.02, R], [-C.half, C.top - 0.02, R])
}
/** Gate leaves of one stall: heavy timber with an open grille above. */
function leaves(open) {
  return (level) => (g) => {
    for (const s of [-1, 1]) g.at(s * W, 0, 0, s * open, () => {
      const r = random(4 + s), L = W - 0.02, x = (t) => -s * t
      if (level) { g.use(M.timber, 0xb79a7a).box(x(L / 2), 0.05, 0, L, 1.6, 0.08); for (let i = 0; i < 6; i++) g.box(x(0.1 + (i * (L - 0.2)) / 5), 1.6, 0, 0.07, SP - 1.6, 0.06); return }
      g.use(M.timber, 0xc0a282)
      for (const [t, w] of [[0.07, 0.14], [L - 0.07, 0.14]]) g.box(x(t), 0.05, 0, w, SP - 0.06, 0.11, { bevel: 0.012 })
      for (const y of [0.05, 1.5, SP - 0.2]) g.box(x(L / 2), y, 0, L, 0.18, 0.1, { bevel: 0.012 })
      for (let i = 0; i < 6; i++) g.use(M.planks, vary(r, 0xb59a7c, 0.1)).box(x(0.14 + ((i + 0.5) * (L - 0.28)) / 6), 0.23, 0, (L - 0.28) / 6 - 0.01, 1.28, 0.05, { bevel: 0.005 })
      g.use(M.timber, 0xb1937a)
      for (let i = 1; i < 6; i++) g.box(x(0.14 + (i * (L - 0.28)) / 6), 1.66, 0, 0.055, SP - 1.86, 0.055, { bevel: 0.008 })
      g.box(x(L / 2), 2.5, 0.01, L - 0.2, 0.06, 0.04)
      g.use(M.iron, 0x7c7065).box(x(0.5), 1.55, 0, 0.95, 0.07, 0.125).box(x(0.5), 0.1, 0, 0.95, 0.07, 0.125)
    })
    // grille in the head of the arch
    g.use(M.bronze, 0xc9ab7c).box(0, SP, 0, W * 2, 0.12, 0.12)
    for (let i = 1; i < 8; i++) { const a = (PI * i) / 8; g.tube([[0.35 * cos(a), SP + 0.35 * sin(a), 0], [(W - 0.02) * cos(a), SP + (W - 0.02) * sin(a), 0]], 0.028, { seg: level ? 4 : 6, caps: false }) }
    for (const q of [0.35, 1.25]) g.arch(0, SP, 0, q, 0.06, 0.05, { seg: level ? 8 : 18 })
  }
}
export function carceres(m) {
  const warped = (fn, step) => (g) => bow(g, fn, step)
  lods(m, 'carceres-front', [[85, warped((g) => front(g, 0), 3.4)], [420, warped((g) => front(g, 1), 7)], [1e9, warped((g) => {
    g.use(M.marble, 0xcfc4b2).quad([-C.half, 0, F], [C.half, 0, F], [C.half, C.ent, F], [-C.half, C.ent, F])
    g.use(M.dirt, 0x3a332b)
    for (const x of [...stalls, 0]) g.quad([x - 2, 0, F + 0.1], [x + 2, 0, F + 0.1], [x + 1.6, 5.2, F + 0.1], [x - 1.6, 5.2, F + 0.1])
    g.use(M.marble, 0xe6dcc9).box(0, C.ent, F + 0.45, C.half * 2, 1.05, 0.9, { skip: 'back' })
    g.use(M.brick, 0xf0e4d4).quad([-C.half, C.up, F], [C.half, C.up, F], [C.half, 13.3, F], [-C.half, 13.3, F])
    g.use(M.marble, 0xe6dcc9).box(0, C.up, F - 2.8, 8.6, C.attic - C.up, 6.8)
  }, 20)]])
  lods(m, 'carceres-back', [[85, (g) => back(g, 0)], [420, (g) => back(g, 1)], [1e9, (g) => {
    g.use(M.bands, 0xf2e8d8).quad([C.half, -0.6, R], [-C.half, -0.6, R], [-C.half, 13.2, R], [C.half, 13.2, R])
    g.use(M.dirt, 0x3a332b).quad([2.6, 0, R - 0.1], [-2.6, 0, R - 0.1], [-2, 6.2, R - 0.1], [2, 6.2, R - 0.1])
    g.use(M.marblefloor, 0xd0c6b4).quad([-C.half, C.top, F + 1.6], [C.half, C.top, F + 1.6], [C.half, C.top, R], [-C.half, C.top, R])
  }]])
  lods(m, 'carceres-ends', [[85, warped((g) => ends(g, 0), 30)], [420, warped((g) => ends(g, 1), 30)], [1e9, warped((g) => {
    for (const s of [-1, 1]) { g.use(M.bands, 0xf4eadb).box(s * 50.75, -1.5, (F + R) / 2, 21.5, C.top + 2.3, F - R, { skip: 'bottom' }).box(s * 48, C.top, R + 3.75, 10, 9.1, 7.6); hipped(g, s * 48, 21.7, R + 3.8, 10, 7.6, 2.6, { relief: 0, o: 0.5 }) }
  }, 30)]])
  m.part('carceres-rooms', { interior: true }, warped(stallRooms, 3))
  m.part('carceres-terrace', { far: 420, shadow: false }, warped(terrace, 5))
  const shut = leaves(0), ajar = leaves(1.5)
  m.proto('stall-gate', [{ far: 40, build: shut(0) }, { far: 260, build: shut(1) }], { shadow: 1 })
  m.proto('stall-open', [{ far: 40, build: ajar(0) }, { far: 260, build: ajar(1) }], { shadow: 1 })
  for (const x of stalls) { const [a, z, yaw] = spot(x, F - 0.45); m.instance(openStalls.includes(x) ? 'stall-open' : 'stall-gate', a, 0.02, z + (openStalls.includes(x) ? 0.3 : 0), yaw) }
  P.column(m, 'car-column', { h: C.ent - 0.92, r: 0.36, shaft: M.proconnesian, kind: 'corinthian', stone: M.marble })
  P.column(m, 'car-column-green', { h: C.ent - 0.92, r: 0.36, shaft: M.verde, kind: 'corinthian', stone: M.marble })
  for (const n of ['car-column', 'car-column-green']) m.protos.get(n).lods[2].far = 700
  for (const x of piers) { const [a, z, yaw] = spot(x, F + 0.62); m.instance(abs(x) < 4 ? 'car-column-green' : 'car-column', a, 0.92, z, yaw) }
  // figures on the ledge above the columns
  const kinds = ['orator', 'matron', 'senator', 'athlete', 'emperor', 'helena']
  for (const k of kinds) statue(m, 'car-' + k, k, { mat: M.marble, tint: 0xe3d9c6, size: 1.1, base: [0.62, 0.62, 0.3], far: 420 })
  piers.forEach((x, i) => { if (abs(x) > 5 && i % 7 !== 4) { const [a, z, yaw] = spot(x, F + 0.62); m.instance('car-' + kinds[(i * 5) % 6], a, C.up + 0.02, z, yaw) } })
  // the four gilded horses
  lods(m, 'quadriga', [[30, 0], [90, 1], [420, 2], [1500, 3]].map(([far, level]) => [far, (g) => g.at(0, C.attic + 0.03, F - 1.2, 0, () => {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 1.75, turn = [0.16, 0.05, -0.05, -0.16][i]
      g.use(M.marble, OLD).box(x, 0, 0, 0.95, 0.14, 3.1, { bevel: level ? 0 : 0.02, skip: 'bottom' })
      g.use(M.gilt, [0xeccd98, 0xe6c48c, 0xf0d29e, 0xe2c088][i])
      if (level > 2) g.box(x, 1.1, 0, 0.7, 1.0, 2.4).box(x, 1.9, 1.2, 0.45, 1.1, 0.7).box(x, 0.1, 0.8, 0.5, 1.1, 0.25).box(x, 0.1, -0.9, 0.5, 1.1, 0.25)
      else g.at(x, 0.13, 0, turn, () => drawSculpture(g, i % 2 ? 'horse-b' : 'horse-a', level), { scale: 1.38 })
    }
    if (level < 3) g.at(0, 0.02, -3.1, 0, () => chariot(min(1, level), true)(g), { scale: 1.5 })
  })]))
  m.volume([-39, -0.5, R - 0.3], [39, 7, F + 3.6], 0.9)
  for (const x of openStalls) m.lamp(x - 1.9, 2.1, -209, 3)
  m.hole([[-45, R + 0.4], [45, R + 0.4], [45, -199.4], [-45, -199.4]])
  m.collide((o) => bow(o, (g) => {
    const b = (x0, x1, z0, z1, y0, y1) => g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0)
    const q = (x0, x1, z0, z1, y, y2 = y) => g.quad([x0, y2, z1], [x1, y2, z1], [x1, y, z0], [x0, y, z0])
    // passage: ramp and walls, piers between the stalls
    q(-C.gate - 0.1, C.gate + 0.1, R - 1.3, R + 0.6, 0.3), q(-C.gate - 0.1, C.gate + 0.1, R + 0.6, R + 4, 0.3, 0), q(-C.half, C.half, R + 4, F + 1.4, 0), q(-C.half, -C.gate, R + 0.5, R + 4, 0), q(C.gate, C.half, R + 0.5, R + 4, 0)
    for (const x of piers) { const w = abs(x) < 4 ? 0.55 : abs(x) > 36 ? 0.55 : 0.55; b(x - w, x + w, R, F, 0, 6) }
    for (const x of piers) b(x - 0.62, x + 0.62, F, F + 1.24, 0, 0.92)
    for (const s of [-1, 1]) { b(s > 0 ? 36 : -C.half, s > 0 ? C.half : -36, R, F, 0, 6); for (const d of [-1, 1]) b(s * C.gate - (s > 0 ? 0 : 0.12), s * C.gate + (s > 0 ? 0.12 : 0), R + 0.9, R + 3.4, 0, 4) }
    for (const x of stalls) { b(x - 2.3, x + 2.3, R, R + 0.95, 0, 6); if (!openStalls.includes(x)) b(x - 2.1, x + 2.1, F - 0.6, F - 0.3, 0, 5); b(x + 1.65, x + 2.25, -211, -206.6, 0, 1) }
    // terrace, end masses, towers, parapets
    q(-S.outer, S.outer, R, F, C.top), b(-S.outer, S.outer, R, R + 0.45, C.top, C.top + 1.1)
    for (const s of [-1, 1]) {
      const B = (x0, x1, ...rest) => (s > 0 ? b(x0, x1, ...rest) : b(-x1, -x0, ...rest))
      B(4.2, 57.2, F - 0.3, F - 0.05, C.top, C.top + 1.1), B(S.outer - 0.45, S.outer, R, F, C.top, C.top + 1.1), B(43, 53, R, R + 7.6, C.top, 20), B(C.half, S.outer, R, F, -1.5, C.top - 0.4)
    }
    b(-4.2, 4.2, F - 6.2, F + 0.6, C.up, C.attic)
  }, 4))
}
