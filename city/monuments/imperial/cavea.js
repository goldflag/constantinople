// The seating, promenade and outer walls of the Hippodrome, as bays repeated along both sides and round the sphendone.
//
// Bay frame: +X along the bay (to the right seen from outside), +Z outwards, z = distance from the axis of the arena
// (or from the centre of the curve), y = 0 on the sand. Section after Golvin & Fauquet: 123 m over all, arena 80 m.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, lerp, max, random, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { OLD, STONE, WHITE, vary } from './stone.js'
import { noise2 as noise } from '../forums/masonry.js'

export const S = {
  arena: 40, podium: 2.7, front: 41.9, tread: 0.64, rise: 0.4, lower: 12, upper: 9,
  walk: 49.58, wall: 51.1, back: 51.45, prom: 57.21, promY: 12.3, walkY: 7.5, wallY: 8.7, outer: 61.5,
  stair: 0.95, col: 6, entab: 1.05, bay: 353.5 / 44, z1: 153.5, z0: -200, arc: PI / 20, ref: 50,
}
S.curve = S.ref * S.arc
const H = S.rise, T = S.tread
export const seatRows = [
  ...Array.from({ length: S.lower }, (_, i) => [S.front + i * T, S.podium + i * H]),
  ...Array.from({ length: S.upper }, (_, i) => [S.back + i * T, S.wallY + i * H]),
]
const stairLine = (z) => (z <= 55.9 ? S.walkY + ((z - 50.7) / 0.26) * 0.2 : 11.5 + ((z - 55.9) / 0.3275) * 0.2)
/** Worn front edge of a seat, [out, up] with out towards the arena. */
const seat = [[-0.07, 0], [-0.06, 0.23], [-0.02, 0.3], [0, 0.325], [0, 0.38], [-0.018, 0.4], [-0.33, 0.396], [-0.36, 0.375], [-T - 0.07, 0.378]]
const seatStone = (r) => (r() < 0.7 ? [M.proconnesian, OLD] : r() < 0.72 ? [M.marble, OLD] : [M.limestone, STONE])

/** Bend a straight bay round the sphendone. */
const bend = (g, step, fn) => g.warp(([x, y, z]) => [z * sin(x / S.ref), y, z * cos(x / S.ref)], step, fn)
const curved = (on, step, fn) => (g) => (on ? bend(g, step, fn) : fn(g))

// ------------------------------------------------------------------ seats

/**
 * Place of a seat block broken out for building stone, a…b along x: what is left of it at both ends with rough breaks, the core of rubble and mortar
 * under it, stones shaken loose, weeds that found the earth. The marble of the stumps is the material set before.
 */
function robbed(g, r, a, b, z, y, seed) {
  const top = 0.392, [mat, tint] = seatStone(r), tone = vary(r, tint, 0.09, 0.03), w = b - a, N = (p, q, s) => noise(p, q, s) - 0.5
  for (const s of [1, -1]) { // s = 1: stump at a, −1: at b
    const e = s > 0 ? a + 0.004 : b - 0.004, l = Math.min(w * 0.3, r.range(0.06, 0.4)), slant = r.range(-0.25, 0.3)
    // u: depth from the front edge to the back, v: height; the break leans out at the foot and runs ragged
    const X = (u, v) => e + s * max(0.02, l + slant * (u - 0.5) + 0.12 * (1 - v) + 0.2 * N(u * 2.3, v * 1.7, seed + s) + 0.09 * N(u * 6.1, v * 5.2, seed + s + 3))
    const Y = (u, v) => y + v * top, Z = (u) => z + 0.02 + u * (T + 0.02), side = s > 0
    g.use(mat, tone, 0.9, 0.9).surf(4, 3, (u, v) => { const k = side ? 1 - u : u; return [X(k, v), Y(k, v), Z(k)] })
    g.use(mat, tone).surf(3, 5, (u, v) => { const k = side ? u : 1 - u; return [lerp(e, X(1 - v, 1), k), y + top, Z(1 - v)] })
    g.surf(3, 4, (u, v) => { const k = side ? 1 - u : u; return [lerp(e, X(0, v), k), Y(0, v), Z(0)] })
  }
  const bed = (u, v) => y + 0.02 + 0.2 * v * v + 0.13 * N(u * w * 3.1, v * 2.1, seed + 9) + 0.07 * N(u * w * 8, v * 6, seed + 11)
  g.use(M.rubble, vary(r, 0xa89a82), 0.9, 0.85).surf(max(4, Math.round(w * 5)), 4, (u, v) => [lerp(b, a, u), max(y + 0.004, bed(1 - u, v)), z + 0.05 + v * (T - 0.02)])
  for (let i = 0, n = 5 + Math.round(w * 4); i < n; i++) {
    const u = r.range(0.12, 0.88), v = r() * 0.85, k = r.range(0.035, 0.1) * (i % 4 ? 1 : 1.5)
    g.use(i % 4 === 1 ? M.brick : i % 4 === 2 ? M.proconnesian : M.limestone, vary(r, i % 4 === 1 ? 0xc8ab98 : 0xbcae98, 0.2, 0.05), 1, 0.9)
    g.at(lerp(a, b, u), bed(u, v) - k * 0.25, z + 0.06 + v * (T - 0.1), r() * 6.3, () => { const q = () => r.range(0.7, 1.2) * k, c = [[-q(), 0, q()], [q(), 0, q()], [q(), 0, -q()], [-q(), 0, -q()]], h = q(), t = c.map(([x, , f]) => [x * r.range(0.5, 0.85), h * r.range(0.8, 1.2), f * r.range(0.5, 0.85)]); g.quad(...t); for (let j = 0; j < 4; j++) g.quad(c[j], c[(j + 1) % 4], t[(j + 1) % 4], t[j]) }, { pitch: r.range(-0.3, 0.3), roll: r.range(-0.3, 0.3) })
  }
  for (let c = 0; c < 2 + w; c++) { // tufts
    const u = r.range(0.1, 0.9), v = r.range(0.2, 0.95), x = lerp(a, b, u), f = z + 0.05 + v * (T - 0.02), foot = bed(u, v) - 0.01, h = r.range(0.1, 0.3), m = r() < 0.4 ? [M.grass, 0xdfe0a8] : [M.drygrass, 0xefe2bc]
    for (let i = 0; i < 8; i++) {
      const t = r() * 6.3, l = h * r.range(0.5, 1.1), d = l * r.range(0.15, 0.7), q = 0.0045, px = x + 0.05 * (r() - 0.5), pz = f + 0.05 * (r() - 0.5)
      g.use(m[0], vary(r, m[1], 0.2, 0.06), 1, 0.9)
      const o = [[px - q * cos(t), foot, pz + q * sin(t)], [px + q * cos(t), foot, pz - q * sin(t)], [px + d * sin(t), foot + l, pz + d * cos(t)]].map((p) => g.vertex(p, [0, 0.95, -0.3], p[0], p[1]))
      g.face(...o), g.face(o[0], o[2], o[1])
    }
  }
}

