// Corners of the church with a story of their own, and where the furniture stands.
// Marble Door: stands in the south gallery to this day; its date is not known, the sixth century is usually given. Holy Well: the Book of
// Ceremonies has the emperor leave the church through a chamber at its south-east corner, where the well-head on which Christ spoke with the
// woman of Samaria was shown; place inside the aisle and form of the well-head are conjecture. The oratory at the end of the north aisle,
// benches, icons and stands are conjecture too.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, TAU, cos, lerp, sin } from './math.js'
import { D } from './dims.js'
import { stone } from './lib.js'
import { LOGE, UPBASE } from './nave.js'
import { bead, circle, closure, crux, leafy, stud } from './silver.js'
import { put } from './furnish.js'

const IN = { interior: true }

// ---------------------------------------------------------------- Marble Door

function marbleDoor(m) {
  const F = D.F2, z = 14.7, cx = (D.PX + D.BX) / 2, H = 2.72, open = 0.66, half = (D.BX - D.PX) / 2
  const field = (g, w, h, kind) => {
    const o = { closed: true }
    if (kind === 'cross') {
      bead(g, [[-w * 0.36, -h * 0.4], [w * 0.36, -h * 0.4], [w * 0.36, h * 0.1], ...Array.from({ length: 9 }, (_, i) => [w * 0.36 * cos((PI * (i + 0.5)) / 9.5), h * 0.1 + h * 0.3 * sin((PI * (i + 0.5)) / 9.5)]), [-w * 0.36, h * 0.1]], 0.035, 0.018, 0.001, o)
      crux(g, h * 0.24, 0.001, { foot: 1.35, w0: 0.012, w1: 0.05, h: 0.022 })
      for (const s of [-1, 1]) leafy(g, s * 0.03, -h * 0.33, 0.001, h * 0.32, 0.07, s > 0 ? 0.5 : PI - 0.5, 0.018), leafy(g, s * 0.03, -h * 0.33, 0.001, h * 0.26, 0.06, s > 0 ? 0.05 : PI - 0.05, 0.018)
    } else if (kind === 'tree') {
      bead(g, [[0, -h * 0.42], [0.012, -h * 0.1], [0, h * 0.3]], 0.045, 0.02, 0.001, { end: 0.02 })
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const y = -h * 0.22 + i * h * 0.12, a = PI / 2 - s * (1.15 - i * 0.12), l = h * (0.27 - i * 0.022); leafy(g, 0, y, 0.001, l, 0.075, a, 0.018); if (i < 4) stud(g, l * 0.86 * cos(a - s * 0.32), y + l * 0.86 * sin(a - s * 0.32) - 0.02, 0.001, 0.022, 0.016) }
      leafy(g, 0, h * 0.27, 0.001, h * 0.16, 0.07, PI / 2, 0.018)
    } else {
      bead(g, [[-w * 0.42, 0], [0, -h * 0.42], [w * 0.42, 0], [0, h * 0.42]], 0.045, 0.02, 0.001, o)
      bead(g, circle(0, 0, h * 0.2, 20), 0.03, 0.016, 0.001, o)
      for (let k = 0; k < 6; k++) leafy(g, 0, 0, 0.001, h * 0.17, 0.05, (k * TAU) / 6, 0.014)
      // Fish in the corners.
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = s * w * 0.32, y = t * h * 0.32; leafy(g, x - 0.07, y, 0.001, 0.15, 0.06, 0, 0.018), leafy(g, x - 0.06, y, 0.001, 0.05, 0.05, PI, 0.01) }
    }
  }
  m.part('g-marble-door', IN, (g) => {
    g.at(cx, F, z, 0, () => {
      for (const s of [-1, 1]) {
        const a = open, b = half - 0.01, w = (b - a - 0.18 * 3) / 2
        g.use(M.proconnesian, 0xc6c2ba).box((s * (a + b)) / 2, 0.02, 0, b - a, H - 0.02, 0.1, { skip: 'topbottom' })
        // Posts and rails like those of a bronze door, with nail heads in marble.
        g.use(M.marble, 0xe9e4d9)
        for (let k = 0; k < 3; k++) g.box(s * (a + 0.09 + k * (w + 0.18)), 0, 0, 0.18, H, 0.17, { bevel: 0.012, skip: 'bottom' })
        for (let v = 0; v < 2; v++) {
          const x = s * (a + 0.18 + w / 2 + v * (w + 0.18)), rows = [[0.12, 0.68], [0.92, 0.82], [1.86, 0.72]]
          g.use(M.marble, 0xe9e4d9)
          for (const y of [0.0, 0.8, 1.74, H - 0.14]) {
            g.box(x, y, 0, w, y ? 0.12 : 0.13, 0.15, { bevel: 0.01, skip: 'leftright' })
            for (const f of [-1, 1]) g.at(x, y + 0.06, f * 0.075, f > 0 ? 0 : PI, () => { for (let i = 0; i < 6; i++) stud(g, -w / 2 + ((i + 0.5) * w) / 6, 0, 0, 0.026, 0.02) })
          }
          rows.forEach(([y, h], r) => {
            for (const f of [-1, 1]) g.at(x, y + h / 2, f * 0.05, f > 0 ? 0 : PI, () => {
              g.use(M.marble, 0xf4eee2)
              const e = [[-w / 2 + 0.05, -h / 2 + 0.05], [w / 2 - 0.05, -h / 2 + 0.05], [w / 2 - 0.05, h / 2 - 0.05], [-w / 2 + 0.05, h / 2 - 0.05]]
              bead(g, e, 0.05, 0.03, 0.001, { closed: true })
              if (f < 0 && r !== 1) return bead(g, e.map(([p, q]) => [p * 0.8, q * 0.72]), 0.03, 0.016, 0.001, { closed: true })
              field(g, w - 0.14, h - 0.14, r === 2 ? 'cross' : r === 1 ? 'tree' : 'lozenge')
            })
          })
          // Ring handle carved in relief.
          for (const f of [-1, 1]) g.at(s * (a + 0.09 + (v ? 2 : 0.0) * (w + 0.18)), 1.12, f * 0.085, f > 0 ? 0 : PI, () => bead(g, circle(0, 0, 0.05, 12), 0.02, 0.014, 0, { closed: true }))
        }
        g.collider(() => g.box((s * (a + b)) / 2, 0, 0, b - a, H, 0.17))
      }
      // Wooden beam, painted frieze of marble above it.
      g.use(M.timber, 0xcdb294).box(0, H, 0, 2 * half - 0.01, 0.2, 0.24, { bevel: 0.014 })
      g.use(M.carved, 0xece6d9).box(0, H + 0.2, 0, 2 * half - 0.01, 0.26, 0.16, { skip: 'leftright' })
      g.use(M.marble, 0xe6e1d6).box(0, H + 0.46, 0, 2 * half - 0.01, 0.07, 0.26, { bevel: 0.015 })
    })
  })
}

