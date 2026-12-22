// Facing of coursed marble blocks, with holes for arches and windows, and plain marble battlements.
import { M } from '../../kit/materials.js'
import { lerp, max, min, random, smooth, sqrt } from '../../kit/geom.js'

export const PALE = [0xf4efe6, 0xe9e3d8, 0xe0d8ca, 0xf8f4ec, 0xd9d1c4, 0xefe8dc, 0xe6dccb]
export const GREY = [0xd9d2c5, 0xcac2b4, 0xe2dbcd, 0xbfb7a8, 0xd0c6b4, 0xe8e0d2]
/** Coursed marble facing: every block its own tint and a fine joint. Holes: [{ x, y, w, h, arch }], y..y+h below the arch. */
export function blocks(g, w, y0, y1, { L = 0, holes = [], seed = 1, ch = [0.62, 1.04], bw = [1.2, 2.6], foot = 0, soil = 1, tints = PALE } = {}) {
  const rnd = random(seed * 991 + 3), stops = [y0, y1]
  for (const o of holes) stops.push(...[o.y, o.y + o.h].filter((y) => y > y0 + 0.02 && y < y1 - 0.02))
  stops.sort((a, b) => a - b)
  const ys = [y0]
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i], size = L > 1 ? 2.8 : (ch[0] + ch[1]) / 2, n = max(1, Math.round((b - a) / size)), cut = Array.from({ length: n - 1 }, (_, k) => lerp(a, b, (k + 1 + (L > 1 ? 0 : (rnd() - 0.5) * 0.4)) / n))
    ys.push(...cut, b)
  }
  for (let j = 1; j < ys.length; j++) {
    const a = ys[j - 1], b = ys[j]
    if (b - a < 0.03) continue
    // Free stretches of this course.
    let free = [[0, w]]
    for (const o of holes) {
      if (b <= o.y + 1e-3) continue
      const top = o.y + o.h, r = o.w / 2
      if (a >= top + (o.arch ? r : 0) - 1e-3) continue
      const k = a < top - 1e-3 ? r : sqrt(max(0, r * r - (a - top) ** 2))
      free = free.flatMap(([p, q]) => [[p, min(q, o.x - k)], [max(p, o.x + k), q]].filter(([p, q]) => q - p > 0.02))
    }
    const dirt = 1 - 0.2 * soil * (1 - smooth(0.2, 2.6, a - foot))
    for (const [p, q] of free) {
      if (!L) g.use(M.marble, 0x8d8577, 0.9).quad([p, a, -0.012], [q, a, -0.012], [q, b, -0.012], [p, b, -0.012])
      const n = L > 1 ? 1 : max(1, Math.round((q - p) / rnd.range(bw[0], bw[1]))), e = L ? 0 : 0.006
      let at = p
      for (let i = 0; i < n; i++) {
        const to = i === n - 1 ? q : lerp(p, q, (i + 1) / n) + (rnd() - 0.5) * 0.3 * ((q - p) / n), z = L ? 0 : rnd() * 0.006
        g.use(rnd() < 0.62 ? M.marble : M.proconnesian, rnd.pick(tints), dirt * (0.95 + rnd() * 0.08))
        if (to - at > 0.03) g.quad([at + e, a + e, z], [to - e, a + e, z], [to - e, b - e, z], [at + e, b - e, z])
        at = to
      }
    }
  }
}
export const merlon = (g, x, y, z, w, h, t, L, tint = 0xe9e2d6) => {
  g.use(M.marble, tint).box(x, y - 0.05, z, w, h - 0.08, t, { bevel: L ? 0 : 0.025, skip: 'bottom' })
  if (L < 2) g.use(M.marble, tint, 1.04).box(x, y + h - 0.13, z, w + 0.14, 0.15, t + 0.14, { bevel: L ? 0 : 0.03 })
}
