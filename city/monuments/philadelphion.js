// The Philadelphion, where the Mese divides: straight on to the Golden Gate, right to the Holy Apostles. Beside it the Capitol, then a school.
// Local axes: the Mese comes in at −Z (east) and its southern branch leaves at +Z; the northern branch leaves at −X.
// Sources: Berger, Patria (1988), 330–6; Mango, Développement (1985), 28–30; Bauer (1996), 228–33; Naumann & Naumann, "Der Rundbau in Istanbul" (1966);
// Verzone (1958) and Laubscher (1982) on the Tetrarchs, whose missing foot was found near the Myrelaion.
// Choices: the groups stand on brackets of two porphyry columns; Capitol front and porticoes are conjecture.
import { M } from '../kit/materials.js'
import { PI, abs, random } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as A from './forums/arch.js'
import * as S from './forums/sculpt.js'
import { one, pavement, podium, podiumCollider, temple, wreathRing } from './forums/monument.js'
import { stoa } from './forums/stoa.js'
import { turned } from './forums/turn.js'

export default function build(model) {
  const m = turned(model, 0, 0.34), rand = random(337), Y = -0.34
  const kit = stoa(m, 'stoa', { L: 4, D: 4.9, h: 5.6, r: 0.33, two: { h: 3.9, r: 0.23 }, steps: 2, drop: 4.5, kinds: ['wall', 'door'], shaft: M.proconnesian, dado: [M.verde, M.rosso], last: 2500 })
  // Right-hand side in line with the portico of the avenue; a short row in the corner between the two branches.
  for (let i = 0; i < 16; i++) { const z = -30 + i * 4, k = i % 3 === 1 ? 'door' : 'wall'; kit.place(k, 17, 0, z, -PI / 2).collider(k, 17, 0, z, -PI / 2).column(17, 0, z - 2, -PI / 2) }
  kit.column(17, 0, 32, -PI / 2).end('end-n', 17, -32, -PI / 2, -1).end('end-s', 17, 32, -PI / 2, 1)
  for (let i = 0; i < 4; i++) { const x = -17 + i * 4; kit.place('wall', x, 0, 26.4, PI).collider('wall', x, 0, 26.4, PI).column(x + 2, 0, 26.4, PI) }
  kit.column(-19, 0, 26.4, PI).end('end-w', -19, 26.4, PI, 1).end('end-e', -3, 26.4, PI, -1)
  pavement(m, 'paving', [-24, -32.4, 17, 32.4], Y, { cell: 8, line: M.rosso, lineTint: 0xc8beb8 })
  // ---------------------------------------------------------------- column of Constantine with the gilded cross
  const cx = -7.5, cz = 9
  A.column(m, 'cross-col', { h: 11.5, r: 0.72, shaft: M.porphyry, tint: 0xd8bcb8, last: 1500, reach: [24, 80, 260] })
  one(m, 'cross', cx, Y, cz, PI / 2, [0, 1].map((l) => [l ? 1e9 : 90, (g) => {
    podium(g, 6.6, 3, 0.3, 0.45, { level: l })
    g.at(0, 0.9, 0, 0, () => S.pedestal(g, 2.3, 2.6, 2.3, { mat: M.marble, tint: 0xece2d2 }))
    g.use(M.marble, 0xf0e8da).box(0, 15.0, 0, 1.7, 0.4, 1.7, { bevel: 0.04 })
    g.at(0, 15.4, 0, 0, () => { P.cross(g, 3.1, { t: 0.2 }); if (!l) for (const [x, y] of [[0, 2.98], [-0.98, 2.04], [0.98, 2.04]]) g.use(M.gilt).ball(x, y, 0, 0.13, { seg: 14 }) })
    if (!l) wreathRing(g, 0.7, 7, 0.34, 0, M.gilt, 0xffffff)
  }]))
  m.instance('cross-col', cx, Y + 3.5, cz)
  podiumCollider(m, cx, cz, 6.6, 3, 0.3, 0.45, Y)
  m.collide((g) => g.box(cx, Y + 0.9, cz, 3, 6, 3))
  // ---------------------------------------------------------------- the Tetrarchs: two embracing pairs in porphyry on brackets
  const a = S.figure({ dress: 'cuirass', right: { elbow: [-0.3, 1.2, 0.16], hand: [-0.46, 1.36, 0.22] }, left: { elbow: [0.27, 1.12, 0.04], hand: [0.2, 0.95, 0.2] }, head: { beard: 0.5, hair: 0.4 }, seed: 293, turn: -0.5 })
  const b = S.figure({ dress: 'cuirass', right: { elbow: [-0.27, 1.12, 0.04], hand: [-0.16, 0.96, 0.22] }, left: { elbow: [0.28, 1.14, 0.02], hand: [0.22, 0.94, 0.18] }, head: { hair: 0.4 }, seed: 305, turn: 0.5 })
  const cap = (dx) => (x, y, z) => { const r = Math.hypot(x - dx, z + 0.01); return Math.max(r - 0.112, abs(y - 1.715) - 0.055) - 0.006 } // flat Pannonian caps
  const sword = (dx) => S.rod([dx + 0.24, 1.0, 0.1], [dx + 0.3, 0.42, 0.0], 0.03, 0.024)
  const pair = S.join(0.03, (x, y, z) => a(x + 0.25, y, z), (x, y, z) => b(x - 0.25, y, z), cap(-0.25), cap(0.25), sword(-0.23), sword(0.27))
  S.statue(m, 'tetrarchs', pair, { lo: [-0.85, -0.02, -0.4], hi: [0.85, 1.95, 0.5], cell: 0.018, mat: M.porphyry, tint: 0xe0c4c0, reach: [14, 45, 160] })
  A.column(m, 'tetra-col', { h: 8.2, r: 0.56, shaft: M.porphyry, tint: 0xd8bcb8, pedestal: 1.0, last: 1200, reach: [20, 70, 240], solid: 'box' })
  one(m, 'bracket', -9, Y, -27, PI / 2, [0, 1].map((l) => [l ? 900 : 50, (g) => { g.use(M.porphyry, 0xd4b8b4).box(0, 2.55, 0.74, 1.35, 0.2, 0.72, { bevel: 0.03 }).box(0, 2.28, 0.66, 1.05, 0.27, 0.52, { bevel: 0.08 }).box(0, 2.0, 0.58, 0.7, 0.28, 0.34, { bevel: 0.08 }) }]))
  m.instance('bracket', -9, Y, -7, PI / 2)
  for (const z of [-27, -7]) m.instance('tetra-col', -9, Y, z, PI / 2).instance('tetrarchs', -9 + 0.86, Y + 2.75, z, PI / 2, { scale: 0.8 })
  // ---------------------------------------------------------------- the Capitol: porch of six columns before a hall with niches
  A.column(m, 'cap-col', { h: 8.4, r: 0.5, shaft: M.giallo, tint: 0xf0e2cc, last: 1500, reach: [18, 60, 220] })
  const zc = -17
  temple(m, 'capitol', -11.6, Y, zc, PI / 2, { w: 22, column: 'cap-col' })
  // ---------------------------------------------------------------- statues of the house of Constantine
  S.statue(m, 'cuirass', S.figure({ dress: 'cuirass', right: { elbow: [-0.36, 1.25, 0.05], hand: [-0.42, 1.5, 0.12] }, seed: 23 }), { tint: 0xc8b484, cell: 0.027 })
  S.statue(m, 'lady', S.figure({ dress: 'chiton', seed: 21, head: { veil: true } }), { mat: M.marble, tint: 0xeee4d4, cell: 0.028 })
  S.statue(m, 'toga', S.figure({ dress: 'toga', seed: 12 }), { mat: M.marble, tint: 0xf0e8da, cell: 0.028 })
  m.proto('base', [{ far: 60, build: (g) => S.pedestal(g, 0.95, 1.5, 0.95, { mat: M.marble, tint: 0xeee5d6 }) }, { build: (g) => g.use(M.marble, 0xeee5d6).box(0, 0, 0, 0.95, 1.5, 0.95) }], { solid: 'box' })
  for (const [x, z, yaw, k] of [[14.4, -24, -PI / 2, 'cuirass'], [14.4, -12, -PI / 2, 'cuirass'], [14.4, 0, -PI / 2, 'lady'], [14.4, 12, -PI / 2, 'cuirass'], [14.4, 24, -PI / 2, 'toga'], [-15, 23.6, PI, 'toga'], [-7, 23.6, PI, 'cuirass']]) m.instance('base', x, Y, z, yaw).instance(k, x, Y + 1.5, z, yaw + rand.range(-0.15, 0.15), { scale: 1.12 })
  for (const x of [-8.8, -5.2, 5.2, 8.8]) m.instance(x > 0 ? 'toga' : 'lady', -11.6 - 4.75, Y + 2.16, zc - x, PI / 2, { scale: 1.05 })
  m.zone('Philadelphion', [[-23, -32], [23, -32], [23, 32], [-23, 32]], -3, 40)
  m.stop('philadelphion', { title: 'Philadelphion', x: 9, y: Y, z: -22, yaw: PI + 0.5, pitch: 0.12, note: 'Here the avenue divides: left to the Golden Gate, right to the church of the Holy Apostles.' })
  m.stop('tetrarchs', { title: 'The Tetrarchs', x: -5.2, y: Y, z: -8.6, yaw: -PI / 2 + 0.35, pitch: 0.22, note: 'These embracing emperors in porphyry are now built into a corner of San Marco in Venice; a missing foot was dug up nearby.' })
}