// ---------------------------------------------------------------- Holy Well

function holyWell(m, Q) {
  const x = 32.05, z = -34.5
  m.part('t-well', IN, (g) => {
    g.at(x, 0, z, 0, () => {
      const oct = (r) => Array.from({ length: 8 }, (_, i) => [r * cos(((i + 0.5) * PI) / 4), r * sin(((i + 0.5) * PI) / 4)])
      stone(g, 'por').prism(oct(1.12), 0, 0.14)
      stone(g, 'white').prism(oct(0.86), 0.14, 0.24)
      g.collider(() => { g.prism(oct(1.12), 0, 0.14), g.prism(oct(0.86), 0.14, 0.24), g.prism(oct(0.58), 0.2, 1.1) })
      // One drum of old limestone, its lip cut by ropes.
      g.use(M.limestone, 0xe6d8be)
      g.lathe([[0.6, 0.24], [0.6, 0.31], [0.54, 0.35], [0.5, 0.42], [0.49, 0.8], [0.53, 0.88], [0.56, 0.93], [0.55, 1.0]], { seg: 28, crease: 0.4 })
      const cut = [0.3, 0.62, 1.7, 2.5, 3.3, 3.9, 5.1, 5.7], lip = (a) => cut.reduce((s, c) => s + 0.035 * Math.exp(-(((a - c) / 0.055) ** 2)), 0)
      g.surf(112, 3, (u, v) => { const a = u * TAU, q = lip(a), r = lerp(0.55, 0.4 + q, v); return [r * sin(a), 1.0 + 0.02 * sin(PI * v) - (v > 0.4 ? q * 0.5 : 0), r * cos(a)] })
      g.surf(56, 1, (u, v) => { const a = u * TAU, r = 0.4 + lip(a) * (1 - v); return [r * sin(a), lerp(1.0 - lip(a) * 0.5, 0.42, v), r * cos(a)] })
      g.use(M.wetstone, 0x2a2824).lathe([[0.42, 0.44], [0, 0.44]], { seg: 20 })
      g.use(M.limestone, 0xe9dcc4)
      for (let k = 0; k < 4; k++) g.at(0.495 * sin((k * PI) / 2), 0.61, 0.495 * cos((k * PI) / 2), (k * PI) / 2, () => crux(g, 0.13, 0, { foot: 1.2, w0: 0.012, w1: 0.036, h: 0.018 }))
      // Bronze hoop with chain and bucket.
      g.use(M.bronze, 0xf0d5a4)
      g.tube(Array.from({ length: 13 }, (_, i) => [0.52 * cos((PI * i) / 12), 0.95 + 1.15 * sin((PI * i) / 12), 0]), 0.022, { seg: 8 })
      g.at(0, 2.1, 0, PI / 2, () => K.cross(g, 0.34, { mat: M.bronze, tint: 0xf6dfb4 }))
      for (let i = 0; i < 15; i++) g.at(0, 2.05 - i * 0.052, 0, (i % 2) * (PI / 2), () => g.tube(circle(0, 0, 1, 6).map(([a, b]) => [a * 0.012, b * 0.03, 0]), 0.004, { seg: 3, closed: true }))
      g.lathe([[0, 1.02], [0.075, 1.02], [0.09, 1.05], [0.1, 1.2], [0.108, 1.21], [0.1, 1.22], [0.092, 1.2], [0.082, 1.06], [0, 1.05]], { seg: 18 })
      g.tube([[-0.1, 1.21, 0], [-0.06, 1.29, 0], [0, 1.31, 0], [0.06, 1.29, 0], [0.1, 1.21, 0]], 0.006, { seg: 5 })
    })
    // Low screen between the last column and the wall, open in the middle.
    closure(m, g, [29.95, -32.2], [31.05, -32.2], 0, 1.0, { mat: 'ros' }), closure(m, g, [33.05, -32.2], [34.1, -32.2], 0, 1.0, { mat: 'ros' })
    for (const p of [31.1, 33.0]) stone(g, 'white').box(p, 0, -32.2, 0.17, 1.12, 0.2, { bevel: 0.014 }), g.ball(p, 1.2, -32.2, 0.085, { seg: 12 }), g.collider(() => g.box(p, 0, -32.2, 0.17, 1.12, 0.2))
  })
  Q.icon('christ', x, 1.3, -D.EZ + 0.03, 0)
  Q.stand(30.75, 0, -36.0, 0.92), Q.tray(33.4, 0, -35.9)
}

