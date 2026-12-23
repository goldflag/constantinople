// The ground of the polo field: turf cut short by scythe and sheep, trodden to straw where the game runs, bare earth where horses stop and turn.
// Everything here is conjecture from how riding grounds wear; no text describes the surface.
import { M } from '../../kit/materials.js'
import { TAU, abs, clamp, cos, hypot, lerp, max, min, random, sin, smooth } from '../../kit/geom.js'
import { cloud, sheet, span } from '../forums/cistern-skin.js'
import { noise1, noise2 } from '../forums/masonry.js'

const X0 = -23.05, X1 = 27.3, Z0 = -64.9, Z1 = 64.9
// Worn places [x, z, half width, half length, strength]: before the goals, at the throw-in, turns along the sides, the two gates, the watering place.
const WORN = [[2, -58, 7, 6.5, 0.42], [2, 58, 7, 6.5, 0.42], [1, 0, 7, 11, 0.3], [2, -34, 5, 22, 0.13], [3, 33, 5, 22, 0.13], [19, -50, 7, 5, 0.2], [-15, 50, 6, 6, 0.2], [-16, -48, 6, 6, 0.18], [20, 47, 6, 6, 0.2], [-20.5, -30, 3, 7, 0.5], [-20.6, -24, 2.4, 7, 0.34], [-20.6, 34, 2.4, 4, 0.34], [6, 64, 3, 5, 0.4], [6, -64, 3, 5, 0.4], [-21.5, 12, 2, 6, 0.2]]
/** 0 = turf nobody rides on, 1 = bare earth. */
export function wear(x, z) {
  let w = 0.27 + 0.62 * (cloud(x * 0.085, z * 0.06, 71) - 0.5)
  for (const [a, b, p, q, k] of WORN) { const d = hypot((x - a) / p, (z - b) / q); if (d < 1.7) w += k * smooth(1.7, 0.2, d) }
  // the strip under the walls stays green, a trodden line runs before the kerb of the stand
  w -= 0.34 * smooth(3.2, 0.4, min(X1 - x, max(0.4, 65 - abs(z)) + (abs(x - 6) < 4 ? 9 : 0)))
  w += 0.24 * smooth(1.5, 0.3, abs(x + 21.9 + 0.5 * noise1(z * 0.2, 4)))
  return w + 0.2 * (noise2(x * 0.55, z * 0.55, 73) - 0.5) + 0.13 * (noise2(x * 1.7, z * 1.7, 74) - 0.5) + 0.09 * (noise2(x * 4.1, z * 4.1, 75) - 0.5)
}
const GREEN = 0.32, BARE = 0.56
const lift = (x, z) => 0.022 + 0.012 * noise2(x * 0.5, z * 0.5, 78) * smooth(0, 1.2, min(x - X0, X1 - x))
const EARTH = [0.86, 0.83, 0.74] // the scan of trodden earth, a little less red
const mix = (a, b, t) => a.map((c, i) => lerp(c, b[i], clamp(t, 0, 1)))
// One scan of dry turf carries the whole field, so that green, straw and trodden ground pass into each other; only bare earth is a sheet of its own.
const tone = (x, z, w = wear(x, z)) => {
  // swathes of the scythe, two and a half metres wide and never quite straight
  const s = (x + 0.9 * sin(z * 0.06) + 0.35 * noise1(z * 0.3, 7)) / 2.5, cut = 1 + 0.06 * smooth(0.5, 0.25, w) * (abs((s % 1) + (s < 0 ? 1 : 0) - 0.5) * 4 - 1), k = cut * lerp(0.84, 1.06, cloud(x * 0.21, z * 0.21, 79))
  const t = w < GREEN + 0.06 ? mix([0.8, 0.86, 0.66], [0.57, 0.73, 0.45], (GREEN + 0.06 - w) / 0.24) : mix([0.8, 0.86, 0.66], [0.78, 0.78, 0.8], (w - GREEN - 0.06) / (BARE - GREEN - 0.08))
  return [t[0] * k, t[1] * k, t[2] * k, 1]
}

