// Hagia Sophia, the Great Church, as it stood about AD 1000.
//
// Sources: Salzenberg's survey and Swainson's text in Lethaby & Swainson, "The Church of Sancta Sophia" (1894); overall dimensions
// from Van Nice and Mainstone (1988); furniture from Paul the Silentiary's description (563); mosaics from Whittemore, Mango and Hawkins.
// Known: plan, storey heights, arcades, vault forms, windows, revetment scheme, narthexes, ramps, the four floor bands and the Omphalion.
// Choices: the dome of 562 with a plain cross at the crown; the sixth-century dome shape kept after Trdat's repair (989–994); the four
// western flying buttresses included as Middle Byzantine work (the date is disputed); no minarets and no later buttresses.
// Conjecture: exact forms of ambo, solea, templon, ciborium and lamps; the phiale; interior of the baptistery; the crosses on the
// pendentives (the six-winged angels there now are of the fourteenth century and later, and what preceded them is unknown); details of all lost figural mosaics; the emperor's enclosure; colour sequence of single marble slabs.
import { shell } from './hagia-sophia/shell.js'
import { nave } from './hagia-sophia/nave.js'
import { aisles } from './hagia-sophia/aisles.js'
import { narthex } from './hagia-sophia/narthex.js'
import { ramps } from './hagia-sophia/ramps.js'
import { art, mosaics } from './hagia-sophia/art.js'
import { pavement } from './hagia-sophia/floor.js'
import { fittings } from './hagia-sophia/fittings.js'
import { outside } from './hagia-sophia/outside.js'
import { visit } from './hagia-sophia/visit.js'

export default function build(m) {
  shell(m)
  nave(m, art)
  aisles(m)
  narthex(m, art)
  ramps(m, art)
  mosaics(m)
  pavement(m)
  fittings(m, art)
  outside(m)
  visit(m)
  // Interior light: the church, the lower outer narthex, and the two ramp towers with their vestibules.
  m.volume([-36, -1, -46], [36, 57, 49], 1.1)
  m.volume([-32, -0.8, 47], [32, 9, 57], 1)
  for (const s of [-1, 1]) m.volume([s < 0 ? -47 : 30.5, -0.8, 31.5], [s < 0 ? -30.5 : 47, 17.5, 48.6], 0.8)
}
