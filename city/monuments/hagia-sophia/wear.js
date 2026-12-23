// Small things that four and a half centuries leave on a building: knocked corners, plants in the joints, mended windows, benches, drains.
// All of it is conjecture; the kinds of damage and repair are those seen on standing Byzantine buildings.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, floor, lerp, max, min, round, sin, sqrt } from './math.js'
import { ribbon } from './lib.js'
import { aged, here } from './facing.js'

/** Brick of the buttresses: the same brick, bleached and dusted with the lime of its wide joints. */
export const OLDBRICK = [M.brick, 0xd3cdc4]
export const BANDS = [M.bands, 0xe3dccf]

/**
 * Free-standing pier with worn corners, seen from three sides: plan x0..x1, from the wall at z0 out to z1.
 * Its corners are broken off a little differently at every height.
 */
export function pier(g, L, x0, x1, z0, z1, y0, y1, { step = 0.3, worn = 1 } = {}) {
  const r = g.rand, n = L ? 1 : max(1, round((y1 - y0) / step)), P = (x, y, z) => [x, y, z], at = aged(g, P, (x, y) => 1 - 0.22 * Math.exp(-max(0, y1 - y) / 0.6) - 0.12 * Math.exp(-max(0, y - y0) / 0.5))
  const base = g.rgb.slice(), rows = []
  for (let j = 0; j <= n; j++) {
    const b = [0, 1].map(() => (L ? 0.001 : (0.01 + 0.022 * r() ** 2 + (r() < 0.09 ? 0.03 + 0.07 * r() : 0)) * worn)), y = lerp(y0, y1, j / n)
    rows.push([[x0, z0], [x0, z1 - b[0]], [x0 + b[0], z1], [x1 - b[1], z1], [x1, z1 - b[1]], [x1, z0]].map(([x, z]) => [x, y, z]))
  }
  const s2 = sqrt(0.5), N = [[-1, 0, 0], [-s2, 0, s2], [0, 0, 1], [s2, 0, s2], [1, 0, 0]], flat = [N[0], N[2], N[2], N[2], N[4]]
  for (let k = 0; k < 5; k++) {
    if (L && k % 2) continue
    let low = null
    for (let j = 0; j <= n; j++) {
      const v = [0, 1].map((e) => { const p = rows[j][k + e], q = at(...p); return g.vertex(q, N[k], ...g.planar(p, flat[k])) })
      if (low) g.face(low[0], low[1], v[1]), g.face(low[0], v[1], v[0])
      low = v
    }
  }
  g.rgb = base
}
/** Mortar smeared over damaged stone: a thin, ragged film. Bricks laid into a gap: courses of unequal length. */
export function mend(g, P, u, v, w, h, mat, d = 0.008) {
  const r = g.rand, brick = mat[0] !== M.plaster, ring = []
  if (brick) {
    const n = max(2, round(h / 0.13)), x = Array.from({ length: n }, () => [-w / 2 + 0.16 * r(), w / 2 - 0.16 * r()])
    for (let j = 0; j < n; j++) ring.push([u + x[j][1], v - h / 2 + (h * j) / n], [u + x[j][1], v - h / 2 + (h * (j + 1)) / n])
    for (let j = n - 1; j >= 0; j--) ring.push([u + x[j][0], v - h / 2 + (h * (j + 1)) / n], [u + x[j][0], v - h / 2 + (h * j) / n])
  } else {
    const n = 30, f = [r() * 6, r() * 6, r() * 6]
    for (let i = 0; i < n; i++) { const t = (i / n) * TAU, q = 0.72 + 0.14 * sin(2 * t + f[0]) + 0.13 * sin(3 * t + f[1]) + 0.1 * sin(7 * t + f[2]) + 0.16 * (r() - 0.5); ring.push([u + (w / 2) * q * cos(t), v + (h / 2) * q * sin(t)]) }
  }
  g.use(...mat).shape(ring, [], (a, b) => P(a, b, d))
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; g.surf(1, 1, (s, t) => P(lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(0, d, t))) })
}
/** A pile of building stone against a wall: squared blocks, slabs on edge and a piece of a shaft. x along the wall, z out from it. */
export function stones(g, { blocks = 6, slabs = 3, shaft = true } = {}) {
  const r = g.rand, stone = () => g.use(...[[M.limestone, 0xc6cacb], [M.proconnesian, 0xdcd7ca], [M.marble, 0xd2cab9], [M.proconnesian, 0xcfccc4]][floor(r() * 4)], 0.86 + 0.14 * r())
  let x = 0
  const low = []
  for (let k = 0; k < blocks; k++) {
    const w = 0.55 + 0.5 * r(), h = 0.34 + 0.14 * r(), t = 0.42 + 0.2 * r()
    if (k < Math.ceil(blocks * 0.62)) { stone().box(x + w / 2, -0.12, 0.86 + 0.08 * r(), w, h + 0.12, t, { yaw: (r() - 0.5) * 0.16, bevel: 0.022 }); low.push([x + w / 2, h]); x += w + 0.05 + 0.12 * r() }
    else { const [px, ph] = low[(k * 2) % max(1, low.length - 1)]; g.at(px + 0.25, ph, 0.86, (r() - 0.5) * 0.4, () => stone().box(0, 0, 0, w, h, t, { bevel: 0.022 }), { pitch: (r() - 0.5) * 0.03 }) }
  }
  // Slabs lean against the wall on two pieces of wood.
  if (slabs) {
    const l = 1.5
    g.use(M.planks, 0x8f7a5e).box(x + 0.35, -0.06, 0.4, 0.09, 0.15, 0.8).box(x + l - 0.1, -0.06, 0.4, 0.09, 0.15, 0.8)
    for (let k = 0; k < slabs; k++) g.at(x + l / 2 + 0.06 * k, 0.09, 0.27 + 0.075 * k, 0, () => g.use(M.proconnesian, 0xe6e1d5, 0.88 + 0.12 * r()).box(0, 0, 0, l - 0.18 * k, 1.35 - 0.16 * k, 0.05, { bevel: 0.006 }), { pitch: -0.15 - 0.012 * k })
    x += l + 0.4
  }
  if (shaft) g.at(x, 0.27, 0.95, 0.06, () => {
    g.use(M.proconnesian, 0xdfdace).lathe([[0, 0], [0.27, 0.0], [0.28, 0.03], [0.265, 1.35], [0.2, 1.52], [0, 1.44]], { seg: 20, crease: 0.4 })
  }, { roll: -PI / 2 }), x += 1.8
  return x
}
/** Holes left by the scaffolding of the builders, in rows; they were opened again for every repair. free(u, v): may one be there? */
export function putlogs(g, P, u0, u1, v0, v1, free, { du = 2.3, dv = 1.75 } = {}) {
  const { m } = here
  if (!m.protos.has('putlog')) m.proto('putlog', [{ far: 220, build: (q) => {
    q.use(M.blackmarble, 0x1c1814).quad([-0.075, -0.09, 0], [0.075, -0.09, 0], [0.075, 0.09, 0], [-0.075, 0.09, 0])
    q.use(M.brick, 0xb9a593).quad([-0.11, -0.12, 0.004], [0.11, -0.12, 0.004], [0.085, -0.075, 0.002], [-0.085, -0.075, 0.002])
  } }], { interior: false, shadow: false })
  const r = g.rand
  for (let v = v0; v < v1; v += dv) for (let u = u0 + du * 0.4; u < u1; u += du) {
    const a = u + (r() - 0.5) * 0.3, b = v + (r() - 0.5) * 0.08
    if (r() < 0.12 || ![[0, 0], [-0.3, 0], [0.3, 0], [0, 0.3], [0, -0.3]].every(([x, y]) => free(a + x, b + y))) continue
    const o = g.world(P(a, b, 0.006)), q = g.world(P(a, b, 1.006))
    m.instance('putlog', ...o, Math.atan2(q[0] - o[0], q[2] - o[2]), { scale: 0.85 + 0.35 * r() })
  }
}
/** Half-round tiles in mortar along the ridges and hips of a tiled roof. */
export function ridgeTiles(g, a, b) {
  const { m } = here
  if (!m.protos.has('ridge-tile')) {
    const build = (seg) => (q) => q.use(M.rooftile, 0xf0ddd0).surf(seg, 1, (s, t) => { const e = PI * s, r = lerp(0.135, 0.11, t); return [r * cos(e), r * sin(e) - 0.02, lerp(0.25, -0.25, t)] }, { flip: true })
    m.proto('ridge-tile', [{ far: 110, build: build(6) }, { far: 600, build: build(2) }], { interior: false, shadow: false })
  }
  const r = g.rand, A = g.world(a), B = g.world(b), d = [0, 1, 2].map((i) => B[i] - A[i]), l = Math.hypot(...d), n = max(1, round(l / 0.44))
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    m.instance('ridge-tile', ...A.map((c, k) => c + d[k] * t + (k === 1 ? (r() - 0.5) * 0.015 : 0)), Math.atan2(-d[0], -d[2]) + (r() - 0.5) * 0.07, { pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), tint: [0xffffff, 0xe8d8cc, 0xd6c6bc][floor(r() * 3)] })
  }
}
/** Bronze lamp on a bracket beside a door. */
export function doorLamp(g, P, u, v) {
  const { m } = here
  if (!m.protos.has('door-lamp')) m.proto('door-lamp', [{ far: 60, build: (q) => {
    const B = [M.bronze, 0x9c8258]
    q.use(...B).box(0, -0.12, 0.01, 0.1, 0.24, 0.02, { bevel: 0.004 })
    q.tube([[0, 0.05, 0.01], [0, 0.09, 0.12], [0, 0.06, 0.24], [0, 0.0, 0.27]], 0.011, 5)
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; q.tube([[0, 0, 0.27], [0.055 * cos(a), -0.2, 0.27 + 0.055 * sin(a)]], 0.0035, 3) }
    q.at(0, -0.31, 0.27, 0, () => { q.use(...B).lathe([[0.058, 0.115], [0.062, 0.11], [0.062, 0.095], [0.058, 0.09]], { seg: 12 }); q.use(M.window, 0x3d4432).lathe([[0, 0], [0.03, 0.005], [0.052, 0.05], [0.058, 0.11]], { seg: 12 }) })
  } }], { interior: false })
  const o = g.world(P(u, v, 0)), q = g.world(P(u, v, 1))
  m.instance('door-lamp', ...o, Math.atan2(q[0] - o[0], q[2] - o[2]))
}