export function turf(m, L) {
  const up = (x, z) => { const e = 0.6, a = lift(x - e, z) - lift(x + e, z), b = lift(x, z - e) - lift(x, z + e), l = hypot(a, b, 2 * e); return [a / l, (2 * e) / l, b / l] }
  const grid = (z0, z1, step) => [span(X0, X1, Math.round((X1 - X0) / step)), span(z1, z0, Math.round((z1 - z0) / step))]
  const N = 3
  for (let i = 0; i < N; i++) {
    const z0 = lerp(Z0, Z1, i / N), z1 = lerp(Z0, Z1, (i + 1) / N)
    L.part('turf-' + i, { far: 1500, shadow: false }, (g) => { g.use(M.drygrass, 0xffffff); sheet(g, ...grid(z0, z1, 1.2), (x, z) => [x, lift(x, z), z], { uv: (x, z) => [x, -z], nor: up, tone }) })
    L.part('bare-' + i, { far: 700, shadow: false }, (g) => {
      g.use(M.dirt, 0xffffff)
      sheet(g, ...grid(z0, z1, 1.35), (x, z) => [x, lift(x, z) + 0.006, z], { uv: (x, z) => [x, -z], nor: up, field: (x, z) => wear(x, z) - BARE - 0.015, tone: (x, z) => { const k = lerp(0.86, 1.05, cloud(x * 0.3, z * 0.3, 79)); return EARTH.map((c) => c * k) } })
    })
  }
  // The rim of the bare ground: ragged tongues of earth with crumbs round them, laid over the edge of the sheet.
  const earth = (g, c) => g.use(M.dirt, EARTH.reduce((s, e) => s * 256 + Math.round(255 * e * c), 0))
  for (const v of [0, 1, 2]) m.proto('tzy-bare-' + v, [0, 1].map((l) => ({ far: [22, 70][l], build: (g) => {
    const q = random(61 + v), n = l ? 22 : 84, ph = [q() * 9, q() * 9], R = (a) => { const x = 3 + cos(a) * 1.1, y = 3 + sin(a) * 1.1; return 0.35 + 0.95 * noise2(x * 0.9, y * 0.9, v + 5) + 0.5 * (noise2(x * 3.1, y * 3.1, v + 9) - 0.5) + (l ? 0 : 0.34 * (noise2(x * 10, y * 10, v + 13) - 0.5)) }
    earth(g, 0.97).poly(Array.from({ length: n }, (_, i) => { const a = (i * TAU) / n; return [R(a) * sin(a), 0, R(a) * cos(a) * 0.8] }))
    for (let i = 0; i < (l ? 16 : 90); i++) { const a = q() * TAU, d = R(a) + 0.05 + 0.75 * q() ** 2.2, s = q.range(0.012, 0.075) * (l ? 1.5 : 1) * (1.2 - 0.6 * (d - R(a))), t = q() * TAU, k = l ? 4 : 6, x = d * sin(a), z = d * cos(a) * 0.8; earth(g, q.range(0.86, 1)).poly(Array.from({ length: k }, (_, j) => { const b = (j * TAU) / k + t, e = s * q.range(0.6, 1.25); return [x + e * sin(b), 0.001, z + e * cos(b) * 0.7] })) }
    if (!l) for (let i = 0; i < 10; i++) { const a = q() * TAU, d = 1.3 * q(); g.use(M.limestone, q.pick([0xb8ad98, 0x9c9282])).ball(d * sin(a), 0.004, d * cos(a), q.range(0.006, 0.018), { seg: 5, rows: 3, sy: 0.6 }) }
  } })), { shadow: false })

  // Short blades that stand up from the sward, thin seed heads, and the torn bits: seen only near the feet.
  const blades = (n, h, R, mat, tints, seed, wide = 1) => (g) => {
    const r = random(seed)
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, q = R * Math.sqrt(r()), x = q * sin(a), z = q * cos(a), c = r() * TAU, l = h * r.range(0.45, 1.1), w = (0.004 + 0.004 * r()) * wide, d = l * r.range(0.2, 0.9), t = r() * TAU
      // lit like the ground they stand on, from both sides
      g.use(mat, r.pick(tints), 1, 0.85)
      const p = g.vertex([x + w * cos(c), 0, z - w * sin(c)], [0, 1, 0], x, z), e = g.vertex([x - w * cos(c), 0, z + w * sin(c)], [0, 1, 0], x + 0.01, z), o = g.vertex([x + d * sin(t), l, z + d * cos(t)], [0.2 * sin(t), 0.96, 0.2 * cos(t)], x, z + l)
      g.face(p, o, e), g.face(e, o, p)
    }
  }
  const G = [0xf2efc0, 0xdfe3a8, 0xfff6cc, 0xcbd798], S = [0xe6e0bc, 0xcfcfa4, 0xf0e4c0]
  m.proto('tzy-sward', [{ far: 13, build: blades(240, 0.055, 0.95, M.grass, G, 5) }, { far: 30, build: blades(60, 0.055, 0.95, M.grass, G, 6, 2.2) }], { shadow: false })
  m.proto('tzy-straw', [{ far: 13, build: blades(150, 0.04, 0.95, M.drygrass, S, 8) }, { far: 26, build: blades(36, 0.045, 0.95, M.drygrass, S, 9, 2.2) }], { shadow: false })
  m.proto('tzy-tall', [{ far: 24, build: blades(46, 0.34, 0.24, M.drygrass, [0xf4ead0, 0xd9d3a4, 0xc7cb95], 12, 1.3) }, { far: 80, build: blades(12, 0.34, 0.24, M.drygrass, [0xf4ead0, 0xc7cb95], 13, 3) }], { shadow: false })
  const r = random(23), put = (name, x, z, o) => L.instance(name, x, lift(x, z) - 0.004, z, r() * TAU, o)
  for (let z = Z0 + 0.7; z < Z1 - 0.5; z += 1.42) for (let x = X0 + 0.7; x < X1 - 0.5; x += 1.42) {
    const p = clamp(x + r.range(-0.6, 0.6), X0 + 0.5, X1 - 0.8), q = clamp(z + r.range(-0.6, 0.6), Z0 + 0.8, Z1 - 0.8), w = wear(p, q)
    if (w < GREEN + 0.08 * r()) put('tzy-sward', p, q, { scale: r.range(0.85, 1.25) })
    else if (w < BARE + 0.05 && r() < 0.9) put('tzy-straw', p, q, { scale: r.range(0.8, 1.2) })
  }
  for (let z = Z0 + 0.5; z < Z1; z += 0.8) if (r() < 0.75) put('tzy-tall', X1 - r.range(0.1, 0.4), z, { scale: r.range(0.5, 1.15) })
  for (let x = X0 + 1; x < X1; x += 0.8) for (const s of [Z0, Z1]) if (abs(x - 6) > 2.4 && r() < 0.7) put('tzy-tall', x, s - Math.sign(s) * r.range(0.1, 0.4), { scale: r.range(0.45, 1.1) })
  for (let i = 0; i < 70; i++) { const x = r.range(X0, X1), z = r.range(Z0 + 1, Z1 - 1); if (wear(x, z) < GREEN - 0.03) put('tzy-tall', x, z, { scale: r.range(0.35, 0.7) }) }

  let n = 0
  for (let z = Z0 + 1.2; z < Z1 - 1; z += 0.95) for (let x = X0 + 1.2; x < X1 - 1.4; x += 0.95) {
    const p = x + r.range(-0.4, 0.4), q = z + r.range(-0.4, 0.4), d = wear(p, q) - BARE
    if (d > -0.045 && d < 0.03) L.instance('tzy-bare-' + (n++ % 3), p, lift(p, q) + 0.0075 + (n % 5) * 0.0009, q, r() * TAU, { scale: r.range(0.55, 1.15) * (d < -0.02 ? 0.6 : 1) })
  }

  // Prints of shod hooves: a sunk horseshoe with a rim of pushed-up earth. One group is one bound of a gallop.
  const print = (g, x, z, a, k, l) => g.at(x, 0, z, a, () => {
    const n = l ? 5 : 9, P = (t, d, y) => { const b = lerp(-2.45, 2.45, t); return [d * 0.92 * sin(b), y, d * cos(b)] }
    for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; g.use(M.dirt, 0x9f9684, 1, 0.8).quad(P(u, 0.036 * k, 0.009), P(u, 0.063 * k, 0.009), P(v, 0.063 * k, 0.009), P(v, 0.036 * k, 0.009)); if (!l) g.use(M.dirt, 0xb4aa94, 1, 0.9).quad(P(u, 0.063 * k, 0.009), P(u, 0.072 * k, 0.0115), P(v, 0.072 * k, 0.0115), P(v, 0.063 * k, 0.009)).quad(P(u, 0.072 * k, 0.0115), P(u, 0.09 * k, 0.004), P(v, 0.09 * k, 0.004), P(v, 0.072 * k, 0.0115)) }
    if (!l) g.use(M.dirt, 0xb8ae9a, 1, 0.9).poly(Array.from({ length: 8 }, (_, i) => { const b = (i * TAU) / 8; return [0.034 * k * sin(b), 0.0085, 0.034 * k * cos(b)] }))
  })
  m.proto('tzy-hooves', [0, 1].map((l) => ({ far: [18, 45][l], build: (g) => { for (const [x, z, k] of [[-0.14, 0, 0.74], [0.12, 0.62, 0.74], [-0.1, 1.25, 0.8], [0.15, 1.95, 0.8]]) print(g, x, z, (x * 7) % 0.3, k, l) } })), { shadow: false })
  const rides = [[2, -60, 0.1], [4, 60, 3.0], [-1, 0, 0.5], [18, -50, -0.4], [-14, 48, 2.6], [-20, -30, 0.7], [6, 63, 3.4], [6, -63, -0.2], [10, 20, 2.2], [-6, -20, -0.5], [15, 5, 3.6], [-9, 30, 0.2]]
  for (let pass = 0; pass < 3; pass++) for (const [a, b, c] of rides) {
    let x = a + r.range(-3, 3), z = b + r.range(-2, 2), d = c + r.range(-0.4, 0.4), bend = r.range(-0.06, 0.06)
    for (let i = 0; i < 22; i++) {
      if (x < X0 + 1 || x > X1 - 1.5 || abs(z) > 63) break
      if (wear(x, z) > GREEN + 0.04) L.instance('tzy-hooves', x, lift(x, z) - 0.001, z, d + r.range(-0.05, 0.05), { scale: r.range(0.92, 1.1) })
      if (i % 6 === 5) bend = r.range(-0.12, 0.12)
      d += bend; const s = r.range(2.5, 3.3); x += s * sin(d); z += s * cos(d)
    }
  }
  // Divots: a sod struck out by hoof or stick, earth showing, the piece lying upside down beside it. And what horses leave.
  m.proto('tzy-divot', [{ far: 30, build: (g) => {
    const q = random(9), ring = (x, z, a, b, y, n = 9, s = 1) => Array.from({ length: n }, (_, i) => { const t = (i * TAU) / n; return [x + a * sin(t) * q.range(0.75, 1.15) * s, y, z + b * cos(t) * q.range(0.75, 1.15) * s] })
    g.use(M.dirt, 0xbdb39e, 1, 0.85).poly(ring(0, 0, 0.05, 0.12, 0.009))
    const top = ring(0.17, 0.2, 0.04, 0.07, 0.03), foot = top.map(([x, , z]) => [0.17 + (x - 0.17) * 1.25, 0, 0.2 + (z - 0.2) * 1.25])
    g.use(M.dirt, 0xd0c6b0).poly(top.map((p) => [p[0], p[1] + q.range(-0.01, 0.01), p[2]]))
    g.use(M.drygrass, 0xc9d3a6, 1, 0.9); for (let i = 0; i < 9; i++) { const j = (i + 1) % 9; g.quad(foot[i], foot[j], top[j], top[i]) }
    for (let i = 0; i < 6; i++) g.use(M.dirt, 0xc6bca8).ball(q.range(-0.2, 0.3), 0.005, q.range(-0.1, 0.5), q.range(0.008, 0.02), { seg: 5, rows: 3 })
  } }], { shadow: false })
  m.proto('tzy-dung', [{ far: 40, build: (g) => { const q = random(4); for (let i = 0; i < 15; i++) { const a = q() * TAU, d = 0.17 * Math.sqrt(q()); g.use(M.soil, q.pick([0xb89c70, 0x9c8258, 0xc9ae80])).ball(d * sin(a), 0.022 + (d < 0.08 ? 0.04 : 0), d * cos(a), q.range(0.026, 0.036), { seg: 7, rows: 5, sy: 0.85 }) } } }], { shadow: false })
  for (let i = 0; i < 170; i++) { const x = r.range(X0 + 1, X1 - 1), z = r.range(-63, 63), w = wear(x, z); if (w > 0.2 && w < BARE + 0.02) put('tzy-divot', x, z, { scale: r.range(0.7, 1.25) }) }
  for (const [x, z] of [[-20.8, -25], [-20.4, -20], [-20.2, -31], [8, 60], [4, -52], [13, 9], [-11, -8], [17, 37], [-20.7, 36], [-3, 41]]) put('tzy-dung', x, z)
}
