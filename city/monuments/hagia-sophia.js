// Hagia Sophia, the Great Church, as it stood about AD 1000.
//
// Sources: Salzenberg's survey and Swainson's text in Lethaby & Swainson, "The Church of Sancta Sophia" (1894); overall dimensions
// from Van Nice and Mainstone (1988); furniture from Paul the Silentiary's description (563); mosaics from Whittemore, Mango and Hawkins.
// Known: plan, storey heights, arcades, vault forms, windows, revetment scheme, narthexes, ramps, the four floor bands and the Omphalion.
// Outside: slabs of Proconnesian marble still hang on the west front, on the outer narthex and beside a gallery window, 5–10 cm clear of
// the brick on wedges and flat cramps (Buzlu & Binan, TAED 84, 2022, 90–92). The ninth-century "Narratio" has "large and valuable stones"
// on the walls "outside and all round" (Lethaby & Swainson 137), and finds of slabs suggest that more than the west front was faced (Dark &
// Kostenec, 2019, 46); Salzenberg and Mango held that it was the west front alone. Shown: marble on all sides up to the eaves of the
// galleries, which is conjecture, and lime plaster with brick arches above them, on the baptistery and on the outer walls of the atrium.
// Choices: the dome of 562 with a plain cross at the crown; the sixth-century dome shape kept after Trdat's repair (989–994); the four
// western flying buttresses included as Middle Byzantine work (the date is disputed); no minarets and no later buttresses.
// Conjecture: the steps up to the atrium; the walled yard of the sacristy, gutters, benches, door lamps and stored stone outside; exact forms of ambo, solea, templon, ciborium and lamps; the phiale; interior of the baptistery; the crosses on the
// pendentives (the six-winged angels there now are of the fourteenth century and later, and what preceded them is unknown); details of all lost figural mosaics; the emperor's enclosure; place and form of the Holy Well, the oratory in the north aisle, silks, carpets, icons, stands, benches and chests; colour sequence of single marble slabs.
import { shell } from './hagia-sophia/shell.js'
import { nave } from './hagia-sophia/nave.js'
import { aisles } from './hagia-sophia/aisles.js'
import { narthex } from './hagia-sophia/narthex.js'
import { ramps } from './hagia-sophia/ramps.js'
import { art, mosaics } from './hagia-sophia/art.js'
import { pavement } from './hagia-sophia/floor.js'
import { fittings } from './hagia-sophia/fittings.js'
import { outside } from './hagia-sophia/outside.js'
import { steps } from './hagia-sophia/steps.js'
import { visit } from './hagia-sophia/visit.js'

export default function build(m, site) {
  shell(m)
  nave(m, art)
  aisles(m)
  narthex(m, art)
  ramps(m, art)
  mosaics(m)
  pavement(m)
  fittings(m, art)
  outside(m)
  steps(m, site)
  visit(m)
  // Interior light: the church, the lower outer narthex, and the two ramp towers with their vestibules.
  m.volume([-36, -1, -46], [36, 57, 49], 1.1)
  m.volume([-32, -0.8, 47], [32, 9, 57], 1)
  for (const s of [-1, 1]) m.volume([s < 0 ? -47 : 30.5, -0.8, 31.5], [s < 0 ? -30.5 : 47, 17.5, 48.6], 0.8)
}