function seatsFine(g, L, seed, { vom = false, gate = false, worn = 0.12, real = false } = {}) {
  const r = random(seed), sw = S.stair, slot = [L / 2 + 0.05, L / 2 + 1.45] // slot: mouth of a vomitorium
  const open = [] // places of robbed stones: [y, a, b]
  const row = (z, y, a0, b0) => {
    let a = a0
    while (a < b0 - 0.02) {
      let b = a + r.range(1.0, 2.3)
      if (b0 - b < 0.7) b = b0
      const [mat, tint] = seatStone(r), dz = (r() - 0.5) * 0.014, dy = (r() - 0.5) * 0.01, q = r()
      if (q < 0.017) {
        // stone robbed: rubble and earth
        robbed(g, random(Math.round((seed + a * 7 + y) * 97)), a, b, z, y, seed + a * 7 + y)
        open.push([y, a, b])
      } else {
        g.use(mat, vary(r, tint, 0.09, 0.03))
        if (q < 0.017 + worn) {
          // chipped nosing: flat fractures in one or two places
          const n = 10, bite = new Array(n + 1).fill(0)
          for (let c = 0; c < 2; c++) { const k = 1 + r.int(n - 2), d = r.range(0.025, 0.085); bite[k] = d; bite[k + 1] = d * r.range(0.4, 1); if (r() < 0.4 && k > 1) bite[k - 1] = d * 0.5 }
          const at = (i, j) => {
            const e = max(0, 1 - abs(j - 4) / 2.2) * bite[i]
            return [lerp(b - 0.004, a + 0.004, (i + (i && i < n ? sin(i * 7.3 + seed) * 0.3 : 0)) / n), y + dy + seat[j][1] - e * 0.55, z + dz - seat[j][0] + e]
          }
          // only the nosing breaks: the face below it and the seat behind are drawn whole
          for (let i = 0; i < n; ) {
            if (bite[i] || bite[i + 1]) { for (let j = 2; j < 6; j++) g.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); i++; continue }
            let e = i + 1
            while (e < n && !bite[e] && !bite[e + 1]) e++
            for (let j = 2; j < 6; j++) g.quad(at(i, j), at(e, j), at(e, j + 1), at(i, j + 1))
            i = e
          }
          for (const j of [0, 1, 6, 7]) g.quad(at(0, j), at(n, j), at(n, j + 1), at(0, j + 1))
        } else g.sweep(seat, [[b - 0.004, z + dz], [a + 0.004, z + dz]], { y: y + dy, caps: false })
        if (r() < 0.012) g.use(M.brick, 0xd8c8b4).box((a + b) / 2, y + 0.3, z + 0.35, (b - a) * 0.7, 0.07, 0.3, { bevel: 0.01 })
      }
      a = b
    }
  }
  for (const [z, y] of seatRows) {
    if (vom && y >= S.wallY && y < 9.7) row(z, y, sw, slot[0]), row(z, y, slot[1], L)
    else row(z, y, sw, L)
  }
  // Dark core just below the stones, seen in the joints; where a stone is gone its bed of rubble lies open instead.
  g.use(M.rubble, 0x6a6052)
  for (const [z, y] of seatRows) if (!(vom && y >= S.wallY && y < 9.7)) {
    let a = sw
    for (const [p, q] of [...open.filter((o) => o[0] === y).map((o) => [o[1], o[2]]), [L, L]]) {
      if (p - a > 0.02) g.quad([p, y - 0.05, z + 0.12], [a, y - 0.05, z + 0.12], [a, y + 0.33, z + 0.12], [p, y + 0.33, z + 0.12]).quad([a, y + 0.33, z + T + 0.13], [p, y + 0.33, z + T + 0.13], [p, y + 0.33, z + 0.12], [a, y + 0.33, z + 0.12])
      if (q > p) g.quad([q, y - 0.05, z + T + 0.04], [p, y - 0.05, z + T + 0.04], [p, y + 0.42, z + T + 0.04], [q, y + 0.42, z + T + 0.04]) // back of the bed: the vaults below must not show
      a = q
    }
  }
  // Radial stairs: two steps to a seat.
  const step = (z, y, h, d) => {
    g.use(M.proconnesian, vary(r, 0xd2c8b6, 0.1, 0.03))
    g.sweep([[-0.01, 0], [0, h * 0.8], [-0.02, h], [-d - 0.03, h - 0.006]], [[sw - 0.01, z], [0.01, z]], { y: y + (r() - 0.5) * 0.006, caps: false })
  }
  for (let i = 0; i < S.lower; i++) {
    const [z, y] = seatRows[i]
    step(z, y, 0.2, T / 2), step(z + T / 2, y + 0.2, 0.2, T / 2)
    g.use(M.proconnesian, vary(r, 0xcfc4b0))
    const z0 = z + 0.02, z1 = z + T / 2, y0 = y + 0.19, y1 = y + 0.396
    g.quad([sw, y0, z0], [sw, y0, z1], [sw, y1, z1], [sw, y1, z0]).quad([0, y0, z1], [0, y0, z0], [0, y1, z0], [0, y1, z1])
  }
  for (let i = 0; i < 24; i++) i < 20 ? step(50.7 + i * 0.26, S.walkY + i * 0.2, 0.2, 0.26) : step(55.9 + (i - 20) * 0.3275, 11.5 + (i - 20) * 0.2, 0.2, 0.3275)
  // Cheeks of the cut through the upper rows.
  g.use(M.proconnesian, 0xcabfa9)
  const c = [[S.wall, S.walkY], [S.wall, S.wallY], [S.back, S.wallY]]
  for (let i = 0; i < S.upper; i++) c.push([S.back + i * T + 0.03, S.wallY + (i + 1) * H - 0.006], [S.back + (i + 1) * T, S.wallY + (i + 1) * H - 0.006])
  for (let z = S.prom; z > S.wall; z -= 0.6) c.push([z, stairLine(z) - 0.12])
  cheeks(g, c, sw)
  // Paving of the two walks.
  const walk = (z0, z1, y) => {
    for (let a = 0; a < L - 0.02; ) {
      let b = a + r.range(0.9, 1.7)
      if (L - b < 0.5) b = L
      g.use(M.proconnesian, vary(r, 0xcdc3b1, 0.12, 0.03)).quad([a + 0.004, y, z1], [b - 0.004, y, z1], [b - 0.004, y, z0], [a + 0.004, y, z0])
      a = b
    }
    g.use(M.dirt, 0x7a6d5c).quad([0, y - 0.012, z1], [L, y - 0.012, z1], [L, y - 0.012, z0], [0, y - 0.012, z0])
  }
  walk(S.arena + 0.3, S.front + 0.1, S.podium)
  walk(S.walk - 0.02, S.wall + 0.02, S.walkY)
  // Wall behind the middle walk, faced with marble.
  const wall = (a, b) => {
    if (b - a < 0.05) return
    const n = max(1, Math.round((b - a) / 1.7))
    for (let i = 0; i < n; i++) {
      const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), gone = r() < 0.1, d = gone ? 0.03 : 0
      g.use(gone ? M.brick : r() < 0.6 ? M.marble : M.proconnesian, vary(r, gone ? 0xe0d2c0 : OLD, 0.1, 0.03))
      g.quad([q - 0.003, S.walkY, S.wall + d], [p + 0.003, S.walkY, S.wall + d], [p + 0.003, S.wallY, S.wall + d], [q - 0.003, S.wallY, S.wall + d])
    }
    g.use(M.marble, vary(r, OLD))
    g.sweep(P.prof('base', 0.16, 0.05), [[b, S.wall], [a, S.wall]], { y: S.walkY, caps: false })
    g.sweep([[0, 0], [0.05, 0.02], [0.06, 0.1], [0.03, 0.14], [-0.36, 0.13]], [[b, S.wall], [a, S.wall]], { y: S.wallY - 0.08 })
  }
  if (vom) {
    wall(sw, slot[0] - 0.12), wall(slot[1] + 0.12, L)
    const [a, b] = slot, zb = S.wall + 1.9
    g.use(M.limestone, 0xc8bda8)
    g.quad([a, S.walkY, S.wall], [a, S.walkY, zb], [a, 9.72, zb], [a, 9.72, S.wall]).quad([b, S.walkY, zb], [b, S.walkY, S.wall], [b, 9.72, S.wall], [b, 9.72, zb])
    if (!real) g.use(M.planks, 0x8f775e).quad([b, S.walkY, zb - 0.1], [a, S.walkY, zb - 0.1], [a, 9.7, zb - 0.1], [b, 9.7, zb - 0.1])
    if (!real) g.use(M.proconnesian, 0xc6bcab).quad([a, S.walkY + 0.002, zb + 1.5], [b, S.walkY + 0.002, zb + 1.5], [b, S.walkY + 0.002, S.wall], [a, S.walkY + 0.002, S.wall])
    g.use(M.marble, OLD)
    for (const s of [a - 0.06, b + 0.06]) g.box(s, S.walkY, S.wall + 0.12, 0.2, 1.75, 0.3, { bevel: 0.015 })
    for (const s of [a - 0.07, b + 0.07]) g.box(s, 9.2, S.wall + 1.1, 0.16, 0.72, 1.75, { bevel: 0.015 })
    g.box((a + b) / 2, 9.62, zb + 0.02, b - a + 0.3, 0.42, 0.34, { bevel: 0.015 })
  } else wall(sw, L)
  podium(g, random(seed * 17 + 5), L, gate)
}
function cheeks(g, outline, sw) {
  g.shape(outline, [], (a, b) => [sw, b, a], false).shape(outline, [], (a, b) => [0, b, a], true)
}
function podium(g, r, L, gate, mid = false) {
  // Front: marble slabs between pilaster strips, some lost. mid = the same picture for the middle distance, without bevels and mouldings.
  const door = gate ? [{ x: L / 2, y: 0, w: 1.7, h: 1.45, arch: 1 }] : [], n = 4, far = { bevel: 0, skip: 'back bottom' }, edge = (o) => (mid ? far : o)
  const flat = (x0, y0, x1, y1, z) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
  g.at(L, 0, S.arena, PI, () => {
    if (mid) g.use(M.marble, 0xcfc4b1), flat(0, 0, L, S.podium - 0.3, 0)
    else g.use(M.brick, 0xb4a89c).wall(L, 0, S.podium, 0.3, door, { mats: { reveal: [M.limestone, STONE] }, caps: false })
    for (let i = 0; i < n; i++) {
      const w = L / n, x = (i + 0.5) * w + 0.145
      if (gate && (i === 1 || i === 2)) continue
      if (r() < 0.86) {
        g.use(r() < 0.5 ? M.proconnesian : M.marble, vary(r, OLD, 0.1, 0.04))
        if (mid) flat(x - w / 2 + 0.15, 0.3, x + w / 2 - 0.15, 2.32, 0.03)
        else g.box(x, 0.3, 0.03, w - 0.3, 2.02, 0.05, { bevel: 0.01, skip: 'back' })
        if (r() < 0.3) {
          g.use(M.verde, 0xb9bdb4)
          if (mid) flat(x - w / 2 + 0.475, 0.72, x + w / 2 - 0.475, 1.88, 0.05)
          else g.box(x, 0.72, 0.056, w - 0.95, 1.16, 0.012, { skip: 'back' })
          g.use(M.marble, vary(r, OLD))
          if (!mid) for (const [dx, dy, W, H] of [[0, -0.05, w - 0.85, 0.05], [0, 1.16, w - 0.85, 0.05], [-(w - 0.9) / 2, 0, 0.05, 1.16], [(w - 0.9) / 2, 0, 0.05, 1.16]]) g.box(x + dx, 0.72 + dy, 0.06, W, H, 0.035, { bevel: 0.01, skip: 'back' })
        }
      } else {
        // The slab is gone: its bed of mortar still clings to the bricks in ragged patches, with the holes of the iron clamps.
        if (mid) g.use(M.brick, 0xb4a89c), flat(x - w / 2 + 0.1, 0.3, x + w / 2 - 0.1, 2.34, 0.006)
        const rag = (cx, cy, rx, ry) => {
          const k = mid ? 11 : 44, p = [r() * 6, r() * 6, r() * 6, r() * 6], tint = vary(r, 0xd2c4ac, 0.06), ring = (o) => Array.from({ length: k }, (_, j) => { const a = (j / k) * 2 * PI, q = 0.88 + 0.13 * sin(2 * a + p[0]) + 0.1 * sin(3 * a + p[1]) + 0.06 * sin(8 * a + p[2]) + 0.035 * sin(17 * a + p[3]) + o; return [cx + rx * cos(a) * q, Math.min(2.33, max(0.3, cy + ry * sin(a) * q))] })
          if (!mid) g.use(M.plasterWorn, 0x9a8a76).shape(ring(0.05), [], (a, b) => [a, b, 0.008])
          g.use(M.plasterWorn, tint).shape(ring(0), [], (a, b) => [a, b, 0.014])
        }
        const H = w / 2 - 0.2
        rag(x - H * 0.25, 0.95, H * 0.72, 0.68), rag(x + H * 0.45, 1.75, H * 0.52, 0.5)
        if (!mid) for (const [dx, y] of [[-0.6, 0.6], [0.6, 0.6], [-0.6, 2.0], [0.6, 2.0]]) g.use(M.iron, 0x4a3830).box(x + dx * H, y, 0.014, 0.035, 0.05, 0.03)
      }
      g.use(M.marble, vary(r, WHITE)).box(i * w + 0.15, 0.28, 0.04, 0.28, 2.06, 0.09, edge({ bevel: 0.01, skip: 'back' }))
    }
    if (gate && mid) {
      const o = [[L / 2 - 0.85, 0], [L / 2 + 0.85, 0], [L / 2 + 0.85, 1.45]], frame = [[L / 2 - 1.16, 0], [L / 2 + 1.16, 0], [L / 2 + 1.16, 1.5]]
      for (let i = 1; i < 6; i++) { const a = (PI * i) / 6; o.push([L / 2 + 0.85 * cos(a), 1.45 + 0.85 * sin(a)]), frame.push([L / 2 + 1.12 * cos(a), 1.45 + 1.1 * sin(a)]) }
      o.push([L / 2 - 0.85, 1.45]), frame.push([L / 2 - 1.16, 1.5])
      g.use(M.marble, 0xd8cdba).shape(frame, [], (a, b) => [a, b, 0.06]).use(M.planks, 0x6e5a46).shape(o, [], (a, b) => [a, b, 0.08])
    } else if (gate) {
      for (const s of [-1, 1]) g.use(M.marble, WHITE).box(L / 2 + s * 1.02, 0, 0.04, 0.32, 2.36, 0.12, { bevel: 0.012 })
      g.arch(L / 2, 1.45, 0.02, 0.85, 0.24, 0.12, { seg: 14 })
    }
    if (mid) return
    g.use(M.marble, 0xc9bfad)
    for (const p of gate ? [[[0, 0], [L / 2 - 1.18, 0]], [[L / 2 + 1.18, 0], [L, 0]]] : [[[0, 0], [L, 0]]]) g.sweep(P.prof('base', 0.32, 0.17), p, { caps: gate })
    g.use(M.marble, OLD).sweep(P.prof('cornice', 0.36, 0.3), [[0, 0], [L, 0]], { y: 2.36, caps: false })
  })
  // Parapet of thin slabs and posts on the coping of the podium.
  g.use(M.marble, 0xd6ccba).quad([0, S.podium + 0.002, S.arena + 0.32], [L, S.podium + 0.002, S.arena + 0.32], [L, S.podium + 0.002, S.arena - 0.02], [0, S.podium + 0.002, S.arena - 0.02])
  for (let i = 0; i < n; i++) {
    const w = L / n, x = (i + 0.5) * w
    g.use(M.marble, vary(r, WHITE, 0.08)).box(i * w + 0.1, S.podium, S.arena + 0.16, 0.2, 1.0, 0.24, mid ? { bevel: 0, skip: 'bottom' } : { bevel: 0.014 })
    if (r() < 0.07) continue
    g.use(M.proconnesian, vary(r, OLD, 0.1)).box(x + 0.1, S.podium, S.arena + 0.16, w - 0.2, 0.84, 0.1, mid ? { bevel: 0, skip: 'bottom left right' } : { bevel: 0.01 })
    g.use(M.carved, 0xeae0cd).quad([x + w / 2 - 0.2, S.podium + 0.12, S.arena + 0.108], [x - w / 2 + 0.4, S.podium + 0.12, S.arena + 0.108], [x - w / 2 + 0.4, S.podium + 0.72, S.arena + 0.108], [x + w / 2 - 0.2, S.podium + 0.72, S.arena + 0.108])
  }
}
function seatsMid(g, L, seed, { split = 3, vom = false, gate = false } = {}) {
  const r = random(seed), sw = split > 1 ? S.stair : 0
  for (const [z, y] of seatRows) for (let i = 0; i < split; i++) {
    const a = lerp(sw, L, i / split), b = lerp(sw, L, (i + 1) / split), odd = split > 1 && r() < 0.08, mat = odd ? M.limestone : M.proconnesian, t = vary(r, odd ? STONE : OLD, split > 1 ? 0.07 : 0.03, 0.02)
    g.use(mat, t, 0.86).quad([b, y, z], [a, y, z], [a, y + H, z], [b, y + H, z])
    g.use(mat, t, 1, 0.9).quad([a, y + H, z + T], [b, y + H, z + T], [b, y + H, z], [a, y + H, z])
  }
  const q = (z0, y0, z1, y1, m = M.proconnesian, t = 0xcdc3b1, a = 0, b = L) => (y0 === y1 ? g.use(m, t).quad([a, y0, z1], [b, y0, z1], [b, y0, z0], [a, y0, z0]) : g.use(m, t).quad([b, y0, z0], [a, y0, z0], [a, y1, z1], [b, y1, z1]))
  if (split > 1) {
    for (let i = 0; i < 24; i++) {
      const z = S.front + (i * T) / 2, y = S.podium + i * 0.2
      q(z, y, z, y + 0.2, M.proconnesian, 0xc2b7a4, 0, sw), q(z, y + 0.2, z + T / 2, y + 0.2, M.proconnesian, 0xd2c8b6, 0, sw)
    }
    for (let i = 0; i < 24; i++) {
      const z = i < 20 ? 50.7 + i * 0.26 : 55.9 + (i - 20) * 0.3275, d = i < 20 ? 0.26 : 0.3275, y = S.walkY + i * 0.2
      q(z, y, z, y + 0.2, M.proconnesian, 0xb5aa98, 0, sw), q(z, y + 0.2, z + d, y + 0.2, M.proconnesian, 0xc9bfad, 0, sw)
    }
    g.use(M.proconnesian, 0xbdb3a2)
    cheeks(g, [[S.wall, S.walkY], [S.wall, S.wallY], [S.back, S.wallY + H], [S.prom, S.promY], [55.9, 11.4]], sw)
  }
  q(S.walk, S.walkY, S.wall, S.walkY), q(S.wall, S.walkY, S.wall, S.wallY, M.marble, OLD, sw, L), q(S.wall, S.wallY, S.back, S.wallY, M.marble, OLD, sw, L)
  if (vom) g.use(M.dirt, 0x2c2621).quad([L / 2 + 1.45, S.walkY, S.wall - 0.02], [L / 2 + 0.05, S.walkY, S.wall - 0.02], [L / 2 + 0.05, 9.7, S.back + 1], [L / 2 + 1.45, 9.7, S.back + 1])
  q(S.arena + 0.3, S.podium, S.front, S.podium)
  if (split > 1) return void (podium(g, random(seed * 17 + 5), L, gate, true), g.use(M.marble, OLD).box(L / 2, S.podium - 0.3, S.arena - 0.05, L, 0.3, 0.4, { skip: 'left right bottom' }))
  q(S.arena, 0, S.arena, S.podium, M.marble, 0xcfc4b1)
  if (gate) {
    const o = [[L / 2 + 0.85, 0], [L / 2 - 0.85, 0], [L / 2 - 0.85, 1.45]], frame = [[L / 2 + 1.16, 0], [L / 2 - 1.16, 0], [L / 2 - 1.16, 1.5]]
    for (let i = 1; i < 6; i++) { const a = PI - (PI * i) / 6; o.push([L / 2 + 0.85 * cos(a), 1.45 + 0.85 * sin(a)]), frame.push([L / 2 + 1.12 * cos(a), 1.45 + 1.1 * sin(a)]) }
    o.push([L / 2 + 0.85, 1.45]), frame.push([L / 2 + 1.16, 1.5])
    g.use(M.marble, 0xd8cdba).shape(frame.reverse(), [], (a, b) => [a, b, S.arena - 0.03], true).use(M.planks, 0x6e5a46).shape(o.reverse(), [], (a, b) => [a, b, S.arena - 0.05], true)
  }
  g.use(M.marble, OLD).box(L / 2, S.podium - 0.3, S.arena, L, 0.3, 0.4, { skip: 'left right bottom' }).box(L / 2, S.podium, S.arena + 0.16, L, 0.86, 0.16, { skip: 'left right bottom' })
}
function seatsFar(g, L) {
  const q = (z0, y0, z1, y1, t) => g.use(M.proconnesian, t).quad([L, y0, z0], [0, y0, z0], [0, y1, z1], [L, y1, z1])
  q(S.arena, 0, S.arena, 3.5, 0xcfc4b1), q(S.arena + 0.3, 3.5, S.front, S.podium, 0xa59a88), q(S.front, S.podium, S.walk, S.walkY, 0xc4b9a6), q(S.wall, S.walkY, S.wall, S.wallY, 0xcabfac), q(S.back, S.wallY, S.prom, S.promY, 0xc4b9a6)
  g.use(M.proconnesian, 0xcdc3b1).quad([0, S.walkY, S.wall], [L, S.walkY, S.wall], [L, S.walkY, S.walk], [0, S.walkY, S.walk])
}

