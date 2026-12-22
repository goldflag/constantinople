// The shared parts side by side, for judging them up close.
import { M } from '../kit/materials.js'
import * as P from '../kit/parts.js'
export default function build(m) {
  m.part('floor', { solid: true }, (g) => g.use(M.marblefloor).box(0, -0.4, 0, 40, 0.5, 30))
  ;['corinthian', 'composite', 'basket', 'impost', 'ionic', 'doric'].forEach((kind, i) => {
    P.column(m, kind, { h: 5, r: 0.36, kind, shaft: [M.verde, M.porphyry, M.proconnesian, M.marble, M.giallo, M.limestone][i], collar: i === 0, impost: i === 4 ? 0.4 : 0 })
    m.instance(kind, -7.5 + i * 3, 0.1, 0)
  })
  P.polykandelon(m, 'lamp', { drop: 5 })
  P.placeLamp(m, 'lamp', 0, 3, 4)
  m.part('bits', {}, (g) => {
    g.at(-6, 0.1, 5, () => P.parapet(g, 6))
    g.at(6, 0.1, 5, () => P.doors(g, 2.4, 3.6, { open: 0.7 }))
    g.at(2, 0.1, 5, () => P.cross(g, 1.8))
    g.use(M.marble).at(0, 0, -6, 0, () => {
      const o = [{ x: 3, y: 1.4, w: 1.6, h: 1.8, arch: 1 }, { x: 7, y: 1.4, w: 2.4, h: 1.8, arch: 1 }]
      g.at(-5, 0.1, 0, () => {
        g.wall(10, 0, 5.4, 0.7, o)
        P.glazing(g, o[0], -0.3, { frame: 0.14 })
        P.glazing(g, o[1], -0.3, { bars: 2, frame: 0.16 })
        for (const [i, n] of ['cornice', 'string', 'architrave', 'base'].entries()) g.use(M.marble).sweep(P.prof(n, 0.4), [[i * 2.5 + 0.2, 0], [i * 2.5 + 2.2, 0]], { y: 4.6 })
      })
    })
  })
}
