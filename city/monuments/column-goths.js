// Column of the Goths on the slope of the acropolis, facing the Bosporus. Its inscription thanks Fortune for the return after a victory over the Goths.
// Sources: Peschlow, "Betrachtungen zur Gotensäule in Istanbul", Tesserae (1991); Müller-Wiener, Bildlexikon (1977), 53. Height 18.5 m.
// Nikephoros Gregoras heard that a statue of Byzas had stood on it; the capital is shown empty.
import { M } from '../kit/materials.js'
import { PI } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as S from './forums/sculpt.js'
import { cut } from './forums/latin.js'
import { eagle, one, pavement, podium, podiumCollider } from './forums/monument.js'

export default function build(m) {
  const build = (l) => (g) => {
    podium(g, 5.8, 3, 0.3, 0.4, { level: l, mat: M.marble, tint: 0xdcd2c0 })
    const y0 = 0.9, w = 2.3, r = 0.86, seg = [56, 24, 10][l]
    g.use(M.marble, 0xe0d6c4).box(0, y0, 0, w + 0.7, 0.34, w + 0.7, { bevel: l ? 0 : 0.03 }).box(0, y0 + 0.34, 0, w, 1.75, w, { bevel: l ? 0 : 0.02 }).box(0, y0 + 2.09, 0, w + 0.55, 0.3, w + 0.55, { bevel: l ? 0 : 0.06 })
    if (!l) { // worn mouldings of base and cornice, the chipped corners of the block
      g.sweep(P.prof('base', 0.3, 0.2), [[-w / 2, w / 2], [w / 2, w / 2], [w / 2, -w / 2], [-w / 2, -w / 2]], { y: y0 + 0.34, closed: true }).sweep(P.prof('cornice', 0.26, 0.2), [[-w / 2, w / 2], [w / 2, w / 2], [w / 2, -w / 2], [-w / 2, -w / 2]], { y: y0 + 1.83, closed: true })
    }
    if (!l) cut(g, ['FORTVNAE', 'REDVCI OB', 'DEVICTOS', 'GOTHOS'], 0.17, y0 + 1.7, w / 2 + 0.003, { width: 1.7 })
    const y1 = y0 + 2.39
    g.use(M.marble, 0xe0d6c4).lathe([[1.16, 0], [1.2, 0.16], [1.12, 0.32], [1.0, 0.38], [0.98, 0.48], [1.05, 0.58], [0.98, 0.68], [0.9, 0.72]], { y: y1, seg })
    // monolith of Proconnesian marble weathered grey
    g.use(M.proconnesian, 0xc8c2b8).lathe([[r * 1.06, 0.72], [r * 1.06, 0.8], [r, 0.92], [r * 0.99, 4], [r * 0.95, 8], [r * 0.9, 12.2], [r * 0.97, 12.3], [r * 0.97, 12.42]], { y: y1, seg })
    const y2 = y1 + 12.42
    g.at(0, y2, 0, 0, () => P.capital(g, r * 0.92, 1.95, 'corinthian', M.marble, Math.min(l, 1)))
    if (l < 2) g.around(4, () => g.at(0, y2 + 1.0, 1.02, 0, () => S.sculpt(g.use(M.marble, 0xe0d6c4), eagle, [-0.55, -0.02, -0.25], [0.55, 1.0, 0.35], l ? 0.12 : 0.05), { scale: 0.8 }))
    g.use(M.marble, 0xdcd2c0).box(0, y2 + 1.95, 0, 1.5, 0.5, 1.5, { bevel: l ? 0 : 0.04 })
  }
  one(m, 'column', 0, 0, 0, 0, [[45, build(0)], [200, build(1)], [1e9, build(2)]], { shadow: 1 })
  podiumCollider(m, 0, 0, 5.8, 3, 0.3, 0.4)
  m.collide((g) => g.box(0, 0.9, 0, 3, 6, 3))
  pavement(m, 'paving', [-6, -6, 6, 6], 0, { cell: 6, mat: M.paving, tint: 0xe8dcc8, line: M.limestone, lineTint: 0xd4c8b4, band: 0.4 })
  m.zone('Column of the Goths', [[-8, -8], [8, -8], [8, 8], [-8, 8]], -4, 30)
  m.stop('column', { title: 'Column of the Goths', x: 5, y: 0, z: 5, yaw: -PI / 4, pitch: 0.55, note: 'One of the oldest monuments of the city, set up for a victory over the Goths in the 3rd or 4th century.' })
}
