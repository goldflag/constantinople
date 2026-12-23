// Forum Bovis in the Lycus valley, a market square on the southern Mese. Local axes: the Mese comes in at −Z (east) and leaves at +Z.
// Sources: Bauer (1996), 212–15; Müller-Wiener, Bildlexikon (1977), 253–4; Berger, Patria (1988), 348–50; Mango, Développement (1985), 28.
// The square took its name from a colossal bronze ox head, used as a furnace. The Patria say that Heraclius melted it down for coin;
// it is shown here because it explains the name. Shape of the square, porticoes and stalls are conjecture.
import { M } from '../kit/materials.js'
import { PI, random } from '../kit/geom.js'
import * as S from './forums/sculpt.js'
import { one, pavement, podium, podiumCollider } from './forums/monument.js'
import { amphora, basket } from './forums/portico.js'
import { stoa, stoaCourt } from './forums/stoa.js'
import { turned } from './forums/turn.js'
import { faced } from './walls/marble.js'

export default function build(model) {
  const m = turned(model, 0, 0.34), rand = random(610), Y = -0.34
  const kit = stoa(m, 'stoa', { L: 4, D: 7.2, h: 5.4, r: 0.34, steps: 2, drop: 4.5, kinds: ['wall', 'door', 'gate'], shaft: M.marble, tint: 0xe6dac8, kind: 'corinthian', dado: [M.limestone, M.marble], paint: 0xc8a47c, last: 2500, outTint: 0xe0d0b8 })
  const doors = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 'door']).filter(([i]) => i % 3 === f)), none = (a) => Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [a + i, null]))
  // The street of Marcian and the street of the Forty Martyrs end at gates in the long sides.
  stoaCourt(m, kit, [-32, -42, 32, 42], { n: { ...doors(16, 1), ...none(0) }, s: { ...doors(16, 1), ...none(1) }, w: { ...doors(21, 1), 8: 'gate' }, e: { ...doors(21, 0), 8: 'gate' } })
  pavement(m, 'paving', [-39.8, -50, 39.8, 50], Y, { cell: 10, mat: M.paving, tint: 0xf0e4d0, line: M.limestone, lineTint: 0xd8ccb8, band: 0.7 })
  // ---------------------------------------------------------------- the bronze ox head
  S.statue(m, 'ox', S.oxHead(), { lo: [-0.75, -0.62, -0.8], hi: [0.75, 0.75, 0.85], cell: 0.02, tint: 0xc09a68, reach: [26, 80, 240] })
  one(m, 'ox-base', 0, Y, 0, 0, [0, 1].map((l) => [l ? 1e9 : 60, (g) => {
    podium(g, 9, 3, 0.3, 0.5, { level: l, mat: M.limestone, tint: 0xe4d8c4 })
    // Pedestal in coursed blocks round the fire chamber of the furnace
    const w = 4.4, y0 = 1.29, y1 = 2.82, t = 0.7
    g.use(M.marble, 0xe8dcc8).box(0, 0.9, 0, 5.6, 0.22, 5.6, { bevel: l ? 0 : 0.03, skip: 'bottom' }).box(0, 1.12, 0, 5.1, 0.17, 5.1, { bevel: l ? 0 : 0.05, skip: 'bottom' })
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      const holes = k ? [] : [{ x: w / 2, y: y0, w: 1.1, h: 0.62, arch: 1 }]
      g.at(-w / 2, 0, w / 2, 0, () => faced(g.use(M.marble, 0xe0d4c0), w, y0, y1 - y0, t, holes, { L: l, seed: 41 + k, soil: 1.2, back: k === 0, caps: false }))
    })
    if (!l) { // chamber with its brick lining, ash, half-burnt logs, the open iron door; soot above the mouth
      const e = 1.05
      for (const [a, b, c, d] of [[[-e, y0 + 0.02, 1.5], [e, y0 + 0.02, 1.5], [e, y0 + 0.02, -0.6], [-e, y0 + 0.02, -0.6]], [[-e, y0, -0.6], [e, y0, -0.6], [e, y1, -0.6], [-e, y1, -0.6]], [[-e, y0, 1.5], [-e, y0, -0.6], [-e, y1, -0.6], [-e, y1, 1.5]], [[e, y0, -0.6], [e, y0, 1.5], [e, y1, 1.5], [e, y1, -0.6]], [[-e, y1, -0.6], [e, y1, -0.6], [e, y1, 1.5], [-e, y1, 1.5]]]) g.use(M.brick, 0x5a4a42, 0.6, 0.35).quad(a, b, c, d)
      g.use(M.soil, 0x8c8680, 0.9, 0.6).surf(14, 8, (u, v) => { const x = (u - 0.5) * 2, z = 1.45 - v * 1.6; return [x, y0 + 0.03 + 0.16 * (1 - x * x) * Math.sin(PI * v) + 0.02 * Math.sin(u * 23 + v * 17), z] })
      for (const [x, z, a, q] of [[-0.25, 0.9, 1.2, 0.07], [0.2, 0.8, 1.9, 0.08], [0.02, 1.0, 1.55, 0.06], [0.3, 1.15, 0.4, 0.05]]) g.use(M.timber, 0x3a302a, 0.7, 0.7).tube([[x - 0.38 * Math.cos(a), y0 + 0.17, z - 0.38 * Math.sin(a)], [x + 0.38 * Math.cos(a), y0 + 0.24, z + 0.38 * Math.sin(a)]], q, { seg: 7 })
      g.use(M.marble, 0xd8ccb8).box(0, y0 - 0.02, w / 2 + 0.05, 1.5, 0.08, 0.3, { bevel: 0.015, skip: 'bottom' })
      g.at(0.6, y0 + 0.06, w / 2 + 0.03, -0.95, () => {
        g.use(M.iron, 0x3a3430, 0.9)
        for (const s2 of [1, -1]) g.shape([[0, 0], [1.08, 0], [1.08, 0.56], ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * PI; return [0.54 + 0.54 * Math.cos(a), 0.56 + 0.54 * Math.sin(a)] }), [0, 0.56]], [], (x, y) => [x, y, s2 * 0.018], s2 < 0)
        for (const y of [0.12, 0.48]) g.box(0.52, y, 0, 1.06, 0.07, 0.056)
        g.tube([[0.9, 0.36, 0.03], [0.9, 0.36, 0.09], [0.9, 0.24, 0.1], [0.9, 0.22, 0.03]], 0.012, { seg: 5 })
      })
      for (const y of [y0 + 0.2, y0 + 0.56]) g.use(M.iron, 0x3a3430).cyl(0.61, y, w / 2 + 0.03, 0.03, 0.11, { seg: 8 })
      // soot that fades into the marble above the mouth
      const ring = Array.from({ length: 6 }, (_, q) => Array.from({ length: 19 }, (_, i) => {
        const a = PI * (i / 18), v = q / 5, up = Math.sin(a), r = 0.555 + v * (0.12 + 0.36 * up * up + 0.05 * Math.sin(a * 9)), black = (1 - v) ** 1.3 * (0.25 + 0.75 * up), c = (x, y) => Math.round(x + (y - x) * (1 - black))
        g.use(M.marble, (c(0x4c, 0xe0) << 16) | (c(0x44, 0xd9) << 8) | c(0x3c, 0xcb), 0.94 - 0.3 * black)
        const x = r * Math.cos(a), y = y0 + 0.62 + r * up
        return g.vertex([x, y, w / 2 + 0.0085], [0, 0, 1], x, y)
      }))
      for (let q = 1; q < 6; q++) for (let i = 1; i < 19; i++) { const [a, b, c, d] = [ring[q - 1][i - 1], ring[q][i - 1], ring[q][i], ring[q - 1][i]]; g.face(a, b, c); g.face(a, c, d) }
    }
    g.use(M.marble, 0xe8dcc8).box(0, 2.82, 0, 4.86, 0.12, 4.86, { bevel: l ? 0 : 0.03 }).box(0, 2.94, 0, 5.4, 0.15, 5.4, { bevel: l ? 0 : 0.05 }).box(0, 3.09, 0, 5.1, 0.12, 5.1, { bevel: l ? 0 : 0.02, skip: 'bottom' })
  }]))
  m.instance('ox', 0, Y + 3.2 + 2.0, 0, 0, { scale: 3.2 })
  podiumCollider(m, 0, 0, 9, 3, 0.3, 0.5, Y)
  m.collide((g) => g.box(0, Y + 0.9, 0, 5.4, 5, 5.4))
  // ---------------------------------------------------------------- market stalls with awnings, pens of hurdles
  const fills = [[M.cloth, 0xd89a48, 0.035], [M.cloth, 0x7a9a48, 0.045], [M.cloth, 0xa83c30, 0.04], [M.cloth, 0xe8d8a8, 0.03], [M.cloth, 0x5c3a5c, 0.032]]
  for (let v = 0; v < 3; v++) m.proto('stall-' + v, [0, 1, 2].map((level) => ({ far: [24, 80, 420][level], build: (g) => {
    const r = random(50 + v), cloth = [0xe8dcc0, 0xb85a3c, 0x5a7a8c][v]
    g.use(M.timber, 0xa88c6c)
    for (const x of [-1.5, 1.5]) for (const [z, h] of [[-1, 2.6], [1, 2.15]]) level > 1 ? g.box(x, 0, z, 0.09, h, 0.09, { skip: 'top bottom' }) : g.lathe([[0.05, 0], [0.04, h]], { x, z, seg: 7 })
    g.use(M.cloth, cloth, 1, 0.95).surf(level ? 4 : 10, level ? 3 : 8, (u, w) => [(u - 0.5) * 3.3, 2.62 - 0.52 * w - 0.12 * Math.sin(PI * u) * Math.sin(PI * w) - (w > 0.99 ? 0.16 : 0), -1.1 + 2.3 * w])
    g.surf(level ? 4 : 10, level ? 3 : 8, (u, w) => [(u - 0.5) * 3.3, 2.61 - 0.52 * w - 0.12 * Math.sin(PI * u) * Math.sin(PI * w) - (w > 0.99 ? 0.16 : 0), -1.1 + 2.3 * w], { flip: true })
    for (const x of [-1.2, 1.2]) for (const z of [-0.1, 0.6]) g.use(M.timber, 0xa08464).box(x, 0, z, 0.08, 0.78, 0.08, { skip: level > 1 ? 'top bottom' : '' })
    if (level > 1) return g.use(M.planks, 0xa88c6c).box(0, 0.7, 0.2, 2.8, 0.2, 0.9)
    g.use(M.planks, 0xb89a74).box(0, 0.78, 0.25, 2.8, 0.05, 0.95, { bevel: level ? 0 : 0.008 })
    for (let i = 0; i < 6; i++) basket(g, -1.15 + i * 0.46, 0.83, 0.25 + r.range(-0.15, 0.2), 0.2, 0.14, level, fills[(i + v * 2) % 5])
    for (let i = 0; i < 3; i++) basket(g, -1.0 + i * 0.95, 0, 1.0, 0.27, 0.26, level, fills[(i * 2 + v) % 5])
    for (let i = 0; i < 3; i++) amphora(g, 1.75, 0, -0.7 + i * 0.5, 1.2, level, { yaw: i })
  } })), { shadow: 1 })
  m.proto('hurdle', [{ far: 60, build: (g) => { g.use(M.timber, 0x9c8466); for (const x of [-1.2, 0, 1.2]) g.lathe([[0.045, 0], [0.035, 1.25]], { x, seg: 6 }); g.use(M.reed, 0xb0946c); for (let i = 0; i < 7; i++) g.surf(12, 1, (u, v) => [(u - 0.5) * 2.5, 0.12 + i * 0.15 + v * 0.1, 0.04 * Math.sin(u * PI * 5 + i * PI)]).surf(12, 1, (u, v) => [(u - 0.5) * 2.5, 0.12 + i * 0.15 + v * 0.1, 0.04 * Math.sin(u * PI * 5 + i * PI) - 0.02], { flip: true }) } }, { far: 260, build: (g) => { g.use(M.reed, 0xb0946c).box(0, 0.1, 0, 2.5, 1.1, 0.05) } }], { shadow: 0 })
  const put = (x, z, yaw) => { m.instance('stall-' + rand.int(3), x, Y, z, yaw + rand.range(-0.06, 0.06)); m.collide((g) => g.at(x, Y, z, yaw, () => g.box(0, 0, 0.4, 3.1, 1.6, 1.8))) }
  for (let i = 0; i < 6; i++) { put(23.5, -34 + i * 5.2, -PI / 2); if (i !== 2) put(-23.5, 12 + i * 4.6, PI / 2) }
  for (let i = 0; i < 4; i++) put(-14 + i * 4.8, -14, i % 2 ? 0.05 : -0.04)
  for (const [cx, cz] of [[-20, -8], [-20, -18], [19, 14]]) for (let k = 0; k < 4; k++) for (const o of [-1.27, 1.27]) {
    if (k === 0 && o > 0 && cx < 0) continue
    const a = (k * PI) / 2, x = cx + Math.sin(a) * 2.55 + Math.cos(a) * o, z = cz + Math.cos(a) * 2.55 - Math.sin(a) * o
    m.instance('hurdle', x, Y, z, a).collide((g) => g.at(x, Y, z, a, () => g.box(0, 0, 0, 2.5, 1.2, 0.08)))
  }
  m.part('straw', { shadow: false, far: 200 }, (g) => { for (const [cx, cz] of [[-20, -8], [-20, -18], [19, 14]]) g.use(M.drygrass, 0xf4e8c8).shape(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * 2 * PI, r = 2.3 + 0.35 * Math.sin(i * 2.7); return [cx + r * Math.cos(a), -(cz + r * Math.sin(a))] }), [], (a, b) => [a, Y + 0.012, -b]) })
  m.zone('Forum Bovis', [[-39, -49], [39, -49], [39, 49], [-39, 49]], -3, 40)
  m.stop('forum', { title: 'Forum Bovis', x: -14, y: Y, z: -36, yaw: PI - 0.4, note: 'The square of the ox, named after a huge bronze ox head that Heraclius is said to have melted down for coin in the 7th century.' })
}
