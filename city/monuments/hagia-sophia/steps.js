// The way up to the atrium from the west: a straight flight across the slope in front of the three gates, with a landing half-way and a low wall
// at each end. The ground west of the atrium lies four to seven metres lower. Conjecture: nothing of the approach is preserved or described.
// Local frame: +z leads away from the church. Each row is laid only as far as it stands above the ground, so the flight grows shorter
// on the side where the ground is higher.
import { M } from '../../kit/materials.js'
import { abs, lerp, max, min, round } from './math.js'
import { ground } from '../forums/geo.js'

const F = { x: 40.4, head: 101.6, z0: 107, y0: -0.08, rise: 0.18, run: 0.36, n: 40, half: 20, rest: 1.8, wall: 0.8, block: 2.9 }
const GATES = [-13, 0, 13]
/** Front edge and height of step i (0 = edge of the upper landing). */
const step = (i) => ({ z: F.z0 + i * F.run + (i >= F.half ? F.rest : 0), y: F.y0 - i * F.rise })

export function steps(m, site) {
  const c = Math.cos(site.yaw), s = Math.sin(site.yaw), soil = (x, z) => ground(site.x + x * c + z * s, site.z - x * s + z * c) - site.y
  const L = F.block, D = F.run + 0.06, rand = (() => { let a = 77; return () => (a = (a * 16807) % 2147483647) / 2147483647 })()
  // A block: hollowed by feet (sag), or with a corner knocked off. Origin: middle of the upper front edge.
  const block = (name, sag, chip) => m.proto(name, [
    { far: 34, build: (g) => { g.use(M.proconnesian, 0xf3ece0, 0.96); const cut = () => g.box(0, -0.42, -D / 2, L - 0.012, 0.42, D, { bevel: 0.016, skip: 'bottom back' }); const hollow = () => { g.surf(12, 3, (u, v) => { const x = lerp(-0.5, 0.5, u) * (L - 0.012), q = sag * Math.exp(-((x / 0.8) ** 2)); return [x, -q * (0.55 + 0.45 * v), lerp(-D, -0.014, v)] }, { flip: true }).surf(12, 1, (u, v) => { const x = lerp(-0.5, 0.5, u) * (L - 0.012), q = sag * Math.exp(-((x / 0.8) ** 2)); return [x, lerp(-0.42, -q - 0.012, v), 0] }).surf(12, 1, (u, v) => { const x = lerp(-0.5, 0.5, u) * (L - 0.012), q = sag * Math.exp(-((x / 0.8) ** 2)); return [x, -q - 0.012 * (1 - v), -0.014 * v] }) }
      sag ? hollow() : cut()
      if (chip) g.use(M.limestone, 0xe6ded2, 0.92).box(chip * (L / 2 - 0.16), -0.05, -0.05, 0.24, 0.053, 0.108, { bevel: 0.02, skip: 'bottom back' }) } },
    { far: 150, build: (g) => g.use(M.proconnesian, 0xf3ece0, 0.96).box(0, -0.42, -D / 2, L, 0.42, D, { skip: 'bottom back left right' }) },
    { far: 900, build: (g) => g.use(M.proconnesian, 0xe6dfd3, 0.92).box(0, -0.42, -D / 2, L, 0.42, D, { skip: 'bottom back left right' }) },
  ], { shadow: 1 })
  block('hs-step', 0, 0); block('hs-step-chip', 0, 1); block('hs-step-worn', 0.022, 0)
  const end = (x) => { for (let i = 0; i <= F.n; i++) { const q = step(i); if (soil(x, q.z) > q.y - 0.03) return i } return F.n }
  const W = F.x - F.wall, count = round((2 * W) / L), len = (2 * W) / count
  for (let i = 0; i < F.n; i++) {
    const q = step(i), off = i % 2 ? 0 : 0.5
    for (let k = -1; k <= count; k++) {
      // joints break from row to row; the outer blocks are cut to length
      const a = max(-W, -W + (k + off) * len), b = min(W, -W + (k + 1 + off) * len)
      if (b - a < 0.3 || i > end((a + b) / 2)) continue
      const x = (a + b) / 2, gate = GATES.some((gx) => abs(x - gx) < 1.6), t = 0.86 + rand() * 0.16, warm = rand() * 0.05
      const rgb = (round(255 * min(1, t)) << 16) | (round(255 * min(1, t - warm * 0.4)) << 8) | round(255 * min(1, t - warm))
      m.instance(gate && rand() < 0.8 ? 'hs-step-worn' : rand() < 0.14 ? 'hs-step-chip' : 'hs-step', x, q.y + (rand() - 0.5) * 0.008, q.z, (rand() - 0.5) * 0.003, { scale: [(b - a) / L, 1, 1], tint: rgb })
    }
  }
  const foot = (x) => step(end(x)), mid = step(F.half - 1), low = step(F.half)
  m.part('o-steps', {}, (g) => {
    // upper landing up to the wall of the atrium, and the one half-way
    g.use(M.paving, 0xece4d6, 0.95).quad([-W, F.y0 - 0.004, F.z0 - F.run], [W, F.y0 - 0.004, F.z0 - F.run], [W, F.y0 - 0.004, F.head], [-W, F.y0 - 0.004, F.head])
    g.quad([-W, F.y0 - 0.12, F.head], [-W, F.y0 - 0.004, F.head], [W, F.y0 - 0.004, F.head], [W, F.y0 - 0.12, F.head])
    if (end(-W) > F.half) { const x1 = (() => { let x = W; while (x > -W && end(x) < F.half) x -= 0.5; return x })(); g.quad([-W, low.y - 0.004, low.z - F.run], [x1, low.y - 0.004, low.z - F.run], [x1, low.y - 0.004, mid.z - 0.02], [-W, low.y - 0.004, mid.z - 0.02]) }
    // end walls: they follow the flight and stand on the slope
    for (const e of [-1, 1]) {
      const xi = e * W, xo = e * F.x, xf = foot(xi), top = [[F.head, F.y0 + 0.62], [F.z0 - 0.2, F.y0 + 0.62]], h = 0.62
      const nose = (z) => { const u = F.half * F.run; const t = z - F.z0; return F.y0 - (t <= u - F.run ? max(0, t) : t <= u + F.rest ? u - F.run + max(0, 0) : t - F.rest) * (F.rise / F.run) }
      for (const z of [F.z0 + (F.half - 1) * F.run - 0.2, F.z0 + F.half * F.run + F.rest - 0.2, xf.z + 0.3]) if (z > top.at(-1)[0] + 0.1 && z <= xf.z + 0.31) top.push([z, nose(z) + h])
      if (top.at(-1)[0] < xf.z) top.push([xf.z + 0.3, nose(xf.z + 0.3) + h])
      const base = (z) => min(soil(xo + e * 0.3, z), soil(xi, z)) - 0.7, zs = Array.from({ length: 24 }, (_, i) => lerp(top[0][0], top.at(-1)[0], i / 23))
      const o = [...top, ...zs.reverse().map((z) => [z, base(z)])]
      g.use(M.ashlar, 0xf1e8d8, 0.95)
      g.shape(o, [], (z, y) => [xo, y, z], e > 0).shape(o, [], (z, y) => [xi, y, z], e < 0)
      const cap = (a, b) => { const d = [xi - e * 0.06, xo + e * 0.06].sort((p, q) => p - q); g.use(M.proconnesian, 0xf0e8da, 0.96).quad([d[0], a[1] + 0.12, a[0]], [d[0], b[1] + 0.12, b[0]], [d[1], b[1] + 0.12, b[0]], [d[1], a[1] + 0.12, a[0]]); for (const [x, f] of [[d[0], 0], [d[1], 1]]) { const r = [[x, a[1] - 0.01, a[0]], [x, b[1] - 0.01, b[0]], [x, b[1] + 0.12, b[0]], [x, a[1] + 0.12, a[0]]]; g.quad(...(f ? r.reverse() : r)) } }
      for (let i = 0; i + 1 < top.length; i++) cap(top[i], top[i + 1])
      // pedestals at the foot, at the head and beside the landing
      const cx = (xi + xo) / 2, post = (z, y) => { const b = min(base(z - 0.5), base(z + 0.5)); g.use(M.ashlar, 0xf4ecde, 0.97).box(cx, b, z, 1.12, y - b, 1.12, { bevel: 0.02, skip: 'bottom' }).use(M.proconnesian, 0xf2eadc).box(cx, y, z, 1.3, 0.16, 1.3, { bevel: 0.03 }) }
      post(F.head + 0.56, F.y0 + 0.95); post(F.z0 - 0.1, F.y0 + 0.95); post(xf.z + 0.7, nose(xf.z + 0.3) + 0.95)
      g.collider(() => { for (let i = 0; i + 1 < top.length; i++) { const [a, b] = [top[i], top[i + 1]]; for (const x of [xi, xo]) g.quad([x, -9, a[0]], [x, -9, b[0]], [x, b[1] + 0.5, b[0]], [x, a[1] + 0.5, a[0]]) } })
    }
    // where people walk
    g.collider(() => {
      const last = step(F.n), up = (z0, y0, z1, y1) => g.quad([-W, y1, z1], [W, y1, z1], [W, y0, z0], [-W, y0, z0])
      up(F.head, F.y0, F.z0 - F.run, F.y0); up(F.z0 - F.run, F.y0, mid.z, mid.y); up(mid.z, mid.y, low.z - F.run, low.y); up(low.z - F.run, low.y, last.z, last.y)
    })
  })
  // Places with their own steps: the layout lays none there (tools/layout/yards.mjs, flights).
  m.extra('flights', [[[-F.x - 1.6, F.head - 2], [F.x + 1.6, F.head - 2], [F.x + 1.6, step(F.n).z + 1.5], [-F.x - 1.6, step(F.n).z + 1.5]]])
}
