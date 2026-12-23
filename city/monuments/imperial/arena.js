// The track: sand worn by wheels, dry grass along the walls, tufts in the seats.
import { M } from '../../kit/materials.js'
import { PI, abs, hypot, lerp, max, min, random, round, sin, smooth, sqrt } from '../../kit/geom.js'
import { S, seatRows } from './cavea.js'
import { E } from './euripus.js'
import { lods, noise2, sheet, tufts } from './stone.js'

const N = noise2(8)
const half = (z) => (z <= S.z1 ? S.arena : sqrt(max(0, S.arena ** 2 - (z - S.z1) ** 2)))
/** Distance from the euripus, round its ends. */
const off = (x, z) => hypot(max(0, abs(x) - E.half), z < E.n ? E.n - z : z > E.s ? z - E.s : 0)
/** 1 over most of the track, 0 where it is raked level in front of the starting gates. */
const run = (z) => smooth(-176, -166, z)
export const trackHeight = (x, z) => -0.02 + 0.06 * (N(x * 0.055, z * 0.055, 2) - 0.5) * run(z) + 0.05 * smooth(3.5, 0, S.arena - abs(x)) - 0.05 * smooth(-200, -206, z)
/** Colour of the sand: broad and weak, without any direction. The marks of the races are drawn on top as shapes of their own. */
const sand = (x, z) => {
  const packed = smooth(1.5, 5, off(x, z)) * smooth(26, 14, off(x, z)), damp = smooth(0.56, 0.78, N(x * 0.045 + 9, z * 0.045 + 5))
  const k = 0.98 - 0.035 * packed + (0.01 + 0.09 * (N(x * 0.05, z * 0.05) - 0.5) + 0.05 * (N(x * 0.17 + 40, z * 0.17) - 0.5) - 0.07 * damp) * run(z) - 0.07 * smooth(4, 0.5, S.arena - abs(x))
  return [236 * k, 232 * k, 224 * k]
}
const NU = 26, NV = 104, Z0 = -207, Z1 = S.z1 + S.arena
/** Height of the finest track mesh, so that what lies on it neither sinks in nor floats. */
const onTrack = (x, z) => {
  const v = min(NV - 1e-6, max(0, ((z - Z0) / (Z1 - Z0)) * NV)), j = Math.floor(v), at = (j) => {
    const zz = lerp(Z0, Z1, j / NV), w = half(zz) + 0.1, u = min(NU - 1e-6, max(0, ((x / max(w, 0.2) + 1) / 2) * NU)), i = Math.floor(u), X = (i) => lerp(-1, 1, i / NU) * w
    return lerp(trackHeight(X(i), zz), trackHeight(X(i + 1), zz), u - i)
  }
  return lerp(at(j), at(j + 1), v - j)
}
/**
 * The way round the euripus at distance d from it, t metres from the start of the eastern straight: position and direction.
 * Straights along both sides, half circles (with a short straight between them) round the turning posts.
 */
const lap = (d) => 2 * (E.s - E.n) + 4 * E.half + 2 * PI * d
const course = (t, d) => {
  const A = E.s - E.n, B = 2 * E.half, Q = (PI / 2) * d
  t = ((t % lap(d)) + lap(d)) % lap(d)
  const legs = [[A, (s) => [E.half + d, E.s - s, 0, -1]], [Q, (s) => { const a = s / d; return [E.half + d * Math.cos(a), E.n - d * sin(a), -sin(a), -Math.cos(a)] }], [B, (s) => [E.half - s, E.n - d, -1, 0]], [Q, (s) => { const a = s / d; return [-E.half - d * sin(a), E.n - d * Math.cos(a), -Math.cos(a), sin(a)] }],
    [A, (s) => [-E.half - d, E.n + s, 0, 1]], [Q, (s) => { const a = s / d; return [-E.half - d * Math.cos(a), E.s + d * sin(a), sin(a), Math.cos(a)] }], [B, (s) => [-E.half + s, E.s + d, 1, 0]], [Q, (s) => { const a = s / d; return [E.half + d * sin(a), E.s + d * Math.cos(a), Math.cos(a), -sin(a)] }]]
  for (const [l, f] of legs) { if (t <= l) return f(t); t -= l }
  return legs[0][1](0)
}
/** 1 at the turning posts, 0 on the straights. */
const turning = (z) => max(smooth(E.n + 26, E.n - 2, z), smooth(E.s - 26, E.s + 2, z))
/**
 * Traces of the chariots: each keeps a distance of its own, wanders, and is drawn in to the turning post. A list of lines, each a
 * list of points [x, z] about `step` m apart; half as far at the turns.
 */
