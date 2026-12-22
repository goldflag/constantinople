// Greek capitals as strokes on a unit-high grid, drawn as raised letters with a ridge, for inscriptions and icon labels.
import { PI, cos, hypot, sin } from '../../kit/geom.js'

const arc = (cx, cy, rx, ry, a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
  const t = ((a + ((b - a) * i) / n) * PI) / 180
  return [cx + rx * cos(t), cy + ry * sin(t)]
})
const bow = (x, y0, y1, r) => [[x, y1], ...arc(x + 0.12, (y0 + y1) / 2, r, (y1 - y0) / 2, 90, -90, 8), [x, y0]]
const O = arc(0.36, 0.5, 0.36, 0.5, 90, 450, 16), C = arc(0.36, 0.5, 0.36, 0.5, 48, 312, 12)
const G = {
  Α: [0.68, [[0, 0], [0.34, 1], [0.68, 0]], [[0.14, 0.34], [0.54, 0.34]]],
  Β: [0.52, [[0, 0], [0, 1]], bow(0, 0.52, 1, 0.3), bow(0, 0, 0.52, 0.38)],
  Γ: [0.48, [[0, 0], [0, 1], [0.48, 1]]],
  Δ: [0.74, [[0, 0.02], [0.37, 1], [0.74, 0.02], [0, 0.02]]],
  Ε: [0.62, C, [[0.02, 0.5], [0.5, 0.5]]],
  Ζ: [0.56, [[0, 1], [0.56, 1], [0, 0], [0.56, 0]]],
  Η: [0.62, [[0, 0], [0, 1]], [[0.62, 0], [0.62, 1]], [[0, 0.5], [0.62, 0.5]]],
  Θ: [0.72, O, [[0.02, 0.5], [0.7, 0.5]]],
  Ι: [0.02, [[0, 0], [0, 1]]],
  Κ: [0.56, [[0, 0], [0, 1]], [[0.54, 1], [0.04, 0.46], [0.56, 0]]],
  Λ: [0.68, [[0, 0], [0.34, 1], [0.68, 0]]],
  Μ: [0.78, [[0, 0], [0.08, 1], [0.39, 0.3], [0.7, 1], [0.78, 0]]],
  Ν: [0.62, [[0, 0], [0, 1], [0.62, 0], [0.62, 1]]],
  Ξ: [0.54, [[0, 1], [0.54, 1]], [[0.08, 0.5], [0.46, 0.5]], [[0, 0], [0.54, 0]]],
  Ο: [0.72, O],
  Π: [0.64, [[0, 0], [0, 1], [0.64, 1], [0.64, 0]]],
  Ρ: [0.48, [[0, 0], [0, 1]], bow(0, 0.44, 1, 0.36)],
  Σ: [0.62, C],
  Τ: [0.62, [[0, 1], [0.62, 1]], [[0.31, 1], [0.31, 0]]],
  Υ: [0.64, [[0, 1], [0.32, 0.46], [0.64, 1]], [[0.32, 0.46], [0.32, 0]]],
  Φ: [0.78, arc(0.39, 0.52, 0.39, 0.3, 0, 360, 14), [[0.39, -0.08], [0.39, 1.08]]],
  Χ: [0.62, [[0, 0], [0.62, 1]], [[0, 1], [0.62, 0]]],
  Ψ: [0.72, [[0, 1], [0.04, 0.6], [0.36, 0.38], [0.68, 0.6], [0.72, 1]], [[0.36, 1.05], [0.36, 0]]],
  Ω: [0.82, [[0, 1], ...arc(0.2, 0.3, 0.2, 0.3, 180, 340, 6), [0.41, 0.72], ...arc(0.62, 0.3, 0.2, 0.3, 200, 360, 6), [0.82, 1]]],
  '+': [0.7, [[0, 0.5], [0.7, 0.5]], [[0.35, 0.05], [0.35, 0.95]]],
  '·': [0.06, [[0, 0.5], [0.06, 0.5]]],
}
/** Strokes of a text of height h starting at x = 0: { width, strokes: [[ [x,y]… ]…] }. */
export function layout(text, h, gap = 0.24) {
  let x = 0
  const strokes = []
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') { x += 0.34 * h; continue }
    const l = G[ch]
    if (!l) throw new Error('No letter ' + ch)
    for (const s of l.slice(1)) strokes.push(s.map(([a, b]) => [x + a * h, b * h]))
    x += (l[0] + gap) * h
  }
  return { width: x - gap * h, strokes }
}
/**
 * Raised letters. map(x, y, lift) → point; the material is the caller's. Text is fitted to `length` by spacing when given.
 */
export function inscribe(g, text, h, map, { depth = h * 0.05, weight = h * 0.12, length = 0, at = 0 } = {}) {
  let gap = 0.24
  if (length) for (let i = 0; i < 6; i++) gap = Math.max(0.12, gap + (length - layout(text, h, gap).width) / (h * text.length))
  const { width, strokes } = layout(text, h, gap)
  for (const s of strokes)
    for (let i = 0; i < s.length - 1; i++) {
      const [a, b] = [s[i], s[i + 1]], L = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L
      // Terminals flare like the cut letters of the sixth century.
      const wa = (weight / 2) * (i === 0 ? 1.45 : 1), wb = (weight / 2) * (i === s.length - 2 ? 1.45 : 1)
      const p = (q, w, d) => map(at + q[0] + nx * w, q[1] + ny * w, d)
      g.quad(p(a, 0, depth), p(b, 0, depth), p(b, wb, 0), p(a, wa, 0))
      g.quad(p(a, -wa, 0), p(b, -wb, 0), p(b, 0, depth), p(a, 0, depth))
    }
  return width
}
