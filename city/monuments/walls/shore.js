// Boulders and broken blocks along the shore.
import { M } from '../../kit/materials.js'
import { PI, hypot, lerp, random, sin, smooth } from '../../kit/geom.js'

const ICO = (() => {
  const f = (1 + Math.sqrt(5)) / 2, v = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map((p) => p.map((q) => q / hypot(1, f)))
  const t = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((q) => q.map((i) => v[i]))
  const mid = (a, b) => { const p = [0, 1, 2].map((i) => a[i] + b[i]), l = hypot(...p); return p.map((q) => q / l) }
  return [t.flatMap(([a, b, c]) => { const p = mid(a, b), q = mid(b, c), r = mid(c, a); return [[a, p, r], [p, b, q], [r, q, c], [p, q, r]] }), t]
})()
/** Boulder with flat, broken faces, radius about 1. */
export function boulder(g, L, seed, [sx, sy, sz]) {
  const f = (p) => { const k = 0.78 + 0.5 * noise3(p[0] * 1.7 + seed, p[1] * 1.7 + 3.1, p[2] * 1.7 + 7.7); return [p[0] * k * sx, p[1] * k * sy, p[2] * k * sz] }
  for (const t of ICO[L ? 1 : 0]) { const [a, b, c] = t.map(f), u = b.map((q, i) => q - a[i]), v = c.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0 ? g.tri(a, b, c) : g.tri(a, c, b) }
}
const noise3 = (x, y, z) => { const h = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) }, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), w = smooth(0, 1, z - k); return lerp(lerp(lerp(h(i, j, k), h(i + 1, j, k), u), lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), lerp(lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w) }
/** Boulders, broken blocks and column drums against the surf: 6 m long, 5 m deep, on a plane rising towards −Z. */
export function riprap(m) {
  for (let i = 0; i < 3; i++) {
    const make = (L) => (g) => {
      const r = random(i * 31 + 9), n = [26, 15, 7][L]
      for (let k = 0; k < n; k++) {
        const z = -2.3 + 4.8 * ((k * 0.618 + 0.1) % 1), x = -3 + (6 * (k + r())) / n, s = r.range(0.32, 0.78) * (L > 1 ? 1.6 : L ? 1.2 : 1) * lerp(0.8, 1.25, (z + 2.3) / 4.8), wet = lerp(1, 0.5, smooth(-0.2, 1.7, z)), a = r() * PI, kind = r()
        if (!L && kind < 0.07) { g.use(M.marble, 0xcfc6b7, wet).at(x, -0.05, z, a, () => g.cyl(0, 0, 0, 0.34, r.range(0.8, 1.7), { seg: 14 }), { pitch: PI / 2 + r.range(-0.2, 0.2) }); continue }
        if (!L && kind < 0.2) { g.use(M.ashlar, 0xd9d0bf, wet).at(x, -0.3 * s, z, a, () => g.box(0, 0, 0, s * 1.9, s, s * 1.2, { bevel: 0.06 }), { pitch: r.range(-0.3, 0.3), roll: r.range(-0.3, 0.3) }); continue }
        g.use(M.cliff, r.pick([0xe8dfd0, 0xd6cdbd, 0xf2eadc, 0xc6bdae]), wet).at(x, 0.1 * s, z, a, () => boulder(g, L, i * 9 + k, [s * 1.15, s * 0.8, s]))
      }
    }
    m.proto('riprap' + i, [{ far: 40, build: make(0) }, { far: 170, build: make(1) }, { far: 650, build: make(2) }], { shadow: 1 })
  }
}

