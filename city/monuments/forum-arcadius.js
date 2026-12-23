// Forum of Arcadius on the seventh hill (Xerolophos), begun in 402, with the historiated column of 421.
// Local axes: the Mese comes in from −Z (east) and leaves at +Z towards the Golden Gate.
// Sources: Konrad, "Beobachtungen zur Architektur und Stellung des Säulenmonuments in Istanbul-Cerrahpaşa" (2001); Bauer (1996), 203–12;
// Müller-Wiener, Bildlexikon (1977), 250–3; Freshfield album (1574, drawings of the column); Berger, Patria (1988), 356–8.
// Choices: size of the square after the site plan, porticoes conjectural. The statue of Arcadius fell in the earthquake of 740.
import { M } from '../kit/materials.js'
import { PI, random } from '../kit/geom.js'
import * as S from './forums/sculpt.js'
import { historiated, pavement } from './forums/monument.js'
import { stoa, stoaCourt } from './forums/stoa.js'
import { turned } from './forums/turn.js'
import { statue } from './forums/figures.js'
import { tidy } from './walls/parts.js'

export default function build(model) {
  const m = turned(model, 0, 0.34), rand = random(402), Y = -0.34
  const kit = stoa(m, 'stoa', { L: 4, D: 7.6, h: 6.4, r: 0.38, steps: 2, drop: 4, kinds: ['wall', 'door', 'open'], shaft: M.marble, tint: 0xeee4d4, dado: [M.proconnesian, M.rosso], paint: 0xccae84, last: 2500 })
  const gap = Object.fromEntries([5, 6, 7, 8, 9, 10].map((i) => [i, null])), doors = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 'door']).filter(([i]) => i % 5 === 2))
  stoaCourt(m, kit, [-32, -36, 32, 36], { n: gap, s: gap, w: doors(18), e: { ...doors(18), 6: 'door' } })
  pavement(m, 'paving', [-31.6, -44.8, 31.6, 44.8], Y, { cell: 9, line: M.rosso, lineTint: 0xc8bcb4 })
  historiated(m, 'column', 0, Y, 0, { ped: 9.6, pw: 6.0, H: 31.5, r0: 2.15, r1: 1.9, n: 13, seed: 421, steps: 3, door: 1 })
  // ---------------------------------------------------------------- statues
  statue(m, 'orator', 'orator', { mat: M.marble, tint: 0xeadfce })
  statue(m, 'chlamys', 'chlamys', { mat: M.marble, tint: 0xe6dcc8 })
  statue(m, 'cuirass', 'cuirass', { tint: 0xc0ac80 })
  m.proto('base', [{ far: 60, build: (g) => S.pedestal(g, 0.95, 1.5, 0.95, { mat: M.marble, tint: 0xe6dcca }) }, { build: (g) => g.use(M.marble, 0xe6dcca).box(0, 0, 0, 0.95, 1.5, 0.95) }], { solid: 'box' })
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { // some of the bases have lost their bronzes
    const z = -30 + i * 12, yaw = (-s * PI) / 2
    m.instance('base', s * 28.6, Y, z, yaw)
    if (rand.chance(0.7)) m.instance(rand.pick(['orator', 'cuirass', 'chlamys']), s * 28.6, Y + 1.5, z, yaw + rand.range(-0.2, 0.2), { scale: 1.1 })
  }
  m.zone('Forum of Arcadius', [[-40, -44], [40, -44], [40, 44], [-40, 44]], -3, 70)
  m.stop('forum', { title: 'Forum of Arcadius', x: 9, y: Y, z: -33, yaw: PI - 0.26, pitch: 0.24, note: 'The last of the great squares on the road to the Golden Gate, begun by Arcadius in 402.' })
  m.stop('column', { title: 'Column of Arcadius', x: 11, y: Y, z: 9, yaw: -PI / 4, pitch: 0.55, note: 'A stair inside the column climbs behind a spiral of reliefs of the Gothic war; the statue on top fell in the earthquake of 740.' })
  tidy(model)
}
