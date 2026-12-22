// Obelisk of Theban granite with incised signs. The signs are those of the obelisk in the Hippodrome (imperial/euripus.js): what stood on the
// obelisk of the Strategion is not recorded.
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, hypot, lerp, random, sin } from '../../kit/geom.js'

const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + rx * cos(a), cy + ry * sin(a)] })
const bar = (x0, y0, x1, y1, t) => { const l = hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * t / 2, ny = ((x1 - x0) / l) * t / 2; return [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]] }
const signs = {
  sun: [arc(0.5, 0.5, 0.36, 0.36, 0, TAU * 0.94, 14)],
  reed: [[[0.42, 0], [0.52, 0], [0.54, 0.35], [0.74, 0.6], [0.72, 0.9], [0.56, 1], [0.4, 0.75]]],
  water: [[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i / 8, i % 2 ? 0.64 : 0.46]).concat([8, 7, 6, 5, 4, 3, 2, 1, 0].map((i) => [i / 8, i % 2 ? 0.5 : 0.32]))],
  ankh: [[[0.45, 0], [0.55, 0], [0.55, 0.42], [0.8, 0.44], [0.8, 0.54], [0.56, 0.55], ...arc(0.5, 0.78, 0.19, 0.22, -0.9, PI + 0.9, 10), [0.44, 0.55], [0.2, 0.54], [0.2, 0.44], [0.45, 0.42]]],
  falcon: [[[0.12, 0.02], [0.3, 0.02], [0.32, 0.14], [0.4, 0.2], [0.55, 0.16], [0.95, 0.0], [0.98, 0.06], [0.74, 0.34], [0.6, 0.62], [0.52, 0.78], [0.47, 0.94], [0.34, 1.0], [0.2, 0.94], [0.1, 0.8], [0.2, 0.8], [0.22, 0.66], [0.16, 0.5], [0.18, 0.3], [0.24, 0.16], [0.22, 0.08], [0.12, 0.08]]],
  owl: [[[0.2, 0.02], [0.4, 0.02], [0.42, 0.12], [0.62, 0.14], [0.9, 0.02], [0.94, 0.1], [0.72, 0.42], [0.62, 0.68], [0.6, 0.92], [0.46, 1.0], [0.24, 0.98], [0.14, 0.84], [0.18, 0.66], [0.12, 0.44], [0.2, 0.2], [0.28, 0.12]]],
  bee: [[[0.05, 0.36], [0.3, 0.42], [0.46, 0.52], [0.36, 0.82], [0.62, 0.9], [0.58, 0.56], [0.76, 0.58], [0.9, 0.7], [0.98, 0.56], [0.84, 0.42], [0.72, 0.36], [0.74, 0.12], [0.66, 0.12], [0.62, 0.32], [0.46, 0.3], [0.44, 0.1], [0.36, 0.1], [0.36, 0.28], [0.12, 0.24]]],
  basket: [[[0.05, 0.62], ...arc(0.5, 0.62, 0.45, 0.4, PI, TAU, 10)]],
  mouth: [[...arc(0.5, 0.36, 0.5, 0.26, 0.55, PI - 0.55, 8), ...arc(0.5, 0.64, 0.5, 0.26, PI + 0.55, TAU - 0.55, 8)]],
  viper: [[[0.0, 0.42], [0.2, 0.42], [0.4, 0.34], [0.6, 0.42], [0.76, 0.42], [0.82, 0.62], [0.78, 0.76], [0.86, 0.7], [0.92, 0.8], [0.98, 0.62], [0.9, 0.4], [0.8, 0.28], [0.6, 0.3], [0.4, 0.22], [0.2, 0.3], [0.0, 0.32]]],
  house: [[[0.1, 0.25], [0.2, 0.25], [0.2, 0.65], [0.8, 0.65], [0.8, 0.25], [0.65, 0.25], [0.65, 0.17], [0.9, 0.17], [0.9, 0.75], [0.1, 0.75]]],
  was: [[[0.4, 0], [0.5, 0.06], [0.6, 0], [0.62, 0.08], [0.54, 0.16], [0.54, 0.84], [0.76, 0.76], [0.8, 0.84], [0.56, 1], [0.34, 0.98], [0.3, 0.9], [0.46, 0.86], [0.46, 0.16], [0.36, 0.08]]],
  arm: [[[0.0, 0.42], [0.6, 0.42], [0.8, 0.36], [0.98, 0.5], [0.94, 0.62], [0.78, 0.5], [0.6, 0.54], [0.12, 0.54], [0.12, 0.72], [0.0, 0.72]]],
  loaf: [[[0.2, 0.36], [0.8, 0.36], ...arc(0.5, 0.36, 0.3, 0.32, 0.1, PI - 0.1, 8)]],
  eye: [[[0.02, 0.52], [0.25, 0.68], [0.5, 0.74], [0.78, 0.66], [0.98, 0.5], [0.76, 0.38], [0.62, 0.36], [0.68, 0.16], [0.6, 0.14], [0.52, 0.34], [0.26, 0.38]]],
  scarab: [[[0.42, 0.08], [0.58, 0.08], [0.74, 0.2], [0.94, 0.12], [0.8, 0.32], [0.8, 0.5], [0.96, 0.62], [0.76, 0.62], [0.72, 0.74], [0.82, 0.94], [0.62, 0.82], [0.5, 0.9], [0.38, 0.82], [0.18, 0.94], [0.28, 0.74], [0.24, 0.62], [0.04, 0.62], [0.2, 0.5], [0.2, 0.32], [0.06, 0.12], [0.26, 0.2]]],
  tri: [bar(0.15, 0.2, 0.15, 0.8, 0.12), bar(0.5, 0.2, 0.5, 0.8, 0.12), bar(0.85, 0.2, 0.85, 0.8, 0.12)],
  bull: [[[0.02, 0.0], [0.12, 0.0], [0.16, 0.3], [0.6, 0.32], [0.62, 0.0], [0.72, 0.0], [0.76, 0.4], [0.94, 0.5], [0.98, 0.66], [0.86, 0.72], [0.96, 0.94], [0.84, 0.86], [0.76, 0.78], [0.6, 0.72], [0.14, 0.66], [0.06, 0.5], [0.0, 0.2]]],
}
const register = [['falcon'], ['bull', 'ankh'], ['sun', 'water'], ['reed', 'owl'], ['basket'], ['eye', 'loaf'], ['was', 'ankh', 'was'], ['scarab'], ['mouth', 'arm'], ['bee', 'reed'], ['house', 'tri'], ['viper'], ['falcon', 'sun'], ['water'], ['loaf', 'mouth'], ['owl', 'arm']]

