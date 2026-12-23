// Small repeated pieces of the walls: battlements, casemates, stairs, doors, plants, inscriptions.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, hypot, lerp, max, min, random, sin, sqrt } from '../../kit/geom.js'
import { BRICKS, RING, STONE, bandRows, face, outline, reveal, weather } from './masonry.js'
import { merlon } from './towers.js'

/** Merlons for long walls: 3 variants, origin at the foot of the merlon, +Z outwards, 1.45 wide. */
export const MERLON = { w: 1.42, h: 1.0, t: 0.62, pitch: 2.16 }
export function merlons(m, { name = 'merlon', tint = STONE, far = [48, 700], h = MERLON.h, w = MERLON.w, t = MERLON.t, mats = [M.ashlar, M.ashlar, M.rubble], count = 3 } = {}) {
  for (let i = 0; i < count; i++) {
    const make = (level) => (g) => merlon(g, 0, 0, 0, w, h, t, level, random(i * 97 + 3), { mat: mats[i % mats.length], tint })
    m.proto(name + i, [{ far: far[0], build: make(0) }, { far: far[0] * 5, build: make(1) }, { far: far[1], build: make(2) }], { shadow: 1 })
  }
}
export const isDark = (t) => ((t >> 16) & 255) < 60

/**
 * One bay of the arcade behind the outer wall: a shallow vaulted recess with a loophole, carrying the wall walk.
 * Origin at floor level in the middle, back wall towards +Z (the enemy), 3.7 m wide, front at z = 0.
 */
export function casemate(m, name, { w = 3.7, h = 2.75, depth = 1.35, tint = STONE, foot = 1.2 } = {}) {
  const r = w / 2 - 0.55
  const o = { x: w / 2, y: 0, w: r * 2, h: h - r - 0.42, arch: 1 }
  const make = (L) => (g) =>
    g.at(w / 2, 0, 0, PI, () => {
      if (L === 2) {
        g.use(M.ashlar, tint, 0.9).quad([0, -foot, 0], [w, -foot, 0], [w, h, 0], [0, h, 0])
        return g.use(M.ashlar, 0x4a453d, 1, 0.4).quad([o.x - r, 0, 0.02], [o.x + r, 0, 0.02], [o.x + r * 0.8, o.h + r * 0.75, 0.02], [o.x - r * 0.8, o.h + r * 0.75, 0.02])
      }
      const seg = L ? 6 : 14
      face(g, { x0: 0, x1: w, rows: bandRows(-foot, h, { top: h, first: 0.5, stone: 1.2, courses: 4, tint }), holes: [{ ...o, y: -foot - 1, h: o.h + foot + 1 }], cols: 4, ledge: L === 0, arcs: seg, tone: weather({ foot: 0, top: h + 4, seed: 4, damp: 0.7 }) })
      g.use(M.brick, BRICKS, 1, 0.75)
      reveal(g, { ...o, y: -foot, h: o.h + foot }, depth, { ground: 0, seg })
      if (L === 0) g.arch(o.x, o.h, RING, r, 0.36, 0.045, { seg })
      g.use(M.rubble, 0xe8dfd0, 1, 0.6).shape(outline({ ...o, y: -foot, h: o.h + foot }, seg), [], (a, b) => [a, b, -depth])
      // Loophole with splayed sides.
      if (L === 0) {
        g.use(M.brick, BRICKS, 1, 0.5).box(o.x, 0.95, -depth + 0.01, 0.62, 1.0, 0.05)
        g.use(M.limestone, 0x0c0b0a, 1, 0.05).box(o.x, 1.02, -depth + 0.03, 0.26, 0.82, 0.05)
      }
    })
  m.proto(name, [{ far: 55, build: make(0) }, { far: 220, build: make(1) }, { far: 900, build: make(2) }], { shadow: 1 })
  return { w, h, r, depth }
}