// ---------------------------------------------------------------- oratory in the north aisle

function oratory(m, Q) {
  const x = -25.4, z = -35.0
  m.part('t-oratory', IN, (g) => {
    stone(g, 'pro').box(x, 0, z, 3.0, 0.15, 2.2, { bevel: 0.012 })
    g.collider(() => { g.box(x, 0, z, 3.0, 0.15, 2.2), g.box(x, 0.1, z - 0.2, 1.5, 1.0, 0.85) })
    g.at(x, 0.15, z - 0.2, 0, () => {
      // Small altar: slab on a block and four legs, a red cloth with gold bands, white linen on top.
      stone(g, 'white').box(0, 0, 0, 0.5, 0.86, 0.45, { bevel: 0.01 })
      for (const s of [-1, 1]) for (const t of [-1, 1]) g.lathe([[0.065, 0], [0.05, 0.06], [0.045, 0.76], [0.065, 0.86]], { x: s * 0.6, z: t * 0.3, seg: 10 })
      g.box(0, 0.86, 0, 1.44, 0.09, 0.84, { bevel: 0.014 })
      const W = 0.735, Z = 0.435, drop = 0.4, wave = (u) => 0.012 * sin(u * 40) + 0.01 * sin(u * 23)
      const skirt = (a, b, n) => { for (const [y0, y1, t] of [[0.95 - drop, 0.95 - drop + 0.05, 0xc79a4a], [0.95 - drop + 0.05, 0.958, 0x86202e]]) g.use(M.cloth, t).surf(26, 2, (u, v) => { const k = wave(u * 1.4) * (1 - (lerp(y0, y1, v) - 0.55) / 0.42), p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; return [p[0] + n[0] * (0.004 + k), lerp(y0, y1, v), p[1] + n[1] * (0.004 + k)] }) }
      skirt([-W, Z], [W, Z], [0, 1]), skirt([W, Z], [W, -Z], [1, 0]), skirt([W, -Z], [-W, -Z], [0, -1]), skirt([-W, -Z], [-W, Z], [-1, 0])
      g.use(M.cloth, 0xf2ebdb).box(0, 0.957, 0, 2 * W, 0.006, 2 * Z)
      // Silver casket for relics, two small candlesticks.
      g.at(0, 0.963, -0.12, 0, () => {
        g.use(M.silver, 0xdcdedf).box(0, 0.015, 0, 0.4, 0.17, 0.24, { bevel: 0.006 }), g.box(0, 0, 0, 0.43, 0.02, 0.27)
        g.poly([[-0.21, 0.185, 0.13], [0.21, 0.185, 0.13], [0.13, 0.27, 0], [-0.13, 0.27, 0]]), g.poly([[0.21, 0.185, -0.13], [-0.21, 0.185, -0.13], [-0.13, 0.27, 0], [0.13, 0.27, 0]])
        g.poly([[0.21, 0.185, 0.13], [0.21, 0.185, -0.13], [0.13, 0.27, 0]]), g.poly([[-0.21, 0.185, -0.13], [-0.21, 0.185, 0.13], [-0.13, 0.27, 0]])
        g.use(M.gilt, 0xf4e3c0)
        for (let i = 0; i < 5; i++) g.at(-0.15 + i * 0.075, 0.1, 0.12, 0, () => (i === 2 ? crux(g, 0.05, 0, { foot: 1.2, w0: 0.004, w1: 0.016, h: 0.008 }) : bead(g, circle(0, 0, 0.026, 10), 0.01, 0.007, 0, { closed: true })))
        for (let i = 0; i < 12; i++) stud(g, -0.18 + i * 0.0327, 0.028, 0.121, 0.007), stud(g, -0.18 + i * 0.0327, 0.172, 0.121, 0.007)
      })
      for (const s of [-1, 1]) g.at(s * 0.52, 0.963, -0.1, 0, () => { g.use(M.gilt, 0xf4e3c0).lathe([[0.065, 0], [0.058, 0.02], [0.014, 0.045], [0.022, 0.12], [0.012, 0.2], [0.04, 0.23], [0.012, 0.235]], { seg: 12 }); g.use(M.plaster, 0xf0dcae).lathe([[0.012, 0.225], [0.011, 0.36], [0, 0.36]], { seg: 7 }); g.use(M.flame, 0xffb45a).lathe([[0, 0.362], [0.007, 0.38], [0, 0.42]], { seg: 6 }) })
    })
    // Rail between the two columns for the hangings.
    g.use(M.bronze, 0xe8cd9c).tube([[-29.05, 3.72, -31.9], [-21.75, 3.72, -31.9]], 0.02, { seg: 7 })
  })
  for (const p of [-28.45, -27.6, -23.2, -22.35]) Q.at('q-hang-purple', p, 0.04, -31.9, 0, { scale: [0.88, 1.22, 1] })
  Q.icon('virgin', x, 1.55, -D.EZ + 0.03, 0)
  Q.stand(x - 1.95, 0, z + 0.3), Q.stand(x + 1.95, 0, z + 0.3), Q.tray(x + 2.6, 0, z + 1.6)
  Q.solid('q-chest', x - 5.6, 0, -36.2, 0, 1.15, 0.7, 0.56), Q.solid('q-jars', x - 7.9, 0, -36.1, 0.6, 0.6, 0.7, 0.6)
  Q.at('q-carpet', x, 0.0, z + 2.35, PI / 2, { scale: [0.9, 1, 0.95] })
  m.lamp(x, 1.45, z - 0.1, 2)
}

