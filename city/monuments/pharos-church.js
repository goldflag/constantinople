// The Theotokos of the Pharos, chief chapel of the Great Palace: known by 769, rebuilt by Michael III and dedicated in 864. Photios
// (homily X) and Constantine VII describe it: a small domed church, façade of white marble joined so closely that it seemed one stone,
// capitals and cornices plated with silver gilt, an opus sectile floor, Christ in the dome, the Virgin praying in the apse. It kept
// the relics of the Passion. Nothing remains; plan here = cross-in-square of the later ninth century (Jenkins and Mango 1956, Magdalino 2004).
// Local frame: −Z = east (apse), floor y = 0.
import { M } from '../kit/materials.js'
import * as P from '../kit/parts.js'
import { Local } from './palace/lib.js'
import { church } from './palace/church.js'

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
  }))
  L.stop('pharos-church', { title: 'The Theotokos of the Pharos', x: 0, y: 0, z: 3.4, yaw: 0, pitch: 0.14, note: 'The palace chapel, dedicated in 864, kept the relics of the Passion. Photios wrote that visitors stood as if rooted to the floor by its beauty.' })
  L.zone('Theotokos of the Pharos', [[-c.X, c.apse], [c.X, c.apse], [c.X, c.ZW], [-c.X, c.ZW]], -1, 20)
}