// ------------------------------------------------------------------ promenade

const cy = S.promY + S.col
export const colIn = 57.75, colOut = 60.55
function promenade(g, L, level, seed, { roof = true } = {}) {
  const r = random(seed), zi = colIn, zo = colOut
  const slab = (y, z0, z1, x0 = 0, x1 = L) => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0])
  if (level === 0) {
    g.use(M.marble, OLD).sweep([[0, 0], [0.04, 0.02], [0.05, 0.2], [0.02, 0.24], [-0.5, 0.24]], [[L, S.prom], [0, S.prom]], { y: S.promY - 0.24, caps: false })
    for (let a = 0; a < L - 0.01; ) {
      let b = a + r.range(1.1, 1.9)
      if (L - b < 0.7) b = L
      for (const [p, q] of [[S.prom + 0.4, 58.9], [58.9, S.outer - 0.45]]) g.use(r() < 0.9 ? M.marblefloor : M.marble, vary(r, 0xd8cebc, 0.1, 0.03)).quad([a, S.promY, q - 0.006], [b - 0.006, S.promY, q - 0.006], [b - 0.006, S.promY, p], [a, S.promY, p])
      a = b
    }
    g.use(M.dirt, 0x75695a), slab(S.promY - 0.015, S.prom + 0.3, S.outer - 0.4)
    g.use(M.brick, 0xe2d3c2).box(L / 2, S.promY, S.outer - 0.22, L, 0.92, 0.44, { skip: 'left right bottom' })
    g.use(M.marble, OLD).sweep([[0, 0], [0.05, 0.02], [0.06, 0.12], [0, 0.17], [-0.44, 0.17], [-0.5, 0.12], [-0.49, 0.02], [-0.44, 0]], [[0, S.outer], [L, S.outer]], { y: S.promY + 0.92, caps: false })
  } else {
    g.use(M.marblefloor, 0xd8cebc), slab(S.promY, S.prom, S.outer - 0.4)
    g.use(level > 1 ? M.brick : M.marble, OLD).box(L / 2, S.promY, S.outer - 0.22, L, 1.08, 0.44, { skip: 'left right bottom' })
  }
  // Entablatures: architrave, frieze, cornice on both faces.
  const beam = (z) => {
    if (level === 0) {
      for (const [face, flip] of [[1, false], [-1, true]]) {
        g.use(M.marble, vary(r, WHITE, 0.05)).sweep([...P.prof('architrave', 0.46, 0.22).slice(0, -1), [0.02, 0.47], [0.02, 0.68]], [[0, z + face * 0.27], [L, z + face * 0.27]], { y: cy, flip, caps: false })
        g.use(M.marble, vary(r, OLD, 0.05)).sweep(P.prof('cornice', S.entab - 0.68, 0.42), [[0, z + face * 0.27], [L, z + face * 0.27]], { y: cy + 0.68, flip, caps: false })
        for (let i = 0; i < 26; i++) g.box(((i + 0.5) * L) / 26, cy + 0.72, z + face * 0.36, 0.15, 0.1, 0.12, { skip: 'top' })
      }
      g.use(M.marble, 0xc9bfad).quad([0, cy, z - 0.27], [L, cy, z - 0.27], [L, cy, z + 0.27], [0, cy, z + 0.27])
      if (!roof) g.use(M.limestone, 0xb5a98f).quad([0, cy + S.entab, z + 0.7], [L, cy + S.entab, z + 0.7], [L, cy + S.entab, z - 0.7], [0, cy + S.entab, z - 0.7])
    } else if (level === 1) {
      g.use(M.marble, OLD).box(L / 2, cy, z, L, 0.68, 0.62, { skip: 'left right' }).box(L / 2, cy + 0.7, z, L, S.entab - 0.7, 1.2, { skip: 'left right' })
    } else g.use(M.marble, 0xd0c6b4).box(L / 2, cy, z, L, S.entab, 0.95, { skip: 'left right' })
  }
  if (roof) beam(zi)
  beam(zo)
  if (!roof) return
  const y0 = cy + S.entab, a = [0, y0 + 0.05, zo + 0.8], b = [L, y0 + 0.05, zo + 0.8], c = [L, y0 + 1.15, zi - 0.55], d = [0, y0 + 1.15, zi - 0.55]
  g.use(M.rooftile, vary(r, 0xffffff, 0.08)).tiles(a, b, c, d, { relief: level === 0 ? 1 : 0, thick: 0.06 })
  g.use(M.planks, 0xb09a80).quad([0, y0 + 1.05, zi - 0.5], [L, y0 + 1.05, zi - 0.5], [L, y0 - 0.02, zo + 0.75], [0, y0 - 0.02, zo + 0.75])
  g.use(M.marble, OLD).quad([L, y0, zi - 0.55], [0, y0, zi - 0.55], [0, y0 + 1.17, zi - 0.55], [L, y0 + 1.17, zi - 0.55]).quad([0, y0 + 1.12, zi - 0.5], [L, y0 + 1.12, zi - 0.5], [L, y0 + 1.17, zi - 0.56], [0, y0 + 1.17, zi - 0.56])
  if (level < 2) {
    g.use(M.marble, WHITE).sweep(P.prof('cornice', 0.34, 0.3), [[0, zi - 0.55], [L, zi - 0.55]], { y: y0 + 0.86, flip: true, caps: false }).sweep(P.prof('string', 0.16, 0.12), [[0, zi - 0.55], [L, zi - 0.55]], { y: y0 + 0.02, flip: true, caps: false })
    for (let i = 0; i < 4; i++) g.use(M.carved, vary(r, 0xe6dccb, 0.06)).box(((i + 0.5) * L) / 4, y0 + 0.24, zi - 0.56, L / 4 - 0.34, 0.54, 0.05, { bevel: level ? 0 : 0.014, skip: 'front' })
    g.use(M.rooftile, 0xffffff)
    for (let i = 0; i < 14; i++) g.box(((i + 0.5) * L) / 14, y0 + 1.18, zi - 0.62, 0.2, level ? 0.2 : 0.24, 0.06, { bevel: level ? 0 : 0.02, skip: 'bottom' })
  }
  if (level) return
  g.use(M.timber, 0xc0a88c)
  for (let i = 0; i < 9; i++) {
    const x = ((i + 0.5) * L) / 9
    g.at(x, y0 + 0.42, (zi + zo) / 2, 0, () => g.box(0, -0.09, 0, 0.13, 0.18, zo - zi + 0.6), { pitch: 0.281 })
    g.box(x, cy + 0.72, (zi + zo) / 2, 0.16, 0.2, zo - zi - 0.5, { skip: 'front back' })
  }
  g.box(L / 2, y0 + 0.36, (zi + zo) / 2, L, 0.12, 0.12, { skip: 'left right' })
}