// ---------------------------------------------------------------- plants

function plants(m) {
  if (m.protos.has('tuft')) return
  const blade = (g, a, l, w, up, droop) => {
    const c = cos(a), s = sin(a), side = [-s * w, 0, c * w], pt = (t) => { const q = l * t; return [c * q * up[0], q * up[1] - droop * t * t * l, s * q * up[0]] }
    const n = [c * 0.4, 0.9, s * 0.4]
    let low = null
    for (const t of [0, 0.5, 1]) {
      const p = pt(t), k = (1 - t) * 0.9 + 0.1, v = [-1, 1].map((e) => g.vertex(p.map((q, i) => q + side[i] * e * k), n, 0.3 + e * w, t * l))
      if (low) g.face(low[0], v[1], low[1]), g.face(low[0], v[0], v[1]), g.face(low[0], low[1], v[1]), g.face(low[0], v[1], v[0])
      low = v
    }
  }
  m.proto('tuft', [{ far: 90, build: (g) => { for (let i = 0; i < 20; i++) { const r = g.rand; g.use(r() < 0.6 ? M.drygrass : M.grass, r() < 0.5 ? 0xe8e2b0 : 0xb9c08a, 0.8 + 0.3 * r()); g.at((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.08, 0, () => blade(g, r() * TAU, 0.16 + 0.22 * r(), 0.008, [0.35 + 0.3 * r(), 0.9], 0.25 + 0.4 * r())) } } }], { interior: false, shadow: false })
  // Caper and pellitory hang out of old walls all round the Bosporus.
  m.proto('caper', [{ far: 140, build: (g) => {
    const r = g.rand
    for (let i = 0; i < 9; i++) {
      const a = lerp(-1.25, 1.25, i / 8) + (r() - 0.5) * 0.3, l = 0.3 + 0.35 * r(), pt = (t) => [sin(a) * l * t * 0.9, 0.1 * sin(t * 2.4) - 0.55 * l * t * t, 0.03 + cos(a * 0.6) * 0.28 * l * t * 2]
      for (let k = 1; k <= 8; k++) {
        const p = pt(k / 8), w = 0.028 + 0.02 * r(), t = r() * TAU, n = [0.5 * sin(a), 0.75, 0.6]
        g.use(M.grass, [0xa9bb7c, 0x8ea365, 0xc3c78c][floor(r() * 3)], 0.7 + 0.35 * r())
        const e = [[cos(t), 0.3, sin(t)], [-sin(t), -0.3, cos(t)]], v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => g.vertex(p.map((q, c) => q + (e[0][c] * x + e[1][c] * y) * w), n, x * w, y * w))
        g.face(v[0], v[1], v[2]), g.face(v[0], v[2], v[3]), g.face(v[0], v[2], v[1]), g.face(v[0], v[3], v[2])
      }
    }
  } }], { interior: false, shadow: false })
}
/** A plant rooted in the wall at (u, v), or on a ledge standing d out. */
export function plant(g, P, u, v, { kind = 'caper', d = 0, size = 1 } = {}) {
  const { m } = here
  plants(m)
  const o = g.world(P(u, v, d)), q = g.world(P(u, v, d + 1)), s = size * (0.8 + 0.5 * g.rand())
  m.instance(kind, ...o, Math.atan2(q[0] - o[0], q[2] - o[2]), { scale: s, tint: [0xffffff, 0xe6e0c4, 0xd8e0c8][floor(g.rand() * 3)] })
}
export function weed(g, x, y, z, size = 1) {
  const { m } = here
  plants(m)
  const o = g.world([x, y, z])
  m.instance('tuft', ...o, g.rand() * TAU, { scale: size * (0.7 + 0.7 * g.rand()) })
}