/**
 * Broad stair on the city side, against the inner face (z = 0 is the wall's city face, the stair on the −Z side):
 * y = 0 is the wall walk. It climbs towards +X (or −X when mirrored) and starts `drop` metres down; what is below ground is hidden.
 */
export function stairFlight(m, name, { drop = 14.4, w = 2.6, mirror = false, tint = STONE } = {}) {
  const s = mirror ? -1 : 1, rise = 0.2, run = 0.31, n = Math.round(drop / rise), len = n * run
  const X = (x) => s * x
  const make = (L) => (g) => {
    // Steps
    g.use(M.limestone, 0xe2dac8)
    if (L < 2)
      for (let i = 0; i < n; i++) {
        const y1 = -i * rise, x1 = -i * run
        if (L === 0) g.box(X(x1 - run / 2), y1 - rise, -w / 2, run + 0.02, rise, w, { bevel: 0.014, skip: 'bottom' })
        else {
          const a = [X(x1 - run), y1, -w], b = [X(x1 - run), y1, 0], c = [X(x1), y1, 0], d = [X(x1), y1, -w]
          s > 0 ? g.quad(a, b, c, d) : g.quad(d, c, b, a)
          const e = [X(x1 - run), y1 - rise, -w], f = [X(x1 - run), y1 - rise, 0]
          s > 0 ? g.quad(e, f, b, a) : g.quad(f, e, a, b)
        }
      }
    else {
      const q = [[X(-len), -drop, -w], [X(-len), -drop, 0], [X(0), 0, 0], [X(0), 0, -w]]
      g.quad(...(s > 0 ? q : q.reverse()))
    }
    // Landing at the head of the stair
    const land = 3.2
    g.use(M.paving, 0xddd4c4).box(X(land / 2), -0.18, -w / 2, land, 0.18, w, { bevel: L ? 0 : 0.03, skip: 'bottom' })
    // Outer cheek: masonry with two relieving arches under the upper part.
    const line = [[X(-len), -drop]], archR = [2.2, 1.7], cx = [-3.2, -9.2]
    const floorY = -14
    const cheek = [[-len, -drop], [-len, -drop - 1], [land, -drop - 1], [land, -0.18], [0, -0.18]]
    const holes = archR.map((r, i) => {
      const top = (cx[i] - r) * (rise / run) - 0.95, y = top - r
      return Array.from({ length: L ? 9 : 19 }, (_, k, q = L ? 8 : 18) => [cx[i] + r * cos((PI * k) / q), y + r * sin((PI * k) / q)]).concat([[cx[i] - r, floorY - 0.2], [cx[i] + r, floorY - 0.2]])
    })
    const put = (a, b) => [X(a), b, -w]
    g.use(M.ashlar, tint, 0.96)
    // Seen from the city (looking towards +Z) +X is on the left.
    g.shape(cheek, L < 2 ? holes : [], put, s > 0)
    if (L < 2) {
      g.use(M.brick, BRICKS, 1, 0.55)
      holes.forEach((h) => {
        const arc = h.slice(0, -2)
        for (let k = 0; k + 1 < arc.length; k++) {
          const [a, b] = [arc[k], arc[k + 1]], q = [put(...a), put(...b), [X(b[0]), b[1], 0], [X(a[0]), a[1], 0]]
          g.quad(...(s > 0 ? q.reverse() : q))
        }
        for (const [p, q, f] of [[arc[0], h[h.length - 1], 1], [arc[arc.length - 1], h[h.length - 2], -1]]) {
          const z = [put(...q), put(...p), [X(p[0]), p[1], 0], [X(q[0]), q[1], 0]]
          g.quad(...(s * f > 0 ? z.reverse() : z))
        }
        if (L === 0) {
          const r = abs(arc[0][0] - arc[arc.length - 1][0]) / 2, c = (arc[0][0] + arc[arc.length - 1][0]) / 2
          g.at(X(c), arc[0][1], -w, 0, () => g.with(M.brick, 0xf3dccb, () => g.arch(0, 0, RING, r, 0.36, 0.045, { seg: 16 })))
        }
      })
    }
    // End of the landing and a low coping along the open side.
    g.use(M.ashlar, tint, 0.92)
    const e = [[X(land), -drop - 1, -w], [X(land), -drop - 1, 0], [X(land), 0, 0], [X(land), 0, -w]]
    g.quad(...(s > 0 ? e.reverse() : e))
    g.use(M.limestone, 0xe6decd)
    const c0 = 0.34, t = 0.3, dir = Math.atan2(rise, run)
    if (L < 2) {
      for (let i = 0; i < n; i += 5) {
        const a = -(i + 5) * run, b = -i * run
        const P = (x, h, z) => [X(x), x * (rise / run) + h, z]
        const q = [[P(a, c0, -w + t), P(b, c0, -w + t), P(b, c0, -w), P(a, c0, -w)], [P(a, -0.3, -w), P(a, c0, -w), P(b, c0, -w), P(b, -0.3, -w)], [P(a, 0, -w + t), P(b, 0, -w + t), P(b, c0, -w + t), P(a, c0, -w + t)]]
        for (const k of q) g.quad(...(s > 0 ? k : k.reverse()))
      }
      g.box(X(land / 2), 0, -w + t / 2, land, c0 + 0.16, t, { bevel: L ? 0 : 0.03, skip: 'bottom' })
      g.box(X(land - t / 2), 0, -w / 2, t, c0 + 0.16, w, { bevel: L ? 0 : 0.03, skip: 'bottom' })
    }
  }
  m.proto(name, [{ far: 60, build: make(0) }, { far: 260, build: make(1) }, { far: 1100, build: make(2) }], { shadow: 1 })
  const collide = (g) => {
    const land = 3.2
    g.quad([X(-len), -drop, 0.05], [X(-len), -drop, -w], [X(0), 0, -w], [X(0), 0, 0.05])
    g.quad([X(0), 0, 0.05], [X(0), 0, -w], [X(land), 0, -w], [X(land), 0, 0.05])
    // Side walls: a cheek below the steps, the coping above them, and the end of the landing.
    g.quad([X(-len), -drop - 1, -w], [X(land), -drop - 1, -w], [X(land), 0.7, -w], [X(0), 0.7, -w])
    g.poly([[X(-len), -drop - 1, -w], [X(0), 0.7, -w], [X(-len), -drop + 0.7, -w]])
    g.quad([X(land), -drop, 0], [X(land), -drop, -w], [X(land), 0.9, -w], [X(land), 0.9, 0])
  }
  return { w, len, collide, run, rise, land: 3.2, s }
}