function distant(g, L, c) {
  g.use(M.marblefloor, 0xd8cebc).quad([0, S.promY, S.outer], [L, S.promY, S.outer], [L, S.promY, S.prom], [0, S.promY, S.prom]).use(M.brick, OLD).quad([0, S.promY, S.outer], [L, S.promY, S.outer], [L, S.promY + 1, S.outer], [0, S.promY + 1, S.outer])
  g.use(M.marble, 0xd0c6b4).box(L / 2, cy, colOut, L, S.entab, 0.95, { skip: 'left right bottom' })
  const y = cy + S.entab
  if (!c) g.use(M.rooftile, 0xffffff).quad([0, y, colOut + 0.8], [L, y, colOut + 0.8], [L, y + 1.1, colIn - 0.5], [0, y + 1.1, colIn - 0.5]).use(M.marble, 0xd0c6b4).quad([L, cy, colIn - 0.5], [0, cy, colIn - 0.5], [0, y + 1.1, colIn - 0.5], [L, y + 1.1, colIn - 0.5])
}

// ------------------------------------------------------------------ outer walls. y: low −16…−3, ground −3…7.6, upper 7.6…12.3

const brick = [M.brick, 0xffffff], bandsM = [M.bands, 0xf6eede]
function pier(g, x, w, d, y0, y1, r, level, mat = M.bands) {
  if (level) return g.use(mat, 0xf0e6d6).box(x, y0, d / 2, w, y1 - y0, d, { skip: 'back bottom' })
  const n = 3
  for (let i = 0; i < n; i++) g.use(mat, vary(r, 0xf0e6d6, 0.07)).box(x, lerp(y0, y1, i / n), d / 2, w, (y1 - y0) / n - 0.01, d, { bevel: 0.02, skip: 'back bottom' + (i < n - 1 ? ' top' : '') })
  g.use(M.limestone, vary(r, STONE)).box(x, y0, d / 2 + 0.03, w + 0.08, 0.45, d + 0.06, { bevel: 0.03, skip: 'back bottom' })
}
const arcTop = (o, n) => Array.from({ length: n + 1 }, (_, i) => { const a = PI - (PI * i) / n; return [o.x + (o.w / 2) * cos(a), o.y + o.h + (o.w / 2) * o.arch * sin(a)] })
/** Arcade storey. kind: open, blocked, shop, stair. k = sideways stretch when the bay is bent. */
function arcade(g, L, k, y0, spring, rise, y1, kind, level, seed, { back = 3.2, mat = brick } = {}) {
  const r = random(seed), W = 5.5 / k, c = L / 2, o = { x: c, y: y0, w: W, h: spring - y0, arch: rise / (W / 2) }
  g.at(0, 0, S.outer, 0, () => {
    if (level === 2) {
      g.use(...mat).quad([0, y0, 0], [L, y0, 0], [L, y1, 0], [0, y1, 0])
      if (kind === 'open' || kind === 'gallery') g.use(M.dirt, 0x3a332b).quad([c - W / 2, y0, 0.06], [c + W / 2, y0, 0.06], [c + W * 0.36, spring + rise * 0.72, 0.06], [c - W * 0.36, spring + rise * 0.72, 0.06])
      return
    }
    const seg = level ? 8 : 16
    g.use(...mat).wall(L, y0, y1 - y0, kind === 'open' || kind === 'gallery' ? 0.95 : 0.45, [o], { seg, caps: false, mats: { reveal: brick } })
    if (level === 0) {
      // two rings of thin bricks, set forward a little
      g.use(M.brick, vary(r, 0xf6d9c6, 0.06)).arch(c, spring, 0.0, W / 2, 0.36 / k, 0.09, { seg: 26, rise: o.arch })
      g.use(M.brick, vary(r, 0xe9cbb8, 0.06)).arch(c, spring, -0.01, W / 2 + 0.38 / k, 0.34 / k, 0.07, { seg: 26, rise: o.arch })
      g.use(M.limestone, STONE)
      for (const s of [-1, 1]) g.box(c + s * (W / 2 - 0.02), spring - 0.28, -0.3, 0.42 / k, 0.28, 0.85, { bevel: 0.02 })
    }
    if (kind === 'gallery') return
    if (kind === 'open') {
      g.use(M.brick, 0x8f7f70).box(c, y0, -back, W + 0.4, y1 - y0, 0.1, { skip: 'back left right bottom' })
      g.use(M.dirt, 0xa79a88).quad([c - W / 2 - 0.2, y0, 0], [c + W / 2 + 0.2, y0, 0], [c + W / 2 + 0.2, y0, -back], [c - W / 2 - 0.2, y0, -back])
      g.use(M.plasterWorn, 0xb5a892).surf(level ? 6 : 12, 1, (u, v) => [c + (W / 2) * cos(PI * u), spring + rise * sin(PI * u), lerp(-back, -0.95, v)], { flip: true })
      g.use(M.rubble, 0xa99c88)
      for (const [s, p, q] of [[-1, -0.9, -back], [1, -back, -0.9]]) g.quad([c + (s * W) / 2, y0, p], [c + (s * W) / 2, y0, q], [c + (s * W) / 2, spring + 0.1, q], [c + (s * W) / 2, spring + 0.1, p])
      return
    }
    const z = -0.42, tall = 2.3 + (y0 < -0.5 ? 0.3 : 0)
    const hole = kind === 'blocked' ? [{ x: c + r.range(-0.6, 0.6), y: spring - 0.9, w: 0.9 / k, h: 1.1, arch: 1 }] : [{ x: c - (kind === 'shop' ? 0.7 : 0) / k, y: y0, w: (kind === 'shop' ? 2.2 : 1.6) / k, h: tall, arch: kind === 'stair' ? 1 : 0 }]
    if (kind === 'shop') hole.push({ x: c + 1.6 / k, y: y0 + 1.3, w: 0.8 / k, h: 0.8, arch: 0 })
    const fill = r() < 0.4 ? [M.rubble, vary(r, 0xe6dccb)] : r() < 0.5 ? [M.plasterWorn, vary(r, 0xe0d0b8)] : [M.brick, vary(r, 0xe8d6c4)]
    const head = (h) => (h.arch ? arcTop(h, 8) : [[h.x - h.w / 2, y0 + h.h], [h.x + h.w / 2, y0 + h.h]])
    const outline = [[c - W / 2, y0], ...hole.filter((h) => h.y === y0).flatMap((h) => [[h.x - h.w / 2, y0], ...head(h), [h.x + h.w / 2, y0]]), [c + W / 2, y0], ...arcTop(o, seg).reverse()]
    const windows = hole.filter((h) => h.y !== y0).map((h) => [[h.x - h.w / 2, h.y], [h.x + h.w / 2, h.y], ...(h.arch ? arcTop(h, 8).reverse() : [[h.x + h.w / 2, h.y + h.h], [h.x - h.w / 2, h.y + h.h]])])
    g.use(...fill).shape(outline, windows, (a, b) => [a, b, z])
    for (const h of hole) {
      g.use(M.dirt, 0x1d1916).box(h.x, h.y, z - 0.35, h.w + 0.1, h.h + (h.arch ? h.w / 2 : 0), 0.02, { skip: 'back' })
      if (level) continue
      g.use(M.limestone, vary(r, STONE))
      if (h.y !== y0) { g.box(h.x, h.y - 0.14, z + 0.03, h.w + 0.3, 0.14, 0.22, { bevel: 0.015 }); continue }
      if (h.arch) g.arch(h.x, h.y + h.h, z + 0.02, h.w / 2, 0.2, 0.16, { seg: 12 })
      else g.box(h.x, h.y + h.h, z + 0.02, h.w + 0.6, 0.3, 0.2, { bevel: 0.02 })
      for (const s of [-1, 1]) g.box(h.x + s * (h.w / 2 + 0.09), h.y, z + 0.02, 0.2, h.h, 0.16, { bevel: 0.015 })
      g.use(M.planks, vary(r, 0x9a8266, 0.15))
      for (let i = 0; i < 5; i++) g.box(h.x - h.w / 2 + (h.w * (i + 0.5)) / 5, h.y, z - 0.14, h.w / 5 - 0.012, h.h, 0.05, { bevel: 0.006, skip: 'back' })
      g.use(M.iron, 0x6b6055).box(h.x, h.y + 0.45, z - 0.105, h.w, 0.07, 0.02).box(h.x, h.y + h.h - 0.5, z - 0.105, h.w, 0.07, 0.02)
    }
  })
}
function ground(g, L, k, kind, level, seed, low = false) {
  const r = random(seed + 5), y0 = low ? -2.6 : -0.1
  arcade(g, L, k, y0, low ? 3.0 : 3.3, 2.75, 7.6, kind, level, seed, { mat: seed % 3 ? bandsM : brick })
  g.at(0, 0, S.outer, 0, () => {
    g.use(M.ashlar, 0xe9dfcf).quad([0, -3.4, 0.02], [L, -3.4, 0.02], [L, y0, 0.02], [0, y0, 0.02])
    pier(g, 0, 1.5 / k, 0.55, -3.4, 7.3, r, level)
    if (level < 2) g.use(M.marble, 0xcfc4b0).sweep(P.prof('string', 0.32, 0.34), [[0, 0], [L, 0]], { y: 7.42, caps: false })
    else g.use(M.limestone, 0xcfc4b0).quad([0, 7.4, 0.2], [L, 7.4, 0.2], [L, 7.75, 0.2], [0, 7.75, 0.2])
  })
}
function lowTier(g, L, k, kind, level, seed) {
  const r = random(seed + 9)
  arcade(g, L, k, -15.8, -8.2, 2.75, -3.2, kind, level, seed, { mat: seed % 2 ? bandsM : brick, back: 2.4 })
  g.at(0, 0, S.outer, 0, () => {
    pier(g, 0, 1.9 / k, 1.1, -16.4, -3.6, r, level, M.ashlar)
    if (level === 2) return
    g.use(M.limestone, 0xc4b9a4).box(0, -3.62, 0.55, 2.1 / k, 0.28, 1.25, { bevel: level ? 0 : 0.03 })
    g.sweep(P.prof('string', 0.3, 0.3), [[0, 0], [L, 0]], { y: -3.35, caps: false })
  })
}
function upper(g, L, k, level, seed) {
  const r = random(seed), w = 1.25 / k, c = L / 2, list = [-1, 0, 1].map((i) => ({ x: c + (i * 2.05) / k, y: 9.0, w, h: 1.1, arch: 1 })).filter(() => r() > 0.12)
  g.at(0, 0, S.outer, 0, () => {
    const mat = seed % 2 ? [M.brick, vary(r, 0xfff4e6, 0.05)] : [M.bands, 0xf6eede]
    if (level === 2) {
      g.use(...mat).quad([0, 7.6, 0], [L, 7.6, 0], [L, S.promY, 0], [0, S.promY, 0])
      g.use(M.dirt, 0x3a332b)
      for (const o of list) g.quad([o.x - w / 2, o.y, 0.05], [o.x + w / 2, o.y, 0.05], [o.x + w / 2, o.y + 1.5, 0.05], [o.x - w / 2, o.y + 1.5, 0.05])
      g.use(M.marble, 0xcfc4b0).quad([0, 11.9, 0.3], [L, 11.9, 0.3], [L, 12.4, 0.3], [0, 12.4, 0.3])
      return
    }
    g.use(...mat).wall(L, 7.6, S.promY - 7.6, 0.6, list, { seg: level ? 5 : 10, caps: false, mats: { reveal: brick } })
    g.use(M.dirt, 0x241f1b).quad([0.4, 8.6, -0.62], [L - 0.4, 8.6, -0.62], [L - 0.4, 11.2, -0.62], [0.4, 11.2, -0.62])
    for (const o of list) {
      if (level === 0) g.use(M.brick, vary(r, 0xf0d2be)).arch(o.x, o.y + o.h, 0.01, w / 2, 0.26 / k, 0.08, { seg: 12 }).use(M.limestone, STONE).box(o.x, o.y - 0.12, 0.05, w + 0.3, 0.12, 0.3, { bevel: 0.015 })
      if (r() < 0.35) g.use(M.brick, vary(r, 0xe2d0be)).box(o.x, o.y, -0.3, w, o.h + w * 0.48, 0.3, { skip: 'back left right' })
      else if (level === 0) g.use(M.limestone, 0xc9bea9).box(o.x, o.y, -0.3, 0.09, o.h + w * 0.45, 0.1).box(o.x, o.y + o.h - 0.05, -0.3, w, 0.09, 0.1)
    }
    pier(g, 0, 1.2 / k, 0.3, 7.7, 11.9, r, level, M.brick)
    g.use(M.marble, 0xd3c9b6).sweep(P.prof('cornice', 0.5, 0.42), [[0, 0], [L, 0]], { y: 11.86, caps: false })
  })
}

