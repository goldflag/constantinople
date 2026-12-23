// Church furniture after Paul the Silentiary (563): ambo, solea, templon, altar and ciborium, synthronon, lamps.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, TAU, abs, atan2, cos, floor, hypot, lerp, max, min, round, sin, sqrt } from './math.js'
import { D } from './dims.js'
import { mirror, plane, stone } from './lib.js'
import { column } from './columns.js'
import { flags, trims } from './marbles.js'
import { DULL, GILT, SILVER, bead, chased, closure, crux, frieze, leafy, metalwork } from './silver.js'
import { put, wares } from './furnish.js'
import { places } from './places.js'

const IN = { interior: true }
/** Small silver tree of lamps, 1.25 m high. */
const lampTree = (level) => (g) => {
  const h = 1.25
  g.at(0, 0, 0, 0, () => {
    if (level) {
      g.use(...SILVER).box(0, 0, 0, 0.03, h * 0.9, 0.03)
      g.use(M.flame, 0xffb45a)
      for (const [k, r] of [[0.35, 0.3], [0.6, 0.2], [0.82, 0.11]]) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + k * 3; g.box(r * sin(a), h * k + 0.03, r * cos(a), 0.014, 0.05, 0.014, { skip: 'bottom' }) }
      return
    }
    g.use(...SILVER).lathe([[0.1, 0], [0.08, 0.05], [0.02, 0.08], [0.015, h * 0.9]], { seg: 8 })
    for (const [k, r] of [[0.35, 0.3], [0.6, 0.2], [0.82, 0.11]]) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + k * 3
        g.use(...SILVER).tube([[0, h * k - 0.05, 0], [r * 0.6 * sin(a), h * k - 0.07, r * 0.6 * cos(a)], [r * sin(a), h * k, r * cos(a)]], 0.007, { seg: 4, caps: false })
        g.at(r * sin(a), h * k, r * cos(a), 0, () => {
          g.use(M.marble, 0xfff0d2).lathe([[0.004, -0.02], [0.022, 0.0], [0.026, 0.035]], { seg: 6 })
          g.use(M.flame, 0xffb45a).lathe([[0, 0.02], [0.009, 0.04], [0, 0.08]], { seg: 4 })
        })
      }
    }
  })
}

// ---------------------------------------------------------------- ambo and solea