const races = (() => {
  const r = random(390), out = []
  for (let i = 0; i < 17; i++) {
    const d0 = 2.6 + 19 * r() ** 1.5, phase = r() * 50, l = lap(d0), start = r() * l, len = l * r.range(0.35, 0.95), line = []
    for (let t = 0; t < len;) {
      const [, z] = course(start + t, d0), k = turning(z), d = max(1.1, d0 * (1 - 0.5 * k) + (N(t * 0.02 + phase, i * 3.7) - 0.5) * (4 - 2.2 * k))
      const [x1, z1] = course(((start + t) / l) * lap(d), d)
      if (abs(x1) < half(z1) - 1.5) line.push([x1, z1]); else if (line.length) break
      t += k > 0.1 ? 1.25 : 3.4
    }
    if (line.length > 12) out.push(line)
  }
  // out of the gates into the first straight
  for (const [x, d] of [[-27, 4], [-19, 9], [-11, 6], [10, 14], [18, 8], [27, 5]]) {
    const to = [E.half + d + 1, -96], line = []
    for (let k = 0; k <= 46; k++) { const u = k / 46, w = u * u * (3 - 2 * u); line.push([lerp(x, to[0], w) + 0.5 * (N(k * 0.12, x) - 0.5), lerp(-203, to[1], u)]) }
    out.push(line)
  }
  return out
})()
/** A mark along a line of points, shifted sideways by `side`: section [[offset, height, shade]…], fading in and out at the ends. */
function mark(g, line, side, section, lift, inside = () => true) {
  const rgb = g.rgb
  let last = null
  for (let i = 0; i < line.length; i++) {
    const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l
    if (!inside(line[i][1])) { last = null; continue }
    const f = smooth(0, 5, i) * smooth(0, 5, line.length - 1 - i) * (0.55 + 0.6 * N(line[i][0] * 0.35, line[i][1] * 0.35)), row = []
    for (const [k, [o, h, c]] of section.entries()) {
      const q = side + o, x = line[i][0] - tz * q, z = line[i][1] + tx * q, prev = section[max(0, k - 1)], next = section[min(section.length - 1, k + 1)], s = ((next[1] - prev[1]) / (next[0] - prev[0] || 1)) * f
      g.rgb = sand(x, z).map((v) => max(0, min(255, round(v * (1 + (c - 1) * f)))))
      row.push(g.vertex([x, onTrack(x, z) + lift + h * f, z], [tz * s, 1, -tx * s], x, -z))
    }
    if (last) for (let k = 0; k < row.length - 1; k++) g.face(last[k], row[k + 1], row[k]), g.face(last[k], last[k + 1], row[k + 1])
    last = row
  }
  g.rgb = rgb
}
const RUT = [[-0.12, 0, 1], [-0.05, 0.015, 1.04], [0.005, 0.001, 0.75], [0.12, 0.002, 1]], GAUGE = 0.76
export function arena(m) {
  const ground = (nu, nv) => (g) => sheet(g.use(M.sand), nu, nv, (u, v) => { const z = lerp(Z0, Z1, v); return [lerp(-1, 1, u) * (half(z) + 0.1), z] }, trackHeight, sand)
  lods(m, 'track', [[190, ground(NU, NV)], [900, ground(12, 40)], [1e9, ground(3, 8)]], { shadow: false })
  m.collide((g) => g.quad([-41, 0, S.z1 + 41], [41, 0, S.z1 + 41], [41, 0, -206], [-41, 0, -206]))
  // wheel ruts in pairs, in stretches along the arena; from further off only the trodden line of each chariot shows
  const cuts = [-207, -110, -20, 60, 125, Z1]
  for (let k = 0; k < cuts.length - 1; k++) {
    const here = (z) => z >= cuts[k] - 1.3 && z <= cuts[k + 1] + 1.3
    m.part('ruts-' + k, { shadow: false, far: 95 }, (g) => { g.use(M.sand); races.forEach((l, i) => { for (const s of [-1, 1]) mark(g, l, s * GAUGE, RUT, 0.004 + i * 0.0011, here) }) })
  }
  m.part('ruts-far', { shadow: false, near: 95, far: 620 }, (g) => { g.use(M.sand); races.forEach((l, i) => { const p = l.filter((_, k) => k % 3 === 0 || k === l.length - 1); if (i % 3 !== 2) mark(g, p, 0, [[-1.15, 0, 1], [-0.7, 0, 0.93], [0.7, 0, 0.93], [1.15, 0, 1]], 0.03 + i * 0.001) }) })
  hoofs(m)
  rake(m)
  // ragged grass along the podium, where nobody drives
  // One ragged strip on each side, as wide as the growth is thick there; its edge has the colour of the sand, so that it runs out.
  m.part('verge', { shadow: false, far: 330 }, (g) => {
    const strip = (z0, z1, step, at, wide, dir) => {
      const n = round((z1 - z0) / step), rgb = g.rgb
      for (const s of [-1, 1]) {
        let last = null
        for (let i = 0; i <= n; i++) {
          const z = lerp(z0, z1, i / n), q = smooth(0.4, 0.62, N(z * 0.03, s * 7 + wide)), w = wide * q * (0.35 + 0.75 * N(z * 0.42, s * 3) + 0.5 * (N(z * 1.7, s * 9) - 0.5)), e = at(z)
          if (w < 0.06) { last = null; continue }
          const row = [[0, 0.86], [0.55, 0.9 + 0.12 * N(z * 0.8, s)], [1, 1.02]].map(([u, k], j) => {
            const x = s * (e + dir * w * u), c = sand(x, z), t = j === 2 ? 0.92 : 0.45
            g.rgb = [217, 203, 168].map((v, b) => max(0, min(255, round(k * lerp(v, c[b], t)))))
            return g.vertex([x, trackHeight(x, z) + 0.026 - 0.018 * u, z], [0, 1, 0], x, -z)
          })
          if (last) for (let k = 0; k < 2; k++) for (const f of [[last[k], row[k], row[k + 1]], [last[k], row[k + 1], last[k + 1]]]) g.face(...(s > 0 === dir < 0 ? f : [...f].reverse()))
          last = row
        }
      }
      g.rgb = rgb
    }
    g.use(M.drygrass)
    strip(-196, S.z1 + S.arena - 5, 0.55, (z) => half(z) - 0.02, 1.9, -1)
    strip(E.n, E.s, 0.55, () => E.half + 0.02, 0.55, 1)
  })
  tufts(m, 'tuft-dry', { h: 0.3, seed: 4, mat: M.drygrass, tint: 0xfff2cf })
  tufts(m, 'tuft-green', { h: 0.24, seed: 9, mat: M.grass, tint: 0xf4f6d8 })
  const r = random(77), put = (x, y, z, k) => m.instance(r() < 0.66 ? 'tuft-dry' : 'tuft-green', x, y, z, r() * 6.28, { scale: [k, k * r.range(0.6, 1.2), k] })
  for (let i = 0; i < 1500; i++) {
    const z = lerp(-197, S.z1 + 32, r()), s = r() < 0.5 ? -1 : 1, x = s * (half(z) - 0.12 - r() ** 3 * 2.2)
    if (N(z * 0.03, s * 7 + 3) > 0.45) put(x, trackHeight(x, z), z, r.range(0.6, 1.4))
  }
  for (let i = 0; i < 420; i++) { const z = lerp(E.n, E.s, r()), s = r() < 0.5 ? -1 : 1; if (N(z * 0.05, s * 5) > 0.47) put(s * (E.half + 0.12 + r() ** 2 * 0.3), 0, z, r.range(0.4, 1)) }
  // in the joints at the back of the seats
  for (let i = 0; i < 1500; i++) {
    const [q, y] = seatRows[r.int(seatRows.length)], u = r()
    if (u < 0.8) { const z = lerp(S.z0 + 2, S.z1, r()), s = r() < 0.5 ? -1 : 1; if (N(z * 0.06, q * 0.4 + s * 20) > 0.56 && !(s > 0 && z > -16 && z < 18)) put(s * (q + S.tread - 0.05), y + S.rise - 0.03, z, r.range(0.35, 0.9)) }
    else { const a = lerp(-PI / 2, PI / 2, r()); if (N(a * 9, q * 0.4) > 0.5) put(sin(a) * (q + S.tread - 0.05), y + S.rise - 0.03, S.z1 + Math.cos(a) * (q + S.tread - 0.05), r.range(0.35, 0.9)) }
  }
}