// ---------------------------------------------------------------- everything else

export function places(m) {
  const Q = put(m), G = D.F2
  marbleDoor(m), holyWell(m, Q), oratory(m, Q)
  // Curtains of the three royal doors, on the side of the narthex, hung from hooks over the frames.
  m.part('t-rods', IN, (g) => {
    const rod = (a, b, y, z) => { g.use(M.bronze, 0xf0d5a4).tube([[a, y, z], [b, y, z]], 0.024, { seg: 7 }); for (const x of [a, b]) g.ball(x, y, z, 0.045, { seg: 9 }), g.tube([[x * 0.985 + ((a + b) / 2) * 0.015, y + 0.03, D.NZ0], [x * 0.985 + ((a + b) / 2) * 0.015, y + 0.05, z]], 0.018, { seg: 6 }) }
    rod(-2.35, 2.35, 7.02, 38.62)
    for (const s of [-1, 1]) rod(s * 5.75 - 1.5, s * 5.75 + 1.5, 5.98, 38.68)
    // Rail in the empress's loge.
    g.use(M.gilt, 0xf4e3c0).tube([[-2.72, LOGE - 0.42, 37.45], [2.72, LOGE - 0.42, 37.45]], 0.018, { seg: 7 })
  })
  Q.pair(0, 0, 38.62, 0, 4.5, 7.0, { kind: 'purple', wide: 1.55 })
  for (const s of [-1, 1]) Q.pair(s * 5.75, 0, 38.68, 0, 2.86, 5.96, { wide: 1.02 })
  Q.pair(0, UPBASE + 0.02, 37.45, 0, 5.36, LOGE - UPBASE - 0.46, { kind: 'purple', wide: 1.35 })
  Q.solid('q-seat', 0, G + 0.016, 40.9, PI, 1.0, 1.2, 0.9)
  Q.stand(-1.75, G + 0.006, 41.5, 0.9), Q.stand(1.75, G + 0.006, 41.5, 0.9)
  // Before the sanctuary: icons on desks, sand for the candles, great stands beside the doors.
  Q.shrine('christ', 4.95, 0, -25.0, 0), Q.shrine('virgin', -4.95, 0, -25.0, 0)
  for (const s of [-1, 1]) Q.tray(s * 3.75, 0, -25.0), Q.stand(s * 2.55, 0, -26.0, 1.12), Q.stand(s * 6.2, 0, -25.9, 1.12), Q.stand(s * 3.15, 0.5, -31.0)
  Q.solid('q-book', 0.98, 2.55, -11.1, PI, 0.6, 1.3, 0.45)
  Q.at('q-carpet', 0, 0.5, -30.0, 0)
  // Two candle stands light the portrait of Alexander, which hangs in the shade of its pier.
  for (const z of [13.0, 16.3]) Q.stand(-D.PX - 0.7, G + 0.006, z, 1.05)
  // Icons on the piers, each with its lamp.
  for (const s of [-1, 1]) {
    Q.icon(s > 0 ? 'christ' : 'virgin', s * 3.375, 1.45, 38.8, 0)
    Q.icon(s > 0 ? 'virgin' : 'christ', s * (D.PX + 0.03), 1.45, -14.7, (s * PI) / 2), Q.tray(s * (D.PX + 0.75), 0, -13.55)
    Q.icon(s > 0 ? 'christ' : 'virgin', s * (D.PX + 0.03), 1.45, 14.7, (s * PI) / 2)
    Q.icon(s > 0 ? 'virgin' : 'christ', s * (D.BX - 0.03), G + 1.4, -14.7, (-s * PI) / 2)
    // Benches under the windows and in the narthexes.
    for (const z of s > 0 ? [-20.3, -6.85, 7.4, 27.35] : [-27.35, -6.85, 6.85, 27.35]) Q.solid('q-bench', s * 33.78, 0, z, (-s * PI) / 2, 2.2, 0.9, 0.45)
    for (const z of [-27.35, -6.85, 6.85]) Q.solid('q-bench', s * 33.78, G + 0.004, z, (-s * PI) / 2, 2.2, 0.9, 0.45)
    for (const x of [13.5, 27]) Q.solid('q-bench', s * x, 0, D.NZ1 - 0.36, PI, 2.2, 0.9, 0.45)
    Q.solid('q-bench', s * 13.5, 0, D.XZ1 - 0.38, PI, 2.2, 0.9, 0.45)
    Q.solid('q-jars', s * 33.5, 0, 36.05, s, 0.6, 0.7, 0.6)
    Q.solid('q-chest', s * 33.7, G + 0.004, -34.6, (-s * PI) / 2, 1.15, 0.7, 0.56)
  }
}
