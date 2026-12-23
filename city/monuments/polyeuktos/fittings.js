// Floors of nave and sanctuary, chancel screen, altar with its canopy on inlaid columns, ambo, lamps.
import { PI, TAU, cos, random, sin } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import * as A from '../churches/paint.js'
import * as K from './pieces.js'
import * as Fit from '../churches/fittings.js'
import { APSE } from './nave.js'
import { LANE } from './crypt.js'
import { B, BAYS, CEIL, EXZ, G, IN, N, R, XS, YS, ZE, ZN, ZS, ZW, ZWo } from './dims.js'
import { DOORS } from './aisles.js'
const { M, P, put } = L

export default function fittings(m) {
  floors(m)
  goods(m)
  K.inlaid(m)
  L.candlestick(m)
  L.hangingLamp(m, 'glass-lamp', 1.3)
  P.polykandelon(m, 'choros', { r: 1.9, n: 24, drop: 13.5 })
  m.part('sanctuary', { interior: true }, (g) => {
    const z = ZS + 0.25
    // Chancel screen across the nave: columns with inlay beside the door, green ones elsewhere.
    g.at(0, YS, z, () => {
      L.templon(m, g, 2 * N - 0.3, { h: 3.2, n: 8, door: 1.7, shaft: M.verde, curtain: 0x7d2f3a })
      for (const x of [-1.12, 1.12]) put(m, g, 'ciborium-inlaid', x, 0, 0.42, 0, { scale: [1, 3.2 / 2.6, 1] })
      g.use(M.marble, 0xf2ebdd).box(0, 3.2, 0.42, 2.7, 0.3, 0.42, { bevel: 0.015 })
      g.at(0, 3.5, 0.42, () => { P.cross(g, 0.95); g.use(M.gilt).ball(0, 0, 0, 0.06, { seg: 10 }) })
      icons(g)
      for (const x of [-7.4, -5.5, -3.6, 3.6, 5.5, 7.4]) { put(m, g, 'glass-lamp', x, 2.2, 0.28, 0, { solid: false, scale: [1, 0.5, 1] }); L.lampAt(m, g, x, 2.2, 0.28, 1.5) }
    })
    g.at(0, YS, -20.2, () => {
      g.collidable(() => g.use(M.marble, 0xe9e1d2).box(0, 0, 0, 4.1, 0.15, 4.1, { bevel: 0.02 }))
      g.at(0, 0.15, 0, () => L.altar(m, g, { size: 3.1, h: 5.4, w: 1.9, d: 1.15, shaft: 'inlaid', roofMat: M.silver, clothTint: 0x6a2a4e }))
      for (const x of [-1.25, 1.25]) { put(m, g, 'glass-lamp', x, 3.0, 0, 0, { solid: false }); L.lampAt(m, g, x, 3.0, 0, 2) }
    })
    for (const x of [-2.6, 2.6]) { put(m, g, 'candlestick', x, YS, -18.0, 0, { scale: 1.1 }); L.lampAt(m, g, x, YS + 1.7, -18, 2) }
    g.at(0, YS, APSE.z - 0.02, () => L.synthronon(g, APSE.r, 4))
    // Parapets round the stairs to the crypt.
    const { a, b, edge, head } = LANE, l = edge - head
    for (const s of [-1, 1]) {
      for (const x of [a - 0.08, b + 0.08]) g.at(s * x, YS, (edge + head) / 2, PI / 2, () => P.parapet(g, l, { h: 0.95, every: 2 }))
      g.at((s * (a + b)) / 2, YS, edge + 0.1, 0, () => P.parapet(g, b - a + 0.3, { h: 0.95, every: 2 }))
    }
  })
  m.part('nave-things', { interior: true }, (g) => {
    g.at(0, 0, EXZ[1], () => L.ambo(m, g, { h: 2.2, r: 1.45, shaft: M.rosso }))
    // Path between low slabs from the ambo to the screen.
    for (const s of [-1, 1]) g.at(s * 1.25, 0, -10.6, PI / 2, () => P.parapet(g, 3.4, { h: 0.95, every: 1.7 }))
    for (const [z, y] of [[9.6, 7.4], [EXZ[1], 8.4]]) { put(m, g, 'choros', 0, y, z, 0, { scale: [1.1, (CEIL - 0.5 - y) / 13.5, 1.1], solid: false }); L.lampAt(m, g, 0, y + 0.1, z, 18) }
    put(m, g, 'choros', 0, 7.6, -15.4, 0, { scale: [0.8, (CEIL - 0.5 - 7.6) / 13.5, 0.8], solid: false }); L.lampAt(m, g, 0, 7.7, -15.4, 14)
    for (const x of [-2.4, 2.4]) { put(m, g, 'candlestick', x, 0, -11.9, 0, { scale: 1.25 }); L.lampAt(m, g, x, 1.95, -11.9, 2) }
  })
}
/** What a church in use holds, after inventories and pictures of the time: icons with their lights, book stands, benches, hangings, chests. */
function goods(m) {
  m.part('goods', { interior: true }, (g) => {
    const set = (n, ...a) => put(m, g, n, ...a)
    for (const s of [-1, 1]) {
      set(Fit.icon(m, s > 0 ? 'christ' : 'mother'), s * 3.7, 0, ZS + 1.15)
      set(Fit.tapers(m), s * 4.5, 0, ZS + 1.4)
      set(Fit.lectern(m, 0x5e2140), s * 3.5, 0, -7.6, s * 0.3)
      set(Fit.processional(m, s > 0), s * 1.7, YS, -18.6)
      set(Fit.bench(m, 2.2), s * 8.15, 0, -9.7, (-s * PI) / 2)
      set(Fit.icon(m, s > 0 ? 'mother' : 'christ', 0x2f4660), s * (N - 0.5), 0, BAYS[2], (-s * PI) / 2)
      set(Fit.tapers(m), s * (N - 0.75), 0, BAYS[2] + 0.95)
      // Benches along the outer walls, one in each second bay, on both floors.
      BAYS.forEach((z, i) => { if ((i + (s > 0 ? 1 : 0)) % 2) set(Fit.wallBench(m, 2.4), s * (IN - 0.04), 0, z, (-s * PI) / 2); else if (i % 3 === 0) set(Fit.wallBench(m, 2.4), s * (IN - 0.04), G, z, (-s * PI) / 2) })
      // Curtains in the doors to the narthex, benches and candles beside them.
      for (const x of [-15.4, -9.6, 9.6]) set(Fit.wallBench(m, 2.4), s * x, 0, s > 0 ? ZWo + 0.05 : ZN - 0.05, s > 0 ? 0 : PI)
      set(Fit.greatCandle(m), s * 2.3, 0, ZWo + 0.5)
    }
    DOORS.forEach(([x, w, h], i) => Fit.curtain(m, g, w - 0.1, h - 0.1, { tint: i ? 0x7d2f35 : 0x5e2140, open: i ? 1 : 2, x, z: ZWo - 0.16 }))
    set(Fit.gospel(m), -0.4, YS + 0.15 + 1.06, -20.05, 0.25)
    set(Fit.carpet(m, 1.5, 3.4), 0, YS + 0.012, -15.6); set(Fit.carpet(m, 1.4, 2.6, 0x2f4660, 0x7c2a2c), 0, 0.016, -11.2)
    set(Fit.offering(m), -7.6, YS, -23.4, 0.2); set(Fit.ewer(m), -6.7, YS, -23.9); set(Fit.chest(m), 7.7, YS, -23.6, -0.1); set(Fit.reliquary(m), 7.6, YS, -20.9, -PI / 2)
    set(Fit.icon(m, 'mother'), 3.6, 0, ZWo + 0.55); set(Fit.tapers(m), 4.05 - 1.1, 0, ZWo + 0.95)
    // North aisle: store of the sexton; south gallery: books and reading desks.
    set(Fit.chest(m), -20.6, 0, ZE + 0.6); set(Fit.chest(m), -22.4, 0, ZE + 0.62, 0.05); set(Fit.jars(m), -23.3, 0, ZE + 1.9, PI / 2); set(Fit.cleaning(m), -18.2, 0, ZE + 0.36)
    set(Fit.bookcase(m), 21.6, G, ZE + 0.35); set(Fit.lectern(m, 0x2f4660), 21.4, G, ZE + 2.4, PI + 0.3); set(Fit.stool(m), 20.6, G, ZE + 3.3); set(Fit.carpet(m, 1.5, 2.6), 21.3, G + 0.012, ZE + 3, 0.08)
  })
}
/** Ten marble panels with Christ, the Virgin and apostles were found; their faces had been cut away under the iconoclasts. They stand on the beam. */
function icons(g) {
  const r = random(4)
  for (let i = 0; i < 10; i++) {
    const x = (i < 5 ? -1 : 1) * (2.1 + (i % 5) * 1.52)
    g.at(x, 3.27, -0.02, 0, () => {
      g.use(M.marble, 0xf0e8da).box(0, 0, 0, 0.72, 0.8, 0.07, { bevel: 0.01 })
      for (const [cx, cy, w, h] of [[0, 0, 0.72, 0.05], [0, 0.75, 0.72, 0.05], [-0.335, 0, 0.05, 0.8], [0.335, 0, 0.05, 0.8]]) g.box(cx, cy, 0.045, w, h, 0.035, { bevel: 0.008 })
      const bump = (cx, cy, a, b, h, tint, wave = 0) => g.use(M.marble, tint).surf(18, 5, (u, v) => { const t = u * TAU, e = 1 - v; return [cx + a * e * cos(t), cy + b * e * sin(t), 0.036 + h * Math.sqrt(1 - e * e) + wave * sin(cx * 40 + e * 14 + t * 3) * v] })
      bump(0, 0.52, 0.19, 0.19, 0.02, 0xe6d3a4)
      bump(0, 0.22, 0.25, 0.2, 0.06, 0xebe2d3, 0.004)
      bump(0, 0.5, 0.085, 0.115, 0.05, 0xf4eee2)
      // Rough patch where the face was.
      g.use(M.rubble, 0xf6f0e4).surf(9, 2, (u, v) => { const t = u * TAU, e = (1 - v) * (0.06 + 0.02 * sin(t * 3 + i)); return [e * cos(t), 0.51 + 1.25 * e * sin(t), 0.088 + 0.006 * r()] })
      g.use(M.marble, 0xe6d9bd).box(0.1, 0.16, 0.09, 0.12, 0.15, 0.03, { bevel: 0.01 })
    })
  }
}