// ---------------------------------------------------------------- mended windows

function mended(m) {
  if (m.protos.has('pane-shut')) return
  m.proto('pane-shut', [{ far: 260, build: (g) => { g.use(M.plaster, 0xd9cfbd); g.quad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]) } }], { interior: false, shadow: false })
  m.proto('pane-open', [{ far: 260, build: (g) => {
    // The panes have fallen out: a dark gap with a ragged edge of plaster.
    const n = 13, r = g.rand
    g.use(M.blackmarble, 0x15130f).shape(Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, q = 0.38 + 0.13 * r(); return [q * cos(t), q * sin(t)] }), [], (x, y) => [x, y, 0])
  } }], { interior: false, shadow: false })
  m.proto('pane-new', [{ far: 260, build: (g) => { g.use(M.window, 0xdff0e6); g.quad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], [[0, 0], [0.33, 0], [0.33, 0.33], [0, 0.33]]) } }], { interior: false, shadow: false })
}
/** Mends a few of the compartments of a lattice, whose window lies `depth` behind the surface. */
export function mendWindow(g, P, h, depth, step) {
  const { m } = here, r = g.rand, top = h.y + h.h + (h.arch ? (h.w / 2) * h.arch : 0), nu = round(h.w / step), nv = round((top - h.y) / (step * 1.15)), cu = h.w / nu, cv = (top - h.y) / nv
  mended(m)
  const count = floor(r() * 3.2 * min(1.6, h.w / 2.5))
  for (let k = 0; k < count; k++) {
    const i = floor(r() * nu), j = floor(r() * nv), u = h.x - h.w / 2 + (i + 0.5) * cu, v = h.y + (j + 0.5) * cv
    // Only whole compartments below the curve of the arch.
    const e = max(abs(u - h.x - cu / 2), abs(u - h.x + cu / 2)), lim = h.y + h.h + (h.arch ? (h.w / 2) * sqrt(max(0, 1 - (e / (h.w / 2)) ** 2)) * h.arch : 0)
    if (v + cv / 2 > lim) continue
    const kind = r(), o = g.world(P(u, v, -depth + 0.02)), q = g.world(P(u, v, 1 - depth))
    m.instance(kind < 0.42 ? 'pane-shut' : kind < 0.62 ? 'pane-open' : 'pane-new', ...o, Math.atan2(q[0] - o[0], q[2] - o[2]), { scale: [cu - 0.05, cv - 0.05, 1], tint: [0xffffff, 0xe4dccb, 0xcfc8ba][floor(r() * 3)] })
  }
}