// ------------------------------------------------------------------ protos

/** Registers every bay type, straight (s-) and bent (c-). */
export function cavea(m) {
  const add = (name, levels, { far0 = 55, far1 = 260, far2 = 1000 } = {}) => {
    const fars = [far0, far1, far2]
    m.proto(name, levels.map((build, i) => ({ far: i === levels.length - 1 ? 1e9 : fars[i], build })), { shadow: 1 })
  }
  for (const c of [0, 1]) {
    const L = c ? S.curve : S.bay, k = c ? S.outer / S.ref : 1, id = c ? 'c-' : 's-', w = (step, fn) => curved(c, step, fn), steps = [1.4, 3, 9]
    const kinds = { seats2: [23], seats3: [37], ...(c ? {} : { seats1: [11], seats4: [58, { worn: 0.3 }] }), gate: [41, { gate: true }], vom: [53, { vom: true }], ...(c ? {} : { mouth: [53, { vom: true, real: true }] }) }
    for (const [n, [seed, o]] of Object.entries(kinds)) add(id + n, [w(1.4, (g) => seatsFine(g, L, seed + c, o)), w(3, (g) => seatsMid(g, L, seed + c, { ...o })), w(9, (g) => seatsMid(g, L, seed + c, { split: 1 })), w(9, (g) => seatsFar(g, L))], { far0: 34 })
    for (const s of [1, 2]) add(id + 'prom' + s, [0, 1, 2, 3].map((l) => w(steps[l] ?? 9, (g) => (l < 3 ? promenade(g, L, l, s * 7 + c, { roof: !c }) : distant(g, L, c)))), { far0: 40, far1: 190 })
    for (const [n, kind, seed] of [['g-open', 'open', 3], ['g-blocked', 'blocked', 7], ['g-shop', 'shop', 6], ['g-stair', 'stair', 10], ['g-gallery', 'gallery', 9]]) add(id + n, [0, 1, 2].map((l) => w(steps[l], (g) => ground(g, L, k, kind, l, seed))), { far0: 70, far1: 270 })
    for (const [n, kind, seed] of [['h-open', 'open', 4], ['h-blocked', 'blocked', 8], ['h-shop', 'stair', 13]]) add(id + n, [0, 1, 2].map((l) => w(steps[l], (g) => ground(g, L, k, kind, l, seed, true))), { far0: 70, far1: 270 })
    for (const [n, kind, seed] of [['l-open', 'open', 21], ['l-blocked', 'blocked', 24], ['l-stair', 'stair', 27]]) add(id + n, [0, 1, 2].map((l) => w(steps[l], (g) => lowTier(g, L, k, kind, l, seed))), { far0: 80, far1: 270 })
    for (const s of [1, 2, 3]) add(id + 'upper' + s, [0, 1, 2].map((l) => w(steps[l], (g) => upper(g, L, k, l, s * 5 + 1))), { far0: 70, far1: 270 })
  }
  // Columns of the promenade.
  const col = (level) => (g) => {
    const r = 0.34, h = S.col, base = 0.36, cap = 0.86, seg = [28, 14, 7][level]
    g.use(M.marble, 0xe8dfcd)
    if (level === 0) g.box(0, 0, 0, r * 2.75, base * 0.34, r * 2.75, { bevel: 0.012, skip: 'bottom' }).lathe([[r * 1.26, 0.34], [r * 1.38, 0.46], [r * 1.24, 0.58], [r * 1.14, 0.68], [r * 1.25, 0.84], [r * 1.16, 0.95], [r * 1.08, 1]].map(([a, b]) => [a, b * base]), { seg })
    else if (level === 1) g.box(0, 0, 0, r * 2.7, base * 0.4, r * 2.7, { skip: 'bottom' }).lathe([[r * 1.35, base * 0.4], [r * 1.1, base]], { seg })
    else g.box(0, 0, 0, r * 2.5, base, r * 2.5, { skip: 'bottom' })
    g.use(M.proconnesian, 0xe6decf)
    g.lathe(level === 2 ? [[r, base], [r * 0.87, h - cap]] : [[r * 1.08, base], [r * 1.08, base + 0.05], [r, base + 0.09], [r * 0.985, base + 1.8], [r * 0.93, base + 3.4], [r * 0.87, h - cap - 0.1], [r * 0.95, h - cap - 0.07], [r * 0.95, h - cap - 0.01], [r * 0.88, h - cap]], { seg, crease: 0.9 })
    g.at(0, h - cap, 0, () => P.capital(g, r * 0.88, cap, 'corinthian', M.marble, level))
  }
  const stick = (g) => {
    g.use(M.marble, 0xdcd2c0)
    for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i * PI) / 2, () => g.quad([-0.3, 0, 0.3], [0.3, 0, 0.3], [0.3, S.col, 0.3], [-0.3, S.col, 0.3]))
  }
  m.proto('prom-column', [{ far: 13, build: col(0) }, { far: 48, build: col(1) }, { far: 230, build: col(2) }, { far: 1500, build: stick }], { shadow: 2, solid: 'cylinder', solidScale: 0.85 })
}