export const AMBO = { z: -10.6, y: 2.55, rx: 1.65, rz: 1.95, run: 3.36, n: 12, w: 1.25, R: 3.3 }
export const TEMPLON = { z: -27.2, x: 6.9, back: -31.25, y: 0.5, h: 4.6 }
const tree = (m, x, y, z, h = 1.25) => m.instance('lamp-tree', x, y, z, x * 3 + z, { scale: h / 1.25 })
function ambo(m) {
  m.proto('lamp-tree', [{ far: 16, build: lampTree(0) }, { build: lampTree(1) }], { interior: true, shadow: false })
  column(m, 'c-ambo', { h: AMBO.y - 0.42, r: 0.115, shaft: M.rosso, base: 0.22, cap: 0.3, w: 0.36, lite: true })
  column(m, 'c-ambo-ring', { h: 4.7, r: 0.19, shaft: M.verde, base: 0.34, cap: 0.5, w: 0.6, lite: true })
  column(m, 'c-meta', { h: 3.6, r: 0.13, shaft: M.porphyry, base: 0.26, cap: 0.36, w: 0.42, lite: true })
  const { z, y, rx, rz, run, n, w, R } = AMBO, oval = (k, N, e = 1) => { const a = (k / N) * TAU; return [rx * e * sin(a), z + rz * e * cos(a)] }
  m.part('t-ambo', IN, (g) => {
    const ring = Array.from({ length: 40 }, (_, i) => oval(i, 40)), big = Array.from({ length: 40 }, (_, i) => oval(i, 40, 1.07))
    stone(g, 'pro')
    g.prism(big, y - 0.3, y - 0.16, { bottom: true })
    g.use(M.carved, 0xf2e6cf).prism(ring, y - 0.42, y - 0.3, { bottom: true })
    stone(g, 'ros').prism(ring, y - 0.16, y, { bottom: true })
    for (let i = 0; i < 8; i++) {
      const [px, pz] = oval(i + 0.5, 8, 0.88)
      m.instance('c-ambo', px, 0, pz)
    }
    // Paved oval below, reached between the columns.
    stone(g, 'white').prism(Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return [(R + 0.35) * sin(a), z + (R + 0.35) * cos(a)] }), 0, 0.1)
    // Curved parapets of the platform, silvered, open to both stairs.
    for (const s of [-1, 1]) {
      const N = 14, pt = (k) => { const a = lerp(0.42, PI - 0.42, k / N); return [s * rx * 1.0 * sin(a), z + rz * cos(a)] }
      for (let k = 0; k < N; k++) {
        const a = pt(k), b = pt(k + 1), l = hypot(b[0] - a[0], b[1] - a[1])
        g.at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
          g.use(M.silver, 0xb4b6b8).box(0, 0.05, 0, l + 0.02, 0.95, 0.07)
          for (const f of [-1, 1]) g.at(0, 0.53, f * 0.035, f > 0 ? 0 : PI, () => {
            const e = l / 2 - 0.05
            g.use(...GILT), bead(g, [[-e, -0.38], [e, -0.38], [e, 0.38], [-e, 0.38]], 0.03, 0.018, 0.001, { closed: true })
            if (k % 2) return crux(g, 0.11, 0.002, { foot: 2, w0: 0.008, w1: 0.03, h: 0.016 }), leafy(g, -0.015, -0.3, 0.001, 0.13, 0.05, 2.2), leafy(g, 0.015, -0.3, 0.001, 0.13, 0.05, 0.94)
            // A palmette rising from a stem.
            bead(g, [[0, -0.33], [0, 0.02]], 0.02, 0.012, 0.001)
            for (let i = -2; i <= 2; i++) leafy(g, 0, -0.02, 0.002, 0.27 - 0.03 * abs(i), 0.055, PI / 2 + i * 0.36)
            for (const q of [-1, 1]) leafy(g, 0, -0.16, 0.002, 0.12, 0.05, PI / 2 + q * 1.05)
          })
          g.use(...SILVER)
          g.box(0, 0.98, 0, l + 0.05, 0.08, 0.16, { bevel: 0.015 })
          g.box(0, 0, 0, l + 0.03, 0.08, 0.14)
          g.collider(() => g.box(0, 0, 0, l, 1.05, 0.12))
        })
      }
    }
    // Two flights on the axis: west (towards the doors) and east (towards the solea).
    for (const s of [-1, 1])
      g.at(0, 0, z, s > 0 ? 0 : PI, () => {
        const z0 = rz * 0.93, rise = y / n, tr = run / n
        stone(g, 'white')
        for (let i = 0; i < n; i++) g.box(0, 0, z0 + run - (i + 0.5) * tr, w, (i + 1) * rise - (i === n - 1 ? 0.002 : 0), tr + 0.02, { bevel: 0.008, skip: 'bottom' })
        for (const e of [-1, 1]) {
          // Sloping balustrade slabs of verde with white coping.
          const x = e * (w / 2 + 0.06), p = [[z0 + run + 0.1, 0], [z0 + run + 0.1, 0.95], [z0, y + 0.95], [z0, 0]]
          stone(g, 'verde')
          for (const f of [-1, 1]) g.shape(p, [], (a, b) => [x + f * 0.05, b, a], f > 0)
          stone(g, 'white')
          const top = (dz, dy) => [z0 + run + 0.1 + dz, 0.95 + dy]
          g.quad([x - 0.09, 0.98, z0 + run + 0.14], [x + 0.09, 0.98, z0 + run + 0.14], [x + 0.09, y + 0.98, z0], [x - 0.09, y + 0.98, z0])
          for (const f of [-1, 1]) {
            const q = [[x + f * 0.09, 0.86, z0 + run + 0.14], [x + f * 0.09, 0.98, z0 + run + 0.14], [x + f * 0.09, y + 0.98, z0], [x + f * 0.09, y + 0.86, z0]]
            g.quad(...(f > 0 ? q.reverse() : q))
          }
          g.box(x, 0, z0 + run + 0.16, 0.2, 1.12, 0.2, { bevel: 0.015 })
          g.ball(x, 1.22, z0 + run + 0.16, 0.1, { seg: 12 })
          g.collider(() => { for (const f of [-1, 1]) g.quad(...[[x + f * 0.05, 0, z0 + run + 0.2], [x + f * 0.05, 1.0, z0 + run + 0.2], [x + f * 0.05, y + 1.0, z0], [x + f * 0.05, y - 0.2, z0]]) })
          void top
        }
        g.collider(() => {
          g.quad([-w / 2, 0, z0 + run], [w / 2, 0, z0 + run], [w / 2, y, z0], [-w / 2, y, z0])
          for (const e of [-1, 1]) g.quad([(e * w) / 2, 0, z0], [(e * w) / 2, 0, z0 + run], [(e * w) / 2, 0.02, z0 + run], [(e * w) / 2, y, z0])
        })
      })
    g.collider(() => {
      g.prism(ring, y - 0.3, y, { bottom: true })
    })
  })
  // Two half circles of four columns with a parapet and an entablature that carries lamps like trees.
  m.part('t-ambo-ring', IN, (g) => {
    for (const s of [-1, 1]) {
      const at = (a, r = R) => [s * r * sin(a), z + r * cos(a)], A = [0.42, 0.42 + (PI - 0.84) / 3, 0.42 + (2 * (PI - 0.84)) / 3, PI - 0.42]
      for (const a of A) m.instance('c-ambo-ring', at(a)[0], 0.1, at(a)[1], a * s)
      const N = 18, beam = Array.from({ length: N + 1 }, (_, i) => at(lerp(0.34, PI - 0.34, i / N)))
      const path = s > 0 ? beam : [...beam].reverse()
      stone(g, 'white')
      g.sweep([[-0.24, 0], [0.24, 0], [0.24, 0.13], [0.3, 0.16], [0.3, 0.32], [0.42, 0.42], [0.42, 0.5], [-0.42, 0.5], [-0.42, 0.42], [-0.3, 0.32], [-0.3, 0.16], [-0.24, 0.13], [-0.24, 0]], path, { y: 4.8, crease: 0.3 })
      for (let i = 0; i < 3; i++) {
        if (i === 1) continue
        const M2 = 4
        for (let k = 0; k < M2; k++) closure(m, g, at(lerp(A[i] + 0.07, A[i + 1] - 0.07, k / M2)), at(lerp(A[i] + 0.07, A[i + 1] - 0.07, (k + 1) / M2)), 0.1, 1.05, { mat: k % 2 ? 'verde' : 'ros' })
      }
      for (const a of A) { const [x, zz] = at(a); tree(m, x, 5.3, zz) }
      for (const a of [(A[0] + A[1]) / 2, PI / 2, (A[2] + A[3]) / 2]) { const [x, zz] = at(a); g.at(x, 5.3, zz, PI / 2, () => K.cross(g, 1.0)) }
    }
  })
  // The solea: a railed way from the ambo to the holy doors, open near the ambo for the crowd to cross.
  const z0 = z - rz * 0.93 - run - 0.9, z1 = TEMPLON.z + 0.75
  m.part('t-solea', IN, (g) => {
    const W = 1.45
    flags(g, -W, W, z1, z0, { y: 0.16, along: 'z', L: 2.2, W: 0.96, ways: [[[[0, -14], [0, -28]], 0.55, 1]] })
    stone(g, 'white')
    for (const s of [-1, 1]) g.box(s * (W + 0.05), 0, (z0 + z1) / 2, 0.36, 0.168, z0 - z1, { bevel: 0.01 })
    g.box(0, 0, z0 + 0.12, 2 * W + 0.4, 0.168, 0.3, { bevel: 0.01 })
    const N = 6
    for (const s of [-1, 1])
      for (let i = 0; i < N; i++) {
        const a = lerp(z0 - 0.1, z1 + 0.2, i / N), b = lerp(z0 - 0.1, z1 + 0.2, (i + 1) / N)
        closure(m, g, [s * (W + 0.05), a - 0.1], [s * (W + 0.05), b + 0.1], 0.16, 1.0)
        stone(g, 'white').box(s * (W + 0.05), 0.16, a, 0.2, 1.08, 0.2, { bevel: 0.012 })
      }
    g.collider(() => g.box(0, 0, (z0 + z1) / 2, 2 * W + 0.4, 0.164, z0 - z1 + 0.3))
  })
}