/** Obelisk shaft from y = 0: base width a, top width b, height h, pyramidion p, with one column of signs cut into each side. */
export function obelisk(g, a, b, h, p, level) {
  const granite = [M.limestone, 0xb7998b], w = (y) => lerp(a, b, y / h) / 2
  for (let s = 0; s < 4; s++) g.at(0, 0, 0, (s * PI) / 2, () => {
    const r = random(90 + s), P3 = (x, y, d = 0) => [x * (w(y) / w(0)), y, w(y) - d]
    const outline = [[-a / 2, 0], [a / 2, 0], [a / 2, h], [-a / 2, h]]
    if (level > 1) return g.use(...granite).quad(...outline.map(([x, y]) => P3(x, y)))
    const holes = [], put = (name, x, y, W, H, flip) => { for (const q of signs[name]) { const l = q.map(([u, v]) => [x + (flip ? 1 - u : u) * W, y + v * H]); holes.push(flip ? l.reverse() : l) } }
    let y = h - 2.9, i = s * 3
    // scene at the top: king offering before the seated god
    for (const [n, x, W, H] of [['falcon', -0.62, 0.5, 1.5], ['was', -0.02, 0.4, 1.3], ['ankh', 0.3, 0.42, 1.5]]) put(n, x, h - 2.2, W, H, s % 2)
    while (y > 0.7) {
      const set = register[i++ % register.length], H = set.length === 1 ? r.range(0.75, 1.0) : set.length === 3 ? 0.8 : r.range(0.52, 0.72), W = 1.12 / set.length
      if (set.length === 1 && set[0] !== 'falcon' && set[0] !== 'scarab') put(set[0], -0.5, y - H * 0.7, 1.0, H * 0.7, s % 2), (y -= H * 0.72)
      else set.forEach((n, k) => put(n, -0.56 + k * W + 0.03, y - H, W - 0.06, H, s % 2)), (y -= H + 0.06)
    }
    for (const x of [-0.74, 0.74]) holes.push([[x - 0.018, 0.5], [x + 0.018, 0.5], [x + 0.018, h - 2.5], [x - 0.018, h - 2.5]])
    g.use(...granite)
    if (level) {
      g.quad(...outline.map(([x, y]) => P3(x, y)))
      g.use(M.limestone, 0x7d675d)
      for (const q of holes) g.shape(q, [], (x, y) => P3(x, y, -0.006))
      return
    }
    g.shape(outline, holes, (x, y) => P3(x, y))
    for (const q of holes) {
      const ring = q.reduce((t, c, k) => t + c[0] * q[(k + 1) % q.length][1] - q[(k + 1) % q.length][0] * c[1], 0) > 0 ? q : [...q].reverse()
      g.use(M.limestone, 0x9c8276, 1, 0.75)
      for (let k = 0; k < ring.length; k++) { const A = ring[k], B = ring[(k + 1) % ring.length]; g.quad(P3(...A), P3(...B), P3(...B, 0.035), P3(...A, 0.035)) }
      g.use(M.limestone, 0xa1877b, 1, 0.8).shape(ring, [], (x, y) => P3(x, y, 0.035))
    }
  })
  g.use(...granite).quad([-a / 2, 0, -a / 2], [a / 2, 0, -a / 2], [a / 2, 0, a / 2], [-a / 2, 0, a / 2])
  g.lathe([[(b / 2) * Math.SQRT2, 0], [0.001, p]], { y: h, seg: 4, start: PI / 4 })
}