/** Small arched doorway applied to a wall face: stone frame, boarded door in shadow. Origin at the sill, +Z out of the wall. */
export function postern(m, name, { w = 1.5, h = 2.1, far = [60, 300] } = {}) {
  const make = (L) => (g) => {
    const r = w / 2, f = 0.32
    g.use(M.planks, 0x6b5a48, 1, 0.45).shape(outline({ x: 0, y: -0.6, w, h: h + 0.6, arch: 1 }, L ? 6 : 14), [], (a, b) => [a, b, 0.035])
    if (L === 0) {
      g.use(M.iron, 0x54493e, 1, 0.6)
      for (const y of [0.4, 1.3, h]) g.box(0, y, 0.045, w - 0.06, 0.07, 0.03)
      for (let i = 0; i < 4; i++) for (const y of [0.42, 1.32]) g.ball(-r + 0.2 + i * ((w - 0.4) / 3), y + 0.015, 0.07, 0.022, { seg: 6 })
    }
    g.use(M.limestone, 0xe8e0cf)
    for (const s of [-1, 1]) g.box(s * (r + f / 2), -0.6, 0.03, f, h + 0.6, 0.3, { bevel: L ? 0 : 0.025 })
    g.use(M.brick, 0xf3dccb).arch(0, h, 0.03, r, f + 0.06, 0.28, { seg: L ? 6 : 16 })
    g.use(M.limestone, 0xddd5c4).box(0, -0.62, 0.25, w + 0.9, 0.62, 0.6, { bevel: L ? 0 : 0.03 })
  }
  m.proto(name, far.map((d, i) => ({ far: d, build: make(i) })), { shadow: 1 })
}

