// Broken walls: a stretch that breaks along its courses, with the facing still in place low down, and mounds of what fell from it.
// The same masonry as in constantinian-wall.js, for other ruins to use.
import { M } from '../../kit/materials.js'
import { PI, cos, floor, lerp, max, min, random, sin, smooth } from '../../kit/geom.js'
import { boulder } from './shore.js'

const hash = (i, k = 0) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - floor(s) }
export const n1 = (x, k) => { const i = floor(x), t = x - i, u = t * t * (3 - 2 * t); return lerp(hash(i, k), hash(i + 1, k), u) }
const n2 = (x, y, k) => { const j = floor(y), t = y - j, u = t * t * (3 - 2 * t); return lerp(n1(x, k + j * 17), n1(x, k + j * 17 + 17), u) }

/**
 * One broken piece of wall along x, centred on z = 0. The wall breaks along its courses: columns of masonry with stepped tops, the
 * facing still in place low down, above it the rough core where the blocks were carted off.
 */
export function ruin(g, L, { len = 11, h = 6, low = 0.45, t = 2.7, seed = 1, facing = 0.5, foot = -2.4 }) {
  const X = len / 2, r = random(seed), c = [0.5, 1, 2.6][L], xs = [-X]
  while (xs.at(-1) < X - 0.01) { const w = L ? [0, 1.4, 2.9][L] : r.range(0.42, 0.95); xs.push(X - xs.at(-1) - w < w * 0.6 ? X : xs.at(-1) + w) }
  const n = xs.length - 1, tops = Array.from({ length: n }, (_, i) => {
    const x = (xs[i] + xs[i + 1]) / 2, k = 0.7 * n1(x * 0.24 + 9, seed) + 0.3 * n1(x * 0.8, seed + 3)
    return max(0.3, Math.round((h * lerp(low, 1, smooth(0.25, 0.72, k))) / 0.5) * 0.5 + (L ? 0 : 0.16 * (hash(i, seed) - 0.5)))
  })
  const faced = (i, y, f) => { const x = (xs[i] + xs[i + 1]) / 2; return y < h * (facing + 1.1 * (n1(x * 0.33 + f * 31, seed + 8) - 0.5) + 0.16 * (hash(i + floor(y / c) * 13, seed + f) - 0.5)) }
  const depth = (x, y, on) => (on ? 0.02 * n1(y * 3, 4) : 0.3 + (L > 1 ? 0 : 0.3 * (n2(x * 1.3, y * 1.3, seed) - 0.5) + 0.2 * (n2(x * 4.3, y * 4.3, seed + 2) - 0.5)))
  const core = () => g.use(M.rubble, 0xd8ccb6, 0.92)
  for (const f of [1, -1]) {
    const P = (x, y, on) => [x, y, f * (t / 2 - depth(x, y, on))], put = (q) => g.quad(...(f > 0 ? q : q.reverse()))
    for (let i = 0; i < n; i++) for (let y = foot; y < tops[i] - 0.02; y += c) {
      const a = xs[i], b = xs[i + 1], e = min(y + c, tops[i]), on = faced(i, y, f), shade = lerp(0.78, 1, smooth(-0.3, 1.4, y)) * lerp(0.86, 1.06, n2(a * 0.6, y * 0.7, seed + 40))
      on ? g.use(M.ashlar, 0xdccfba, shade) : g.use(M.rubble, 0xd8ccb6, shade)
      put([P(a, y, on), P(b, y, on), P(b, e, on), P(a, e, on)])
      if (L > 1) continue
      if (e < tops[i] - 0.02 && faced(i, y + c, f) !== on) put(on ? [P(a, e, true), P(b, e, true), P(b, e, false), P(a, e, false)] : [P(a, e, false), P(b, e, false), P(b, e, true), P(a, e, true)])
      if (i + 1 < n && tops[i + 1] > y + 0.02) { const next = faced(i + 1, y, f), m = min(e, tops[i + 1]); if (next !== on) put(on ? [P(b, y, true), P(b, y, false), P(b, m, false), P(b, m, true)] : [P(b, y, false), P(b, y, true), P(b, m, true), P(b, m, false)]) }
    }
  }
  const Z = (x, y, i, f) => f * (t / 2 - depth(x, y, faced(i, y - 0.05, f)))
  for (let i = 0; i < n; i++) {
    const a = xs[i], b = xs[i + 1], y = tops[i], grown = hash(i, seed + 21) < 0.7, k = L ? 0 : 0.1 + 0.14 * hash(i, seed + 5)
    grown ? g.use(M.drygrass, 0xddd4ac, 0.92) : core()
    g.quad([a, y, Z(a, y, i, 1)], [b, y, Z(b, y, i, 1)], [b, y + k, 0], [a, y + k, 0]).quad([a, y + k, 0], [b, y + k, 0], [b, y, Z(b, y, i, -1)], [a, y, Z(a, y, i, -1)])
    if (i + 1 === n) continue
    const up = tops[i + 1], lo = min(y, up), hi = max(y, up), j = up > y ? i + 1 : i, rows = L ? 1 : max(1, Math.round((hi - lo) / 0.5))
    core()
    for (let q = 0; q < rows; q++) { const u = lerp(lo, hi, q / rows), v = lerp(lo, hi, (q + 1) / rows), w = [[b, u, Z(b, u, j, 1)], [b, u, Z(b, u, j, -1)], [b, v, Z(b, v, j, -1)], [b, v, Z(b, v, j, 1)]]; g.quad(...(up > y ? w.reverse() : w)) }
  }
  core()
  for (const [e, i] of [[-1, 0], [1, n - 1]]) for (let y = foot; y < tops[i] - 0.02; y += c) {
    const x = e * X, u = min(y + c, tops[i]), o = (v) => x + e * (L ? 0 : 0.45 * n1(v * 1.6, seed + 70)), A = [x, y, Z(x, y, i, 1)], B = [x, y, Z(x, y, i, -1)], C = [x, u, Z(x, u, i, -1)], D = [x, u, Z(x, u, i, 1)], p = [o(y), y, 0], q = [o(u), u, 0]
    const s = [A, p, q, D], w = [p, B, C, q]
    g.quad(...(e > 0 ? s : s.reverse())).quad(...(e > 0 ? w : w.reverse()))
  }
}
/** Fallen core and facing blocks: a low mound 7 m long, 4 m deep. */
export function heap(g, L, seed) {
  const r = random(seed), n = [20, 9, 4][L]
  g.use(M.soil, 0xb7a988, 0.95).surf([20, 10, 6][L], [6, 3, 2][L], (u, v) => { const a = u * 2 * PI, k = v * (1 + 0.2 * sin(a * 3 + seed)); return [cos(a) * 3.6 * k, 0.75 * (1 - v * v) ** 1.3 - 0.35 * v ** 4 + (v < 1 ? 0.12 * n1(u * 20, seed) * v : 0), sin(a) * 2.1 * k] })
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()), s = r.range(0.2, 0.52) * (L ? 1.35 : 1), x = cos(a) * 3.1 * d, z = sin(a) * 1.8 * d, y = 0.7 * (1 - d * d)
    if (r() < 0.4) g.use(M.ashlar, r.pick([0xd9cdb8, 0xcabfa9]), 0.92).at(x, y - 0.12, z, r() * 6, () => g.box(0, 0, 0, s * 1.8, s, s * 1.1, { bevel: L ? 0 : 0.04 }), { pitch: r.range(-0.4, 0.4), roll: r.range(-0.4, 0.4) })
    else g.use(M.cliff, r.pick([0xe0d6c4, 0xcdc2ad]), 0.92).at(x, y, z, r() * 6, () => boulder(g, L, seed + i, [s * 1.1, s * 0.75, s]))
  }
}
