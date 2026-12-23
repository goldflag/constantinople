// The Theodosian land walls (408–413 and 447) from the Marmara to the later Tekfur Sarayı, and the older walls of
// Blachernae down to the Golden Horn, as they stood about 1000. World coordinates.
//
// Sources: B. Meyer-Plath & A. M. Schneider, Die Landmauer von Konstantinopel II (1943); F. Krischen, Die Landmauer von
// Konstantinopel I (1938); A. van Millingen, Byzantine Constantinople (1899); N. Asutay-Effenberger, Die Landmauer von
// Konstantinopel-İstanbul (2007); B. C. P. Tsangadas (1980). Lines, towers and gates: data/geo.json.
//
// Known: section, dimensions, spacing and shapes of the towers, brick bands, casemates, moat dams, inscriptions.
// Conjecture: battlement details, which moat compartments held water, the planting, causeways of masonry at all public
// gates, the crosses over the gates. The wall between the Theodosian end and Blachernae is only known from texts.
import { writeFileSync } from 'node:fs'
import { landWall, protos } from './walls/land.js'
import { blachernae } from './walls/blachernae.js'
import { heading, wallRun } from './walls/place.js'
import { tidy } from './walls/parts.js'

export const GOLDEN = 34 // half width of the stretch built by golden-gate.js
const TEXT = {
  'Gate of Rhegion': {
    lines: ['THEVDOSII IVSSIS GEMINO NEC MENSE PERACTO', 'CONSTANTINVS OVANS HAEC MOENIA FIRMA LOCAVIT', 'TAM CITO TAM STABILEM PALLAS VIX CONDERET ARCEM'],
    title: 'Gate of Rhegion', note: 'The lintel of the outer gate records that the prefect Constantine rebuilt the walls in under two months after the earthquake of 447. The road from the west coast enters here.',
  },
  'Fifth Military Gate': { innerLines: ['PORTARVM VALIDO FIRMAVIT LIMINE MVROS', 'PVSAEVS MAGNO NON MINOR ANTHEMIO'], title: 'Fifth Military Gate', note: 'A Latin couplet over the gate praises the prefect Pusaeus as no lesser man than Anthemius, who built the inner wall in 413.' },
  'Gate of Xylokerkos': { title: 'Gate of Xylokerkos', note: 'Named after a wooden circus outside the walls. Emperor Isaac II later had it walled up because of a prophecy.' },
  'Gate of Pege': { title: 'Gate of Pege', note: 'Named after the church of the Virgin of the Spring outside the walls. The road to Selymbria starts here.' },
  'Gate of St Romanus': { title: 'Gate of St Romanus', note: 'From this height the wall descends into the Lycus valley, its weakest stretch.' },
  'Gate of Charisius': { title: 'Gate of Charisius', note: 'The highest point of the land walls, 74 m above the sea. The northern branch of the Mese leaves the city here for Adrianople.' },
}
const text = (name) => TEXT[Object.keys(TEXT).find((k) => name.startsWith(k))] ?? {}

export default function build(m) {
  const run = wallRun(), T = protos(m)
  const golden = run.gates.find((g) => g.golden)
  const out = landWall(m, run, T, { corner: true, details: (g) => text(g.name), extraGaps: [[golden.s - GOLDEN, golden.s + GOLDEN]] })
  blachernae(m, T)
  // Surfaces of the wet moat compartments, for the water of the app: [{ y, poly: [[x, z]…] }…].
  writeFileSync(new URL('../public/data/moat-water.json', import.meta.url), JSON.stringify(out.pools))
  stops(m, run, out)
  tidy(m)
}
function stops(m, run, out) {
  const stop = (id, title, s, d, y, to, pitch, note) => {
    const p = run.point(s, d), q = run.point(...to)
    m.stop(id, { title, x: p[0], y, z: p[1], yaw: heading(p, q), pitch, note })
  }
  for (const g of out.gates) {
    const t = text(g.g.name)
    if (!t.title) continue
    const id = t.title.toLowerCase().replace(/[^a-z]+/g, '-')
    stop(id, t.title, g.g.s, g.dC + 14, run.K(g.g.s) + 0.05, [g.g.s, 0], 0.06, t.note)
    const c = run.point(g.g.s, 18), e = 24
    m.zone(t.title, [[c[0] - e, c[1] - e], [c[0] + e, c[1] - e], [c[0] + e, c[1] + e], [c[0] - e, c[1] + e]])
  }
  for (const [key, title, note] of [
    ['Gate of Pege', 'On the inner wall by the Gate of Pege', 'The inner wall is 12 m high and nearly 5 m thick, faced with limestone and tied together by bands of five brick courses. Its 96 towers stand about 55 m apart.'],
    ['Gate of Rhegion', 'On the inner wall by the Gate of Rhegion', 'Below lie the inner terrace, the outer wall with its arcade, the outer terrace and the moat: about 60 m of obstacles in all.'],
    ['Gate of Charisius', 'On the inner wall by the Gate of Charisius', 'The view runs along the whole city to Hagia Sophia, 4.5 km away, and west over the fields of Thrace.'],
  ]) {
    const g = out.gates.find((q) => q.g.name.startsWith(key))
    if (g) stop('walk-' + key.split(' ').pop().toLowerCase(), title, g.stair - 6, 0, run.W(g.stair - 6), [g.stair - 60, 16], -0.12, note)
  }
  // The strip of the defences as one long zone, in pieces.
  for (let s = 0; s < run.length; s += 160) {
    const e = Math.min(run.length, s + 160)
    m.zone('Theodosian Walls', [run.point(s, -4), run.point(e, -4), run.point(e, run.dC(e) + 4), run.point(s, run.dC(s) + 4)])
  }
}