/** Tufts and shrubs growing in joints and along the foot of walls: thin blades and leaves, only drawn near by. */
export function plants(m, { far = 55 } = {}) {
  const blade = (g, x, z, h, lean, a, w) => {
    const c = cos(a), s = sin(a), tip = [x + s * lean, h, z + c * lean], mid = [x + s * lean * 0.35, h * 0.55, z + c * lean * 0.35]
    const l = [x - c * w, 0, z + s * w], r = [x + c * w, 0, z - s * w], ml = [mid[0] - c * w * 0.7, mid[1], mid[2] + s * w * 0.7], mr = [mid[0] + c * w * 0.7, mid[1], mid[2] - s * w * 0.7]
    for (const f of [0, 1]) {
      const q = [l, r, mr, ml], t = [ml, mr, tip]
      g.quad(...(f ? q.reverse() : q))
      g.tri(...(f ? t.reverse() : t))
    }
  }
  const tuft = (n, r, h, colors, seed) => (g) => {
    const rnd = random(seed)
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = sqrt(rnd()) * r
      g.use(rnd.chance(0.5) ? M.grass : M.drygrass, rnd.pick(colors), rnd.range(0.95, 1.25), 0.9)
      blade(g, cos(a) * d, sin(a) * d, h * rnd.range(0.45, 1), rnd.range(0.05, 0.45) * h, rnd() * TAU, rnd.range(0.006, 0.014))
    }
  }
  const green = [0xe6f0c0, 0xcfdca4, 0xf0eebc], dry = [0xfff2cc, 0xfaeab8, 0xf0e4b4]
  m.proto('tuft-green', [{ far: far * 0.45, build: tuft(46, 0.22, 0.4, green, 3) }, { far, build: tuft(12, 0.2, 0.4, green, 4) }], { shadow: false })
  m.proto('tuft-dry', [{ far: far * 0.45, build: tuft(52, 0.28, 0.62, dry, 5) }, { far, build: tuft(13, 0.26, 0.6, dry, 6) }], { shadow: false })
  // Chips and fallen stones, half sunk in the ground: a scatter about 2.4 m long
  const bits = (n, seg, seed) => (g) => {
    const r = random(seed)
    for (let i = 0; i < n; i++) {
      const s = 0.035 + 0.15 * r() ** 2.6, x = (r() - 0.5) * 2.4, z = (r() + r() - 1) * 0.75, k = r() * 9
      g.use(r.chance(0.2) ? M.brick : M.limestone, r.pick([0xd8cebc, 0xc6bca8, 0xe4dac8, 0xb8ae9c]), 0.9, 0.85).at(x, s * 0.22, z, r() * 6.283, () => g.surf(seg, seg >> 1, (u, v) => {
        const a = u * 2 * PI, b = (v - 0.5) * PI, q = s * (1 + 0.2 * sin(a * 2 + k) + 0.13 * sin(a * 3 + k * 2 + b * 2)), c = Math.max(-0.62, Math.min(0.55, sin(b)))
        return [q * 1.25 * sin(a) * cos(b), q * c, q * 0.9 * cos(a) * cos(b)]
      }))
    }
  }
  m.proto('bits', [{ far: 20, build: bits(15, 8, 77) }, { far: 60, build: bits(9, 5, 77) }], { shadow: false })
  // A shrub or a drape of ivy: leaves scattered over a hemisphere or a hanging sheet.
  const leaf = (g, p, n, s, rnd) => {
    const a = rnd() * TAU, u = [cos(a), sin(a) * 0.6, sin(a) * 0.5], k = hypot(...u), t = u.map((v) => (v / k) * s)
    const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]].map((v) => v * 0.75)
    const q = [[p[0] - t[0], p[1] - t[1], p[2] - t[2]], [p[0] + b[0], p[1] + b[1], p[2] + b[2]], [p[0] + t[0], p[1] + t[1], p[2] + t[2]], [p[0] - b[0], p[1] - b[1], p[2] - b[2]]]
    g.quad(...q)
    g.quad(...q.reverse())
  }
  const shrub = (n, s, seed) => (g) => {
    const rnd = random(seed), tint = [0x7f9458, 0x6d8450, 0x93a164, 0x5e7347]
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, e = Math.acos(rnd()), q = 0.45 * (0.55 + 0.45 * rnd()) * (1 + 0.25 * sin(a * 3)), d = [sin(e) * cos(a), cos(e), sin(e) * sin(a)]
      g.use(M.grass, rnd.pick(tint), rnd.range(0.6, 1.05), 0.4 + 0.6 * rnd())
      leaf(g, [d[0] * q, d[1] * q * 0.9 + 0.12, d[2] * q], d, s * rnd.range(0.7, 1.3), rnd)
    }
  }
  m.proto('shrub', [{ far: 40, build: shrub(300, 0.045, 7) }, { far: 160, build: shrub(60, 0.1, 8) }], { shadow: 1 })
  // Ivy: about 3 m wide, climbs up to 2.6 m along a wall whose face is z = 0. A closed mat above the root, ragged and thin at the top.
  const ivy = (n, s, seed) => (g) => {
    const rnd = random(seed), tint = [0x5f7a45, 0x4f6a3c, 0x7a8c50, 0x6c7d45, 0x58703f]
    const top = (x) => max(0.25, (1.75 + 0.5 * sin(x * 2.1 + 0.6) + 0.32 * sin(x * 5.3 + 2) + 0.16 * sin(x * 11)) * sqrt(max(0, 1 - (x / 1.62) ** 2)))
    if (n > 300) for (let i = 0; i < 7; i++) { const x = -1.15 + i * 0.38; g.use(M.timber, 0x8a7a62, 0.8, 0.6).tube(Array.from({ length: 6 }, (_, q) => [x * (0.25 + 0.75 * (q / 5) ** 0.6) + 0.07 * sin(q * 2.3 + i), (q / 5) * top(x) * 0.9 - 0.05, 0.025]), 0.013, { seg: 4, caps: false }) }
    for (let i = 0; i < n; i++) {
      const x = rnd.range(-1.55, 1.55), h = top(x), t = rnd() ** 1.25, y = t * h * (rnd.chance(0.08) ? 1.18 : 1)
      if (t > 0.6 && sin(x * 9 + y * 4) + sin(y * 7 - x * 3) > 0.9) continue
      g.use(M.grass, rnd.pick(tint), rnd.range(0.6, 1.1), 0.5 + 0.5 * rnd())
      leaf(g, [x, y, 0.03 + rnd() * 0.12 * (1.2 - t)], [rnd.range(-0.4, 0.4), 0.35, 0.85], s * rnd.range(0.65, 1.3), rnd)
    }
  }
  m.proto('ivy', [{ far: 40, build: ivy(860, 0.062, 9) }, { far: 170, build: ivy(190, 0.13, 9) }], { shadow: 1 })
}