// ---------------------------------------------------------------- floor and court

/** Threshold with the hollow that feet have worn into it: across x0..x1, from z0 to z1. */
export function threshold(g, x0, x1, z0, z1, y, { h = 0.07, worn = 0.03 } = {}) {
  const f = (s, t) => y + h - worn * exp2((s - 0.5) / 0.22) * (0.55 + 0.45 * sin(PI * t)) - 0.012 * (1 - sin(PI * t)) ** 6
  g.use(M.marble, 0xd9d1c0)
  g.surf(14, 4, (s, t) => [lerp(x0, x1, s), f(s, t), lerp(z1, z0, t)])
  g.use(M.marble, 0xc9c0ae)
  for (const [z, t, e] of [[z1, 0, false], [z0, 1, true]]) g.surf(14, 1, (s, q) => [lerp(x0, x1, s), lerp(y - 0.05, f(s, t), q), z], { flip: e })
}
const exp2 = (x) => Math.exp(-x * x)
/** Marble bench: a slab on two or three blocks. Length along x, back to −z. */
export function bench(g, l, { depth = 0.44, h = 0.46 } = {}) {
  const r = g.rand, n = max(2, round(l / 1.7) + 1)
  g.use(M.marble, 0xe2dac9)
  for (let i = 0; i < n; i++) g.box(lerp(-l / 2 + 0.3, l / 2 - 0.3, i / (n - 1)), 0, depth / 2 + 0.02, 0.2, h - 0.1, depth - 0.1, { bevel: 0.012 })
  for (let i = 0; i < n - 1; i++) g.use(M.proconnesian, 0xe8e1d3, 0.92 + 0.1 * r()).box(lerp(-l / 2, l / 2, (i + 0.5) / (n - 1)), h - 0.1, depth / 2 + 0.01, l / (n - 1) - 0.01, 0.1 + 0.006 * r(), depth, { bevel: 0.016 })
}
/** Drain: a square of marble with a rosette of holes over a dark pit. */
export function drain(g, x, z, y, s = 0.62) {
  g.at(x, y, z, 0, () => {
    const a = s / 2, hole = (cx, cz, r, n = 8) => Array.from({ length: n }, (_, i) => [cx + r * cos((i / n) * TAU), cz + r * sin((i / n) * TAU)])
    const holes = [hole(0, 0, 0.045), ...Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * TAU; return hole(0.15 * cos(t), 0.15 * sin(t), 0.04) })]
    g.use(M.blackmarble, 0x14120f).quad([-a, 0.002, a], [a, 0.002, a], [a, 0.002, -a], [-a, 0.002, -a])
    g.use(M.marble, 0xcfc8b8)
    g.shape([[-a, -a], [a, -a], [a, a], [-a, a]], holes, (u, v) => [u, 0.012, -v])
  })
}
/** Scratched crosses, names and ships on slabs that people lean against. */
export function graffiti(g, P, u, v, { n = 5, w = 1.4 } = {}) {
  const r = g.rand, d = 0.005, line = (pts, q = 0.008) => ribbon(g, P, pts, q, d, q * 0.6)
  g.use(M.limestone, 0x5f574b)
  for (let k = 0; k < n; k++) {
    const x = u + (r() - 0.5) * w, y = v + (r() - 0.5) * 0.7, s = 0.05 + 0.06 * r(), t = (r() - 0.5) * 0.25, at = (a, b) => [x + s * (a * cos(t) - b * sin(t)), y + s * (a * sin(t) + b * cos(t))], kind = r()
    if (kind < 0.45) {
      // Cross with forked ends.
      for (const [a, b, c, e] of [[0, -1.3, 0, 1], [-0.7, 0.2, 0.7, 0.2]]) line([at(a, b), at(c, e)])
      for (const [a, b, h] of [[0, 1, 1], [0, -1.3, 1], [-0.7, 0.2, 0], [0.7, 0.2, 0]]) line(h ? [at(a - 0.18, b), at(a + 0.18, b)] : [at(a, b - 0.18), at(a, b + 0.18)])
    } else if (kind < 0.85) {
      // A line of letters.
      let c = -2
      const L = { K: [[[0, 0], [0, 1]], [[0.6, 1], [0, 0.45], [0.6, 0]]], E: [[[0.55, 1], [0, 0.8], [0, 0.2], [0.55, 0]], [[0, 0.5], [0.45, 0.5]]], B: [[[0, 0], [0, 1], [0.5, 0.8], [0, 0.52], [0.55, 0.25], [0, 0]]], O: [[[0.3, 0], [0, 0.5], [0.3, 1], [0.6, 0.5], [0.3, 0]]], H: [[[0, 0], [0, 1]], [[0.6, 0], [0.6, 1]], [[0, 0.5], [0.6, 0.5]]], T: [[[0.3, 0], [0.3, 1]], [[0, 1], [0.6, 1]]], I: [[[0.2, 0], [0.2, 1]]], C: [[[0.55, 0.95], [0.1, 0.8], [0.1, 0.2], [0.55, 0.05]]], N: [[[0, 0], [0, 1], [0.6, 0], [0.6, 1]]], A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.35], [0.48, 0.35]]] }
      for (const ch of ['KEBOHTI', 'IOANNHC', 'KEBOHTEI', 'NIKOTA'][floor(r() * 4)]) { for (const s2 of L[ch] ?? []) line(s2.map(([a, b]) => at(c + a * 0.8, b * 0.9 + (r() - 0.5) * 0.06)), 0.006); c += 0.78 }
    } else {
      // A ship.
      line([at(-1.4, 0.2), at(-0.9, -0.2), at(0.9, -0.2), at(1.5, 0.35)]), line([at(0, -0.2), at(0, 1.4)]), line([at(-0.9, 1.2), at(0.9, 0.7)]), line([at(-0.9, 1.2), at(0, -0.2)])
    }
  }
}
/**
 * Pavement of the open court: slabs in rows over [x0,x1]×[z0,z1], every one laid by hand: a little out of level, some cracked, some with
 * a corner gone. tone(x, z): how light the stone is there (walked lanes are polished, corners collect dirt). holes: [[x0,x1,z0,z1]…].
 */
