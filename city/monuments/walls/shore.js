// Boulders and broken blocks along the shore.
import { M } from '../../kit/materials.js'
import { PI, hypot, lerp, random, sin, smooth } from '../../kit/geom.js'
import { repaint } from '../forums/cistern-skin.js'
import { noise2 } from '../forums/masonry.js'

/** Balls of triangles with shared corners, split 0, 1 and 2 times: [corners, triangles]. */
const ICO = (() => {
  const f = (1 + Math.sqrt(5)) / 2, v = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map((p) => p.map((q) => q / hypot(1, f)))
  let t = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  const out = [[[...v], t]], mids = new Map()
  for (let k = 0; k < 2; k++) {
    const mid = (a, b) => { const key = a < b ? a * 999 + b : b * 999 + a; if (!mids.has(key)) { const p = [0, 1, 2].map((i) => v[a][i] + v[b][i]), l = hypot(...p); v.push(p.map((q) => q / l)); mids.set(key, v.length - 1) } return mids.get(key) }
    t = t.flatMap(([a, b, c]) => { const p = mid(a, b), q = mid(b, c), r = mid(c, a); return [[a, p, r], [p, b, q], [r, q, c], [p, q, r]] })
    out.push([[...v], t])
  }
  return out
})()
const pow = (x, k) => Math.sign(x) * Math.abs(x) ** k
/** Boulder, radius about 1: between a ball and a broken block, its corners rounded by the water. */
export function boulder(g, L, seed, [sx, sy, sz]) {
  const [ball, tris] = ICO[[2, 1, 0][L]], sq = lerp(0.36, 0.66, noise3(seed * 3.7, 1.3, 5.1)), h = (k) => noise3(seed * 1.9 + k * 7.3, k * 2.1, 0.5) - 0.5
  // planes where pieces have split off
  const cuts = [0, 1, 2, 3, 4, 5].map((k) => { const n = [h(k), h(k + 6) * 0.8 + 0.1, h(k + 12)], l = hypot(...n) || 1; return [n.map((q) => q / l), 0.6 + 0.34 * (h(k + 18) + 0.5)] })
  const P = ball.map((p) => {
    let q = p.map((c) => pow(c, sq)), m = 0.86 / Math.max(...q.map(Math.abs)) ** 0.35
    m *= 0.86 + 0.3 * noise3(p[0] * 1.3 + seed, p[1] * 1.3 + 3.1, p[2] * 1.3 + 7.7) + (L ? 0 : 0.13 * (noise3(p[0] * 4.1 + seed, p[1] * 4.1, p[2] * 4.1 + 1.7) - 0.5))
    q = q.map((c) => c * m)
    for (const [n, d] of cuts) { const o = q[0] * n[0] + q[1] * n[1] + q[2] * n[2] - d; if (o > 0) q = q.map((c, i) => c - n[i] * o * 0.92) }
    return [q[0] * sx * 1.14, q[1] * sy * 1.14, q[2] * sz * 1.14]
  })
  const N = P.map(() => [0, 0, 0]), flat = tris.map((t) => {
    const [a, b, c] = t.map((i) => P[i]), u = b.map((q, i) => q - a[i]), v = c.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const i of t) for (let k = 0; k < 3; k++) N[i][k] += n[k]
    return n
  })
  const known = new Map(), o = seed * 0.37
  const put = (i, axis) => {
    const key = i * 3 + axis
    if (!known.has(key)) { const p = P[i], l = hypot(...N[i]) || 1, uv = axis === 0 ? [p[2], p[1]] : axis === 1 ? [p[0], p[2]] : [p[0], p[1]]; known.set(key, g.vertex(p, N[i].map((q) => q / l), uv[0] + o, uv[1] + o)) }
    return known.get(key)
  }
  tris.forEach((t, k) => { const n = flat[k].map(Math.abs), axis = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2; g.face(...t.map((i) => put(i, axis))) })
}
const noise3 = (x, y, z) => { const h = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) }, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), w = smooth(0, 1, z - k); return lerp(lerp(lerp(h(i, j, k), h(i + 1, j, k), u), lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), lerp(lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w) }
/** Boulders, broken blocks and column drums against the surf: 6 m long, 5 m deep, on a plane rising towards −Z. */
export function riprap(m) {
  for (let i = 0; i < 3; i++) {
    const make = (L) => (g) => {
      const r = random(i * 31 + 9), n = [26, 15, 7][L], from = g.b.pos.length / 3
      for (let k = 0; k < n; k++) {
        const z = -2.3 + 4.8 * ((k * 0.618 + 0.1) % 1), x = -3 + (6 * (k + r())) / n, s = r.range(0.32, 0.78) * (L > 1 ? 1.6 : L ? 1.2 : 1) * lerp(0.8, 1.25, (z + 2.3) / 4.8), wet = 1, a = r() * PI, kind = r()
        if (!L && kind < 0.07) { g.use(M.marble, 0xcfc6b7, wet).at(x, -0.05, z, a, () => g.cyl(0, 0, 0, 0.34, r.range(0.8, 1.7), { seg: 14 }), { pitch: PI / 2 + r.range(-0.2, 0.2) }); continue }
        if (!L && kind < 0.2) { g.use(M.ashlar, 0xd9d0bf, wet).at(x, -0.3 * s, z, a, () => g.box(0, 0, 0, s * 1.9, s, s * 1.2, { bevel: 0.06 }), { pitch: r.range(-0.3, 0.3), roll: r.range(-0.3, 0.3) }); continue }
        g.use(r() < 0.6 ? M.limestone : M.cliff, r.pick([0xd8d2c6, 0xc6c1b6, 0xe2dccf, 0xb9b3a7])).at(x, 0.2 * s, z, a, () => boulder(g, L, i * 9 + k, [s * 1.15, s * 0.8, s]), { pitch: r.range(-0.25, 0.25), roll: r.range(-0.25, 0.25) })
      }
      // Dry and pale above, a dark wet belt with weed where the swell reaches; the pieces lie lower the further out they are (+Z)
      repaint(g, from, (x, y, z, nx, ny) => {
        const h = y - 0.32 * smooth(-0.6, 2.2, z) + 0.22 * (noise2(x * 1.7, z * 1.7, i + 3) - 0.5), dry = smooth(-0.06, 0.3, h), weed = smooth(0.12, -0.08, h) * smooth(0.25, 0.6, noise2(x * 2.3, z * 2.3 + y, i + 8)), under = lerp(0.72, 1, smooth(-0.6, 0.4, ny))
        const k = lerp(0.5, 1, dry) * under
        return [k * lerp(1, 0.62, weed), k * lerp(1, 0.82, weed), k * lerp(0.98, 0.42, weed), 1]
      })
    }
    m.proto('riprap' + i, [{ far: 40, build: make(0) }, { far: 170, build: make(1) }, { far: 650, build: make(2) }], { shadow: 1 })
  }
}