// ---------------------------------------------------------------- sanctuary

const BEMAWAYS = [[[[0, -26], [0, -31]], 0.7, 1], [[[0, -31], [3.2, -32], [3.2, -36.5], [0, -37.5]], 0.6, 0.8], [[[0, -31], [-3.2, -32], [-3.2, -36.5], [0, -37.5]], 0.6, 0.8]]
function sanctuary(m, art) {
  const T = TEMPLON, Y = T.y, X = T.x, F = T.z, B = T.back
  m.part('t-bema-floor', { interior: true }, (g) => {
    // Raised floor with three steps before each of the three doors.
    flags(g, -X - 0.3, X + 0.3, -36.95, F + 0.3, { y: Y, along: 'x', L: 2.4, W: 1.1, ways: BEMAWAYS })
    flags(g, -6.6, 6.6, -43.6, -36.95, { y: Y, along: 'x', L: 2.4, W: 1.1, ways: BEMAWAYS })
    stone(g, 'white')
    const out = [[X + 0.3, B], [X + 0.3, F + 0.3], [-X - 0.3, F + 0.3], [-X - 0.3, B]]
    g.sweep([[0, 0], [0.06, 0], [0.06, 0.08], [0.02, 0.12], [0.02, Y - 0.1], [0.06, Y - 0.06], [0.06, Y + 0.006], [0, Y + 0.006]], out, { y: 0, crease: 0.4 })
    g.collider(() => { g.box(0, 0, (F + 0.3 - 43.6) / 2, 2 * X + 0.6, Y, F + 0.3 + 43.6) })
    // Steps in the passages through the lesser piers.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) stone(g, 'pro').box(s * (i ? 7.42 : 7.62), i ? 0.166 : 0, -34.2, i ? 0.4 : 0.8, 0.167, 1.69, { bevel: 0.008 })
      g.collider(() => { const p = [[s * 8.1, 0, -33.35], [s * 8.1, 0, -35.05], [s * 7.15, Y, -35.05], [s * 7.15, Y, -33.35]]; g.quad(...(s > 0 ? p : p.reverse())) })
    }
    for (const [x, z, yaw, w, d0] of [[0, F + 0.3, 0, 2.5, 0], [X + 0.3, (F - 1.35 + F - 2.7) / 2, PI / 2, 1.3, 0], [-X - 0.3, (F - 1.35 + F - 2.7) / 2, -PI / 2, 1.3, 0]])
      g.at(x, 0, z, yaw, () => {
        for (let i = 0; i < 2; i++) stone(g, 'pro').box(0, i ? 0.16 : 0, (i ? 0.2 : 0.42), w + (i ? 0 : 0.5), 0.166, i ? 0.4 : 0.84, { bevel: 0.01 })
        g.collider(() => g.quad([-w / 2 - 0.2, 0, 0.9], [w / 2 + 0.2, 0, 0.9], [w / 2 + 0.2, Y, 0], [-w / 2 - 0.2, Y, 0]))
        void d0
      })
  })
  m.part('t-templon', IN, (g) => {
    const cols = [[-X, F], [-4.05, F], [-1.35, F], [1.35, F], [4.05, F], [X, F], ...[-1, 1].flatMap((s) => [F - 1.35, F - 2.7, B].map((z) => [s * X, z]))]
    for (const [x, z] of cols) m.instance('s-column', x, Y, z)
    const y1 = Y + T.h, path = [[X, B - 0.1], [X, F], [-X, F], [-X, B - 0.1]]
    g.use(...SILVER).sweep([[-0.2, 0], [0.2, 0], [0.2, 0.12], [0.25, 0.15], [0.25, 0.55], [0.42, 0.68], [0.42, 0.78], [-0.42, 0.78], [-0.42, 0.68], [-0.25, 0.55], [-0.25, 0.15], [-0.2, 0.12], [-0.2, 0]], path, { y: y1, crease: 0.3 })
    g.use(...GILT).sweep([[0.42, 0.66], [0.44, 0.68], [0.44, 0.78], [0.42, 0.8]], path.slice().reverse(), { y: y1, crease: 0.3 })
    // Relief medallions: Christ over the doors, the Virgin, angels, prophets and apostles.
    for (let i = -4; i <= 4; i++) for (const f of [-1, 1]) m.instance('s-medal', i * 1.5, y1 + 0.35, F + f * 0.262, f > 0 ? 0 : PI, { scale: i ? 0.9 : 1.05 })
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (const f of [-1, 1]) m.instance('s-medal', s * X + f * 0.262, y1 + 0.35, F - 0.75 - i * 1.4, (f * PI) / 2, { scale: 0.9 })
    const e = 0.25
    frieze(m, [-X - e, F], [X + e, F], y1 + 0.16, e), frieze(m, [X - e, F], [-X + e, F], y1 + 0.16, e)
    for (const s of [-1, 1]) frieze(m, [s * X, s > 0 ? F + e : B - 0.1], [s * X, s > 0 ? B - 0.1 : F + e], y1 + 0.16, e), frieze(m, [s * X, s > 0 ? B - 0.1 : F - e], [s * X, s > 0 ? F - e : B - 0.1], y1 + 0.16, e)
    // Silver-plated closure slabs between the columns, leaving three doors.
    const slabG = (a, b) => {
      const l = hypot(b[0] - a[0], b[1] - a[1]) - 0.36, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, yaw = atan2(-(b[1] - a[1]), b[0] - a[0]), long = l > 1.5
      m.instance(long ? 's-slab' : 's-slab-short', x, Y, z, yaw, { scale: [l / (long ? 2.36 : 1.02), 1, 1] })
      g.collider(() => g.at(x, Y, z, yaw, () => g.box(0, 0, 0, l + 0.3, 1.08, 0.12)))
    }
    slabG([-X, F], [-4.05, F]), slabG([-4.05, F], [-1.35, F]), slabG([1.35, F], [4.05, F]), slabG([4.05, F], [X, F])
    for (const s of [-1, 1]) slabG([s * X, F], [s * X, F - 1.35]), slabG([s * X, F - 2.7], [s * X, B])
    // Holy doors, half open, and hangings behind the wings.
    g.at(0, Y, F, 0, () => K.doors(g, 2.3, 1.35, { open: 1.35, mat: M.gilt, tint: 0xffe6bc, panels: 2, thick: 0.05 }))
    const Q = put(m), rod = (a, b, y) => g.use(...GILT).tube([[a[0], y, a[1]], [b[0], y, b[1]]], 0.016, { seg: 6 })
    Q.pair(0, Y, F - 0.24, 0, 2.3, T.h - 0.5, { kind: 'purple', wide: 0.95 }), rod([-1.3, F - 0.24], [1.3, F - 0.24], Y + T.h - 0.48)
    for (const s of [-1, 1]) Q.pair(s * (X - 0.02), Y, F - 2.02, (s * PI) / 2, 1.0, T.h - 0.5, { wide: 0.46 }), rod([s * (X - 0.02), F - 1.4], [s * (X - 0.02), F - 2.65], Y + T.h - 0.48)
    // Lamps and the great cross on top.
    g.at(0, y1 + 0.78, F, PI / 2, () => K.cross(g, 1.7))
    for (const x of [-5.4, -4.05, -2.7, -1.35, 1.35, 2.7, 4.05, 5.4]) tree(m, x, y1 + 0.78, F, 0.95)
    for (const s of [-1, 1]) for (const z of [F - 1.35, F - 2.7]) tree(m, s * X, y1 + 0.78, z, 0.95)
    g.collider(() => cols.forEach(([x, z]) => g.box(x, Y, z, 0.36, 3, 0.36)))
  })
  // Altar under its ciborium.
  const az = -33.7, c = 1.75, h = 3.6
  m.part('t-altar', IN, (g) =>
    g.at(0, Y, az, 0, () => {
      stone(g, 'por').box(0, 0, 0, 5.0, 0.16, 5.0, { bevel: 0.01 })
      stone(g, 'white').box(0, 0.16, 0, 4.4, 0.16, 4.4, { bevel: 0.01 })
      g.collider(() => { g.box(0, 0, 0, 5.0, 0.16, 5.0); g.box(0, 0.16, 0, 4.4, 0.16, 4.4); g.box(0, 0.3, 0, 2.6, 1.0, 1.4) })
      g.at(0, 0.32, 0, 0, () => {
        // Golden table on gold supports, covered by the purple endyte and a white cloth.
        g.use(M.gilt)
        for (const x of [-1.05, 0, 1.05]) for (const z of [-0.45, 0.45]) g.lathe([[0.09, 0], [0.06, 0.06], [0.05, 0.4], [0.06, 0.78], [0.1, 0.86]], { x, z, seg: 12 })
        g.box(0, 0.86, 0, 2.5, 0.12, 1.35, { bevel: 0.02 })
        const cloth = (e, y0, y1, tint, f) => { // hanging on four sides
          const W = 1.27 + e, Z = 0.69 + e, p = [[-W, Z], [W, Z], [W, -Z], [-W, -Z], [-W, Z]]
          g.use(M.cloth, tint)
          for (let k = 0; k < 4; k++) {
            const [a, b] = [p[k], p[k + 1]], l = hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
            g.surf(round(l * 12), 3, (u, v) => { const w = f * sin(u * l * 9) * (1 - v); return [lerp(a[0], b[0], u) - n[0] * w, lerp(y0, y1, v), lerp(a[1], b[1], u) - n[1] * w] }, { uv: (u, v) => [u * l, v * (y1 - y0)] })
          }
          g.quad([-W, y1, Z], [W, y1, Z], [W, y1, -Z], [-W, y1, -Z])
        }
        cloth(0, 0.05, 1.0, 0x7a2440, 0.02)
        g.use(M.gilt, 0xffe0a0)
        for (const y of [0.12, 0.2]) for (const [w, d, x, z] of [[2.62, 0.012, 0, 0.72], [2.62, 0.012, 0, -0.72]]) g.box(x, y, z, w, 0.035, d)
        g.at(0, 0.55, 0.725, 0, () => { for (const r of [0, PI / 2]) g.at(0, 0, 0, 0, () => g.box(0, -0.22, 0, 0.055, 0.44, 0.012), { roll: r }) })
        cloth(0.02, 0.72, 1.008, 0xf3ecdc, 0.008)
        // Chalice, paten, gospel book, two candlesticks.
        g.use(M.gilt)
        g.at(-0.25, 1.01, 0.05, 0, () => g.lathe([[0.08, 0], [0.07, 0.015], [0.018, 0.04], [0.025, 0.09], [0.016, 0.12], [0.075, 0.17], [0.09, 0.27], [0.08, 0.27], [0.065, 0.18], [0, 0.17]], { seg: 24 }))
        g.at(0.25, 1.01, 0.05, 0, () => g.lathe([[0.19, 0.03], [0.13, 0.008], [0, 0.008]], { seg: 28 }))
        g.box(0, 1.01, -0.3, 0.36, 0.09, 0.27, { bevel: 0.012 })
        for (const x of [-1.05, 1.05]) g.at(x, 1.01, -0.2, 0, () => { g.use(M.gilt).lathe([[0.1, 0], [0.09, 0.03], [0.02, 0.07], [0.03, 0.2], [0.018, 0.42], [0.06, 0.46]], { seg: 14 }); g.use(M.cloth, 0xf4e6c4).cyl(0, 0.46, 0, 0.02, 0.2, { seg: 8 }); g.use(M.flame, 0xffb45a).lathe([[0, 0.66], [0.011, 0.69], [0, 0.75]], { seg: 6 }) })
      })
      // Ciborium: four columns, four arches, an eight-sided spire, a globe and a cross.
      for (const x of [-c, c]) for (const z of [-c, c]) m.instance('s-column', x, Y + 0.32, az + z, 0, { scale: [0.88, h / 4.6, 0.88] })
      const y0 = 0.32 + h, r = c - 0.2, top = r + 0.42
      for (let k = 0; k < 4; k++)
        g.at(0, y0, 0, (k * PI) / 2, () => {
          const o = c + 0.24, arc = Array.from({ length: 17 }, (_, i) => [r * cos((PI * i) / 16), 0.08 + r * sin((PI * i) / 16)])
          const line = [[r, 0], ...arc, [-r, 0], [-o, 0], [-o, top], [o, top], [o, 0]].reverse()
          g.use(...SILVER)
          g.shape(line, [], (x, y) => [x, y, o])
          g.shape(line, [], (x, y) => [x, y, o - 0.4], true)
          g.use(...SILVER)
          for (let i = 0; i < 16; i++) g.quad([arc[i][0], arc[i][1], o], [arc[i][0], arc[i][1], o - 0.4], [arc[i + 1][0], arc[i + 1][1], o - 0.4], [arc[i + 1][0], arc[i + 1][1], o])
          g.use(...GILT)
          for (const q of [r + 0.02, r + 0.14]) g.surf(16, 1, (u, v) => { const a = PI * (1 - u), w = lerp(q, q + 0.05, v); return [w * cos(a), 0.08 + w * sin(a), o + 0.018] })
          // Chased spandrels: a stem that climbs from the capital to the crown, with leaves; studs along the edge of the arch.
          g.at(0, 0, o + 0.001, 0, () => {
            for (const s of [-1, 1]) {
              const st = Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = lerp(0.12, 1.02, t), q = r + 0.34 + 0.05 * sin(t * 13) + 0.1 * sin(PI * t); return [s * q * cos(a), 0.08 + q * sin(a)] })
              g.use(...GILT), bead(g, st, 0.03, 0.016)
              for (let i = 1; i < 8; i++) { const a = atan2(st[i + 1][1] - st[i][1], st[i + 1][0] - st[i][0]); leafy(g, ...st[i], 0, 0.13, 0.055, a + (i % 2 ? 0.75 : -0.75)) }
            }
          })
        })
      g.at(0, y0 + top, 0, 0, () => {
        g.use(...SILVER).box(0, 0, 0, 2 * c + 0.86, 0.16, 2 * c + 0.86, { bevel: 0.03 })
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.at(x * 1.85, 0.16, z * 1.85, 0, () => g.lathe([[0.1, 0], [0.12, 0.05], [0.05, 0.1], [0.14, 0.28], [0.05, 0.4], [0, 0.42]], { seg: 12 }))
        const R0 = 1.92, H = 2.6
        for (let i = 0; i < 8; i++) {
          const a0 = (i - 0.5) * (PI / 4), a1 = (i + 0.5) * (PI / 4)
          g.use(M.silver, i % 2 ? 0xdfe1e2 : 0xc4c7ca)
          g.poly([[R0 * sin(a0), 0.16, R0 * cos(a0)], [R0 * sin(a1), 0.16, R0 * cos(a1)], [0, H, 0]])
          g.use(...GILT).tube([[R0 * sin(a1), 0.18, R0 * cos(a1)], [0, H, 0]], 0.03, { seg: 5, caps: false })
        }
        g.use(...GILT).ball(0, H + 0.2, 0, 0.26, { seg: 18 })
        g.at(0, H + 0.42, 0, PI / 2, () => K.cross(g, 1.15))
      })
      g.collider(() => { for (const x of [-c, c]) for (const z of [-c, c]) g.box(x, 0.3, z, 0.4, 3, 0.4) })
      // The four veils of the altar, drawn back to the columns.
      g.use(...GILT)
      for (const s of [-1, 1]) g.tube([[-c, 0.32 + h - 0.42, s * c], [c, 0.32 + h - 0.42, s * c]], 0.015, { seg: 6 }), g.tube([[s * c, 0.32 + h - 0.42, -c], [s * c, 0.32 + h - 0.42, c]], 0.015, { seg: 6 })
    }))
  for (let k = 0; k < 4; k++) put(m).pair(c * sin((k * PI) / 2), Y + 0.32, az + c * cos((k * PI) / 2), (k * PI) / 2, 2 * c - 0.34, h - 0.42, { kind: 'purple', wide: 1.15 })
  // Friezes of silver above the arches.
  for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, o = c + 0.24, p = (u, v) => [u * cos(a) + v * sin(a), az - u * sin(a) + v * cos(a)]; frieze(m, p(-o, o), p(o, o), Y + 0.32 + h + c + 0.22 - 0.37, 0.001, 0.92), m.instance('s-medal', p(0, o)[0], Y + 0.32 + h + c + 0.03, p(0, o)[1], a, { scale: 0.8 }) }
  // Synthronon: seven steps round the apse with the patriarch's throne in the middle.
  m.part('t-synthronon', IN, (g) => {
    const cx = D.AZ, n = 7, r0 = 6.68, tr = 0.43, ri = 0.4
    for (let i = 0; i < n; i++) {
      const y = Y + (i + 1) * ri, r = r0 - (n - 1 - i) * tr, q = r - tr
      stone(g, i % 2 ? 'white' : 'pro')
      g.lathe([[q + 0.02, y - ri], [q + 0.02, y - 0.09], [q - 0.03, y - 0.07], [q - 0.03, y], [r + 0.02, y]], { z: -cx, seg: 40, start: PI / 2 + 0.03, sweep: PI - 0.06, crease: 0.3, flip: true })
    }
    for (const s of [-1, 1]) mirror(g, s, 1, () => {
      // Closed ends.
      stone(g, 'white')
      for (let i = 0; i < n; i++) { const x0 = r0 - (n - i) * tr, x1 = r0; g.quad([x0, Y + i * ri, -cx - 0.2], [x1, Y + i * ri, -cx - 0.2], [x1, Y + (i + 1) * ri, -cx - 0.2], [x0, Y + (i + 1) * ri, -cx - 0.2]) }
    })
    g.at(0, Y + 5 * ri, -cx - r0 + 0.62, 0, () => {
      stone(g, 'por').box(0, 0, 0.1, 1.1, 0.5, 0.75, { bevel: 0.02 })
      // Silver throne, gilt in parts, as Paul the Silentiary has it; the pattern is conjecture.
      stone(g, 'white').box(0, 0, -0.34, 1.34, 1.85, 0.16, { bevel: 0.04 })
      g.at(0, 1.18, -0.255, 0, () => chased(g, 1.2, 1.26, 0))
      for (const s of [-1, 1]) {
        g.use(...DULL).box(s * 0.58, 0.45, 0.05, 0.14, 0.4, 0.7, { bevel: 0.03 })
        g.use(...GILT).ball(s * 0.58, 0.9, 0.36, 0.06, { seg: 10 }), g.ball(s * 0.62, 1.98, -0.32, 0.07, { seg: 10 })
        g.at(s * 0.652, 0.65, 0.05, (s * PI) / 2, () => (g.use(...SILVER), bead(g, [[-0.3, -0.15], [0.3, -0.15], [0.3, 0.15], [-0.3, 0.15]], 0.03, 0.018, 0, { closed: true }), crux(g, 0.11, 0.001)))
      }
      g.use(M.gilt).box(0, 1.85, -0.32, 1.36, 0.08, 0.26, { bevel: 0.02 })
      g.at(0, 1.92, -0.32, PI / 2, () => K.cross(g, 0.5))
      g.use(M.cloth, 0x6d1f33).box(0, 0.5, 0.1, 0.9, 0.09, 0.62, { bevel: 0.04 })
      g.use(...GILT).box(0, 0.535, 0.1, 0.915, 0.02, 0.635, { bevel: 0.006 })
    })
    // Long cushions on the priests' bench, to both sides of the throne.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const y = Y + 6 * ri, r = r0 - tr * 1.45, a0 = 0.2 + i * 0.27, a1 = a0 + 0.24, p = [[-0.17, 0.002], [-0.2, 0.04], [-0.16, 0.085], [0, 0.1], [0.16, 0.085], [0.2, 0.04], [0.17, 0.002]]
      g.use(M.cloth, [0x7a2436, 0x5b2450, 0x7a2436][i])
      g.surf(8, 6, (u, v) => { const a = s * lerp(a0, a1, u), q = v * 6, j = min(5, floor(q)), k = [lerp(p[j][0], p[j + 1][0], q - j), lerp(p[j][1], p[j + 1][1], q - j)], e = 1 - 0.35 * abs(2 * u - 1) ** 8; return [(r + s * k[0]) * sin(a), y + k[1] * e, -cx - (r + s * k[0]) * cos(a)] })
    }
    g.collider(() => { for (let i = 0; i < n; i++) { const r = r0 - (n - 1 - i) * tr, y = Y + (i + 1) * ri; g.lathe([[r - tr, y - ri], [r - tr, y], [r + 0.1, y]], { z: -cx, seg: 14, start: PI / 2, sweep: PI, flip: true }) } })
  })
}
/** The emperor's enclosure at the east end of the south aisle: low screen, columns and purple hangings. */
function metatorion(m) {
  m.part('t-metatorion', IN, (g) => {
    const x0 = 23.0, x1 = 28.6, z0 = -35.4, z1 = -32.9 + 0.2, y = 0.2, h = 3.6, zf = -32.55
    stone(g, 'por').box((x0 + x1) / 2, 0, (z0 + zf) / 2, x1 - x0 + 0.44, y, zf - z0 + 0.44, { bevel: 0.02 })
    g.collider(() => g.box((x0 + x1) / 2, 0, (z0 + zf) / 2, x1 - x0 + 0.44, y, zf - z0 + 0.44))
    const xs = [x0, lerp(x0, x1, 0.33), lerp(x0, x1, 0.67), x1]
    for (const x of xs) m.instance('c-meta', x, y, zf)
    for (const x of [x0, x1]) m.instance('c-meta', x, y, z0 + 0.1)
    closure(m, g, [xs[0] + 0.1, zf], [xs[1] - 0.1, zf], y, 1.0, { mat: 'por' })
    closure(m, g, [xs[2] + 0.1, zf], [xs[3] - 0.1, zf], y, 1.0, { mat: 'por' })
    g.use(M.gilt, 0xffecc8).sweep([[-0.15, 0], [0.15, 0], [0.15, 0.2], [0.25, 0.28], [0.25, 0.36], [-0.25, 0.36], [-0.25, 0.28], [-0.15, 0.2], [-0.15, 0]], [[x1, z0], [x1, zf], [x0, zf], [x0, z0]], { y: y + h, crease: 0.3 })
    const Q = put(m), rod = (a, b) => g.use(...GILT).tube([[a[0], y + h - 0.06, a[1]], [b[0], y + h - 0.06, b[1]]], 0.015, { seg: 6 })
    for (const s of [0, 1]) for (let i = 0; i < 3; i++) Q.at('q-hang-purple', s ? x1 : x0, y + 0.03, lerp(z0 + 0.2, zf - 0.2, (i + 0.5) / 3), s ? -PI / 2 : PI / 2, { scale: [0.82, (h - 0.1) / 3, 1] })
    for (const x of [x0, x1]) rod([x, z0], [x, zf])
    Q.pair((xs[1] + xs[2]) / 2, y, zf - 0.17, 0, xs[2] - xs[1] - 0.2, h - 0.1, { kind: 'purple', wide: 0.8 }), rod([xs[1], zf - 0.17], [xs[2], zf - 0.17])
    Q.at('q-carpet', (x0 + x1) / 2, y, z0 + 1.75, 0)
    Q.solid('q-seat', (x0 + x1) / 2, y, z0 + 0.62, 0, 1.0, 1.2, 0.9)
    Q.solid('q-chest', x1 - 0.72, y, z0 + 0.45, 0, 1.15, 0.7, 0.56)
    Q.solid('q-book', x0 + 0.8, y, z0 + 1.0, 0.7, 0.62, 1.3, 0.5)
  })
}