/**
 * Colliders of the seating. side: 1 east, −1 west; bays: list of bay indices present; gates: bays with a passage through the podium;
 * mouths: bays whose vomitorium leads somewhere. Straight sides are exact, the curve uses short chords.
 */
export function caveaColliders(m, { side, bays, gates = [], mouths = [] }) {
  const L = S.bay
  m.collide((g) => g.at(0, 0, side > 0 ? S.z1 : S.z0, (side * PI) / 2, () => {
    for (const i of bays) g.at(i * L, 0, 0, 0, () => rowsAndWalls(g, L, (x, y, z) => [x, y, z], gates.includes(i), mouths.includes(i)))
  }))
}
function rowsAndWalls(g, L, p, gate, mouth) {
  const w = S.stair
  const flat = (x0, x1, y0, z0, y1, z1) => g.quad(p(x0, y1, z1), p(x1, y1, z1), p(x1, y0, z0), p(x0, y0, z0))
  const up = (x0, x1, z, y0, y1) => g.quad(p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z))
  const slot = [L / 2 + 0.05, L / 2 + 1.45]
  const spans = mouth ? [[w, slot[0]], [slot[1], L]] : [[w, L]]
  // podium front with parapet, its walk
  if (gate) up(0, L / 2 - 0.85, S.arena + 0.05, 0, 3.7), up(L / 2 + 0.85, L, S.arena + 0.05, 0, 3.7), up(L / 2 - 0.85, L / 2 + 0.85, S.arena + 0.05, 2.35, 3.7)
  else up(0, L, S.arena + 0.05, 0, 3.7)
  up(0, L, S.arena + 0.27, S.podium, 3.7), flat(0, L, S.podium, S.arena, S.podium, S.front)
  for (let i = 0; i < S.lower; i++) { const [z, y] = seatRows[i]; up(0, L, z, y, y + H), flat(0, L, y + H, z, y + H, z + T) }
  flat(0.05, w - 0.05, S.podium + 0.2, S.front, S.walkY, S.walk - T / 2)
  flat(0, L, S.walkY, S.walk, S.walkY, S.wall)
  for (const [a, b] of spans) {
    up(a, b, S.wall, S.walkY, S.wallY), flat(a, b, S.wallY, S.wall, S.wallY, S.back)
  }
  for (let i = 0; i < S.upper; i++) { const [z, y] = seatRows[S.lower + i]; for (const [a, b] of y < 9.7 ? spans : [[w, L]]) up(a, b, z, y, y + H), flat(a, b, y + H, z, y + H, z + T) }
  if (mouth) up(slot[0], slot[1], S.back + 3 * T, 9.72, S.wallY + 3 * H + 0.1)
  // stair in its cut
  flat(0, w, S.walkY + 0.1, 50.6, 11.5, 55.8), flat(0, w, 11.5, 55.8, S.promY, S.prom)
  for (const x of [0, w]) { const c = [[S.wall, S.walkY], [S.back, S.wallY + H], [S.prom, S.promY], [55.8, 11.4]].map(([z, y]) => p(x, y, z)); g.quad(...c) }
  flat(0, L, S.promY, S.prom, S.promY, S.outer), up(0, L, S.outer - 0.45, S.promY, S.promY + 1.1), up(0, L, S.outer, S.promY - 0.1, S.promY + 1.1)
}
export function sphendoneColliders(m) {
  m.collide((g) => g.at(0, 0, S.z1, 0, () => {
    for (let i = 0; i < 20; i++) {
      const a = -PI / 2 + i * S.arc
      const polar = (x, y, z) => { const t = a + x / S.ref; return [z * sin(t), y, z * cos(t)] }
      rowsAndWalls(g, S.curve, polar, false, false)
    }
  }))
}
