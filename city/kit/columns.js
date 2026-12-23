// Foot and shaft of every column in the city, so that plinth, base, shaft and capital always meet without a gap at all levels of detail.
//
// The base is the Attic one that Constantinople used from the fourth to the tenth century: square plinth, large torus, scotia between two
// fillets, small torus. Height about half the lower diameter, plinth a little wider than the large torus (compare the bases of the Theodosian
// propylon of Hagia Sophia, of Stoudios and of Sts Sergius and Bacchus). The shaft stands on it with a fillet and a short outward curve,
// and ends under the capital in a second fillet and an astragal.
import { cos, lerp, max, pow, sin } from './geom.js'

// [radius, height] of the base above the plinth: radius in lower radii of the shaft, height as a share of the whole base.
const FINE = [
  [1.27, 0.3], [1.335, 0.315], [1.37, 0.355], [1.385, 0.415], [1.37, 0.475], [1.335, 0.52], [1.275, 0.54], [1.275, 0.575],
  [1.2, 0.59], [1.145, 0.625], [1.125, 0.67], [1.14, 0.71], [1.185, 0.735], [1.185, 0.765], [1.225, 0.775], [1.258, 0.81], [1.265, 0.855], [1.25, 0.9], [1.21, 0.935], [1.14, 0.945], [1.14, 1], [0.5, 1],
]
const PLAIN = [[1.3, 0.3], [1.385, 0.41], [1.29, 0.55], [1.135, 0.67], [1.265, 0.84], [1.13, 0.96], [1.1, 1], [0.5, 1]]
const COARSE = [[1.36, 0.3], [1.12, 0.68], [1.2, 0.88], [1.04, 1], [0.5, 1]]

/** Attic base on y = 0 for a shaft of radius r, h high, in the current material. plinth: width of the square in radii. Its top runs in under the foot of the shaft.
 * The plinth reaches a few centimetres into the floor, so no slit opens where paving lies a little lower or slopes. */
export function base(g, r, h, level = 0, { seg = [36, 16, 8, 6][level], plinth = 2.8, bevel = 0.012, bottom = false } = {}) {
  const sink = Math.min(0.04, h * 0.17)
  if (level > 2) return g.box(0, -sink, 0, r * 2.5, h + sink, r * 2.5, { skip: bottom ? '' : 'bottom' })
  g.box(0, -sink, 0, r * plinth, h * 0.3 + sink, r * plinth, { bevel: level ? 0 : Math.min(bevel, h * 0.05), skip: bottom ? '' : 'bottom' })
  return g.lathe([FINE, PLAIN, COARSE][level].map(([q, y]) => [q * r, y * h]), { seg, crease: 0.75 })
}
/**
 * Profile of a shaft from y0 to y1 for g.lathe: [[radius, y] …], closed at both ends. taper: how much narrower it is on top (0.14 = 14 %),
 * n: pieces, foot: with the fillet at the bottom, neck: with the astragal on top (level 0 only).
 */
export function shaft(r, y0, y1, level = 0, { taper = 0.14, n = [10, 3, 1, 1][level], foot = level === 0, neck = level === 0 } = {}) {
  const H = y1 - y0, at = (t) => r * (1 - taper * pow(t, 1.8)), k = 1 - taper, a = foot ? r * 0.26 : 0, b = neck ? r * 0.34 : 0, p = []
  p.push([r * 0.6, y0])
  if (foot) p.push([r * 1.09, y0], [r * 1.095, y0 + r * 0.03], [r * 1.09, y0 + r * 0.085], [r * 1.045, y0 + r * 0.105], [r * 1.015, y0 + r * 0.16])
  for (let i = 0; i <= n; i++) { const y = lerp(y0 + a, y1 - b, i / n); p.push([at(max(0, (y - y0) / H)), y]) }
  if (neck) p.push([r * (k + 0.012), y1 - r * 0.26], [r * (k + 0.04), y1 - r * 0.225], [r * (k + 0.045), y1 - r * 0.19], [r * (k + 0.075), y1 - r * 0.18], [r * (k + 0.11), y1 - r * 0.145], [r * (k + 0.118), y1 - r * 0.1], [r * (k + 0.11), y1 - r * 0.055], [r * (k + 0.075), y1 - r * 0.02], [r * (k + 0.06), y1])
  p.push([r * 0.5, y1])
  return p
}
/** Plan of a fluted shaft: n hollows with narrow ridges between them. Radius at the angle u (0..1) for a shaft of radius q. */
export const fluted = (u, q, n, deep = 0.075) => { const f = Math.abs(((u * n) % 1) - 0.5) * 2; return q * (1 - deep * Math.sqrt(max(0, 1 - pow(f / 0.86, 2)))) }
export const ringPoint = (u, q, y) => [q * sin(u * 2 * Math.PI), y, q * cos(u * 2 * Math.PI)]
