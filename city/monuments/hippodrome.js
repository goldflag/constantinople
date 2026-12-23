// The Hippodrome of Constantinople, c. AD 1000.
//
// Frame: long axis along Z, starting gates at −Z (north-north-east), sphendone at +Z, Great Palace at +X. y = 0 is the track.
//
// Sources: J.-C. Golvin & F. Fauquet, "L'hippodrome de Constantinople. Essai de restitution architecturale du dernier état
// du monument", AnTard 15 (2007); G. Dagron, L'hippodrome de Constantinople (2011); S. Casson, Preliminary Report upon the
// Excavations carried out in the Hippodrome (1928); C. Mango in Müller-Wiener, Bildlexikon (1977); Constantine VII,
// De Ceremoniis I.68–73; Niketas Choniates, De signis; Parastaseis.
// Fixed by remains: axis and width, the curve and its substructure, the three monuments of the euripus.
// Conjecture: number of rows, order of the promenade, everything about the Kathisma and the front of the gates, which statue
// stood where. State of the building: still in use for races around 1000, but no longer kept up everywhere.
import { PI, cos, random, sin } from '../kit/geom.js'
import { cavea, caveaColliders, colIn, colOut, sphendoneColliders, S } from './imperial/cavea.js'
import { euripus, E } from './imperial/euripus.js'
import { arena, trackHeight } from './imperial/arena.js'
import { G, gallery } from './imperial/gallery.js'
import { K, kathisma } from './imperial/kathisma.js'
import { C, carceres } from './imperial/carceres.js'
import { props } from './imperial/props.js'
import { stands } from './imperial/stands.js'
import { pedestal } from './imperial/stone.js'
import { groundOf } from './palace/ground.js'
import { weld } from './palace/weld.js'

