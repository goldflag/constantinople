// What lies on a used street: straw, dung, wilted leaves, sherds, and the grates of the drains in the gutters.
import { M } from '../../kit/materials.js'
import { PI, atan2, cos, hypot, random, sin, sqrt } from '../../kit/geom.js'

const NAMES = ['litter-straw', 'litter-dung', 'litter-leaves', 'litter-sherds', 'litter-straw', 'litter-dung-old']
export function litterProtos(m) {
  const add = (name, build, far = 34) => m.proto(name, [{ far, build }], { shadow: false })
  const straws = (g, r, n, R) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 2 * PI, d = R * sqrt(r()), x = d * sin(a) * 1.3, z = d * cos(a), t = r() * PI, l = 0.05 + r() * 0.13, w = 0.0028 + r() * 0.002, y = 0.004 + r() * 0.014, e = (r() - 0.5) * 0.012, X = sin(t), Z = cos(t)
      g.use(M.cloth, r.pick([0xd2b878, 0xbea062, 0xa88c54, 0xdcc48c]), 0.95).quad([x - X * l - Z * w, y - e, z - Z * l + X * w], [x + X * l - Z * w, y + e, z + Z * l + X * w], [x + X * l + Z * w, y + e, z + Z * l - X * w], [x - X * l + Z * w, y - e, z - Z * l - X * w])
    }
  }
  add('litter-straw', (g) => straws(g, random(4), 90, 0.42))
  add('litter-dung', (g) => {
    const r = random(9)
    for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.036 * sqrt(i) * (0.8 + r() * 0.5); g.use(M.soil, r.pick([0x8a7048, 0x76603c, 0x9a8052]), 0.85).at(d * sin(a), i < 7 ? 0.018 : 0.045, d * cos(a) * (i < 7 ? 1.4 : 0.8), r() * 6, () => g.ball(0, 0, 0, 0.03 + r() * 0.012, { seg: 8, sy: 0.8 })) }
    straws(g, r, 14, 0.2)
  }, 26)
  add('litter-dung-old', (g) => { // trodden flat by hooves
    const r = random(21), f = (u, v) => { const a = u * 2 * PI, d = v * (0.24 + 0.06 * sin(a * 3 + 1) + 0.03 * sin(a * 7)); return [d * sin(a) * 1.5, 0.002 + 0.013 * (1 - v * v) * (0.7 + 0.3 * sin(a * 5 + v * 9)), d * cos(a)] }
    g.use(M.soil, 0x857048, 0.8).surf(26, 5, (u, v) => f(u, 1 - v)); straws(g, r, 34, 0.3)
  })
  add('litter-leaves', (g) => {
    const r = random(12)
    for (let i = 0; i < 16; i++) {
      const a = r() * 2 * PI, d = 0.45 * sqrt(r()), l = 0.05 + r() * 0.07, c = r() * 0.03
      g.use(M.plaster, r.pick([0x7f8a45, 0x5f7136, 0xa39a55, 0x8e8a4c, 0xb7a86a]), 0.9).at(d * sin(a), 0.004, d * cos(a), r() * 6, () => { for (const flip of [false, true]) g.surf(5, 4, (u, v) => { const w = sin(PI * (0.06 + 0.9 * v)) * l * 0.62, q = (u - 0.5) * 2; return [q * w, 0.004 + c * q * q + 0.012 * sin(v * 7 + i) ** 2 + 0.006 * sin(u * 11 + i), (v - 0.5) * l * 2] }, { flip }) })
    }
    for (let i = 0; i < 3; i++) g.use(M.plaster, 0xd9b48c, 0.9).ball(0.3 * sin(i * 2.4), 0.02, 0.3 * cos(i * 2.4), 0.024, { seg: 8, sy: 0.8 })
  }, 30)
  add('litter-sherds', (g) => {
    const r = random(15)
    for (let i = 0; i < 17; i++) {
      const a = r() * 2 * PI, d = 0.36 * sqrt(r()), s = 0.02 + r() * 0.05, R = 0.12 + r() * 0.08, t = 0.006
      g.use(M.terracotta, r.pick([0xe8c4a0, 0xd8a884, 0xc89878, 0xe2b898]), 0.9).at(d * sin(a), 0.002, d * cos(a), r() * 6, () => {
        const e = (k) => { const q = (k * 2 * PI) / 5 + 0.3 * sin(i + k * 2), l = s * (0.7 + 0.3 * sin(i * 3 + k * 5)); return [l * sin(q), l * cos(q)] }, up = i % 3 ? 1 : -1
        const h = (x, z, y) => [x, y + (up > 0 ? R - R + sqrt(R * R - x * x) - sqrt(R * R - s * s) : R - sqrt(R * R - x * x)), z], p = [0, 1, 2, 3, 4].map(e)
        const top = p.map(([x, z]) => h(x, z, t)), low = p.map(([x, z]) => h(x, z, 0))
        g.poly(top); for (let k = 0; k < 5; k++) g.quad(low[k], low[(k + 1) % 5], top[(k + 1) % 5], top[k])
      })
    }
  })
  // Limestone grate over the drain, let into the gutter
  add('street-drain', (g) => {
    g.use(M.marble, 0xb8b2a6, 0.85)
    for (const s of [-1, 1]) g.box(s * 0.235, -0.12, 0, 0.09, 0.15, 0.78, { bevel: 0.01 })
    for (let k = 0; k <= 5; k++) g.box(0, -0.12, -0.345 + k * 0.138, 0.38, 0.145, 0.07, { bevel: 0.008, skip: 'left right bottom' })
    g.use(M.plaster, 0x14110d, 0.5, 0.2).quad([-0.19, 0.01, 0.38], [0.19, 0.01, 0.38], [0.19, 0.01, -0.38], [-0.19, 0.01, -0.38])
  }, 60)
}
/** Scatters things over a street. at(s, u) → [x, y, z] on its surface, u from −1 to 1; free(x, z): may something lie there? */
export function scatter(m, at, length, rand, half) {
  const put = (name, s, u) => {
    const e = 0.4, a = at(s - e, u), b = at(s + e, u), c = at(s, u - e / half), d = at(s, u + e / half), p = at(s, u)
    const l = hypot(b[0] - a[0], b[2] - a[2]), yaw = atan2(b[0] - a[0], b[2] - a[2]), q = rand() * 2 * PI, X = [cos(yaw), -sin(yaw)]
    const along = (b[1] - a[1]) / l, k = hypot(d[0] - c[0], d[2] - c[2]), across = ((d[1] - c[1]) / k) * Math.sign((d[0] - c[0]) * X[0] + (d[2] - c[2]) * X[1])
    // slope seen along the piece's own axes
    const z = along * cos(q) + across * sin(q), x = across * cos(q) - along * sin(q)
    m.instance(name, p[0], p[1], p[2], yaw + q, { pitch: -atan2(z, 1), roll: atan2(x, 1), scale: 0.8 + rand() * 0.5 })
  }
  for (let s = 3 + rand() * 6; s < length - 3; s += 3.5 + rand() * 7) { const u = rand.chance(0.7) ? rand.pick([-1, 1]) * (0.55 + rand() * 0.28) : (rand() - 0.5) * 1.3; put(rand.pick(NAMES), s, u) }
}
