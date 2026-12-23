// The smaller churches and monasteries of the city, each at its own site: nine building types in brick, banded masonry and rubble, set in walled yards.
// World coordinates: this model stands at 0, 0, 0 and takes place, level and heading of every church from data/sites.json.
import { PI, abs, cos, max, min, random, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as Y from './churches/court.js'
import * as Fit from './churches/fittings.js'
import { art, cross } from './churches/cross.js'
import { basilica, furnish } from './churches/basilica.js'
import { rotunda, spring } from './churches/round.js'
const { M, P, put } = L
const BRICK = [M.brick, 0xf0dccc], BANDS = [M.bands, 0xf0e2cf], RUB = [M.rubble, 0xeadcc6], OCHRE = [M.plaster, 0xf0dfc2]

const domed = (o) => (m) => L.bundle(m, o.id, (f) => {
  const c = cross(f, o)
  L.shell(f, 'church', { far: 330 }, c.shell)
  f.part('inside', { interior: true }, (g) => { c.inside(g); c.furnish(g) })
  f.part('sky', { near: 1440 }, c.sky)
  return { ...c, bulk: c.sky, stand: c.X - 1.1, nave: [[0, c.ZW + 1.4], [0, c.X - 1.2], [0, 0], [0, -c.X + 1.2]] }
})
const ring = (o) => (m) => L.bundle(m, o.id, (f) => {
  const c = rotunda(f, o)
  L.shell(f, 'church', { far: 330 }, c.shell)
  f.part('inside', { interior: true }, (g) => { c.inside(g); c.furnish(g) })
  f.part('sky', { near: 1440 }, c.sky)
  return { ...c, bulk: c.sky, side: o.round ? 0 : 0.35, stand: c.R1 + (o.round ? -0.15 : 0.9), nave: [[0, c.R1 + 1], [c.R1 * 0.62 + 0.75, c.R1 * 0.72 + 0.75], [c.R1 + 1, 0]] }
})
const long = (o, f2) => (m) => L.bundle(m, o.id, (f) => {
  const paint = M.fresco
  let k = null
  const o2 = { holes: true, court: false, near: 330, conch: (g) => put(f, g, art.mother(f, paint), 0, k.hs, k.ZE, 0, { scale: [k.r, k.r, k.r] }), ...o }
  o2.apse = { conch: [M.fresco, 0x7c9cc0], ...o.apse }
  k = basilica(f, o2)
  furnish(f, o2, k, f2)
  f.part('panels', { interior: true }, (g) => { // medallions over the columns
    for (const s of [-1, 1]) for (let i = 1; i <= o.n; i++) {
      const z = o.z0 + i * k.s
      if (i < o.n && k.HL - k.A0 > 1.1) put(f, g, art.medal(f, (i + (s > 0 ? 2 : 0)) % 4, paint), s * (o.nw - (o.nt ?? 0.68) / 2 - 0.012), (k.A0 + k.HL) / 2 + 0.2, z + k.s / 2, s > 0 ? -PI / 2 : PI / 2, { scale: [0.42, 0.42, 0.42] })
    }
  })
  return { ...k, bulk: (g) => g.box(0, 0, (k.ZE + k.west) / 2, 2 * k.XO, k.HL, k.west - k.ZE).box(0, 0, k.ZE - k.r * 0.45, 1.8 * k.r, k.HA, k.r * 1.1), box: [[-k.XO - 1.1, -1, k.east - 0.9], [k.XO + 1.1, k.top + 1, k.west + 1]], stand: k.ZW - 2.2, nave: [[0, k.ZW + 1.4], [0, k.ZW - 2], [o.nw * 0.5, 0], [0, o.z0 + (f2.d ?? 5) + 1.2]] }
})

const drum = (n, h, outer, o = {}) => ({ n, h, outer, ...o })
const TYPES = {
  // four columns under a tall brick drum with a rippling eave
  xa: domed({ id: 'xa', r: 1.95, b: 1.5, e: 1.6, d: 2.4, h: 3.2, w: 0.3, t: 0.7, wall: BRICK, shafts: [M.verde], slim: true, drum: drum(8, 2.3, BRICK), dado: [{ h: 0.95, w: 1, mats: [M.proconnesian, M.rosso, M.proconnesian] }], floor: 'opus', steps: 2, lamps: 1.1 }),
  // cross-domed church of the 8th and 9th centuries
  xc: domed({ id: 'xc', r: 2.85, b: 2.0, e: 2.0, d: 3.0, h: 3.7, w: 0.46, t: 0.9, dt: 0.65, piers: true, gable: 'tile', roof: [M.rooftile, 0xffffff], wall: BANDS, drum: drum(10, 2.2, BRICK), dado: [{ h: 1.2, w: 1.1, mats: [M.proconnesian, M.proconnesian, M.verde] }], floor: 'opus', steps: 2, first: 1, lamps: 1.4 }),
  // large imperial foundation under lead, mosaic inside
  xd: domed({ id: 'xd', r: 3.8, b: 2.4, e: 2.4, d: 3.4, h: 4.4, w: 0.5, t: 1.0, dt: 0.75, piers: true, wall: BRICK, cornice: 'marble', paint: M.mosaic, vault: [M.goldmosaic, 0xffffff], conch: [M.goldmosaic, 0xffffff], drum: drum(12, 3.0, BRICK, { ripple: 0.26 }), floor: 'opus', steps: 3, lamps: 2, canopy: true, door: [1.7, 3.0] }),
  // single nave with a dome
  ha: domed({ id: 'ha', hall: true, r: 2.3, b: 0.4, e: 1.15, d: 2.2, h: 3.7, w: 0.3, t: 0.75, piers: true, wall: BRICK, drum: drum(8, 2.2, BRICK), dado: [{ h: 0.9, w: 1.1, mats: [M.proconnesian] }], steps: 2, lamps: 1.1 }),
  hb: domed({ id: 'hb', hall: true, r: 1.9, b: 0.35, e: 1.1, d: 0, h: 3.0, w: 0.3, t: 0.7, piers: true, gable: 'tile', roof: [M.rooftile, 0xf0e0d2], wall: RUB, drum: drum(8, 1.7, BRICK, { cap: [M.rooftile, 0xf2e2d6] }), dado: [{ h: 0.7, w: 1.2, mats: [M.limestone] }], steps: 1, first: 3, lamps: 1 }),
  // timber-roofed basilicas, small, middling and large
  bs: long({ id: 'bs', nw: 2.75, aw: 1.9, nt: 0.5, t: 0.7, z0: -9, z1: 4, n: 5, col: { h: 3.0, r: 0.19, shafts: [M.proconnesian], kind: 'ionic' }, clear: 2.0, narthex: 2.4, door: [1.4, 2.6], wall: RUB, inner: [M.plaster, 0xeadcc3], apse: { r: 1.9, h: 3.4 }, dado: false, sideDoor: false, band: 'scroll' }, { d: 3.2, lamps: 2, templon: { n: 2, h: 2.4, shaft: M.proconnesian }, altar: { size: 1.7, h: 3.4, w: 1.1 } }),
  bm: long({ id: 'bm', nw: 3.7, aw: 2.7, nt: 0.6, t: 0.8, z0: -12, z1: 6.5, n: 6, col: { h: 3.9, r: 0.26, shafts: [M.verde, M.proconnesian], kind: 'corinthian' }, clear: 2.6, narthex: 3.2, door: [1.7, 3.1], wall: BANDS, inner: [M.plaster, 0xeadfc9], apse: { r: 2.65, h: 4.5 }, floor: 'opus', dado: [M.proconnesian, M.verde, M.proconnesian, M.rosso] }, { d: 4.2, lamps: 3, templon: { n: 4, h: 2.7 }, altar: { size: 2.1, h: 4 } }),
  bl: long({ id: 'bl', nw: 5.4, aw: 4.0, nt: 0.68, t: 0.9, z0: -21, z1: 7, n: 9, col: { h: 5.0, r: 0.34, shafts: [M.proconnesian, M.verde], kind: 'corinthian' }, clear: 3.4, narthex: 4.0, door: [2, 3.6], wall: BANDS, inner: [M.plaster, 0xeadfc9], apse: { r: 4.0, h: 6.2, sides: 5, conch: [M.goldmosaic, 0xffffff] }, floor: 'opus', dado: [M.proconnesian, M.verde, M.proconnesian, M.rosso], synthronon: 3 }, { d: 5.4, lamps: 4, ambo: -6 }),
  // martyr shrines: a round one with a columned ring, a six-sided one on piers
  ro: ring({ id: 'ro', r: 4.3, n: 12, round: true, a: 2.5, h: 3.9, t: 0.95, columns: [M.verde], wall: BANDS, drum: drum(12, 2.6, BRICK, { tight: true }), centre: 'altar', apse: 2.1, paint: M.mosaic, vault: [M.goldmosaic, 0xffffff], conch: [M.goldmosaic, 0xffffff], reveal: [M.marble, 0xeee6d7], lamps: 1.6 }),
  he: ring({ id: 'he', r: 3.6, n: 6, a: 2.2, h: 3.6, t: 0.85, columns: null, wall: BRICK, drum: drum(12, 2.4, BRICK, { tight: true }), centre: null, apse: 1.8, paint: M.fresco, lamps: 1.3 }),
}
// id, type, half width and half length of the plot, options: open (can be entered), s scale, tint, cells, monastery things, title, note
const LIST = [
  ['all-saints', 'xd', 12, 18, { open: 1, title: 'All Saints', note: 'Leo VI built it beside the Holy Apostles, for his first wife Theophano by one account. Its form is not known.' }],
  ['theotokos-chalkoprateia', 'bl', 17, 33, { open: 1, court: 1, title: 'Theotokos of the Chalkoprateia', note: 'Basilica of the 5th century in the old quarter of the coppersmiths. It kept the belt of the Virgin.' }],
  ['hodegetria', 'he', 10, 17, { open: 1, centre: 'sc-spring', monks: 1, title: 'Hodegon monastery', note: 'Home of the Hodegetria, the icon that led the processions of the city. The blind came to wash at its spring.' }],
  ['st-lazarus', 'ha', 9, 14, { monks: 1, title: 'St Lazarus', note: 'Monastery of Leo VI, who brought relics of Lazarus here from Cyprus around 900.' }],
  ['st-demetrius-acropolis', 'xa', 7, 11, { tint: 0xf6ece2, title: 'St Demetrius on the Acropolis', note: 'A church near the northern tip of the city. Place and form are guesses.' }],
  ['st-menas', 'bm', 10, 17, { title: 'St Menas', note: 'Said to stand on the site of an ancient temple of Poseidon. Its form is a guess.' }],
  ['st-anastasia', 'bm', 11, 20, { open: 1, tint: 0xfaf0e6, s: 1.06, title: 'St Anastasia', note: 'Gregory of Nazianzus preached here around 380. Basil I later gave the church a stone roof.' }],
  ['forty-martyrs', 'bm', 13, 22, { s: 1.14, court: 1, title: 'Forty Martyrs', note: 'On the main street near the Bronze Tetrapylon. Its form is a guess.' }],
  ['st-panteleemon', 'bs', 9, 15, { title: 'St Panteleemon', note: 'In the quarter named after Narses. Its form is a guess.' }],
  ['st-irene-perama', 'bm', 12, 22, { s: 1.1, court: 1, tint: 0xf2e8dc, title: 'St Irene at the Perama', note: 'Beside the ferry landing on the Golden Horn. Its form is a guess.' }],
  ['theotokos-kyriotissa', 'xc', 10, 17, { open: 1, title: 'Theotokos Kyriotissa', note: 'The Kalenderhane mosque of about 1200 replaced an older church on this spot. This one stands for that older church.' }],
  ['st-theodore-vefa', 'xa', 7.5, 11, { open: 1, title: 'St Theodore', note: 'The later Vefa mosque keeps a cross-in-square church of the 10th or 11th century, with four columns under the dome.' }],
  ['st-laurentius', 'bm', 12, 22, { s: 1.1, tint: 0xefe2d2, title: 'St Laurence', note: 'Founded by the empress Pulcheria in the 5th century. Its form is a guess.' }],
  ['st-isaiah', 'hb', 7, 11, { title: 'St Isaiah', note: 'On the slope down to the Golden Horn. Its form is a guess.' }],
  ['st-theodosia', 'xd', 12, 17, { open: 1, tint: 0xf7ece2, title: 'St Theodosia', note: 'The tall church survives as the Gul mosque. Scholars date it anywhere from the 9th to the 12th century.' }],
  ['st-euphemia-petrion', 'ha', 8, 13, { monks: 1, tint: 0xf6ead9, title: 'St Euphemia in the Petrion', note: 'Convent inside the walled Petrion. Its form is a guess.' }],
  ['st-john-petra', 'bs', 9, 15, { open: 1, monks: 1, title: 'St John in Petra', note: 'An early monastery of St John the Baptist near the cistern of Aetius. It became famous for its library in later centuries.' }],
  ['sts-peter-mark', 'xc', 8, 10, { open: 1, s: 0.8, tint: 0xf2e6d8, title: 'Church by the Blachernae shore', note: 'A small cross-domed church of the 9th century still stands here as the Atik Mustafa Pasha mosque. Its dedication is uncertain.' }],
  ['st-thekla', 'hb', 5.5, 8, { open: 1, title: 'St Thekla', note: 'Small church near the Blachernae. The emperor Isaac I rebuilt it in the 11th century.' }],
  ['st-george-charisius', 'bm', 10, 17, { tint: 0xf4e4d0, title: 'St George at the Gate of Charisius', note: 'Early church on the highest hill of the city, where the Mihrimah mosque now stands.' }],
  ['st-romanos', 'bs', 9, 15, { tint: 0xf7ecdc, title: 'St Romanos', note: 'It gave its name to the nearby gate in the land walls.' }],
  ['st-anna-deuteron', 'bs', 9, 16, { tint: 0xefe0cc, title: 'St Anna in the Deuteron', note: 'Justinian built a church of St Anna in this quarter. Its form is a guess.' }],
  ['st-andrew-krisei', 'xc', 10, 16, { open: 1, monks: 1, title: 'St Andrew in Krisei', note: 'Convent of the martyr Andrew, killed for defending icons in the 8th century. The later mosque keeps parts of an older church.' }],
  ['dalmatos', 'bs', 9, 15, { monks: 1, title: 'Monastery of Dalmatos', note: 'The oldest monastery of the city, founded in the 380s.' }],
  ['st-mamas-xylokerkos', 'hb', 8, 13, { monks: 1, tint: 0xf6ead8, title: 'St Mamas', note: 'Symeon the New Theologian was abbot here from about 980 and rebuilt the monastery.' }],
  ['karpos-papylos', 'ro', 12, 15, { open: 1, title: 'Sts Karpos and Papylos', note: 'Martyr church of about 400, a domed ring like the Holy Sepulchre. Its round vaulted basement survives.' }],
  ['gastria', 'ha', 8.5, 12, { open: 1, monks: 1, title: 'Monastery of Gastria', note: 'The empress Theodora, who restored the icons in 843, was buried in this convent with her daughters.' }],
  ['st-diomedes', 'xc', 9, 15, { s: 0.92, monks: 1, title: 'St Diomedes', note: 'The story goes that the young Basil I slept on its steps the night he came to the city. He later rebuilt it.' }],
  ['theotokos-rhabdos', 'xa', 8, 13, { open: 1, tint: 0xf8eee4, title: 'Theotokos of the Rhabdos', note: 'Named after the rod of Moses, which was said to have been brought ashore here.' }],
  ['st-akakios', 'bm', 10, 17, { tint: 0xf8eada, title: 'St Akakios', note: 'Old church by the Marmara harbours, restored by Basil I.' }],
  ['st-thomas-amantiou', 'bm', 10, 18, { title: 'St Thomas in Amantiou', note: 'Burnt in the early 10th century and rebuilt by Leo VI, who preached at its opening.' }],
  ['st-julian-perdix', 'ha', 8, 13, { tint: 0xf4e6d8, title: 'St Julian', note: 'Near the Harbour of Julian. Its form is a guess.' }],
  ['pege', 'xd', 13, 21, { open: 1, s: 0.94, monks: 1, spring: 1, title: 'Theotokos of the Spring', note: 'Pilgrims came out of the city to its healing spring. The Bulgarians burnt it in 924 and it was soon rebuilt.' }],
  ['kosmidion', 'bm', 12, 20, { open: 1, s: 1.08, monks: 1, title: 'Kosmidion', note: 'Shrine of the healing saints Kosmas and Damian. The sick slept in the church and hoped for a cure in their dreams.' }],
  ['chalcedon-euphemia', 'bm', 8.5, 28, { court: 1, move: [6, -2], title: 'St Euphemia of Chalcedon', note: 'The great church council of 451 met in her church. Its remains have not been found.' }],
  ['acropolis-orphanage', 'bl', 33, 28, { open: 1, monks: 1, tint: 0xf8efe4, title: 'Orphanage of St Paul', note: 'The great orphanage on the acropolis, with its church of Peter and Paul. It housed orphans, the old and the blind. Its plan is not known.' }],
  ['st-euphemia', 'he', 23, 21, { open: 1, s: 1.3, centre: 'sc-shrine', title: 'St Euphemia by the Hippodrome', note: 'A six-sided hall in the 5th-century palace of Antiochos, later a church. The relics of Euphemia came back here in 796.' }],
]
/** Way from the street into every church that can be entered, as world points [x, z] at height y. Used by tools/routes.mjs. */
export const routes = {}

export default function build(m, site, sites) {
  const at = Object.fromEntries((sites ?? []).map((s) => [s.id, s])), kits = {}
  yardKit(m)
  for (const [id, type, hx, hz, o] of LIST) {
    const p = at[id]
    if (!p) continue
    const c = (kits[type] ??= TYPES[type](m)), s = o.s ?? 1, [u, v] = o.move ?? [0, 0] // move: shifts the plot inside its site, clear of the lanes
    place(L.frame(m, { x: p.x + u * cos(p.yaw) + v * sin(p.yaw), y: p.y, z: p.z - u * sin(p.yaw) + v * cos(p.yaw), yaw: p.yaw, tag: id + '-' }), id, type, c, s, hx, hz, o)
  }
}
/** Walls, gates and garden things, made once. */
function yardKit(m) {
  for (const [k, wall] of [['rub', RUB], ['ochre', OCHRE], ['band', BANDS]]) {
    L.bundle(m, `yw-${k}`, (f) => Y.walls(f, 'w', { x0: 0, x1: 3, z0: -9, z1: 0, h: 2.6, skip: 'nse', wall }), { far: 60, plain: 260, end: 1200, sky: false })
    L.bundle(m, `yg-${k}`, (f) => Y.walls(f, 'w', { x0: -2, x1: 2, z0: -9, z1: 0, h: 2.6, skip: 'nse', wall, gates: { w: [{ x: 2, w: 1.7, h: 2.2 }] } }), { far: 60, plain: 260, end: 1200, sky: false })
  }
  const small = { far: 60, plain: 180, coarse: false }
  const plain = (fn, hull) => (g) => { const s = g.solid; g.solid = false; fn(g); g.solid = s; if (s) g.collider(() => hull(g)) }
  L.piece(m, 'sc-well', small, plain((g) => L.wellhead(g, 0.55, 0.85), (g) => g.lathe([[0.75, 0], [0.75, 0.9], [0, 0.9]], { seg: 8 })))
  L.piece(m, 'sc-semantron', small, (g) => L.semantron(g))
  L.piece(m, 'sc-bed', small, plain((g) => Y.bed(g, -1.8, -2.4, 1.8, 2.4), (g) => g.box(0, 0, 0, 3.6, 0.3, 4.8)))
  L.piece(m, 'sc-vines', small, plain((g) => Y.bed(g, -1.8, -2.6, 1.8, 2.6), (g) => { for (let z = -2; z < 2.2; z += 1.3) g.box(0, 0, z, 3.4, 1.2, 0.3) }))
  L.piece(m, 'sc-spring', small, (g) => spring(m, g, 1.3))
  L.piece(m, 'sc-shrine', { interior: true, plain: 0, far: 90 }, (g) => { // reliquary under a canopy
    g.collidable(() => g.use(M.marble, 0xece4d4).lathe([[1.9, 0], [1.9, 0.15], [1.6, 0.15], [1.6, 0.3], [0, 0.3005]], { seg: 32, crease: 0.4 }))
    g.at(0, 0.3, 0, () => L.altar(m, g, { size: 2.0, h: 4.2, w: 1.15, d: 0.8, shaft: M.gilt, dome: true, clothTint: 0x5b2f63 }))
    g.use(M.gilt, 0xf4e3b8).box(0, 1.36, 0, 0.8, 0.36, 0.42, { bevel: 0.02 }).box(0, 1.72, 0, 0.84, 0.05, 0.46, { bevel: 0.015 })
    L.candlestick(m)
    for (const s of [-1, 1]) { put(m, g, 'candlestick', s * 1.35, 0.3, 0.9); L.lampAt(m, g, s * 1.35, 1.85, 0.9, 3) }
  })
  L.column(m, 'sc-court', { h: 3.2, r: 0.22, shaft: M.proconnesian, kind: 'byzantine' })
}
function place(f, id, type, c, s, hx, hz, o) {
  const r = random(id.length * 31 + (hx * 10 | 0)), X = hx - 0.3, z0 = -hz + 0.3, z1 = hz - 0.3, zc = min(z0 + 1.3 - c.east * s, z1 - 3 - c.west * s), front = zc + c.west * s, sc = [s, s, s], tint = o.tint ?? 0xffffff
  const wall = type === 'xd' || type === 'bl' || type === 'he' ? 'band' : type === 'hb' || type === 'bs' || r() < 0.5 ? 'rub' : 'ochre', court = o.court && z1 - front > 8, gx = court ? 0 : r.range(-0.25, 0.25) * hx, deep = z1 - front
  f.part('place', {}, (g) => {
    put(f, g, type, 0, 0, zc, 0, { scale: sc, tint, solid: !!o.open })
    put(f, g, type + '-in', 0, 0, zc, 0, { scale: sc, solid: !!o.open, lamps: !!o.open })
    if (!o.open) g.collider(() => g.at(0, 0, zc, 0, () => c.bulk(g), { scale: sc })) // shut: plain volumes are enough to stop a walker
    if (!o.open) for (const [x, z, w, h, t, q = 0] of c.doors) g.at(x * s, 0, zc + z * s, q, () => L.leaves(f, g, w * s, h * s, -t * 0.3 * s, 0))
    // wall round the plot
    const run = (side, q, a, b) => { const n = max(1, Math.round((b - a) / 3)), k = (b - a) / n; L.face(g, side, q, a, b, () => { for (let i = 0; i < n; i++) put(f, g, 'yw-' + wall, i * k, 0, 0, 0, { scale: [k / 3, 1, 1], tint: L.shadeOf(0xffffff, 0.94 + r() * 0.06) }) }) }
    run('n', -X, z0, court ? front : z1)
    run('s', X, z0, court ? front : z1)
    run('e', z0, -X, X)
    if (!court) {
      run('w', z1, -X, gx - 2)
      run('w', z1, gx + 2, X)
      put(f, g, 'yg-' + wall, gx, 0, z1, 0)
    }
    const side = gx > 0 ? -1 : 1 // the side of the yard away from the gate
    if (deep > 4.5) {
      put(f, g, 'sc-well', side * (X * 0.55), 0, front + (deep > 9 ? min(deep * 0.45, deep - 7) : deep * 0.45), r() * 3) // clear of the bed
      for (const q of [-1, 1]) put(f, g, Fit.wallBench(f, 1.8), q * min(X - 1.6, c.half * s * 0.66), 0, front + 0.08)
      if (o.monks) put(f, g, 'sc-semantron', -side * min(X - 1.8, c.half * s * 0.7), 0, front + 1.9, 0.2)
      if (deep > 9) for (const q of [-1, 1]) put(f, g, q === side ? 'sc-vines' : 'sc-bed', q * (X - 2.6), 0, z1 - 3.4)
    }
    // Jars, a broom and a stool by the door, a drain in the yard.
    if (deep > 3.4) { const e = side * min(X - 0.8, c.half * s * 0.92); put(f, g, Fit.jars(f), e, 0, front + 0.62, r() * 0.8 - 0.4); if (r() < 0.7) put(f, g, Fit.cleaning(f), -e, 0, front + 0.1); if (o.monks || r() < 0.4) put(f, g, Fit.stool(f), -e + side * 0.7, 0, front + 0.6, r()) }
    if (o.court) for (const q of [-1, 1]) put(f, g, Fit.drain(f), q * 4.2, -0.026, front + 1.6)
    if (o.centre) put(f, g, o.centre, 0, 0, zc)
    if (o.spring) put(f, g, 'sc-spring', side * 5.6, 0, front + deep * 0.5)
    // cells of the monks along the free flanks
    if (o.monks) {
      const w = 3.4, W = [M.rubble, 0xeaddca], flank = X - c.half * s
      if (flank > 4.9) for (const q of ['n', 's']) Y.cells(f, g, q, (q === 'n' ? -1 : 1) * (X - 0.45), z0 + 0.8, max(1, Math.floor((z1 - z0 - 4) / w)), W, w)
      else if (deep > 8) Y.cells(f, g, side > 0 ? 's' : 'n', side * (X - 0.45), front + 0.8, max(1, Math.floor((deep - 5) / w)), W, w)
    }
  })
  f.part('ground', { solid: true, far: 1000 }, (g) => {
    g.use(o.court ? M.paving : r() < 0.4 ? M.gravel : M.dirt, 0xe9dcc6).quad([-X, -0.03, z1 - 0.2], [X, -0.03, z1 - 0.2], [X, -0.03, z0], [-X, -0.03, z0])
    g.solid = false
    if (!court) g.use(M.paving, 0xe6dac6).quad([gx - 1.1, -0.012, z1 + 0.6], [gx + 1.1, -0.012, z1 + 0.6], [1.1, -0.012, front], [-1.1, -0.012, front])
  })
  if (court) {
    Y.walls(f, 'court', { x0: -X, x1: X, z0: front - 0.4, z1, h: 5.6, t: 0.6, wall: BANDS, skip: 'e', close: c.half * s - 0.2, porch: false, gates: { w: [{ x: X, w: 2.4, h: 2.9 }] } })
    Y.portico(f, 'walk', { x0: -X + 0.6, x1: X - 0.6, z0: front + 0.02, z1: z1 - 0.6, d: 2.8, h: 3.2, col: 'sc-court', sides: 'nsw', goods: { w: [[0, 2.4, 2.9]] }, skip: () => false })
  }
  if (deep > 9) for (const q of [-1, 1]) (gx > 0 ? -1 : 1) === q ? Y.grow(f, q * (X - 2.6) - 1.8, z1 - 6, q * (X - 2.6) + 1.8, z1 - 0.8, 'vines') : Y.grow(f, q * (X - 2.6) - 1.8, z1 - 5.8, q * (X - 2.6) + 1.8, z1 - 1)
  const trees = [[hx > 9 ? 'cypress' : 'laurel', -X + 1.8, z1 - 2, hx > 9 ? 8 : 3.6], ['cypress', X - 1.3, z0 + 1.4, 9], [r() < 0.5 ? 'fig' : 'olive', X - 2.2, front + deep * 0.6, 3.6]].slice(0, hx < 8 ? 2 : 3)
  if (deep < 7.5 && !o.open) trees.splice(0, trees.length, trees[1]) // the front of a shallow yard stays clear for the view
  if (!court) for (const [k, x, z, h] of trees) f.tree(k, x, z, h * r.range(0.8, 1.2))
  if (hx > 18 && !court) { // a plot this wide was a garden
    for (const [k, x, z, h] of [['plane', -0.68, 0.45, 10], ['cypress', 0.72, 0.2, 10], ['cypress', 0.72, -0.25, 9], ['fig', -0.75, -0.3, 4], ['olive', 0.5, -0.72, 4.5], ['laurel', -0.45, -0.75, 4]]) f.tree(k, x * hx, z * hz, h)
    for (const x of [-0.72, -0.5, 0.5, 0.72]) Y.grow(f, x * hx - 1.8, hz * 0.72 - 2.5, x * hx + 1.8, hz * 0.72 + 2.5, abs(x) > 0.6 ? 'vines' : 'greens')
    f.part('garden', {}, (g) => { for (const x of [-0.72, -0.5, 0.5, 0.72]) put(f, g, abs(x) > 0.6 ? 'sc-vines' : 'sc-bed', x * hx, 0, hz * 0.72) })
  }
  f.zone(o.title, L.rect(-X, z0, X, z1))
  if (o.open) {
    const [a, b] = c.box
    f.volume([a[0] * s, a[1], zc + a[2] * s], [b[0] * s, b[1] * s, zc + b[2] * s], type === 'bl' ? 0.9 : type === 'xd' || s > 1.2 ? 0.75 : s > 1 ? 0.7 : 0.58)
    routes[id] = { y: f.at(0, 0)[2], points: [[gx, z1 + 2.5], [gx, z1 - 1.2], [0, front + 0.9], ...c.nave.map(([x, z]) => [x * s, zc + z * s])].map(([x, z]) => f.at(x, z).slice(0, 2)) }
    f.stop(id, { title: o.title, x: (c.side ?? 0.35) * s, y: 0, z: zc + c.stand * s, yaw: -0.05, pitch: 0.16, note: o.note })
  } else { // shut: from the gate in a deep yard, past the arcade in a court, from the corner of a shallow yard along the front
    const near = !court && deep < 7.5, x = court ? 1.4 : near ? (gx > 0 ? -1 : 1) * (X - 1.4) : gx * 0.7, z = z1 - (court ? 4.6 : 1.4)
    f.stop(id, { title: o.title, x, y: 0, z, yaw: near ? Math.atan2(-x * 1.15, z - front + 0.4) : Math.atan2(-x * 0.7, z - front + 3), pitch: near ? 0.24 : 0.14, note: o.note })
  }
}