// ------------------------------------------------------------------ inscriptions

// Capitals as strokes on a 4 × 6 grid (x right, y up). Greek letters reuse the Latin ones they look like.
const F = {
  A: [[[0, 0], [2, 6], [4, 0]], [[0.8, 2], [3.2, 2]]], B: [[[0, 0], [0, 6], [2.6, 6], [3.4, 5.2], [3.4, 4], [2.6, 3.2], [0, 3.2]], [[2.6, 3.2], [3.8, 2.4], [3.8, 0.9], [2.8, 0], [0, 0]]],
  C: [[[3.8, 5], [2.8, 6], [1.2, 6], [0, 4.6], [0, 1.4], [1.2, 0], [2.8, 0], [3.8, 1]]], D: [[[0, 0], [0, 6], [2.2, 6], [4, 4.4], [4, 1.6], [2.2, 0], [0, 0]]],
  E: [[[3.6, 6], [0, 6], [0, 0], [3.6, 0]], [[0, 3], [2.8, 3]]], F: [[[3.6, 6], [0, 6], [0, 0]], [[0, 3.1], [2.8, 3.1]]], G: [[[3.8, 5], [2.8, 6], [1.2, 6], [0, 4.6], [0, 1.4], [1.2, 0], [2.8, 0], [3.8, 1], [3.8, 2.6], [2.4, 2.6]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]], I: [[[2, 0], [2, 6]]], K: [[[0, 0], [0, 6]], [[3.8, 6], [0, 2.6]], [[1.4, 3.6], [4, 0]]], L: [[[0, 6], [0, 0], [3.4, 0]]],
  M: [[[0, 0], [0.4, 6], [2.2, 1.4], [4, 6], [4.4, 0]]], N: [[[0, 0], [0, 6], [4, 0], [4, 6]]], O: [[[2, 0], [0.6, 0.7], [0, 2], [0, 4], [0.6, 5.3], [2, 6], [3.4, 5.3], [4, 4], [4, 2], [3.4, 0.7], [2, 0]]],
  P: [[[0, 0], [0, 6], [2.6, 6], [3.8, 5.2], [3.8, 3.8], [2.6, 3], [0, 3]]], Q: [[[2, 0], [0.6, 0.7], [0, 2], [0, 4], [0.6, 5.3], [2, 6], [3.4, 5.3], [4, 4], [4, 2], [3.4, 0.7], [2, 0]], [[2.2, 1.4], [4.4, -0.8]]],
  R: [[[0, 0], [0, 6], [2.6, 6], [3.8, 5.2], [3.8, 3.8], [2.6, 3], [0, 3]], [[1.8, 3], [4, 0]]], S: [[[3.6, 5.2], [2.6, 6], [1, 6], [0.1, 5], [0.4, 3.8], [3.4, 2.4], [3.8, 1.1], [2.8, 0], [1, 0], [0, 0.9]]],
  T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]], V: [[[0, 6], [2, 0], [4, 6]]], X: [[[0, 0], [4, 6]], [[0, 6], [4, 0]]], Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]], Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  Γ: [[[0, 0], [0, 6], [3.4, 6]]], Δ: [[[0, 0], [2, 6], [4, 0], [0, 0]]], Θ: [[[2, 0], [0.6, 0.7], [0, 2], [0, 4], [0.6, 5.3], [2, 6], [3.4, 5.3], [4, 4], [4, 2], [3.4, 0.7], [2, 0]], [[0.8, 3], [3.2, 3]]],
  Λ: [[[0, 0], [2, 6], [4, 0]]], Ξ: [[[0, 6], [4, 6]], [[0.6, 3], [3.4, 3]], [[0, 0], [4, 0]]], Π: [[[0, 0], [0, 6], [4, 6], [4, 0]]], Σ: [[[3.8, 5], [2.8, 6], [1.2, 6], [0, 4.6], [0, 1.4], [1.2, 0], [2.8, 0], [3.8, 1]]],
  Φ: [[[2, 6.4], [2, -0.4]], [[2, 1.4], [0.6, 1.8], [0, 3], [0.6, 4.2], [2, 4.6], [3.4, 4.2], [4, 3], [3.4, 1.8], [2, 1.4]]], Ψ: [[[0, 5.6], [0.3, 3.6], [2, 2.8], [3.7, 3.6], [4, 5.6]], [[2, 6], [2, 0]]],
  Ω: [[[0, 5], [0, 1.4], [0.8, 0], [1.6, 0.6], [2, 2], [2.4, 0.6], [3.2, 0], [4, 1.4], [4, 5]]], '+': [[[2, 0], [2, 6]], [[0.4, 3.8], [3.6, 3.8]]], '·': [[[2, 2.8], [2, 3.4]]],
}
const same = { Α: 'A', Β: 'B', Ε: 'E', Ζ: 'Z', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Υ: 'Y', Χ: 'X', W: 'Ω', J: 'I', U: 'V' }
export const textWidth = (text, h) => [...text].reduce((w, c) => w + (c === ' ' ? 3 : c === 'I' || c === 'Ι' ? 3 : 5.6), -1.6) * (h / 6)
/** Letters centred on x = 0, standing on y = 0 in the plane z = 0. depth > 0: metal letters standing proud; 0: cut lines filled with shadow. */
export function letters(g, text, h, { mat = M.limestone, tint = 0x2a241d, weight = 0.13, depth = 0 } = {}) {
  const k = h / 6
  let x = -textWidth(text, h) / 2
  g.use(mat, tint, 1, depth ? 1 : 0.35)
  for (const c of text) {
    const glyph = F[same[c] ?? c], narrow = c === 'I' || c === 'Ι'
    for (const line of glyph ?? [])
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]].map(([p, q]) => [x + (narrow ? p - 1.3 : p) * k, q * k]), dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, W = (h * weight) / 2
        const n = [(-dy / l) * W, (dx / l) * W], e = [(dx / l) * W * 0.7, (dy / l) * W * 0.7]
        const q = [[a[0] - n[0] - e[0], a[1] - n[1] - e[1]], [b[0] - n[0] + e[0], b[1] - n[1] + e[1]], [b[0] + n[0] + e[0], b[1] + n[1] + e[1]], [a[0] + n[0] - e[0], a[1] + n[1] - e[1]]]
        if (depth) g.prismY(q, depth)
        else g.quad(...q.map(([p, r]) => [p, r, 0.004]))
      }
    x += (c === ' ' ? 3 : narrow ? 3 : 5.6) * k
  }
}
/** Marble slab with cut text lines, centred on x = 0, lower edge at y = 0, face towards +Z. */
export function slab(g, lines, { h = 0.13, w = null, weight = 0.17, mat = M.marble, tint = 0xf1ebdf, t = 0.1, frame = true } = {}) {
  const W = w ?? max(...lines.map((l) => textWidth(l, h))) + h * 2.4, gap = h * 0.62, H = lines.length * h + (lines.length + 1) * gap
  g.use(mat, tint).box(0, 0, t / 2 - 0.03, W, H, t, { bevel: 0.012 })
  if (frame) for (const [x, y, a, b] of [[0, -0.04, W + 0.1, 0.05], [0, H - 0.01, W + 0.1, 0.05], [-W / 2, 0, 0.05, H], [W / 2, 0, 0.05, H]]) g.box(x, y, t / 2 - 0.01, a, b, t, { bevel: 0.01 })
  lines.forEach((l, i) => g.at(0, H - (i + 1) * (h + gap), t - 0.028, () => letters(g, l, h, { weight })))
  return { W, H }
}
export { lerp, min }

/** Loophole of the outer wall seen from outside: limestone frame round a dark slit. Origin at the sill. */
export function loophole(m, name) {
  const slit = (g) => g.use(M.limestone, 0x0c0b0a, 1, 0.05).quad([-0.12, 0, 0.02], [0.12, 0, 0.02], [0.12, 0.91, 0.02], [-0.12, 0.91, 0.02])
  m.proto(name, [
    { far: 70, build: (g) => { g.use(M.limestone, 0xe8e0cf).box(0, 0.91, 0, 0.72, 0.2, 0.07, { bevel: 0.012 }); for (const k of [-1, 1]) g.box(k * 0.2, 0, 0, 0.17, 0.91, 0.06, { bevel: 0.01 }); slit(g) } },
    { far: 420, build: slit },
  ], { shadow: false })
}
/** Leaves out the prototypes that were registered with a set but stand nowhere in this model. Last step of a build. */
export const tidy = (m) => { for (const [name, p] of m.protos) if (!p.instances.length) m.protos.delete(name) }
