// Columns of the Great Church: attic bases, monolithic shafts between bronze rings, and the basket-and-volute capitals
// whose acanthus is drilled so deeply that it stands clear of the bowl.
import { M } from '../../kit/materials.js'
import { acanthus } from '../../kit/parts.js'
import { PI, TAU, abs, atan2, cos, lerp, max, min, pow, sin, smooth, sqrt } from './math.js'

const WHITE = [M.marble, 0xf3eee3]
function leaf(g, w, h, curl, level) {
  if (level) return acanthus(g, w, h, curl, 1)
  // Spiky fine-toothed acanthus: a folded blade with cut lobes and a rolled tip.
  const pt = (u, v) => {
    const a = (u - 0.5) * 2, t = 0.74 + 0.26 * abs(sin(v * PI * 3.6 + 0.4)) * (0.6 + 0.4 * abs(a))
    const wide = w * 0.5 * pow(sin(PI * min(0.97, v * 0.8 + 0.17)), 0.55) * t
    const y = h * (v - 0.26 * pow(v, 7)), z = h * curl * pow(v, 2.4)
    const vein = 0.045 * h * (1 - abs(a)) ** 2 + 0.02 * h * cos(a * PI * 6 - v * 7) * (0.4 + 0.6 * v)
    return [a * wide, y - a * a * h * 0.09 * v, z + vein - a * a * h * 0.1]
  }
  g.surf(12, 11, pt)
}
function volute(g, r, w, level) {
  const p = [], n = level ? 14 : 34
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = t * 2.1 * TAU + 0.6, q = r * (0.12 + 0.88 * pow(1 - t, 0.85))
    p.push([q * cos(a), q * sin(a), 0])
  }
  for (const s of [-1, 1]) g.at(0, 0, s * w * 0.42, () => g.tube(p, r * 0.14, { seg: level ? 4 : 6, end: r * 0.07 }))
  g.at(0, 0, 0, () => g.lathe([[r * 0.8, -w * 0.4], [r * 0.52, 0], [r * 0.8, w * 0.4]], { seg: level ? 8 : 16 }), { pitch: PI / 2 })
}
/** Bowl capital standing on y = 0: lower radius r, height h, side of the abacus w (d in the other direction). */
export function capital(g, r, h, w, level = 0, { d = w, boss = true, mat = WHITE } = {}) {
  g.use(...mat)
  if (level >= 2) return g.box(0, 0, 0, w * 0.86, h, d * 0.86)
  const ab = h * 0.15, H = h - ab, X = w / 2, Z = d / 2
  const body = (a, v, k = 1) => {
    const s = max(abs(cos(a)), abs(sin(a))), sq = 1 / s
    const c = lerp(r, 0.93, smooth(0.15, 1, v)), bulge = 1 + 0.16 * sin(PI * min(1, v * 1.15)) * (1 - v * 0.6)
    const e = smooth(0.35, 1.05, v)
    const rx = lerp(r * bulge * 1.04, X * 0.93 * lerp(1, sq, 0.82), e), rz = lerp(r * bulge * 1.04, Z * 0.93 * lerp(1, sq, 0.82), e)
    return [rx * k * sin(a) * (c > 0 ? 1 : 1), v * H, rz * k * cos(a)]
  }
  const seg = level ? 16 : 48
  g.use(mat[0], level ? mat[1] : 0xb9b1a3) // the drilled background lies in shade
  g.surf(seg, level ? 4 : 8, (u, v) => body(u * TAU, v, 0.95))
  g.use(...mat)
  g.lathe([[r * 0.98, 0], [r * 1.09, h * 0.02], [r * 1.09, h * 0.06], [r * 0.98, h * 0.08]], { seg })
  const row = (n, v0, v1, off, lw, curl) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * TAU, p = body(a, v0, 1.0), q = body(a, v1, 1.03)
      const lean = atan2(sqrt(q[0] ** 2 + q[2] ** 2) - sqrt(p[0] ** 2 + p[2] ** 2), q[1] - p[1]), L = sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2)
      g.at(p[0], p[1], p[2], atan2(p[0], p[2]), () => leaf(g, lw, L, curl, level), { pitch: lean })
    }
  }
  if (!level) {
    row(8, 0.06, 0.62, 0, r * 0.92, 0.2)
    row(8, 0.1, 0.84, 0.5, r * 0.98, 0.16)
    row(4, 0.42, 0.98, 0, r * 0.9, 0.12)
    row(8, 0.5, 0.95, 0.5, r * 0.66, 0.16)
  } else row(8, 0.06, 0.86, 0.5, r * 1.1, 0.16)
  // Diagonal volutes under the abacus and an egg moulding between them.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const v = r * 0.36
      g.at(sx * (X - v * 0.62), H - v * 0.86, sz * (Z - v * 0.62), atan2(sx, sz) - PI / 2, () => volute(g, v, v * 0.95, level))
    }
  if (!level)
    for (let k = 0; k < 4; k++)
      g.at(0, H - h * 0.055, 0, (k * PI) / 2, () => {
        const a = k % 2 ? Z : X, b = k % 2 ? X : Z
        for (let i = -2; i <= 2; i++) g.ball((i * a * 0.9) / 4.2, 0, b * 0.92, h * 0.05, { seg: 8, sy: 1.25 })
      })
  if (level) g.box(0, H, 0, w, ab, d)
  else {
    g.box(0, H, 0, w * 0.96, ab * 0.42, d * 0.96, { bevel: ab * 0.12 })
    g.box(0, H + ab * 0.4, 0, w * 1.03, ab * 0.6, d * 1.03, { bevel: ab * 0.12 })
  }
  if (boss && !level)
    for (const s of [-1, 1])
      g.at(0, H + ab * 0.02, s * Z * 1.0, s > 0 ? 0 : PI, () => {
        // Monogram disc.
        const q = h * 0.125
        g.at(0, 0, 0, () => g.lathe([[0, 0.05], [q * 0.8, 0.045], [q * 0.86, 0.07], [q, 0.06], [q * 1.02, 0]].map(([a, b]) => [a, b]).reverse(), { seg: 20 }), { pitch: PI / 2 })
        for (const a of [0, PI / 2]) g.at(0, 0, 0.05, () => g.box(0, -q * 0.62, 0, q * 0.16, q * 1.24, 0.03), { roll: a })
      })
}
/** Impost capital of the gallery columns: small ionic volutes under a sloping carved block. */
export function impostCapital(g, r, h, w, d, level = 0) {
  g.use(...WHITE)
  if (level >= 2) return g.box(0, 0, 0, w * 0.9, h, d * 0.9)
  const i = h * 0.34, X = w / 2, Z = d / 2
  g.lathe([[r, 0], [r * 1.12, h * 0.03], [r * 1.12, h * 0.08], [r * 1.25, i * 0.7], [r * 1.25, i]], { seg: level ? 12 : 28 })
  for (const s of [-1, 1]) g.at(s * r * 1.12, i * 0.55, 0, 0, () => volute(g, i * 0.46, Z * 1.15, level))
  g.box(0, i, 0, r * 2.75, h * 0.07, r * 2.6, { bevel: level ? 0 : 0.01 })
  const y0 = i + h * 0.07, y1 = h * 0.86, a = r * 1.3
  for (let k = 0; k < 4; k++)
    g.at(0, 0, 0, (k * PI) / 2, () => {
      const b = k % 2 ? Z : X, c = k % 2 ? X : Z
      g.use(M.carved, 0xf1ebdf).surf(level ? 1 : 6, level ? 1 : 5, (u, v) => {
        const e = lerp(0, 1, pow(v, 0.75))
        return [lerp(-1, 1, u) * lerp(a, b, e), lerp(y0, y1, v), lerp(a, c, e)]
      })
      if (!level) {
        g.use(...WHITE)
        const p = 0.055
        g.at(0, lerp(y0, y1, 0.52), lerp(a, c, 0.62) + 0.01, 0, () => {
          g.box(0, -h * 0.17, 0, p, h * 0.34, 0.05)
          g.box(0, -h * 0.02, 0, h * 0.24, p, 0.05)
        }, { pitch: 0.55 })
      }
    })
  g.use(...WHITE).box(0, y1, 0, w, h - y1, d, { bevel: level ? 0 : 0.015 })
}
/** Registers a column proto. total height h, shaft radius r, base and capital heights as surveyed. */
export function column(m, name, { h, r, shaft, tint = 0xffffff, base = r * 2, cap = r * 2.1, w = r * 3.1, d = w, pedestal = 0, kind = 'bowl', rings = [], collars = true, square = false, interior = true, lite = false, reach = 1e9 }) {
  const build = (level) => (g) => {
    const seg = [lite ? 20 : 40, 14, 7][level], p = pedestal, b = base - p, s0 = base, s1 = h - cap
    g.use(...WHITE)
    if (p) {
      if (level) g.box(0, 0, 0, r * 2.9, p, r * 2.9)
      else {
        g.box(0, 0, 0, r * 3.1, p * 0.2, r * 3.1, { bevel: 0.02 })
        g.box(0, p * 0.2, 0, r * 2.8, p * 0.66, r * 2.8, { bevel: 0.015 })
        g.box(0, p * 0.86, 0, r * 3.05, p * 0.14, r * 3.05, { bevel: 0.02 })
      }
    }
    if (level === 2) g.box(0, p, 0, r * 2.6, b, r * 2.6)
    else {
      g.box(0, p, 0, r * 2.85, b * 0.26, r * 2.85, { bevel: level ? 0 : 0.015 })
      const prof = [[1.3, 0.26], [1.4, 0.31], [1.42, 0.38], [1.39, 0.46], [1.28, 0.5], [1.27, 0.53], [1.15, 0.58], [1.14, 0.64], [1.21, 0.7], [1.22, 0.73], [1.29, 0.77], [1.3, 0.82], [1.25, 0.88], [1.13, 0.9], [1.12, 1]]
      if (square) g.box(0, p + b * 0.26, 0, r * 2.5, b * 0.74, r * 2.5, { bevel: level ? 0 : 0.04 })
      else g.lathe((level ? prof.filter((_, i) => i % 4 < 2 || i === prof.length - 1) : prof).map(([a, y]) => [a * r, p + y * b]), { seg })
    }
    g.use(shaft, tint)
    if (square) g.box(0, s0, 0, r * 2, s1 - s0, r * 2, { bevel: level ? 0 : 0.03 })
    else {
      const q = [], n = [14, 3, 1][level]
      for (let i = 0; i <= n; i++) q.push([r * (1.0 - 0.13 * pow(i / n, 1.7)), lerp(s0, s1, i / n)])
      g.lathe(q, { seg, crease: 1 })
    }
    if (collars && level < 2 && !square) {
      g.use(M.bronze, 0xe3bd86)
      const band = (y, q, t) => g.lathe(level ? [[q, 0], [q + 0.03, 0], [q + 0.03, t], [q, t]] : [[q, 0], [q + 0.028, 0.006], [q + 0.04, t * 0.14], [q + 0.028, t * 0.26], [q + 0.02, t * 0.3], [q + 0.02, t * 0.68], [q + 0.03, t * 0.72], [q + 0.045, t * 0.86], [q + 0.03, t], [q, t]], { y, seg, crease: 0.8 })
      band(s0 - 0.02, r * 1.0, r * 0.42)
      band(s1 - r * 0.5, r * 0.88, r * 0.52)
      for (const y of rings) band(y, r * 0.965, 0.13)
    }
    g.at(0, s1, 0, () => (kind === 'bowl' ? capital(g, r * 0.88, cap, w, lite ? max(1, level) : level, { d }) : impostCapital(g, r * 0.88, cap, w, d, level)))
  }
  return m.proto(name, [{ far: 20, build: build(0) }, { far: 60, build: build(1) }, { far: reach, build: build(2) }], { shadow: 1, interior, solid: square ? 'box' : 'cylinder', solidScale: 0.82 })
}