// ---------------------------------------------------------------- lamps

function lamps(m) {
  const pk = (name, r, n, drop) => K.polykandelon(m, name, { r, n, drop })
  pk('pk-dome', 0.85, 16, 35.6)
  pk('pk-crown', 0.7, 12, 44.8)
  pk('pk-aisle', 0.55, 8, 7.0)
  pk('pk-gallery', 0.5, 8, 4.5)
  pk('pk-small', 0.36, 6, 2.6)
  const hang = (name, x, y, z, n, p = n) => { m.instance(name, x, y, z, x * 0.7 + z); m.lamp(x, y + 0.08, z, p) }
  // Ring under the dome: chains from the dome cornice, at two heights.
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; hang('pk-dome', 14.0 * sin(a), i % 2 ? 5.6 : 7.1, 14.0 * cos(a), 16, 5) }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; hang('pk-crown', 7.2 * sin(a), 9.0, 7.2 * cos(a), 12, 4) }
  for (const s of [-1, 1]) {
    for (const z of [-27.35, -6.85, 6.85, 27.35]) hang('pk-aisle', s * 25.4, 4.7, z, 8, 6), hang('pk-gallery', s * 25.4, 17.5, z, 8, 5)
    hang('pk-aisle', s * 4.4, 17.0 + 5.4, -34.2, 8, 8)
  }
  for (const i of [-4, -3, -2, -1, 0, 1, 2, 3, 4]) hang('pk-aisle', i * 6.75, 4.75, 42.3, 8, 14)
  for (const x of [-20.25, -6.75, 6.75, 20.25]) hang('pk-gallery', x, 18.3, 42.5, 8, 6)
  for (const x of [-20.25, -6.75, 6.75, 20.25]) hang('pk-small', x, 4.65, 50.95, 6, 8)
  for (const s of [-1, 1]) for (const [x, z] of [[35.4, 45.75], [41.2, 45.75], [33.4, 41]]) hang('pk-small', s * x, 4.15, z, 6, 7)
  // Lights on the templon, the ciborium and round the ambo.
  for (const x of [-4, 0, 4]) m.lamp(x, 6.8, TEMPLON.z, 6)
  for (const s of [-1, 1]) m.lamp(s * 2.6, 6.2, AMBO.z, 5)
  m.lamp(0, 2.6, -33.7, 4)
}
export function fittings(m, art) {
  metalwork(m)
  wares(m)
  ambo(m)
  sanctuary(m, art)
  metatorion(m)
  lamps(m)
  places(m)
  trims(m)
}
