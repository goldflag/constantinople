// St Polyeuktos, the church of the princess Anicia Juliana, 524–527, still in use about 1000: old, patched, its peacock niches unbroken.
//
// Standing about 1000? Yes. The Book of Ceremonies (I 10, 10th century) lets the emperor stop here on Easter Monday on his way to the Holy
// Apostles, and the scribe of the Palatine Anthology still read the poem on its walls. The ruin is later: the finds of the excavation point to
// decay in the 11th and 12th centuries, pieces were carried off after 1204 (the pillars beside San Marco in Venice).
//
// Known (R. M. Harrison, Excavations at Saraçhane in Istanbul I, 1986; A Temple for Byzantium, 1989): platform about 52 m square, narthex,
// atrium some metres lower with a broad stair, passage from below the narthex to a crypt under the altar, oval foundation of the ambo, thick
// foundations of the nave, entablature with niches full of peacocks, vines and 41 of the 76 verses of Anthologia Palatina I 10, carved piers,
// columns inlaid with amethyst and glass, panels with defaced saints, loose gold tesserae.
// The poem: "columns standing on sturdy columns" on both sides, recesses, a golden roof, the baptism of Constantine at the entrance.
//
// Disputed: the roof. Harrison took the thick foundations for the piers of a dome more than 30 m high. J. Bardill (in: Social and Political Life
// in Late Antiquity, 2006; in: Architecture paléochrétienne, ed. Spieser, 2011) reads poem and Gregory of Tours (Glory of the Martyrs 102: gold plates on
// the ceiling) as a gilded coffered ceiling under a timber roof, over a basilica with galleries, double aisles under vaults and three equal
// exedrae a side whose half domes had windows. No piece of a dome was found and most scholars now follow him, so this model does too.
//
// Conjecture: all heights above the entablature, the pictures in mosaic (kept to crosses, vines and wreaths), the stairs and rooms at both ends
// of the narthex, the furniture, the walks of the atrium, the baptistery's form.
import * as L from './churches/lib.js'
import nave from './polyeuktos/nave.js'
import aisles from './polyeuktos/aisles.js'
import fittings from './polyeuktos/fittings.js'
import crypt, { DOORX } from './polyeuktos/crypt.js'
import atrium from './polyeuktos/atrium.js'
import { ground, repairs } from './polyeuktos/age.js'
import { platform, roofs, skyline, weeds } from './polyeuktos/outside.js'
import { G, IN, OUT, T, ZE, ZF, ZW } from './polyeuktos/dims.js'

export default function build(m) {
  const f = L.frame(m, { y: T })
  nave(f)
  aisles(f)
  fittings(f)
  roofs(f)
  weeds(f)
  skyline(f)
  repairs(f)
  ground(m)
  platform(m, DOORX)
  crypt(m)
  atrium(m)
  f.volume([-OUT - 0.6, -0.9, ZE - 7.4], [OUT + 0.6, 24.4, ZF + 1.4], 0.95)
  m.volume([-13.2, -0.6, -24.8], [13.2, T - 0.25, ZF + 1], 0.7)
  m.zone('Atrium of St Polyeuktos', L.rect(-26, 24.4, 26, 58))
  f.zone('St Polyeuktos', L.rect(-26, -34, 26, 24.4), -0.6)
  m.zone('Crypt of St Polyeuktos', L.rect(-13, -25, 13, 24), -1, T - 0.8)
  m.stop('atrium', { title: 'St Polyeuktos, the atrium', x: 5, y: 0, z: 51, yaw: -0.12, pitch: 0.16, note: 'Princess Anicia Juliana built this church in 524–527. For ten years, until Hagia Sophia, it was the most splendid in the city.' })
  f.stop('nave', { title: 'St Polyeuktos, the nave', x: 1.6, y: 0, z: ZW - 1.6, yaw: -0.06, pitch: 0.2, note: 'The emperor still stopped here at Easter in the 10th century. The excavators proposed a dome over the nave; this model follows the later view of a basilica with a gilded ceiling.' })
  f.stop('peacocks', { title: 'St Polyeuktos, the peacock niches', x: -5.6, y: 0, z: 7.95, yaw: -Math.PI / 2, pitch: 0.24, note: 'Pieces of these niches were dug up here in the 1960s. Round the nave ran 41 verses in praise of Juliana in raised letters.' })
  f.stop('gallery', { title: 'St Polyeuktos, the gallery', x: 13.4, y: G, z: 1.65, yaw: -1.25, pitch: 0.04, note: 'A poem of the time speaks of columns standing on columns, which means galleries. Their form and the pictures in mosaic are conjecture.' })
  m.stop('crypt', { title: 'St Polyeuktos, the crypt', x: 0, y: 0, z: -16.4, yaw: 0, pitch: 0.02, note: 'A vaulted passage leads from below the narthex to this room under the altar. Both were excavated; the columns and the shrine are guesses.' })
}
void IN