function floors(m) {
  const { a, b, edge, head } = LANE
  m.part('nave-floor', { interior: true, solid: true }, (g) => {
    const flat = (p) => (x, z) => [x, p, -z]
    g.use(M.marblefloor, 0xd9cfbd).quad([-N - 0.02, -0.004, ZW + 0.02], [N + 0.02, -0.004, ZW + 0.02], [N + 0.02, -0.004, ZS], [-N - 0.02, -0.004, ZS])
    for (const s of [-1, 1]) for (const z of EXZ.slice(0, 2)) g.shape([[s * N, z - R - 0.02], ...L.arcPts(s * N, z, R + 1.2, s > 0 ? PI : -PI, 0, 18), [s * N, z + R + 0.02]].map(([x, q]) => [x, -q]), [], flat(-0.004))
    // Raised floor of the sanctuary with the openings of both stairs.
    const out = [[-N, ZS], [N, ZS], [N, EXZ[2] + R], ...L.arcPts(N, EXZ[2], R + 0.3, 0, PI, 18), [N, EXZ[2] - R], [N, ZE], [APSE.r, ZE], ...L.arcPts(0, APSE.z, APSE.r + 0.05, PI / 2, PI * 1.5, 24), [-APSE.r, ZE], [-N, ZE], [-N, EXZ[2] - R], ...L.arcPts(-N, EXZ[2], R + 0.3, -PI, 0, 18), [-N, EXZ[2] + R]]
    const hole = (s) => [[s * a, edge], [s * b, edge], [s * b, head], [s * a, head]]
    g.use(M.marblefloor, 0xe2d9c8).shape(out.map(([x, z]) => [x, -z]), [hole(-1), hole(1)].map((h) => h.map(([x, z]) => [x, -z])), flat(YS))
    g.use(M.marble, 0xece4d4).quad([-N, 0, ZS], [N, 0, ZS], [N, YS, ZS], [-N, YS, ZS])
    g.box(0, 0, ZS + 0.2, 3.4, YS / 2, 0.4, { bevel: 0.02 })
    g.solid = false
    // Edges of the floor where the steps go down.
    for (const s of [-1, 1]) for (const [x, f] of [[a, 1], [b, -1]]) { g.use(M.marble, 0xe2d9c8); const X = s * x; f * s > 0 ? g.quad([X, YS - 0.3, edge], [X, YS - 0.3, head], [X, YS, head], [X, YS, edge]) : g.quad([X, YS - 0.3, head], [X, YS - 0.3, edge], [X, YS, edge], [X, YS, head]) }
  })
  m.part('nave-pavement', { interior: true, shadow: false }, (g) => {
    const y = 0.004, strip = 1.75
    L.slabFloor(g, -strip, ZS + 0.4, strip, ZW, y, { a: 1.75, b: 1.15, tint: 0xe4dccd, vary: 0.13 })
    for (const s of [-1, 1]) {
      const x = [s * strip, s * N].sort((p, q) => p - q)
      L.slabFloor(g, x[0], ZS, x[1], ZW, y, { a: 1.6, b: 1.05, tint: 0xd8cfbf, vary: 0.18 })
      BAYS.slice(0, 5).forEach((z, i) => {
        const p = [s * 2.35, s * 8.35].sort((u, v) => u - v), lo = Math.max(z - 2.55, ZS + 0.5)
        L.opusField(g, p[0], lo, p[1], z + 2.55, y + 0.004, { strip: 0.26, mats: i % 2 ? [M.porphyry, M.marble, M.verde] : [M.verde, M.marble, M.porphyry], tint: i % 2 ? 0xffffff : 0xf0e6da })
      })
    }
    // Discs of porphyry and green marble along the middle.
    const disc = (x, z, r, rings) => { let h = y + 0.006; for (const [k, id, t] of rings) g.use(id, t ?? 0xffffff).lathe([[r * k, 0], [0, 0.0001]], { x, y: (h += 0.0016), z, seg: 48 }) }
    disc(0, 11.2, 1.45, [[1, M.verde], [0.9, M.marble, 0xf1eadb], [0.8, M.porphyry]])
    disc(0, 4.6, 1.45, [[1, M.porphyry], [0.9, M.marble, 0xf1eadb], [0.8, M.verde]])
    disc(0, 14.9, 0.8, [[1, M.giallo], [0.86, M.marble, 0xf1eadb], [0.72, M.verde]])
    disc(0, 7.9, 0.8, [[1, M.giallo], [0.86, M.marble, 0xf1eadb], [0.72, M.porphyry]])
    // Fan pattern in the exedrae.
    for (const s of [-1, 1]) EXZ.forEach((z, i) => {
      const yy = (i === 2 ? YS : 0) + 0.005, a0 = s > 0 ? 0 : -PI, ringAt = (r0, r1, id, t, h) => g.use(id, t).lathe([[r1, 0], [r0, 0.0001]], { x: s * N, y: yy + h, z, seg: 30, start: a0, sweep: PI })
      ringAt(0, R + 0.02, M.marble, 0xe6ddcd, 0)
      ringAt(3.35, 3.75, M.verde, 0xffffff, 0.002)
      ringAt(1.5, 3.1, M.proconnesian, 0xcfc6b8, 0.002)
      for (let k = 0; k < 12; k++) { const t = a0 + ((k + 0.5) / 12) * PI, w = PI / 24, P2 = (q, e) => [s * N + q * sin(t + e), yy + 0.004, z + q * cos(t + e)]; g.use([M.porphyry, M.verde, M.giallo][k % 3]).quad(P2(1.6, -w * 0.8), P2(3.0, -w * 0.8), P2(3.0, w * 0.8), P2(1.6, w * 0.8)) }
      ringAt(0, 1.4, i % 2 ? M.verde : M.porphyry, 0xffffff, 0.003)
    })
    // Sanctuary.
    L.opusField(g, -3.6, -17.8, 3.6, ZS - 0.7, YS + 0.004, { strip: 0.26 })
    for (const s of [-1, 1]) { const p = [s * 4.2, s * 8.6].sort((u, v) => u - v); L.opusField(g, p[0], -19.6, p[1], ZS - 0.7, YS + 0.004, { strip: 0.24, mats: [M.porphyry, M.marble, M.verde] }) }
  })
}
void [B, A, XS]
