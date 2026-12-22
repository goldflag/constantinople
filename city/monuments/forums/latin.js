// Roman capitals as strokes, cut into stone (dark incised lines). Only the letters the inscriptions here need.
import { M } from '../../kit/materials.js'
import { PI, cos, hypot, sin } from '../../kit/geom.js'

const arc = (cx, cy, rx, ry, a, b, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * PI) / 180; return [cx + rx * cos(t), cy + ry * sin(t)] })
const bow = (y0, y1, r) => [[0, y1], ...arc(0.12, (y0 + y1) / 2, r, (y1 - y0) / 2, 90, -90, 7), [0, y0]]
const O = arc(0.36, 0.5, 0.36, 0.5, 90, 450, 16), stem = [[0, 0], [0, 1]]
const G = {
  A: [0.7, [[0, 0], [0.35, 1], [0.7, 0]], [[0.14, 0.36], [0.56, 0.36]]], B: [0.5, stem, bow(0.52, 1, 0.28), bow(0, 0.52, 0.38)], C: [0.66, arc(0.38, 0.5, 0.38, 0.5, 45, 315, 12)],
  D: [0.66, stem, bow(0, 1, 0.54)], E: [0.46, [[0.46, 1], [0, 1], [0, 0], [0.46, 0]], [[0, 0.52], [0.4, 0.52]]], F: [0.46, [[0.46, 1], [0, 1], [0, 0]], [[0, 0.52], [0.4, 0.52]]],
  G: [0.7, [...arc(0.38, 0.5, 0.38, 0.5, 45, 315, 12), [0.66, 0.45], [0.48, 0.45]]], H: [0.62, stem, [[0.62, 0], [0.62, 1]], [[0, 0.5], [0.62, 0.5]]], I: [0.02, stem], L: [0.46, [[0, 1], [0, 0], [0.46, 0]]],
  M: [0.8, [[0, 0], [0.1, 1], [0.4, 0.2], [0.7, 1], [0.8, 0]]], N: [0.64, [[0, 0], [0, 1], [0.64, 0], [0.64, 1]]], O: [0.72, O], P: [0.46, stem, bow(0.44, 1, 0.34)], Q: [0.76, O, [[0.4, 0.2], [0.78, -0.16]]],
  R: [0.54, stem, bow(0.48, 1, 0.32), [[0.14, 0.48], [0.54, 0]]], S: [0.46, [...arc(0.23, 0.75, 0.22, 0.25, 30, 270, 8), ...arc(0.23, 0.25, 0.23, 0.25, 90, -150, 8)]], T: [0.6, [[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]], V: [0.68, [[0, 1], [0.34, 0], [0.68, 1]]],
}
/** Centred lines of text on the plane z of the current frame; y = top of the first line, h = letter height. */
export function cut(g, lines, h, y, z, { width = 1e9, mat = M.marble, tint = 0x6a6052, gap = 0.24, lead = 1.55 } = {}) {
  g.use(mat, tint, 1, 0.45)
  lines.forEach((text, k) => {
    const w = [...text].reduce((s, c) => s + (c === ' ' ? 0.34 : G[c][0] + gap), -gap), q = Math.min(h, width / w), base = y - h - k * h * lead
    let x = (-w * q) / 2
    for (const c of text) {
      if (c === ' ') { x += 0.34 * q; continue }
      for (const s of G[c].slice(1)) for (let i = 1; i < s.length; i++) {
        const [a, b] = [s[i - 1], s[i]].map(([u, v]) => [x + u * q, base + v * h]), l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * h * 0.055, ny = ((b[0] - a[0]) / l) * h * 0.055
        g.quad([a[0] - nx, a[1] - ny, z], [b[0] - nx, b[1] - ny, z], [b[0] + nx, b[1] + ny, z], [a[0] + nx, a[1] + ny, z])
      }
      x += (G[c][0] + gap) * q
    }
  })
  return g
}
