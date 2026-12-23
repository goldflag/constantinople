// Hewn beam from a to b ([x, y, z], y = underside), width w, height h, grain running along it. skip: 'top', 'ends'.
// Same as beam() in arch.js, but with its faces turned outwards.
import { PI, cos, hypot, min, sin } from '../../kit/geom.js'

export function beam(g, a, b, w, h, { skip = '', bevel = 0 } = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), e = min(bevel, w / 3, h / 3), k = g.rand() * 9
  const X = d.map((q) => q / l), n = hypot(X[0], X[2]) || 1, Z = [X[2] / n, 0, -X[0] / n]
  const P = (t, y, z) => [0, 1, 2].map((i) => a[i] + X[i] * t + (i === 1 ? y : 0) + Z[i] * z)
  const W = w / 2, s = e ? [[-W + e, 0], [W - e, 0], [W, e], [W, h - e], [W - e, h], [-W + e, h], [-W, h - e], [-W, e]] : [[-W, 0], [W, 0], [W, h], [-W, h]]
  let v = 0
  for (let i = 0; i < s.length; i++) {
    const p = s[i], q = s[(i + 1) % s.length], c = hypot(q[0] - p[0], q[1] - p[1]), top = p[1] > h - 1e-6 && q[1] > h - 1e-6
    if (!(top && skip.includes('top'))) g.quad(P(0, p[1], p[0]), P(0, q[1], q[0]), P(l, q[1], q[0]), P(l, p[1], p[0]), [[v, k], [v + c, k], [v + c, k + l], [v, k + l]])
    v += c
  }
  if (!skip.includes('ends')) g.poly(s.map(([z, y]) => P(l, y, z))).poly([...s].reverse().map(([z, y]) => P(0, y, z)))
  return g
}
/** Round log standing on (x, y, z), h long, with sawn ends: like g.cyl(), but the grain runs straight across the ends. */
export function log(g, x, y, z, r, h, { seg = 12, top = r } = {}) {
  const end = (q, v) => Array.from({ length: seg }, (_, i) => { const a = (i * 2 * PI) / seg; return [x + q * sin(a), v, z + q * cos(a)] })
  g.lathe([[r, 0], [top, h]], { x, y, z, seg })
  return g.poly(end(top, y + h)).poly(end(r, y).reverse())
}