export function flagstones(g, x0, x1, z0, z1, { y = 0, along = 'x', L = 2.1, W = 1.05, holes = [], white = 0.12, tone = () => 1 } = {}) {
  const r = g.rand, A = along === 'x' ? [x0, x1] : [z0, z1], B = along === 'x' ? [z0, z1] : [x0, x1], rows = max(1, round((B[1] - B[0]) / W)), J = 0.006
  const to = (a, b) => (along === 'x' ? [a, b] : [b, a])
  const piece = (poly, o, tilt) => {
    // poly: corners [along, across]
    const base = g.rgb.slice(), id = poly.map(([a, b]) => {
      const [x, z] = to(a, b), k = tone(x, z)
      g.rgb = base.map((c, i) => min(255, c * k * (i === 2 ? min(1, 0.8 + 0.2 * k) : 1)))
      return g.vertex([x, y + 0.004 + tilt[2] + (a - poly[0][0]) * tilt[0] * 0.1 + (b - poly[0][1]) * tilt[1] * 0.1, z], [tilt[0], 1, tilt[1]], o[0] + (along === 'x' ? a : b), o[1] + (along === 'x' ? b : a) * 1)
    })
    g.rgb = base
    const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length], a = to(...p), b = to(...q); return s + a[0] * b[1] - b[0] * a[1] }, 0)
    for (let i = 1; i + 1 < id.length; i++) area < 0 ? g.face(id[0], id[i], id[i + 1]) : g.face(id[0], id[i + 1], id[i])
  }
  for (let j = 0; j < rows; j++) {
    const b0 = lerp(B[0], B[1], j / rows) + J, b1 = lerp(B[0], B[1], (j + 1) / rows) - J
    let a = A[0] - r() * L * 0.7
    while (a < A[1]) {
      let e = a + L * lerp(0.7, 1.25, r())
      if (e < A[0] + 0.6) e = A[0] + 0.6 + r() * L * 0.5
      if (e > A[1] - 0.6) e = A[1] + 0.1
      let list = [[max(a, A[0]) + J, min(e, A[1]) - J, b0, b1]]
      for (const h of holes) {
        const [p, q, s, t] = along === 'x' ? h : [h[2], h[3], h[0], h[1]]
        list = list.flatMap((c) => (q <= c[0] || p >= c[1] || t <= c[2] || s >= c[3] ? [c] : [[c[0], p - J, c[2], c[3]], [q + J, c[1], c[2], c[3]], [max(c[0], p), min(c[1], q), c[2], s - J], [max(c[0], p), min(c[1], q), t + J, c[3]]].filter((d) => d[1] - d[0] > 0.06 && d[3] - d[2] > 0.06)))
      }
      const k = r(), o = [r() * 37, r() * 41], tilt = [(r() - 0.5) * 0.03, (r() - 0.5) * 0.03, (r() - 0.5) * 0.007]
      k < white ? g.use(M.marble, 0xe6dfd0, 0.86 + 0.12 * r()) : k < white + 0.02 ? g.use(M.marble, 0xc2beb4, 0.9) : g.use(M.proconnesian, [0xe9e3d6, 0xe2dccd, 0xdfddd6][floor(r() * 3)], 0.84 + 0.16 * r())
      for (const [p, q, s, t] of list) {
        const c = min(0.22, (q - p) * 0.3, (t - s) * 0.3) * (0.4 + 0.6 * r()), luck = r()
        if (luck < 0.1 && q - p > 0.9) {
          // Cracked across; the two halves have settled apart.
          const m0 = lerp(p, q, 0.3 + 0.4 * r()), m1 = m0 + (r() - 0.5) * 0.5, mm = (m0 + m1) / 2 + (r() - 0.5) * 0.12, h = (s + t) / 2
          piece([[p, s], [m0 - 0.004, s], [mm - 0.004, h], [m1 - 0.004, t], [p, t]], o, tilt)
          piece([[m0 + 0.004, s], [q, s], [q, t], [m1 + 0.004, t], [mm + 0.004, h]], o, tilt.map((v) => v * -0.8))
        } else if (luck < 0.2) piece([[p + c, s], [q, s], [q, t], [p, t], [p, s + c * 0.7]], o, tilt)
        else if (luck < 0.26) piece([[p, s], [q, s], [q, t - c], [q - c * 0.8, t], [p, t]], o, tilt)
        else piece([[p, s], [q, s], [q, t], [p, t]], o, tilt)
      }
      a = e
    }
  }
}
