// The single wall from the end of the Theodosian lines to the Golden Horn, before Manuel Komnenos (1143–80) moved it west.
// Known: the wall of Heraclius (627) with its three huge hexagonal towers, and in front of it the lower wall of Leo V (813)
// with four small towers, both by the church of Blachernae. The course further south is only inferred (data/geo.json).
import { M } from '../../kit/materials.js'
import { cos, random, sin } from '../../kit/geom.js'
import { D } from './ground.js'
import { Run } from './path.js'
import { inner } from './land.js'
import { blindArches, lay, segments, spolia, wallGate } from './single.js'
import { stairFlight } from './parts.js'
import { register, tower } from './towers.js'
import { geo, ground, heading, wallRun } from './place.js'

/** Mean ground height round a point. */
export const level = (H, x, z, r = 7) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].reduce((t, [a, b]) => t + H(x + a, z + b), 0) / 5

export function blachernae(m, T) {
  const B = geo().walls.blachernae ?? geo().walls.land.blachernae, H = ground(), run = new Run(B.line), theo = wallRun()
  const at = (s) => run.point(s)
  const set = segments(m, 'bl', {
    h: D.height, t: 2, deep: 2.6, looks: [
      {}, { patches: [{ x0: -3.2, x1: 1.8, y0: -9.4, y1: -5.6, mat: M.rubble, tint: 0xece3d4 }], back: [{ x0: -1, x1: 3.6, y0: -7, y1: -3, mat: M.brick, tint: 0xeadccd }] },
      { patches: [{ x0: 0.6, x1: 4.2, y0: -4.6, y1: 0.2, mat: M.brick, tint: 0xeadccd }], extra: spolia(D.height, 6) },
    ],
  })
  T.hex = inner({ shape: 'hexagon', w: 16.4, l: 13.6, top: 8.6, seed: 31, stair: false, slits: [-8.2, -3.4], stone: 0xefe6d6, masonry: { stone: 2.1, courses: 6 }, win: { w: 1.1, h: 1.6, y: 1.1 } })
  register(m, 'hex', T.hex, [80, 380, 1300])
  const main = wallGate(m, 'bl-gate', { h: D.height, t: 2, w: 3.6, dh: 3.8, lines: ['+ΠΟΡΤΑ ΤΩΝ ΒΛΑΧΕΡΝΩΝ'] }), small = wallGate(m, 'bl-postern', { h: D.height, t: 2, w: 2.3, dh: 2.8 })
  const G = { main: { name: 'bl-gate', G: main }, small: { name: 'bl-postern', G: small } }
  const plan = [
    [0, 'oc1'], [41, 'sq2'], [83, 'sq3'], [124, 'oc2'], [165, 'sq1'], [207, 'sq2'], [248, 'pr1'], [289, 'sq3'], [324, 'sq1'], [360.5, 'sq2', 'small'], [385.5, 'sq2'], [422, 'oc1'], [460, 'sq3'], [496, 'oc2'], [528, 'sq1'],
    [553.5, 'sq2', 'small'], [578.5, 'sq2'], [630, 'hex'], [686, 'hex', 'main'], [742, 'hex'], [785, 'sq3'], [run.length - 5.5, 'sq1'],
  ]
  const nodes = plan.map(([s, name, gate], i) => {
    const [x, z] = at(s), k = 0.96 + 0.08 * random(i + 40)()
    return { x, z, y: i ? level(H, x, z) + D.height : theo.W(theo.length), tower: { name, T: T[name], scale: [k, 1, 1], tint: [0xf4ede0, 0xffffff, 0xece4d6][i % 3] }, gate: gate && G[gate], s }
  })
  // Keep the roads level where the gates are.
  const stairs = [{ i: 17, at: 10, flight: { ...T.up, name: 'stair-a' } }]
  const wall = lay(m, set, nodes, { stairs, seed: 5 })

  // Leo's outer wall
  const low = segments(m, 'leo', { h: 7.4, t: 1.25, deep: 2.6, looks: [{}, { patches: [{ x0: -4, x1: 0.4, y0: -6.8, y1: -3.6, mat: M.rubble, tint: 0xece3d4 }], extra: blindArches(7.4) }] })
  const lt = tower({ shape: 'square', w: 6.6, l: 5.6, top: 4.4, foot: -10.2, ground: -7.4, t: 1, seed: 44, stair: false, slits: [-3.4], doorX: 1.8 })
  register(m, 'leo-tower', lt, [60, 260, 900])
  const lg = wallGate(m, 'leo-gate', { h: 7.4, t: 1.25, w: 3.4, dh: 3.1 })
  const pts = [[...run.point(662, 1.5)], [-3277, -3396, 1], [-3264.5, -3428.6, 1, 1], [-3251, -3456.6, 1], [-3240, -3484, 1], [...run.point(785, 3)]]
  lay(m, low, pts.map(([x, z, t, g]) => ({ x, z, y: level(H, x, z) + 7.4, tower: t && { name: 'leo-tower', T: lt }, gate: g && { name: 'leo-gate', G: lg } })), { seed: 8 })

  const g = wall.gates.find((q) => q.name === 'bl-gate'), out = (d, s = 0) => [g.x + sin(g.yaw) * d + cos(g.yaw) * s, g.z + cos(g.yaw) * d - sin(g.yaw) * s]
  const eye = out(20, 2)
  m.stop('blachernae-gate', { title: 'Walls of Blachernae', x: eye[0], y: H(...eye) + 0.03, z: eye[1], yaw: heading(eye, [g.x, g.z]), pitch: 0.18, note: 'Heraclius enclosed the shrine of the Virgin of Blachernae after the Avar siege of 626. Its hexagonal towers are among the largest of the whole circuit. Leo V added the outer wall in 813 against the Bulgarians.' })
  const c = out(16)
  m.zone('Walls of Blachernae', [[c[0] - 60, c[1] - 70], [c[0] + 45, c[1] - 70], [c[0] + 45, c[1] + 60], [c[0] - 60, c[1] + 60]])
  return { wall, nodes, run }
}
export { stairFlight }
