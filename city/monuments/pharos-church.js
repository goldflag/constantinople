// The Theotokos of the Pharos, chief chapel of the Great Palace: known by 769, rebuilt by Michael III and dedicated in 864. Photios
// (homily X) and Constantine VII describe it: a small domed church, façade of white marble joined so closely that it seemed one stone,
// capitals and cornices plated with silver gilt, an opus sectile floor, Christ in the dome, the Virgin praying in the apse. It kept
// the relics of the Passion. Nothing remains; plan here = cross-in-square of the later ninth century (Jenkins and Mango 1956, Magdalino 2004).
// Local frame: −Z = east (apse), floor y = 0.
import { M } from '../kit/materials.js'
import { PI } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local } from './palace/lib.js'
import { church } from './palace/church.js'
import * as I from './palace/icons.js'

export default function build(m) {
  const L = new Local(m, 'pharos')
  const white = [M.marble, 0xf1ebde]
  const c = church(L, {
    name: 'ph', c: 2.35, s: 0.68, a: 1.95, e: 1.4, hc: 4.1, narthex: 2.7, t: 0.8, drumH: 2.1, shaft: M.giallo, shaft2: M.porphyry, doors: 3, rich: 2, floorDrop: 0.4,
    skin: white, facade: white, drumOut: white, roofMat: [M.lead, 0xc8cdd2], doorMat: M.gilt, doorTint: 0xe6e3da,
  })
  // Relics of the Passion on a table in the south-eastern chapel.
  L.part('relics', { interior: true }, (g) => g.at(3.95, 0, -5.0, () => {
    g.use(M.marble, 0xf4eddf).box(0, 0, 0, 1.0, 0.95, 0.6, { bevel: 0.02 })
    g.use(M.cloth, 0x6f2146).box(0, 0.2, 0, 1.04, 0.77, 0.64, { bevel: 0.02 })
    g.use(M.gilt, 0xffe2a4).box(-0.22, 0.97, 0, 0.4, 0.16, 0.26, { bevel: 0.015 })
    g.at(0.25, 0.97, 0, () => P.cross(g, 0.5))
    // smaller cases: a round pyx, a long case with a gabled lid
    g.lathe([[0, 0], [0.09, 0], [0.09, 0.11], [0.1, 0.12], [0.085, 0.15], [0, 0.2]], { x: 0.4, y: 0.97, z: 0.14, seg: 16 })
    g.use(M.silver, 0xffffff).at(-0.12, 0.97, 0.2, 0.1, () => { g.box(0, 0, 0, 0.42, 0.09, 0.12, { bevel: 0.008 }); g.at(0, 0.09, 0, PI / 2, () => g.prismY([[-0.065, 0], [0.065, 0], [0, 0.06]], 0.42)) })
    // The cloth of Edessa with the face of Christ, since 944 in this chapel: linen stretched on a board, framed in gold.
    g.at(-0.24, 1.13, -0.2, 0.12, () => {
      g.use(M.gilt, 0xffe2a4).box(0, 0, 0, 0.44, 0.54, 0.035, { bevel: 0.008 }).box(0, -0.18, 0, 0.3, 0.18, 0.07, { bevel: 0.006 })
      g.use(M.cloth, 0xe6dcc4).quad([-0.18, 0.04, 0.019], [0.18, 0.04, 0.019], [0.18, 0.5, 0.019], [-0.18, 0.5, 0.019])
      const s = new I.Sheet()
      I.halo(s, 0, 0.28, 0.15, { christ: true }), I.face(s, 0, 0.28, 0.23, { hair: 0x5a3a22, beard: 0x5a3a22, long: true })
      I.lay(g, s, (x, y, l) => [x, y, 0.021 + l], { step: 1, tol: 0.0005, per: 0.0003, lift: 0.001 })
    }, { pitch: -0.12 })
  }))
  L.stop('pharos-church', { title: 'The Theotokos of the Pharos', x: 0, y: 0, z: 3.4, yaw: 0, pitch: 0.14, note: 'The palace chapel, dedicated in 864, kept the relics of the Passion. Photios wrote that visitors stood as if rooted to the floor by its beauty.' })
  L.zone('Theotokos of the Pharos', [[-c.X, c.apse], [c.X, c.apse], [c.X, c.ZW], [-c.X, c.ZW]], -1, 20)
}