export default function build(m) {
  cavea(m), euripus(m), arena(m), props(m), gallery(m), kathisma(m), carceres(m), stands(m)
  const r = random(5), L = S.bay, ground = groundOf('hippodrome')
  const present = { 1: [], '-1': [] }
  for (const s of [1, -1]) for (let i = 0; i < 44; i++) {
    if (s > 0 && K.bays.includes(i)) continue
    present[s].push(i)
    const z = s > 0 ? S.z1 - i * L : S.z0 + i * L, yaw = (s * PI) / 2, put = (n) => m.instance('s-' + n, 0, 0, z, yaw)
    const mid = z - (s * L) / 2, low = (s > 0 && mid > 70) || (s < 0 && mid > 118), hall = s > 0 && i >= G.first && i <= G.last
    const seats = s > 0 && i === G.gate ? 'gate' : s > 0 && i === G.slot ? 'mouth' : i % 6 === 2 ? 'vom' : i % 11 === 5 ? 'gate' : 'seats' + (1 + r.int(4))
    put(seats), put('prom' + (1 + r.int(2))), put('upper' + (1 + r.int(3)))
    // where the ground outside is higher than the floor of the vault, the arch is walled up
    const vault = r.pick(low ? ['h-open', 'h-blocked', 'h-shop'] : ['g-open', 'g-blocked', 'g-shop', 'g-blocked', 'g-stair']), floor = low ? -2.6 : -0.1
    const buried = vault.endsWith('open') && [53, 56, 59, 61].some((q) => [0.2, 0.5, 0.8].some((t) => ground(s * q, z - s * t * L) > floor))
    put(hall ? 'g-gallery' : buried ? vault.replace('open', 'blocked') : vault)
    if (low) put(r.pick(['l-open', 'l-blocked', 'l-stair']))
    for (const q of [colIn, colOut]) for (const t of [0.25, 0.75]) m.instance('prom-column', s * q, S.promY, z - s * t * L, r() * 6)
  }
  for (let i = 0; i < 20; i++) {
    const a = -PI / 2 + i * S.arc, put = (n) => m.instance('c-' + n, 0, 0, S.z1, a)
    put(i % 5 === 2 ? 'vom' : r.int(4) < 2 ? 'seats2' : 'seats3'), put('prom' + (1 + r.int(2))), put('upper' + (1 + r.int(3))), put(r.pick(['h-open', 'h-blocked', 'h-open', 'h-shop'])), put(r.pick(['l-open', 'l-blocked', 'l-open', 'l-stair']))
    for (const t of [1, 3, 5]) { const b = a + (t / 6) * S.arc; m.instance('prom-column', sin(b) * colOut, S.promY, S.z1 + cos(b) * colOut, b) }
  }
  caveaColliders(m, { side: 1, bays: present[1], gates: [G.gate], mouths: [G.slot] })
  caveaColliders(m, { side: -1, bays: present[-1] })
  sphendoneColliders(m)
  // outer walls: west and curve, and the east side outside the gallery
  m.collide((g) => {
    const wall = (a, b, y0) => g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], S.promY, b[1]], [a[0], S.promY, a[1]])
    wall([-S.outer, S.z0], [-S.outer, S.z1], -8)
    wall([S.outer, S.z1], [S.outer, K.z + K.w], -10), wall([S.outer, K.z - K.w], [S.outer, S.z1 - G.first * L], -3), wall([S.outer, S.z1 - (G.last + 1) * L], [S.outer, S.z0], -3)
    for (let i = 0; i < 40; i++) { const p = (k) => { const a = -PI / 2 + (k * PI) / 40; return [sin(a) * S.outer, S.z1 + cos(a) * S.outer] }; wall(p(i), p(i + 1), -17) }
  })
  // marbles and bronzes between the columns of the promenade: the figures of the starting gates and the euripus once more, on bases of their own
  m.proto('pr-base', [{ far: 40, build: (g) => pedestal(g, 0.85, 0.85, 0.8) }, { far: 230, build: (g) => pedestal(g, 0.85, 0.85, 0.8, { level: 2 }) }], { shadow: 2, solid: 'box', solidScale: 0.9 })
  const figures = [['car-orator', 1.14], ['car-matron', 1.14], ['car-emperor', 1.14], ['eur-athlete', 0.86], ['car-senator', 1.14], ['eur-herakles', 0.52]]
  const figure = (x, z, yaw) => {
    const [n, scale] = r.pick(figures), own = n.startsWith('car')
    if (own) m.instance('pr-base', x, S.promY, z, yaw)
    m.instance(n, x, S.promY + (own ? 0.79 : 0), z, yaw, { scale })
  }
  for (const s of [1, -1]) for (const i of present[s]) if (i % 3 === 1 && r() < 0.8) figure(s * 58.35, s > 0 ? S.z1 - i * L : S.z0 + i * L, (-s * PI) / 2)
  for (let i = 1; i < 20; i += 2) { const a = -PI / 2 + i * S.arc; if (r() < 0.85) figure(sin(a) * 58.4, S.z1 + cos(a) * 58.4, a + PI) }

  // things left about on a day without races
  const put = (n, x, z, yaw = 0, o) => m.instance(n, x, trackHeight(x, z), z, yaw, o)
  put('chariot', -9.5, -193, 0.4), put('chariot', 13.2, -190.5, -0.25), put('chariot', 15.8, -191.2, -0.1)
  for (const [n, x, z, yaw] of [['hay', -34, -196.5, 1], ['hay', -32.4, -195.2, 2], ['planks', 33.5, -195, 1.4], ['planks', 38.6, -160, 0.05], ['bench', -37.5, -188, 1.6], ['jar', -36.4, -189.6, 0], ['jar', -36.8, -190.2, 1], ['rubbish', 38.6, 96, 0], ['rubbish', -38.4, 60, 2], ['rubbish', 37.8, 141, 1]]) put(n, x, z, yaw)
  const east = (n, i, dx, zz, yaw = 0) => m.instance(n, zz, 0.01, S.z1 - i * L - dx, yaw)
  for (const [n, i, dx, z, yaw] of [['hay', 24, 5, 54.6, 1], ['bench', 27, 3.4, 59.4, 0], ['jar', 27, 6.2, 53.9, 0], ['jar', 27, 6.7, 54.1, 1], ['jar', 28, 1.2, 54, 2], ['planks', 29, 5, 54.3, 0.05], ['hay', 31, 5.6, 54.5, 2], ['chariot', 37, 5, 56, 0.1], ['hay', 38, 3, 54.6, 0], ['bench', 39, 4, 53.9, 0], ['jar', 36, 2.2, 53.9, 0], ['planks', 41, 4, 59.2, 0]]) east(n, i, dx, z, yaw)

  // interior light: the gallery with the passage and the stair
  m.volume([39, -0.8, S.z1 - (G.last + 1) * L - 0.8], [62.6, 10.6, S.z1 - G.first * L + 0.8], 1.1)
  const at = (i, dx) => S.z1 - i * L - dx
  m.lamp(52.35, 2.0, at(G.stair, 4.4), 9).lamp(52.35, 7.3, at(G.stair, 14.5), 9).lamp(46.5, 1.9, at(G.gate, L / 2), 7)

  for (const [n, p] of m.protos) if (!p.instances.length) m.protos.delete(n)

  // ------------------------------------------------ visitor information
  m.zone('Hippodrome, starting gates', [[-S.outer, C.R - 1], [S.outer, C.R - 1], [S.outer, -199.5], [-S.outer, -199.5]])
  m.zone('Kathisma, the emperor’s box', [[37.4, K.z - K.w], [S.outer, K.z - K.w], [S.outer, K.z + K.w], [37.4, K.z + K.w]], 4)
  const D = [[-S.outer, -200], [S.outer, -200], [S.outer, S.z1]]
  for (let i = 1; i < 16; i++) { const a = PI / 2 - (PI * i) / 16; D.push([sin(a) * S.outer, S.z1 + cos(a) * S.outer]) }
  m.zone('Hippodrome', [...D, [-S.outer, S.z1]])
  m.stop('gates', { title: 'Hippodrome: the starting gates', x: 5, y: 0.3, z: -236, yaw: PI + 0.2, pitch: 0.1, note: 'Twelve gates opened on to the track, with a passage in the middle. Chariots still raced here around the year 1000, on far fewer days than in the sixth century.' })
  m.stop('track', { title: 'The track', x: 14, y: 0, z: -140, yaw: PI + 0.12, pitch: 0.06, note: 'The arena was about 80 metres wide. A race was seven laps round the euripus, some 2.5 kilometres.' })
  m.stop('horses', { title: 'The gilded horses', x: 6, y: 0, z: -172, yaw: 0.15, pitch: 0.2, note: 'Four gilded horses stood above the gates. They are usually identified with the horses taken to Venice in 1204.' })
  m.stop('theodosius', { title: 'Obelisk of Theodosius', x: 7.6, y: 0, z: -38, yaw: -0.6, pitch: 0.28, note: 'Cut for Thutmose III in the fifteenth century BC and raised here in 390. The marble base shows the emperor and his court in the imperial box.' })
  m.stop('serpents', { title: 'The Serpent Column', x: -2.6, y: E.top, z: -6.6, yaw: 0.42, pitch: 0.2, note: 'Three bronze snakes from the monument set up at Delphi after the victory over Persia at Plataea in 479 BC. The golden tripod was lost long before; the heads were still in place.' })
  m.stop('masonry', { title: 'The obelisk of Constantine VII', x: 9, y: 0, z: 42, yaw: -0.5, pitch: 0.3, note: 'An obelisk of masonry. Constantine VII had it covered with plates of gilded bronze in the tenth century.' })
  m.stop('sphendone', { title: 'The sphendone', x: 0, y: S.promY, z: S.z1 + 59.4, yaw: 0, pitch: -0.12, note: 'The curved end stands on vaults built out over the slope. They still hold up the ground today.' })
  m.stop('seats', { title: 'In the seats', x: -52.6, y: S.walkY + 1.2 + 0.8, z: -20, yaw: PI / 2 + 0.2, pitch: -0.06, note: 'Some rows have lost their marble and grass grows in the joints. The middle walk could be reached from stairs in the vaults below.' })
  m.stop('gallery', { title: 'Under the seats', x: 57, y: 0, z: at(28, 4), yaw: 0, pitch: 0.02, note: 'The vaults below the seats held stables, stores and workshops. A stair leads up from here to the middle walk.' })
  m.stop('kathisma', { title: 'The emperor’s box', x: 41.4, y: K.floor + 0.1, z: K.z - 2.2, yaw: -PI / 2 - 0.2, pitch: -0.05, note: 'The Kathisma belonged to the Great Palace and had no door to the public seats. The emperor watched and was acclaimed from here. Its design is conjecture.' })
  weld(m)
}
