// The ground of the Great Palace between its great halls: the covered galleries, service courts, terraced gardens, pavilions and chapels that the
// Book of Ceremonies, Theophanes Continuatus and Skylitzes name but do not place, and the wall of Nikephoros II (969). One coherent plan
// after the terraces seen by Mamboury and Wiegand (1934), Bardill (1999), Featherstone (2006) and Kostenec (2004). CONJECTURE: the
// position, size and look of every building here. Attested: the names, the descent in terraces, the galleries (diabatika), Theophilos's
// Triconch and pavilions, the gardens of Basil I and the wall. World coordinates; pieces in palace/blocks.js.
import { M } from '../kit/materials.js'
import { PI, abs, cos, max, round, sin } from '../kit/geom.js'
import { Local, reach, rect } from './palace/lib.js'
import { fountain, fountainWater, parterre, pavilion, pools } from './palace/garden.js'
import { sites } from './palace/ground.js'
import { Grounds, RANGE, martyrs, pictures } from './palace/blocks.js'
import { CRIMSON, BLUE, furnish } from './palace/court.js'
import { writeFileSync } from 'node:fs'

export default function build(m) {
  const L = new Local(m, 'pg'), B = new Grounds(L), site = (id) => { const s = sites.find((q) => q.id === id); return new Local(m, 'pg-' + id, s.x, s.y, s.z, s.yaw) }
  const G = site('great-palace'), C = site('chrysotriklinos'), W = L, U = RANGE.w, grass = [M.grass, 0xdfe6c4], dry = [M.drygrass, 0xf0efdc], pave = [M.paving, 0xf1e9da], earth = [M.dirt, 0xf1e2cc], gravel = [M.gravel, 0xf4e6cc]
  const profile = [[2.3, 0], [2.3, 0.2], [1.98, 0.22], [1.98, 1.14], [1.74, 1.14], [1.74, 0.42]]
  m.proto('pg-fount', [{ far: 60, build: (g) => fountain(g, { r: 1.9, mat: M.marble, tint: 0xf0e8da, water: false }) }, { far: 400, build: (g) => { g.use(M.marble, 0xf0e8da).lathe(profile, { seg: 16, crease: 0.3 }).lathe([[0.3, 0.4], [0.2, 1.2], [0.9, 1.65], [0, 1.65]], { seg: 8, crease: 0.4 }); g.use(M.marble, 0x7d9c90).lathe([[1.75, 0.42], [0, 0.42]], { seg: 16 }); g.use(M.bronze, 0xd9b27a).lathe([[0.25, 1.65], [0, 2.4]], { seg: 6 }) } }], { solid: 'cylinder' })
  const spring = (S, x, y, z) => { S.instance('pg-fount', x, y, z); fountainWater(S, x, y, z) }

  /** Garden terrace: turf, crossing paths, a fountain or kiosk in the middle, fruit trees in rows. */
  const garden = (S, x0, z0, x1, z1, { kind = 'orange', mid = null, top = grass, gap = 6.4, h = 4, beds = 0, along = 1 } = {}) => {
    const y = B.terrace(S, x0, z0, x1, z1, ...top), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0
    B.lay(S, rect(x0 + 1, cz - 1.3, x1 - 1, cz + 1.3), y, ...gravel)
    const cross = Array.from({ length: along }, (_, i) => x0 + ((i + 0.5) * w) / along)
    for (const x of cross) B.lay(S, rect(x - 1.3, z0 + 1, x + 1.3, z1 - 1), y, ...gravel, 1.4)
    if (mid) { B.lay(S, Array.from({ length: 20 }, (_, i) => [cx + 4.6 * sin((i * PI) / 10), cz + 4.6 * cos((i * PI) / 10)]), y, ...pave, 2.2); if (mid === 'kiosk') B.one(S, 'pg-kiosk', cx, y, cz, 0, 4.6, 4.6, 0.3, 0, { open: true }); else spring(S, cx, y, cz) }
    if (beds) for (const x of cross) for (const q of [-1, 1]) for (const r of [-1, 1]) if (d > 26 && w / along > 22) parterre(S, x + (q * w) / along / 4, y, cz + (r * d) / 4, w / along / 2 - 6, d / 2 - 6, { path: 1.6, seed: beds })
    const nx = max(2, round((w - 4) / gap)), nz = max(2, round((d - 4) / gap))
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = x0 + 2.6 + ((w - 5.2) * i) / (nx - 1), z = z0 + 2.6 + ((d - 5.2) * j) / (nz - 1)
      if (abs(z - cz) < 2.3 || cross.some((c) => abs(x - c) < 2.3) || (mid && Math.hypot(x - cx, z - cz) < 6.5) || (beds && j % (nz - 1) && i % (nx - 1))) continue
      B.tree(S, Array.isArray(kind) ? kind[(i + j) % kind.length] : kind, x, z, h * (0.85 + ((i * 7 + j * 13) % 10) * 0.035))
    }
    return y
  }
  /** Service court: a long range at the back (+Z), wings at the sides, a wall with an opening in front, a well in the middle. */
  const block = (S, cx, z1, n, wing, { kinds = [0, 0, 1], wings = [2], front = true, well = true } = {}) => {
    const w = n * U, d = RANGE.d + wing * U + 1, y = B.terrace(S, cx - w / 2 - 0.6, z1 - d, cx + w / 2 + 0.6, z1 + 0.4, ...earth), zc = z1 - RANGE.d / 2, zw = z1 - RANGE.d - (wing * U) / 2
    B.range(S, cx, y, zc, PI, n, kinds)
    if (wing) for (const q of [-1, 1]) B.range(S, cx + q * (w / 2 - RANGE.d / 2), y, zw, (-q * PI) / 2, wing, wings)
    if (front && wing) { const e = w / 2 - RANGE.d, z = z1 - d + 0.8; for (const q of [-1, 1]) B.low(S.sub('', 0, y, 0), [[cx + q * e, z], [cx + q * 2, z]], null) }
    if (well) spring(S, cx, y, zw)
    B.lay(S, rect(cx - w / 2 + RANGE.d + 2, zw - 1.2, cx + w / 2 - RANGE.d - 2, zw + 1.2), y, ...pave)
    return y
  }

  // ---------------------------------------------------------------- service courts below the quarters of the guards
  for (const [x, n] of [[-268, 9], [-205, 8], [-146, 8]]) block(G, x, -45.5, n, 3, { kinds: [0, 1, 0], wings: [2, 0] })
  garden(G, -118, -80, -84, -46, { kind: ['fig', 'pomegranate'], mid: 'fount' })
  garden(G, -392, -108, -308, -70, { kind: ['olive', 'fig'], along: 2, mid: null, h: 5 })
  // Strip between the guards' halls and the Hippodrome.
  B.range(G, -262, B.highest(G, -290, 8, -234, 17) + 0.1, 12.6, 0, 9, [2, 0])
  B.range(G, -196, B.highest(G, -222, 8, -170, 17) + 0.1, 12.6, 0, 8, [2, 0, 0])
  B.range(G, -134, B.highest(G, -158, 8, -110, 17) + 0.1, 12.6, 0, 8, [0, 2])
  for (let i = 0; i < 26; i++) B.tree(G, ['plane', 'cypress', 'cypress', 'laurel'][i % 4], -300 + i * 8.4, 27 + (i % 3) * 5, [13, 12, 14, 7][i % 4])

  // ---------------------------------------------------------------- galleries
  const c = (x, z) => { const [a, b] = C.p(x, z), dx = a - G.x, dz = b - G.z; return [dx * G.c - dz * G.s, dx * G.s + dz * G.c] }
  // Of the Forty Martyrs: from the court of the Magnaura to the terrace beside the great peristyle.
  const y1 = B.way(G, [[-414.9, -118], [-318, -118], [-318, -137], [-190, -137], [-190, -118], [-35.8, -118]], -2.3, -4.5, -1, [0, 1, 2].map((v) => martyrs(m, v)))
  const court = pictures(m, ['peacock', 'urn', 'wreath', 'basket'])
  // From the court behind the Chalke to the upper door of the Magnaura.
  B.way(G, [[-374.2, -44.8], [-374.2, -60.5], [-416.6, -60.8], [-419.5, -90.2]], 1.5, 0.4, -1, court)
  // Down to the forecourt of the New Church, and from there to the garden of the Pharos terrace.
  B.way(G, [[-190, -139.8], c(-150, -70), c(-104.4, -70)], y1, C.y + 1 - G.y, 1, court)
  B.way(C, [[-61.4, -46], [-66, -46], [-66, -70], [-89.1, -70]], 1.85, 1, 1, court)
  C.part('sill', { far: 300, solid: true }, (g) => g.use(M.marble, 0xe6decf).prism(rect(-61.6, -47.3, -60.1, -44.7), 0.4, 1.85))
  B.terrace(C, -104.5, -74.7, -89, -65.3, ...pave, 1)
  B.low(C.sub('', 0, 1, 0), [[-104.3, -65.4], [-89.2, -65.4]], null)
  for (const x of [-103, -90.5]) B.tree(C, 'cypress', x, -62.5, 12)
  // From the Onopodion to the palace door of the Kathisma.
  const K = G.sub('kathisma', 0, 0, 0)
  K.part('floor', { far: 390, solid: true }, (g) => { g.use(M.marblefloor, 0xe6ddcd).prism(rect(5.2, 43.4, 15.9, 50.2), -0.6, 0.17).prism(rect(5.2, 51.2, 15.9, 55.5), -0.6, 0.78); for (let i = 1; i < 5; i++) g.use(M.marble, 0xe6decf).box(10.55, -0.4, 50.1 + i * 0.25 + 0.5, 10.7, 0.43 + i * 0.15, 1.0, { bevel: 0.012, skip: 'bottom' }) })
  pavilion(K, 'way', 10.4, 49.45, 10.8, 11.9, 7.2, { open: [0, 1, 2, 3], arch: 7.0, spring: 3.0, foot: 0.8, rise: 1.7, far: 400, tiles: 1 })

  // ---------------------------------------------------------------- gardens between the service courts and the gallery
  garden(G, -307, -128, -254, -80, { kind: ['apple', 'plum'], mid: 'fount', along: 2 })
  garden(G, -246, -129, -196, -80, { kind: 'orange', mid: 'kiosk', along: 2, beds: 1 })
  garden(G, -184, -112, -124, -80, { kind: ['fig', 'plum'], along: 2 })
  garden(G, -116, -112, -44, -84, { kind: 'orange', mid: 'fount', along: 2, beds: 3 })
  // ---------------------------------------------------------------- Theophilos's quarter: Sigma, Triconch and pavilions
  const yt = B.terrace(G, -312, -190, -198, -143, ...pave)
  B.one(G, 'pg-triconch', -255, yt, -147, 0, 12, 12, 9.8, 3, { solid: false })
  B.boxes.at(-1).S = G.sub('', -255, yt, -166)
  B.solids.push([G.sub('', -255, yt, -166), 13, 13, 5, 10], [G.sub('', -255, yt, -164.6), 21, 8, 5, 6.4], [G.sub('', -255, yt, -158), 20, 6, 0, 5])
  for (const [x, k] of [[-298, 1], [-279, 0.8], [-231, 0.8], [-212, 1]]) B.one(G, 'pg-hall', x, yt, -167, 0, 12 * k, 21, 8.4 * k, 2.5 * k, { scale: [k, k, 1] })
  spring(G, -255, yt, -147.5)
  for (let i = 0; i < 15; i++) { const a = PI / 2 + ((i + 0.5) * PI) / 15; G.instance('pg-sigma-col', -255 + 9.5 * sin(a), yt, -147 + 9.5 * cos(a), a) }
  {
    // Seats and lamps under the Sigma, laurels in tubs and vases on its terrace.
    const out = { interior: false, near: 13, far: 80 }
    for (const a of [-1.15, -0.72, 0.72, 1.15]) furnish(G, 'settle', -255 - 11.9 * sin(a), yt + 0.02, -147 - 11.9 * cos(a), a, { ...out, far: 55, cloth: abs(a) > 1 ? BLUE : CRIMSON })
    for (const a of [-0.52, 0.52, -1.42, 1.42]) furnish(G, 'candelabrum', -255 - 11.9 * sin(a), yt + 0.02, -147 - 11.9 * cos(a), a, { ...out, far: 50, light: 1 })
    for (const q of [-1, 1]) { for (const z of [-145, -150.5]) { furnish(G, 'tub', -255 + q * 16.2, yt, z, 0, out); const [a, b] = G.p(-255 + q * 16.2, z); B.trees.push(['laurel', round(a * 10) / 10, round(b * 10) / 10, 2.4, round((G.y + yt + 0.42) * 100) / 100]) } furnish(G, 'crater', -255 + q * 5.6, yt, -144.6, 0, out), furnish(G, 'drain', -255 + q * 8.6, yt, -145.4, 0, { ...out, far: 45, solid: false }) }
  }
  for (const x of [-288.5, -269, -241, -221.5]) B.tree(G, 'cypress', x, -150, 11)
  garden(G, -312, -226, -212, -194, { kind: 'orange', mid: 'kiosk', along: 3, beds: 1 })
  garden(G, -312, -266, -214, -231, { kind: ['apple', 'plum', 'fig'], mid: 'fount', along: 3 })
  garden(G, -312, -314, -218, -271, { kind: ['pomegranate', 'apple', 'orange'], mid: 'kiosk', along: 3, beds: 2 })

  // ---------------------------------------------------------------- old gardens and stables along the eastern edge
  garden(G, -398, -196, -322, -144, { kind: ['olive', 'olive', 'fig'], along: 2, h: 5.2, gap: 7.5, top: dry })
  block(G, -362, -200, 10, 4, { kinds: [2], wings: [2] })
  garden(G, -398, -290, -322, -242, { kind: ['apple', 'plum'], along: 2, mid: 'fount' })
  garden(G, -462, -246, -404, -180, { kind: ['olive', 'aleppo', 'olive'], h: 6, gap: 9, top: dry })
  garden(G, -440, -300, -404, -252, { kind: ['fig', 'olive'], h: 5, gap: 8, top: dry })
  // ---------------------------------------------------------------- halls of Basil I between the gallery and the terrace of the Pharos
  const yb = B.terrace(G, -184, -164, -78, -124, ...pave)
  B.one(G, 'pg-hall', -166, yb, -144, 0, 15, 26, 10.5, 3.1, { scale: [1.25, 1.25, 1.25] })
  B.one(G, 'pg-hall', -144, yb, -141, 0, 12, 21, 8.4, 2.5)
  B.one(G, 'pg-chapel', -122, yb, -142, 0, 8, 8, 6.4, 1, { hip: true })
  B.range(G, -98, yb, -132, PI, 5, [1, 0])
  spring(G, -133, yb, -157)
  for (const [x, z] of [[-154.5, -128], [-154.5, -160], [-133, -130], [-112, -152], [-90, -152]]) B.tree(G, 'cypress', x, z, 12)
  garden(G, -180, -198, -122, -169, { kind: 'orange', mid: 'fount', along: 2 })

  // ---------------------------------------------------------------- slope between the upper palace and the Boukoleon
  const T = L.sub('t', -340, 0, 560, PI), Q = L.sub('q', -110, 0, 610, -2.72), R = L.sub('r', 80, 0, 520, -2.35)
  garden(T, -36, 32, 28, 58, { kind: ['olive', 'fig'], top: dry, h: 5, gap: 7.5, along: 2 })
  garden(T, -8, 2, 62, 26, { kind: ['fig', 'pomegranate'], h: 4.4, along: 2 })
  garden(T, 38, -34, 70, -5, { kind: 'olive', top: dry, h: 5, gap: 8 })
  garden(T, 42, -70, 76, -40, { kind: ['olive', 'fig'], top: dry, h: 5, gap: 8 })
  garden(T, -108, -19, -44, 4, { kind: 'orange', mid: 'fount', along: 2 })
  block(T, -62, -23, 7, 2, { kinds: [0, 1], wings: [2] })
  garden(T, -30, -51, 14, -26, { kind: ['plum', 'apple'], along: 1, mid: 'kiosk' })
  // ---------------------------------------------------------------- slope below the terrace of the Pharos
  garden(Q, -130, 3, -72, 29, { kind: ['olive', 'plum'], along: 2 })
  block(Q, -38, 31, 9, 3, { kinds: [2, 2, 0], wings: [2] })
  garden(Q, -4, 4, 48, 29, { kind: ['apple', 'plum', 'fig'], along: 2, mid: 'fount' })
  garden(Q, 54, 3, 98, 29, { kind: ['orange', 'pomegranate'] })
  garden(Q, -128, -27, -74, -4, { kind: ['fig', 'olive'], top: dry })
  garden(Q, -68, -28, -12, -7, { kind: ['pomegranate', 'apple'], along: 2 })
  const yq = B.terrace(Q, -6, -29, 42, -4, ...pave)
  B.one(Q, 'pg-chapel', 6, yq, -16, 0, 8, 8, 6.4, 1, { hip: true })
  B.range(Q, 28, yq, -10, PI, 4, [1])
  for (const x of [-2, 15]) B.tree(Q, 'cypress', x, -24, 11)
  garden(Q, 48, -27, 92, -4, { kind: ['plum', 'fig'] })
  garden(Q, -116, -55, -70, -34, { kind: 'olive', top: dry, h: 5, gap: 7 })
  for (const [x, n] of [[-44, 7], [6, 6]]) B.range(Q, x, B.highest(Q, x - n * 3, -50, x + n * 3, -38) + 0.1, -44, PI, n, [2, 2, 0])
  B.range(Q, -84, B.highest(Q, -103, -78, -65, -68) + 0.1, -72, PI, 6, [2])
  // ---------------------------------------------------------------- kitchen gardens outside the wall, below the polo ground
  garden(R, -110, -23, -42, 0, { kind: ['fig', 'plum', 'olive'], top: dry, along: 2 })
  garden(R, -36, -23, 32, 0, { kind: ['olive', 'fig'], top: dry, along: 2 })
  garden(R, -74, -49, -38, -28, { kind: ['apple', 'plum'], along: 2 })
  block(R, 0, -25.5, 8, 2, { kinds: [2], wings: [2] })

  // ---------------------------------------------------------------- wall of Nikephoros II round the lower palace
  const w = (S, x, z) => S.p(x, z), gate = [w(G, -189.3, -204), w(L, 24, 458.5)]
  B.circuit(W, [[-379, 674], [-370, 602], [-306, 548], w(G, 35.5, -139)], {})
  B.circuit(W, [w(G, -37, -128), w(G, -60, -150), w(G, -68, -186), w(G, -104, -186), w(G, -108, -204), w(G, -206, -204), w(G, -206, -270), w(G, -188, -306), w(G, -172, -338), [40, 648]], { skip: gate.map((q) => [...q, 6]) })

  // ---------------------------------------------------------------- names
  const near = (S, x, z, y, o) => { const [a, b] = S.p(x, z); return { x: a, y: S.y + y, z: b, ...o, yaw: (o.yaw ?? 0) - S.yaw } }
  G.zone('Sigma and Triconch', rect(-312, -190, -198, -143), -6, 14)
  G.zone('Mesokepion', rect(-312, -314, -212, -194), -20, 4)
  m.stop('forty-martyrs', near(G, -205, -137, -4.5, { yaw: -PI / 2, pitch: 0, title: 'The gallery of the Forty Martyrs', note: 'Covered galleries joined the halls of the palace, and court processions named this one after the Forty Martyrs. Its line here is conjecture.' }))
  m.stop('sigma', near(G, -255, -140.6, -4.5, { yaw: 0, pitch: 0.08, title: 'The Sigma of Theophilos', note: 'About 839 Theophilos built a half-round portico before a hall with three apses and a gilded roof. The texts describe both; place and size are conjecture.' }))
  m.stop('mesokepion', near(G, -265, -273, -14.1, { yaw: 0.05, pitch: -0.05, title: 'The Mesokepion', note: 'Basil I planted this garden between his New Church and the polo ground, with many kinds of trees and channelled water. Beds and paths are conjecture.' }))
  { const [x, z] = [58, 588]; m.stop('wall-nikephoros', { title: 'The wall of Nikephoros II', x, y: B.g(W, x, z) + 0.1, z, yaw: -0.5, pitch: 0.1, note: 'In 969 the emperor, who feared the city, walled in the lower palace. He was murdered inside that December. Only parts of the line are known; the rest is conjecture.' }) }

  B.finish()
  pools(m)
  reach(m, /^bed/, 400)
  m.extra('trees', B.trees)
  m.zone('Great Palace', [[-340, 185], [-250, 160], [-70, 120], [150, 95], [190, 260], [185, 480], [40, 640], [-380, 680], [-420, 560], [-300, 420]].map((p) => p), -5, 60)
  writeFileSync(new URL('./palace/footprint.json', import.meta.url), JSON.stringify({ note: 'World [x,z]. occupied: ground of the Great Palace outside the site pads: galleries, courts, gardens and the wall of 969. Written by palace-grounds.js; its trees are in the model.', occupied: B.keep }))
}
