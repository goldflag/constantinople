// Columns of the Great Church: attic bases, monolithic shafts between bronze rings, and the basket-and-volute capitals
// whose acanthus is drilled so deeply that it stands clear of the bowl.
import { M } from '../../kit/materials.js'
import { drawCarving } from '../../kit/carving.js'
import * as C from '../../kit/columns.js'
import { max } from './math.js'

const WHITE = [M.marble, 0xf3eee3]
/**
 * Bowl capital standing on y = 0: lower radius r, height h, side of the abacus w (d in the other direction). Volutes look along ±z.
 * Carved by tools/carve after the capitals of the nave: a net of spiny acanthus drilled free of the bowl, monogram, bolsters with leaves, leaf band.
 */
export function capital(g, r, h, w, level = 0, { d = w, mat = WHITE } = {}) {
  return drawCarving(g.use(...mat), 'nave', level, [max(r, w / 3.52), h / 2.4, max(r, d / 3.52)])
}
/** Impost capital of the galleries: low ionic cushion and a sloping carved block in one piece. */
export function impostCapital(g, r, h, w, d, level = 0) {
  return drawCarving(g.use(...WHITE), 'gallery', level, [max(r, w / 3.52), h / 2.4, max(r, d / 3.52)])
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
    if (square) g.box(0, p, 0, r * 2.85, b * 0.26, r * 2.85, { bevel: level ? 0 : 0.015 }).box(0, p + b * 0.26, 0, r * 2.5, b * 0.74, r * 2.5, { bevel: level ? 0 : 0.04 })
    else g.at(0, p, 0, () => C.base(g, r, b, level, { seg, plinth: 2.85, bevel: 0.015 }))
    g.use(shaft, tint)
    if (square) g.box(0, s0 - 0.01, 0, r * 2, s1 - s0 + 0.01, r * 2, { bevel: level ? 0 : 0.03 })
    else g.lathe(C.shaft(r, s0, s1, level, { taper: 0.13, n: [12, 3, 1][level] }), { seg, crease: 0.9 })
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