/** Sand churned by the teams: patches of hoof prints between and beside the ruts, thickest at the turns. */
function hoofs(m) {
  const base = [236, 232, 224]
  const prints = (seed, seg) => (g) => {
    const r = random(seed)
    g.use(M.sand)
    for (let i = 0; i < 11; i++) {
      const x = r.range(-0.6, 0.6), z = r.range(-0.75, 0.75), a = r.range(-0.35, 0.35), R = r.range(0.06, 0.085), deep = r.range(0.6, 1), y = 0.006 + i * 0.0003, id = [], ca = Math.cos(a), sa = sin(a)
      // rim, crest and hollow: the toe (-z) digs in, the heel throws the sand back
      for (const [q, h, slope, c] of [[2.1, 0, 0.1, 1], [1.3, 0.016, -0.1, 1.06], [0.85, 0.006, -0.75, 0.82]]) for (let k = 0; k < seg; k++) {
        const t = (k / seg) * 2 * PI, sx = sin(t), cz = Math.cos(t), u = sx * R * q, w = cz * R * q * 1.12, back = 0.6 + 0.6 * max(0, cz), X = x + u * ca + w * sa, Z = z - u * sa + w * ca
        g.rgb = base.map((b) => round(b * (1 + (c - 1) * deep)))
        id.push(g.vertex([X, y + h * back * deep, Z], [(sx * ca + cz * sa) * slope, 1, (cz * ca - sx * sa) * slope], X, -Z))
      }
      g.rgb = base.map((b) => round(b * (1 - 0.34 * deep)))
      const c = g.vertex([x, y + 0.001, z], [0, 1, 0], x, -z)
      for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; for (const o of [0, seg]) g.face(id[o + k], id[o + n], id[o + seg + n]), g.face(id[o + k], id[o + seg + n], id[o + seg + k]); g.face(id[2 * seg + k], id[2 * seg + n], c) }
    }
  }
  for (let v = 0; v < 3; v++) m.proto('hoofs-' + v, [{ far: 22, build: prints(5 + v, 8) }, { far: 45, build: prints(5 + v, 5) }], { shadow: false })
  const r = random(63)
  for (const line of races) for (let i = 2; i < line.length - 2; i++) {
    const [x, z] = line[i], k = turning(z)
    for (let j = 0; j < 2; j++) {
      if (!r.chance(0.16 + 0.42 * k)) continue
      const a = line[i - 1], b = line[i + 1], yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), q = r.range(-1.1, 1.1), c = Math.cos(yaw), s = sin(yaw), px = x + q * c, pz = z - q * s
      const col = sand(px, pz).map((v, i) => max(0, min(255, round((255 * v) / base[i])))), e = 0.5, hx = (onTrack(px + e, pz) - onTrack(px - e, pz)) / (2 * e), hz = (onTrack(px, pz + e) - onTrack(px, pz - e)) / (2 * e)
      m.instance('hoofs-' + r.int(3), px, onTrack(px, pz), pz, yaw, { tint: col[0] * 65536 + col[1] * 256 + col[2], roll: hx * c - hz * s, pitch: -(hx * s + hz * c) })
    }
  }
}
/** Sand raked smooth in front of the starting gates, in passes side by side: only the slopes of the ridges are drawn. */
function rake(m) {
  const W = 2.1, n = 21, rows = 12, base = sand(0, -190)
  const pass = (wave) => (g) => {
    let last = null
    g.use(M.sand)
    for (let j = 0; j <= rows; j++) {
      const v = j / rows, z = lerp(-14, 14, v), f = smooth(0, 0.08, v) * smooth(1, 0.72, v), row = []
      for (let k = 0; k <= n * 2; k++) {
        const u = k / (n * 2), edge = smooth(0, 0.08, u) * smooth(1, 0.92, u) * f, x = (u - 0.5) * W + 0.16 * sin(z * 0.24 + wave)
        g.rgb = base.map((c) => round(c * (1 + (k % 2 ? -0.03 : 0.004) * edge)))
        row.push(g.vertex([x, trackHeight(0, z - 190.4) + 0.02 + 0.003 + 0.004 * edge, z], [(k % 2 ? 0.34 : -0.34) * edge, 1, 0], x, -z))
      }
      if (last) for (let k = 0; k < row.length - 1; k++) g.face(last[k], row[k], row[k + 1]), g.face(last[k], row[k + 1], last[k + 1])
      last = row
    }
  }
  for (let v = 0; v < 2; v++) m.proto('raked-' + v, [{ far: 60, build: pass(v * 3) }], { shadow: false })
  const r = random(204)
  for (let i = 0; i < 37; i++) m.instance('raked-' + (i % 2), -38.6 + i * 2.09, -0.02 + (i % 2) * 0.0015, -190.4, r.range(-0.03, 0.03), { scale: [1, 1, r.range(0.92, 1.03)] })
}
