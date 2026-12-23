// Saints Sergius and Bacchus (Little Hagia Sophia), built by Justinian and Theodora next to the palace of Hormisdas, 527-536.
// Plan and heights after Van Millingen (1912), Mathews (1971), Mango (1972) and the published surveys: an octagon of eight piers about
// 16 m across inside an irregular rectangle, straight sides on the main axes and curved ones on the diagonals, two tiers of
// columns, a dome of sixteen segments alternately flat and scalloped, eight windows in the flat ones.
// As in 1000: no minaret, no Ottoman porch, original marble floor, gold mosaic (Procopius: "outshines the sun by the gleam of its
// stones, everywhere adorned with gold"). Conjecture: the pattern of the mosaics, the templon, the west porch, the exact roofs.
// Local frame: −Z = liturgical east, +X = south, floor y = 0 under the dome.
import { M } from '../kit/materials.js'
import { PI, TAU, abs, atan2, cos, hypot, lerp, max, min, pow, random, sin, sqrt } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, portico, archBands, band, domeSkin, doorFrame, grow, revetment, roof, sawtooth, shade, side, walls } from './palace/lib.js'
import { inscribe } from './palace/letters.js'
import * as Lib from './churches/lib.js'
import * as Fit from './churches/fittings.js'
import * as Mural from './churches/murals.js'
import * as Art from './churches/paint.js'
import * as Plain from './churches/aniconic.js'
import * as Frieze from './churches/friezes.js'
import * as Yard from './churches/yard.js'

const A = 8, SIDE = 2 * A * Math.tan(PI / 8), W = 2.6 // apothem, side of the octagon, half width of the openings
const ENT = 5.0, GAL = 6.15, SPR = 10.75, OCT = 13.9 // entablature, gallery floor, springing of the great arches, foot of the dome
const T = 1.7 // depth of the piers
const RC = 9.75 // foot of the small gallery arches

// Irregular outer rectangle, front (west) wall first. Real corners are a degree or two out of square.
const OUT = [[-15.1, 14.3], [15.7, 14.9], [15.2, -14.4], [-14.7, -14.1]]
const WALL = 1.15, TOP = 12.2
const NX = [[-15.1, 20.3], [15.7, 20.9]] // west wall of the narthex

const TEXT = '+ ΑΛΛΟΙ ΜΕΝ ΒΑΣΙΛΗΕΣ ΕΤΙΜΗΣΑΝΤΟ ΘΑΝΟΝΤΑΣ ΑΝΕΡΑΣ ΩΝ ΑΝΟΝΗΤΟΣ ΕΗΝ ΠΟΝΟΣ · ΗΜΕΤΕΡΟΣ ΔΕ ΕΥΣΕΒΙΗΝ ΣΚΗΠΤΟΥΧΟΣ ΙΟΥΣΤΙΝΙΑΝΟΣ ΑΕΞΩΝ ΣΕΡΓΙΟΝ ΑΙΓΛΗΕΝΤΙ ΔΟΜΩ ΘΕΡΑΠΟΝΤΑ ΓΕΡΑΙΡΕΙ ΧΡΙΣΤΟΥ ΠΑΓΓΕΝΕΤΑΟ · ΤΟΝ ΟΥ ΠΥΡΟΣ ΑΤΜΟΣ ΑΝΑΠΤΩΝ ΟΥ ΞΙΦΟΣ ΟΥΧ ΕΤΕΡΗ ΒΑΣΑΝΩΝ ΕΤΑΡΑΞΕΝ ΑΝΑΓΚΗ · ΑΛΛΑ ΘΕΟΥ ΤΕΤΛΗΚΕΝ ΥΠΕΡ ΧΡΙΣΤΟΙΟ ΔΑΜΗΝΑΙ ΑΙΜΑΤΙ ΚΕΡΔΑΙΝΩΝ ΔΟΜΟΝ ΟΥΡΑΝΟΥ · ΑΛΛ ΕΝΙ ΠΑΣΙΝ ΚΟΙΡΑΝΙΗΝ ΒΑΣΙΛΗΟΣ ΑΚΟΙΜΗΤΟΙΟ ΦΥΛΑΞΟΙ ΚΑΙ ΚΡΑΤΟΣ ΑΥΞΗΣΕΙΕ ΘΕΟΣΤΕΦΕΟΣ ΘΕΟΔΩΡΗΣ ΗΣ ΝΟΟΣ ΕΥΣΕΒΙΗ ΦΑΙΔΡΥΝΕΤΑΙ ΗΣ ΠΟΝΟΣ ΑΙΕΙ ΑΚΤΕΑΝΩΝ ΘΡΕΠΤΗΡΕΣ ΑΦΕΙΔΕΕΣ ΕΙΣΙΝ ΑΓΩΝΕΣ'

/** Point in the frame of side k (0 = west/front, 2 = south, 4 = east, 6 = north): x along it, z outwards. */
const at = (k, x, z) => {
  const a = (k * PI) / 4
  return [x * cos(a) + z * sin(a), -x * sin(a) + z * cos(a)]
}
const curved = (k) => k % 2 === 1
/** Nave boundary from the south-east pier over south, west and north to the north-east pier, moved outwards by d. */
function nave(d = 0, n = 16) {
  const p = []
  for (const k of [3, 2, 1, 0, 7, 6, 5]) {
    const line = curved(k)
      ? Array.from({ length: n + 1 }, (_, i) => { const f = lerp(PI / 2, -PI / 2, i / n); return [(W + d) * sin(f), A + 0.04 + (W + d) * max(0, cos(f))] })
      : [[W, A + d], [-W, A + d]]
    p.push(at(k, SIDE / 2, A), ...line.map(([x, z]) => at(k, x, z)))
  }
  p.push(at(5, -SIDE / 2, A))
  return p.filter((q, i) => !i || hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.02)
}
/** Radius of the back of the arcade in direction a (0 = +Z), and of the inner face of the outer wall. */
function inner(a) {
  const k = Math.round(a / (PI / 4)), f = a - (k * PI) / 4
  if (k % 2 === 0) return (A + 0.62) / cos(f)
  // Ray against the circle of the exedra, or the pier next to it.
  const R = W + 0.5, c = A, disc = R * R - pow(c * sin(f), 2)
  return max((A + 0.62) / cos(f), disc > 0 ? c * cos(f) + sqrt(disc) : 0)
}
const IN = grow(OUT, -WALL)
function outer(a) {
  const d = [sin(a), cos(a)]
  let best = 1e9
  IN.forEach((p, i) => {
    const q = IN[(i + 1) % 4], e = [q[0] - p[0], q[1] - p[1]], det = d[0] * e[1] - d[1] * e[0]
    if (abs(det) < 1e-9) return
    const t = (p[0] * e[1] - p[1] * e[0]) / det, s = (p[0] * d[1] - p[1] * d[0]) / det
    if (t > 0 && s > -1e-6 && s < 1 + 1e-6) best = min(best, t)
  })
  return best
}

export default function build(m) {
  const gold = [M.goldmosaic, 0xe9efff], pale = [M.proconnesian, 0xf6efe2]
  // ------------------------------------------------------------ columns
  for (const [n, mat, tint] of [['verde', M.verde, 0xffffff], ['red', M.rosso, 0xf2d6cc]]) {
    P.column(m, n, { h: ENT, r: 0.33, shaft: mat, tint, kind: 'fold', cap: 0.78, interior: true })
    P.column(m, n + '-up', { h: RC - GAL, r: 0.235, shaft: mat, tint, kind: 'ionic', cap: 0.34, impost: 0.4, base: 0.3, interior: true })
  }
  const places = []
  for (const k of [0, 1, 2, 3, 5, 6, 7])
    for (const s of [-1, 1]) {
      const f = s * 0.52, q = curved(k) ? [(W + 0.26) * sin(f), A + 0.04 + (W + 0.26) * cos(f)] : [s * 0.9, A + 0.36]
      const [x, z] = at(k, ...q), yaw = (k * PI) / 4 + (curved(k) ? f : 0)
      const even = (k + (s > 0 ? 1 : 0)) % 2 ? 'red' : 'verde'
      places.push([x, z])
      m.instance(even, x, 0, z, yaw)
      m.instance((even === 'red' ? 'verde' : 'red') + '-up', x, GAL, z, yaw)
    }

  // ------------------------------------------------------------ piers and the upper octagon
  const frame = (g, k, fn) => g.at(0, 0, 0, (k * PI) / 4, () => fn(k))
  m.part('piers', { interior: true, solid: true }, (g) => {
    for (let k = 0; k < 8; k++) {
      // Pier between side k and k + 1.
      const c = [at(k, W, A), at(k, SIDE / 2, A), at(k + 1, -W, A)], b = [at(k + 1, -W, A + T), at(k, W, A + T)]
      const ring = [...c, ...b]
      g.use(M.proconnesian, 0xf3ecde).prism(ring, 0, SPR - 0.55, { top: false })
    }
    for (let k = 0; k < 8; k++)
      frame(g, k, () => {
        // Wall over the opening with its great arch; the back of the wall faces the nave.
        const o = [{ x: SIDE / 2, y: GAL, w: 2 * W, h: SPR - GAL, arch: 1 }]
        g.at(-SIDE / 2, 0, A + T, () => g.use(M.brick, 0xdcb79c).wall(SIDE, SPR - 0.6, OCT - SPR + 0.6, T, [{ ...o[0], y: SPR - 0.6, h: 0.6 }], { mats: { back: gold, reveal: gold }, seg: 24 }))
        if (k === 4) return
        if (curved(k)) {
          // Semi-dome of the exedra and the wall below it, pierced by three small arches on the columns.
          g.at(0, 0, A + 0.04, () => {
            const R = W + 0.5
            const arches = [-1.04, 0, 1.04].map((f) => ({ x: (f + PI / 2) * R, y: RC, w: 0.93 * R, h: 0.02, arch: 0.6 }))
            const y1 = SPR + 0.02
            g.use(...pale).curvedWall(R, -PI / 2, PI / 2, RC, y1 + 0.75 - RC, 0.5, arches, { mats: { back: gold, reveal: pale }, seg: 14 })
            g.use(...gold).dome(0, SPR, 0, W + 0.02, { a0: -PI / 2, sweep: PI, seg: 24, rows: 12 })
            g.use(M.brick, 0xdcb79c).dome(0, SPR, 0, R, { a0: -PI / 2, sweep: PI, seg: 16, rows: 8, outside: true })
          })
        } else {
          const w = W * 2 / 3
          const arches = [0, 1, 2].map((i) => ({ x: (i + 0.5) * w, y: RC, w: w - 0.42, h: 0.02, arch: 1 }))
          const line = [[0, SPR]]
          for (let i = 1; i < 16; i++) line.push([W - W * cos((PI * i) / 16), SPR + W * sin((PI * i) / 16)])
          line.push([2 * W, SPR])
          // Solid lunette above the arcade: behind it lies the vault of the gallery.
          g.at(-W, 0, A + 0.62, () => {
            g.use(...pale).wall(2 * W, RC, SPR - RC, 0.5, arches, { mats: { back: gold, reveal: pale }, topline: line, caps: false, seg: 14 })
          })
        }
      })
  })
  // ------------------------------------------------------------ carved entablature with the verse inscription
  const path = nave(0.02)
  m.part('entablature', { interior: true }, (g) => {
    // Section leaning towards the nave: architrave with fillets, pulvinated frieze, inscription, dentils, modillions, crown.
    const s = [[0, 0], [0.04, 0], [0.04, 0.12], [0.08, 0.13], [0.08, 0.27], [0.11, 0.29], [0.13, 0.33], [0.13, 0.35]]
    const tint = 0xf6f0e3
    g.use(M.marble, tint).sweep(s, path, { y: ENT })
    // Undercut vine frieze: leaves and grapes in front of a bulging band that lies in their shadow.
    g.use(M.marble, 0xb9ab93).sweep([[0.1, 0], [0.16, 0.05], [0.18, 0.13], [0.15, 0.21], [0.1, 0.25]], path, { y: ENT + 0.35, crease: 2 })
    Frieze.run(m, g, Frieze.vine(m), path, ENT + 0.35, 0.56, { out: 0.1 })
    // Letters stand on a sunk band. The blue behind them is conjecture: colour of this kind was found on carved cornices of the time.
    g.use(M.marble, tint).sweep([[0.1, 0], [0.17, 0.01], [0.17, 0.05], [0.12, 0.06]], path, { y: ENT + 0.6, caps: false })
    g.use(M.marble, 0x6f86a0).sweep([[0.12, 0.06], [0.12, 0.31]], path, { y: ENT + 0.6, caps: false })
    g.use(M.marble, tint).sweep([[0.12, 0.31], [0.17, 0.32], [0.17, 0.36]], path, { y: ENT + 0.6, caps: false })
    g.use(M.marble, tint).sweep([[0.17, 0], [0.2, 0.01], [0.2, 0.09], [0.36, 0.1], [0.36, 0.13], [0.4, 0.14], [0.46, 0.2], [0.5, 0.23], [0.5, 0.27], [-0.5, 0.275]], path, { y: ENT + 0.88 + 0.08 - 0.02 })
    g.use(M.marble, 0xeee6d6).sweep([[-0.5, 0], [0, 0]], path, { y: ENT })
    // Dentils and the inscription follow the path.
    const seg = [], n = path.length
    let total = 0
    for (let i = 0; i < n - 1; i++) {
      const a = path[i], b = path[i + 1], l = hypot(b[0] - a[0], b[1] - a[1])
      seg.push([total, l, a, [(b[0] - a[0]) / l, (b[1] - a[1]) / l]])
      total += l
    }
    const on = (x, y, d) => {
      const q = seg.find((t) => x <= t[0] + t[1]) ?? seg[seg.length - 1], u = x - q[0]
      return [q[2][0] + q[3][0] * u - q[3][1] * d, y, q[2][1] + q[3][1] * u + q[3][0] * d]
    }
    Frieze.run(m, g, Frieze.dentils(m, { d: 0.1 }), path, ENT + 0.95, 0.52, { out: 0.19 })
    g.use(M.marble, 0xfffaf0)
    inscribe(g, TEXT, 0.19, (x, y, d) => on(x, ENT + 0.688 + y, 0.121 + d), { length: total - 0.7, at: 0.35, depth: 0.03, weight: 0.034 })
  })
  // ------------------------------------------------------------ vaults
  const cuts = [], N = 96
  for (let i = 0; i <= N; i++) cuts.push((i / N) * TAU)
  const annulus = (g, y, rise, out, mat, lift) => {
    // Ring vault between the arcade and the outer walls, open at the sanctuary (a = π).
    for (const [p, q] of [[PI + 0.36, TAU + PI - 0.36]]) {
      const stops = [p, q]
      IN.forEach(([x, z]) => { let a = atan2(x, z); while (a < p) a += TAU; if (a < q) stops.push(a) })
      stops.sort((a, b) => a - b)
      for (let i = 0; i < stops.length - 1; i++) {
        const [a0, a1] = [stops[i], stops[i + 1]]
        g.use(...mat).surf(Math.ceil((a1 - a0) * 16), 10, (u, v) => {
          const a = lerp(a0, a1, u), r = lerp(inner(a) - 0.1, outer(a) + 0.05, v)
          return [r * sin(a), y + lift * (1 - v) + rise * pow(max(0, sin(PI * v)), 0.62), r * cos(a)]
        }, { flip: out })
      }
    }
  }
  m.part('aisle-vaults', { interior: true }, (g) => {
    // The inner edge lies above the openings of the arcades, the outer one on the cornice of the walls.
    annulus(g, 4.35, 0.95, false, gold, 0.72)
    annulus(g, 9.95, 1.3, false, gold, 0.8)
    annulus(g, 10.1, 1.32, true, [M.brick], 0.84)
    for (const [y, rise, lift, k] of [[4.35, 0.95, 0.72, 11], [9.95, 1.3, 0.8, 12]]) {
      const R = 11.6, on = (u, v) => { const a = u / R, r0 = inner(a > PI ? a - TAU : a) - 0.1, r1 = outer(a) + 0.05, t = v / 4, r = lerp(r0, r1, t); return [r * sin(a), y - 0.014 + lift * (1 - t) + rise * pow(max(0, sin(PI * t)), 0.62), r * cos(a)] }
      // Coloured borders along both edges, bands across, a cross in a wreath in every field. Conjecture, after vaults of the time in Hagia Sophia.
      const c = new Art.Painter(g, { map: on, edge: 0.4, q: 0.6, mat: M.mosaic, lift: 0.02 }), a = (PI + 0.42) * R, b = (TAU + PI - 0.42) * R, n = k === 11 ? 16 : 14, d = (b - a) / n
      const ribbon = (p) => { c.line(p, 0.24, 0x2f4a78); c.line(p, 0.035, 0xe9d9a8) }, along = (v) => Array.from({ length: 385 }, (_, i) => [lerp(a, b, i / 384), v])
      for (const v of [0.42, 3.58]) ribbon(along(v))
      for (const v of [0.6, 3.4]) c.line(along(v), 0.03, 0x9a3428)
      for (let i = 1; i < n; i++) ribbon(Array.from({ length: 9 }, (_, j) => [a + i * d, lerp(0.54, 3.46, j / 8)]))
      for (let i = 0; i < n; i++) c.at(a + (i + 0.5) * d, 2, 0.62, () => {
        c.oval(0, 0, 1, 1, 0x3f6b45, { n: 32 }).oval(0, 0, 0.87, 0.87, 0xf2e8cf, { n: 32 }).oval(0, 0, 0.82, 0.82, i % 2 ? 0x7a2f3a : 0x35557f, { n: 32 })
        c.at(0, -0.62, 1.24, () => Art.steppedCross(c, { steps: false, fill: 'gold', w: 0.02 }))
        for (const x of [-1.75, 1.75]) for (const [e, f] of [[0, 0.3], [0, 0.16]]) c.oval(x, e, f * 0.55, f, f > 0.2 ? 0x3f6b45 : 0xb03a2c, { n: 10 })
      })
    }
  })
  // Borders on the great arches, a cross in a wreath in each conch and lunette. Patterns are conjecture; Procopius only speaks of gold.
  m.part('gold-art', { interior: true, shadow: false }, (g) => {
    const wreath = (c, y, r) => c.at(0, y, r, () => {
      c.oval(0, 0, 1, 1, 0x3f6b45, { n: 40 }).oval(0, 0, 0.86, 0.86, 0xf2e8cf, { n: 40 }).oval(0, 0, 0.82, 0.82, 0x35557f, { n: 40 })
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; c.oval(0.93 * cos(a), 0.93 * sin(a), 0.045, 0.045, i % 3 ? 0x86a35e : 0xb03a2c, { n: 6 }) }
      c.at(0, -0.62, 1.24, () => Art.steppedCross(c, { steps: false, fill: 'gold', w: 0.02 }))
    })
    const conch = Lib.piece(m, 'exedra-art', { interior: true, plain: 0, shadow: false, far: 90 }, (h) => {
      Plain.matt(h, W + 0.02, 0, 0, { rows: 44, tint: 0xc79c56, seed: 8, e0: 0.14, e1: 1.42 })
      const c = new Art.Painter(h, { map: Lib.conchMap(W + 0.02, 0), edge: 0.35, q: 0.6, mat: M.mosaic, lift: 0.055 })
      wreath(c, 1.75, 0.66)
      c.at((-PI * W) / 2, 0, 1, () => Art.border(c, PI * W, 0.05, 0.3, 'scroll'))
    })
    const lunette = Lib.piece(m, 'lunette-art', { interior: true, plain: 0, shadow: false, far: 90 }, (h) => {
      const c = new Art.Painter(h, { edge: 0.5, q: 0.6, mat: M.mosaic, lift: 0.02 })
      wreath(c, 1.12, 0.62)
      for (const s of [-1, 1]) c.line([[s * 0.7, 0.72], [s * 1.1, 0.5], [s * 1.5, 0.68], [s * 1.85, 0.5], [s * 2.1, 0.62]], 0.05, 0x3f6b45, { smooth: 4 })
      for (const s of [-1, 1]) for (const [x, y, e] of [[0.9, 0.78, 1], [1.12, 0.36, -1], [1.34, 0.78, 1], [1.62, 0.44, -1], [1.86, 0.7, 1]]) c.poly([[s * x, y - 0.1 * e], [s * (x + 0.09), y + 0.04 * e], [s * x, y + 0.12 * e], [s * (x - 0.09), y + 0.04 * e]], 0x5f8050, { smooth: 2 })
    })
    // Vine border on the wall round every great arch.
    const round = Lib.piece(m, 'arch-art', { interior: true, plain: 0, shadow: false, far: 90 }, (h) => {
      const q = W + 0.3, c = new Art.Painter(h, { map: (u, v) => { const a = u / q, r = W + 0.12 + v; return [r * sin(a), r * cos(a), 0.012] }, edge: 0.4, q: 0.6, mat: M.mosaic, lift: 0 })
      c.at((-PI * q) / 2, 0, 1, () => Art.border(c, PI * q, 0, 0.34, 'scroll'))
    })
    for (let k = 0; k < 8; k++) frame(g, k, () => {
      Lib.put(m, g, round, 0, SPR, A, PI)
      if (k === 4) { Mural.arc(m, g, 0, SPR + 0.02, A + 0.2, W - 0.012, 'scroll', { mat: M.mosaic, h: 0.9 }); Mural.arc(m, g, 0, SPR + 0.02, A + 1.0, W - 0.012, 'rosette', { mat: M.mosaic, h: 0.9 }) } else if (curved(k)) Lib.put(m, g, conch, 0, SPR, A + 0.04, PI)
      else Lib.put(m, g, lunette, 0, SPR, A + 0.12, PI)
    })
    g.at(0, 10.2, -14.55, 0, () => {
      Plain.matt(g, 2.95, 0, 0, { rows: 48, tint: 0xc79c56, seed: 4, e0: 0.12, e1: 1.42 })
      const c = new Art.Painter(g, { map: Lib.conchMap(2.95, 0), edge: 0.35, q: 0.6, mat: M.mosaic, lift: 0.055 })
      c.at(0, 0.62, 2.3, () => Art.jewelCross(c))
      c.at((-PI * 2.95) / 2, 0, 1, () => Art.border(c, PI * 2.95, 0.06, 0.4, 'scroll'))
    }, { scale: [1, 0.92, 1] })
  })
  // ------------------------------------------------------------ bema and apse
  const BZ = -A - 0.1, EZ = -14.25, AR = 2.95
  m.part('bema', { interior: true, solid: true }, (g) => {
    for (const s of [-1, 1])
      g.at(s * (W + 0.02), 0, s > 0 ? EZ - 0.3 : BZ - T + 0.2, (s * PI) / 2 + PI, () => {
        // Side walls of the sanctuary: a door below, a triple window to the gallery above. Front face looks into the bema.
        const L = abs(EZ - 0.3 - (BZ - T + 0.2))
        const o = [{ x: L / 2, y: 0, w: 1.5, h: 2.3, arch: 1 }, { x: L / 2, y: GAL + 1.05, w: 1.7, h: 1.7, arch: 1 }]
        g.at(0, 0, 0, () => g.use(...pale).wall(L, 0, SPR, 0.6, o, { mats: { reveal: pale } }))
        g.at(L / 2, GAL, -0.3, () => P.parapet(g, 1.7, { h: 1.05 }))
        revetment(g, L, 0, [{ h: 0.3, mat: [M.marble, 0xe9e2d4], w: 2, frame: false }, { h: 1.5, mat: [M.verde], w: 0.8 }, { h: 2.6, mat: [M.proconnesian, 0xf6efe2], w: 0.8 }, { h: 0.6, mats: [[M.porphyry], [M.giallo]], w: 0.5 }], [o[0]])
        band(g, [[0, 0], [L, 0]], ENT + 0.9, 0.28, { closed: false })
      })
    const L = BZ - EZ
    g.use(...gold).barrel(0, SPR, (BZ + EZ) / 2 - 0.2, W + 0.02, L + 0.6, { seg: 24 })
    g.use(M.brick, 0xdcb79c).barrel(0, SPR, (BZ + EZ) / 2 - 0.6, W + 0.3, L - 0.4, { seg: 12, outside: true })
  })
  m.part('bema-roof', { far: 700 }, (g) => {
    // The sanctuary vault rises above the aisle roofs as a leaded barrel ending in a brick gable.
    const R = W + 0.62, z0 = EZ - 0.35, z1 = -A - 1, y = SPR + 0.05
    g.use(M.lead).barrel(0, y, (z0 + z1) / 2, R, z1 - z0, { seg: 16, outside: true })
    for (let i = 1; i < 7; i++) { const z = lerp(z0, z1, i / 7); g.tube(Array.from({ length: 13 }, (_, k) => [R * cos((PI * k) / 12), y + R * sin((PI * k) / 12), z]), 0.035, { seg: 5, caps: false }) }
    const line = Array.from({ length: 17 }, (_, k) => [R * cos((PI * k) / 16), y + R * sin((PI * k) / 16)])
    g.use(M.brick, 0xf0cfb6).shape(line, [], (a, b) => [a, b, z0 - 0.02], true)
    g.use(M.brick, 0xf0cdb4).at(0, 0, z0 - 0.08, PI, () => g.arch(0, y, 0, R - 0.25, 0.32, 0.24, { seg: 20 }))
  })
  const apseO = [-0.72, 0, 0.72].map((f) => ({ f, y: 2.6, w: 1.15, h: 2.5, arch: 1 }))
  m.part('apse-far', { near: 260 }, (g) => {
    const R = AR + 1.1, a = (i) => PI / 2 + 0.04 + (i * (PI - 0.08)) / 3, ring = [0, 1, 2, 3].map((i) => [(R + 0.35) * sin(a(i)), i % 3 ? EZ - 0.3 + (R + 0.35) * cos(a(i)) : -14.0])
    g.use(M.bands, 0xf0dcc8).prism(ring, -1, 13.2, { top: false })
    for (let i = 0; i < 3; i++) side(g, ring, i, (len) => { for (const [y, h] of [[2.6, 3.1], [7.6, 2.3]]) g.use(M.blackmarble, 0x5a5048).quad([len / 2 - 0.6, y, 0.03], [len / 2 + 0.6, y, 0.03], [len / 2 + 0.6, y + h, 0.03], [len / 2 - 0.6, y + h, 0.03]) })
  })
  m.part('apse', { far: 260, solid: true }, (g) => {
    // Semicircular inside, three-sided outside.
    const R = AR + 1.1, a = (i) => PI / 2 + 0.04 + (i * (PI - 0.08)) / 3
    const ring = [0, 1, 2, 3].map((i) => [(R + 0.35) * sin(a(i)), i % 3 ? EZ - 0.3 + (R + 0.35) * cos(a(i)) : -14.0])
    for (let i = 0; i < 3; i++) {
      const len = hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]), at = i === 0 ? len / 2 + 0.25 : i === 2 ? len / 2 - 0.25 : len / 2
      const o = { x: at, y: 2.6, w: 1.25, h: 2.5, arch: 1 }, u = { x: at, y: 7.6, w: 1.25, h: 1.7, arch: 1 }
      g.use(M.bands, 0xf0dcc8).wallBetween(ring[i], ring[i + 1], -1, 13.2, 0.45, [o, u], { mats: { reveal: [M.brick, 0xf0cdb4] } })
      side(g, ring.slice(0, 4), i, () => { archBands(g, [o, u], { double: true }); P.glazing(g, o, -0.3, { bars: 1 }); P.glazing(g, u, -0.3, { bars: 1 }) })
    }
    g.at(0, 0, EZ - 0.3, () => {
      // Jambs and arch that join the wall of the church to the apse.
      for (const s of [-1, 1]) { const p = [[s * AR, 0, -0.1], [s * AR, 0, 1.4], [s * AR, 10.25, 1.4], [s * AR, 10.25, -0.1]]; g.use(...pale).poly(s > 0 ? p : p.reverse()) }
      g.use(...gold).barrel(0, 10.2, 0.6, AR, 1.4, { seg: 24, rise: 0.92 })
      g.use(M.brick).barrel(0, 10.2, 0.3, AR + 0.4, 1.0, { seg: 12, rise: 0.92, outside: true })
      // Lunette between the taller vault of the sanctuary and the arch of the apse.
      const lip = (z, d, flip, mat) => g.use(...mat).surf(24, 1, (u, v) => { const x = -2.86 + 5.72 * u; return [x, 10.2 + AR * 0.92 * sqrt(1 - (x / AR) ** 2) - 0.02 + v * d, z] }, { flip })
      lip(1.36, 0.75, false, gold)
      lip(1.2, 0.72, true, [M.brick])
      const o = { y: 2.6, h: 2.5 }, u = { y: 7.6, h: 1.7 }
      const holes = [0, 1, 2].flatMap((i) => [o, u].map((q) => ({ x: AR * ((i + 0.5) * (PI / 3)), y: q.y, w: 1.25, h: q.h, arch: 1 })))
      g.use(M.brick).curvedWall(AR + 0.42, PI / 2, PI * 1.5, 0, 10.2, 0.42, holes.map((h) => ({ ...h, x: h.x * (1 + 0.42 / AR) })), { mats: { reveal: pale, back: pale }, seg: 12 })
      g.use(M.brick).dome(0, 10.2, 0, AR + 0.4, { a0: PI / 2, sweep: PI, seg: 12, rows: 6, rise: 0.92, outside: true })
      g.collider(() => g.curvedWall(AR + 0.05, PI / 2, PI * 1.5, 0, 6, -0.3, [], {}))
      g.use(...gold).dome(0, 10.2, 0, AR, { a0: PI / 2, sweep: PI, seg: 28, rows: 14, rise: 0.92 })
      band(g, Array.from({ length: 21 }, (_, i) => { const b = PI * 1.5 - (i * PI) / 20; return [AR * sin(b), AR * cos(b)] }), ENT + 0.9, 0.28, { closed: false })
      // Lead half-roof.
      g.use(M.lead).lathe([[R + 0.75, 0], [R * 0.6, 1.3], [0.01, 2]], { y: 12.3, start: PI / 2 - 0.1, sweep: PI + 0.2, seg: 3, crease: 0.1 })
    })
    sawtooth(g, ring, 11.9, { closed: false })
  })
  // ------------------------------------------------------------ outer walls
  const lens = OUT.map((a, i) => hypot(OUT[(i + 1) % 4][0] - a[0], OUT[(i + 1) % 4][1] - a[1]))
  const low = { y: 2.1, w: 1.45, h: 1.7, arch: 1 }, high = { y: 7.35, w: 1.5, h: 1.75, arch: 1 }
  const fives = (L) => [0.1, 0.29, 0.5, 0.71, 0.9].map((f) => f * L)
  const doorW = { y: 0, w: 1.9, h: 3.1 }
  const op = [
    [...[0.16, 0.5, 0.84].map((f) => ({ ...doorW, x: f * lens[0], w: f === 0.5 ? 2.3 : 1.7, h: f === 0.5 ? 3.5 : 2.9 })), ...[0.3, 0.5, 0.7].map((f) => ({ x: f * lens[0], y: GAL, w: 2.4, h: 2.3, arch: 1 }))],
    fives(lens[1]).flatMap((x) => [{ ...low, x }, { ...high, x }]),
    [...[0.12, 0.27, 0.73, 0.88].flatMap((f) => [{ ...low, x: f * lens[2] }, { ...high, x: f * lens[2] }]), { x: lens[2] / 2 - 0.2, y: 0, w: AR * 2, h: 10.2, arch: 0.92 }],
    fives(lens[3]).flatMap((x) => [{ ...low, x }, { ...high, x }]),
  ]
  const nRing = [NX[0], NX[1], [15.75, 14.8], [-15.05, 14.2]], nLens = hypot(NX[1][0] - NX[0][0], NX[1][1] - NX[0][1])
  const nOp = [
    [...[0.24, 0.5, 0.76].map((f) => ({ x: f * nLens, y: 0, w: f === 0.5 ? 2.4 : 1.8, h: f === 0.5 ? 3.5 : 2.9 })), ...[0.1, 0.3, 0.5, 0.7, 0.9].map((f) => ({ ...high, x: f * nLens }))],
    [{ x: 3.1, y: 2.6, w: 1.2, h: 1.5, arch: 1 }, { x: 3.1, ...high, w: 1.3 }], [],
    [{ x: 3, y: 2.1, w: 1.3, h: 1.6, arch: 1 }, { x: 3, ...high, w: 1.3 }],
  ]
  const inside = { back: [M.marble, 0xefe7d8], reveal: [M.marble, 0xe8dfce] }
  m.part('walls', { far: 700, solid: true }, (g) => {
    g.use(M.bands, 0xf0dcc8)
    walls(g, OUT, -1.2, TOP + 1.2, WALL, op, { mats: { ...inside, front: [M.bands, 0xf0dcc8] }, only: [1, 2, 3] })
    walls(g, OUT, 0, TOP, WALL, op, { mats: { ...inside, front: [M.marble, 0xefe7d8] }, only: [0] })
    walls(g, nRing, -1.2, TOP + 1.2, 1.05, nOp, { mats: { ...inside }, only: [0, 1, 3] })
    // Openings start above the sunken foot of the wall, so the thresholds need filling in.
  })
  // Shallow buttresses where the narthex joins the church: the two are not in bond.
  m.part('joint', { far: 700, solid: true }, (g) => { for (const [x, z, s] of [[-15.1, 14.25, -1], [15.7, 14.35, 1]]) { g.use(M.bands, 0xf0dcc8).box(x + s * 0.02, -1.2, z, 0.5, TOP + 0.7, 1.6, { bevel: 0, skip: 'bottom' }); g.use(M.marble, 0xe3dbca).box(x + s * 0.02, TOP - 0.5, z, 0.62, 0.12, 1.72, { bevel: 0.03 }) } })
  // Projecting base course and the open scaffold holes of the masons.
  m.part('foot', { far: 150 }, (g) => {
    const run = (ring, i, list) => side(g, ring, i, (L) => {
      let x = 0
      for (const o of [...list.filter((o) => o.y < 0.5 && o.h < 9), null]) { const e = o ? o.x - o.w / 2 - 0.4 : L; if (e - x > 0.1) Lib.baseCourse(g, x, e, -0.25, 0.75); if (o) x = o.x + o.w / 2 + 0.4 }
      Lib.putlogHoles(g, L, 1.7, TOP - 1, undefined, list.map((o) => ({ ...o, w: o.w + 1, h: o.h + 0.6, y: o.y - 0.3 })))
    })
    run(OUT, 1, op[1]); run(OUT, 3, op[3]); run(nRing, 0, nOp[0]); run(nRing, 1, nOp[1]); run(nRing, 3, nOp[3])
    side(g, OUT, 2, (L) => { const c = L / 2 - 0.2; for (const [a, b] of [[0, c - 3.9], [c + 3.9, L]]) { Lib.baseCourse(g, a, b, -0.25, 0.75); g.at(a, 0, 0, 0, () => Lib.putlogHoles(g, b - a, 1.7, TOP - 1, undefined, op[2].filter((o) => o.h < 9).map((o) => ({ ...o, x: o.x - a, w: o.w + 1, h: o.h + 0.6, y: o.y - 0.3 })))) } })
  })
  m.part('trim', { far: 130 }, (g) => {
    for (const i of [1, 2, 3]) side(g, OUT, i, (L) => {
      const w = op[i].filter((o) => o.y > 0.5)
      archBands(g, w, { w: 0.36, double: true })
      for (const o of w) P.glazing(g, o, -0.55, { bars: 1 })
      band(g, [[0, 0], [L, 0]], 6.0, 0.2, { closed: false, tint: 0xe3dbca })
    })
    for (const i of [0, 1, 3]) side(g, nRing, i, (L) => {
      const w = nOp[i].filter((o) => o.y > 0.5)
      archBands(g, w, { w: 0.36, double: true })
      for (const o of w) P.glazing(g, o, -0.5, { bars: 1 })
      if (i === 0) for (const o of nOp[0].filter((o) => o.y < 0.5)) {
        doorFrame(g, o, 0.02, { t: 0.36 })
        g.at(o.x, 0, -0.6, () => P.doors(g, o.w, o.h, { open: o.x > 20 ? 0 : 1.45 })) // the stair runs behind the right-hand door
      }
      band(g, [[0, 0], [L, 0]], 6.0, 0.2, { closed: false, tint: 0xe3dbca })
    })
    sawtooth(g, [NX[0], NX[1], ...[OUT[1], OUT[2], OUT[3], OUT[0]].map((p) => [...p])], TOP - 0.3)
  })
  m.part('trim-in', { interior: true }, (g) => {
    side(g, OUT, 0, () => { for (const o of op[0].filter((o) => o.y < 0.5)) { doorFrame(g, o, 0.02, { t: 0.32 }); doorFrame(g, o, -WALL - 0.02, { t: 0.32, flip: true }); g.at(o.x, 0, -WALL + 0.2, () => P.doors(g, o.w, o.h, { open: -1.42 })) } })
    // Revetment on the inside of the aisles: walk the ring backwards so that the panels face inwards.
    const R = [...IN].reverse()
    const map = { 0: 2, 1: 1, 2: 0, 3: 3 }
    for (let i = 0; i < 4; i++) side(g, R, i, (L) => {
      const k = map[i], ow = op[k].map((o) => ({ ...o, x: L - (o.x - WALL) }))
      revetment(g, L, 0, [{ h: 0.3, mat: [M.marble, 0xe6decf], w: 2.4, frame: false }, { h: 1.45, mat: k % 2 ? [M.verde] : [M.rosso, 0xf6e6dc], w: 0.95 }, { h: 2.15, mat: [M.proconnesian, 0xf8f1e4], w: 0.9 }, { h: 0.42, mats: [[M.porphyry], [M.giallo], [M.verde]], w: 0.5 }], ow.filter((o) => o.y < 5))
      revetment(g, L, GAL, [{ h: 1.1, mat: [M.proconnesian, 0xf0e8da], w: 1.1 }, { h: 0.16, mat: [M.porphyry], w: 1.6 }, { h: 1.74, mat: [M.proconnesian, 0xf8f1e4], w: 0.9 }, { h: 0.4, mats: [[M.verde], [M.giallo]], w: 0.5 }], ow.filter((o) => o.y > 5 || o.h > 9).map((o) => (o.h > 9 ? { ...o, y: GAL, h: 6 } : o)), { fillet: false })
      band(g, [[0, 0], [L, 0]], 4.33, 0.2, { closed: false })
      band(g, [[0, 0], [L, 0]], 9.8, 0.2, { closed: false })
    })
  })
  // ------------------------------------------------------------ floors
  const inset = (r, d) => grow(r, -d)
  m.part('floor', { interior: true, solid: true, shadow: false }, (g) => {
    const full = [[NX[0][0] + 0.2, NX[0][1] - 0.2], [NX[1][0] - 0.2, NX[1][1] - 0.2], [15.0, -14.2], [-14.5, -13.9]]
    g.use(M.marblefloor, 0xf2ebdd).prism(full, -0.35, 0)
    g.at(0, 0, EZ - 0.3, () => g.prism(Array.from({ length: 13 }, (_, i) => { const a = PI / 2 + (i / 12) * PI; return [(AR + 0.3) * sin(a), (AR + 0.3) * cos(a)] }).reverse(), -0.3, 0.32))
    // Raised sanctuary, projecting a little into the octagon.
    const f = [[-W, EZ - 0.3], [W, EZ - 0.3], [W, -6.6], [-W, -6.6]]
    g.use(M.marble, 0xf4eddf).prism([...f].reverse(), 0, 0.32)
    g.box(0, 0, -6.45, 2 * W, 0.16, 0.34, { bevel: 0.02 })
  })
  m.part('floor-inlay', { interior: true, shadow: false }, (g) => {
    // Concentric bands and discs under the dome.
    const disc = (r0, r1, y, mat, t = 0xffffff, n = 72) => g.use(mat, t).lathe([[r1, y], [r0, y]], { seg: n })
    disc(0, 1.05, 0.006, M.porphyry)
    disc(1.05, 1.25, 0.006, M.marble, 0xffffff)
    disc(1.25, 1.75, 0.006, M.verde)
    disc(1.75, 1.9, 0.006, M.marble)
    disc(5.6, 5.72, 0.006, M.verde)
    disc(5.95, 6.3, 0.006, M.rosso)
    disc(6.55, 6.67, 0.006, M.verde)
    g.around(8, (g2, i) => {
      g.at(0, 0, 3.75, () => {
        const s = i % 2 ? M.verde : M.porphyry
        g.use(s).lathe([[0.62, 0.006], [0, 0.006]], { seg: 32 })
        g.use(M.giallo).lathe([[0.86, 0.006], [0.74, 0.006]], { seg: 32 })
      })
    })
  })
  // Gallery floor: everything between the nave and the outer walls, over the narthex, minus the stairwell.
  const SW = 1.9, ST = [2.4, 13.2] // stair width and its run along the narthex
  const wx = (z) => z // helper for readability
  const galleryHole = [[ST[0] + 1.2, 19.75 - SW], [ST[1], 19.95 - SW], [ST[1], 19.95], [ST[0] + 1.2, 19.75]]
  const gallery = () => {
    const back = nave(0.42).reverse()
    return [[W + 0.62, -14.2], [15.0, -14.2], [15.4, 20.4], [-15, 19.9], [-14.4, -13.9], [-W - 0.62, -13.9], [-W - 0.62, back[0][1]], ...back.slice(1, -1), [W + 0.62, back[back.length - 1][1]]]
  }
  m.part('gallery', { interior: true, solid: true }, (g) => {
    const flat = (l) => l.map(([a, b]) => [a, -b])
    g.use(M.marblefloor, 0xf2ebdd).shape(flat(gallery()), [flat(galleryHole)], (a, b) => [a, GAL, -b])
    // Underside, visible over the narthex.
    g.use(M.timber, 0xbfa68b).shape(flat([[-15, 14.1], [15.4, 14.7], [15.4, 20.6], [-15, 20]]), [flat(galleryHole)], (a, b) => [a, 5.75, -b], true)
    g.use(M.marble, 0xf0e9da).prism(galleryHole, 5.75, GAL, { top: false, sides: false, holes: [] })
    const h = galleryHole
    for (let i = 0; i < 4; i++) { const a = h[i], b = h[(i + 1) % 4]; g.quad([b[0], 5.75, b[1]], [a[0], 5.75, a[1]], [a[0], GAL, a[1]], [b[0], GAL, b[1]]) }
    // Thickness of the slab along the nave.
    for (let i = 0, p = nave(0.55); i < p.length - 1; i++) g.quad([p[i][0], ENT, p[i][1]], [p[i + 1][0], ENT, p[i + 1][1]], [p[i + 1][0], GAL, p[i + 1][1]], [p[i][0], GAL, p[i][1]])
  })
  // Parapets between the gallery columns.
  m.part('parapets', { interior: true }, (g) => {
    for (const k of [0, 1, 2, 3, 5, 6, 7]) frame(g, k, () => {
      if (!curved(k)) g.at(0, GAL, A + 0.36, () => P.parapet(g, 2 * W, { h: 1.02, every: 1.74, t: 0.12 }))
      else {
        const q = [-PI / 2, -0.52, 0.52, PI / 2].map((f) => [(W + 0.26) * sin(f), A + 0.04 + (W + 0.26) * cos(f)])
        for (let i = 0; i < 3; i++) {
          const a = q[i], b = q[i + 1], l = hypot(b[0] - a[0], b[1] - a[1])
          g.at((a[0] + b[0]) / 2, GAL, (a[1] + b[1]) / 2, -atan2(b[1] - a[1], b[0] - a[0]), () => P.parapet(g, l - 0.2, { h: 1.02, every: 3, t: 0.12 }))
        }
      }
    })
  })
  // ------------------------------------------------------------ narthex, stair
  m.part('stair', { interior: true, solid: true }, (g) => {
    const n = 34, run = 0.29, x0 = ST[1] - n * run, z = 19.95 - SW / 2 - 0.1
    g.use(M.marble, 0xe6decf).at(x0, 0, z, -PI / 2, () => g.stairs(0, 0, 0, SW - 0.1, n, GAL / n, run, { bevel: 0.02 }))
    // Wall between the stair and the narthex with a door at its foot.
    g.use(M.marble, 0xefe7d8).at(x0 + 1.4, 0, 19.95 - SW - 0.02, () => g.wall(ST[1] - x0 - 1.4, 0, 5.75, 0.3, []))
    g.at((ST[0] + 1.2 + ST[1]) / 2, GAL, 19.85 - SW - 0.1, -0.02, () => P.parapet(g, ST[1] - ST[0] - 1.3, { h: 1.02 }))
    g.at(ST[0] + 1.2, GAL, 19.85 - SW / 2, PI / 2, () => P.parapet(g, SW, { h: 1.02, every: 3 }))
    g.use(M.timber, 0xb0906e)
    for (let i = 0; i <= 12; i++) { const x = -14 + i * 2.35; if (x < ST[0] + 0.9) g.box(x, 5.45, 17.4, 0.24, 0.3, 5.2, { bevel: 0.012, skip: 'top front back' }) }
    // Ceiling of the narthex gallery.
    g.use(M.planks, 0xb29a80).shape([[-15, -14.1], [15.6, -14.7], [15.6, -20.6], [-15, -20]], [], (a, b) => [a, 11.2, -b], true)
    for (let i = 0; i <= 13; i++) g.use(M.timber, 0xb0906e).box(-14 + i * 2.2, 10.9, 17.4, 0.24, 0.3, 5.4, { bevel: 0.012, skip: 'top front back' })
  })
  // ------------------------------------------------------------ dome
  const lobes = (g, y, R, rise, mats, outside, d = 0) => {
    for (let i = 0; i < 16; i++) {
      const flat = i % 2 === 0, c = (i * TAU) / 16, h = TAU / 32
      // Base radius: the octagon for the flat segments, a shallow scoop reaching its corner for the others.
      const base = (f) => (flat ? (A + d) / cos(f) : (A + d) / cos(h) + 0.62 * cos((f / h) * (PI / 2)))
      g.use(...(flat ? mats[0] : mats[1])).surf(flat ? 5 : 10, 18, (u, v) => {
        const f = lerp(-h, h, u), e = v * PI * 0.5, r0 = (A + d) / cos(h)
        const q = (r0 + (base(f) - r0) * cos(e)) * cos(e)
        return [q * sin(c + f), y + rise * sin(e), q * cos(c + f)]
      }, { flip: !outside })
    }
  }
  const DR = 7.35
  m.part('dome-inside', { interior: true }, (g) => {
    // The flat segments are cut by windows; the shell behind them is closed by the glazing boxes below.
    const mats = [gold, [M.goldmosaic, 0xf7e6bf]]
    for (let i = 0; i < 16; i++) {
      const flat = i % 2 === 0, c = (i * TAU) / 16, h = TAU / 32
      const base = (f) => (flat ? (A + 0) / cos(f) : A / cos(h) + 0.98 * cos((f / h) * (PI / 2)))
      const p = (f, e) => {
        const r0 = A / cos(h), q = (r0 + (base(f) - r0) * pow(max(0, cos(e)), 0.7)) * cos(e)
        return [q * sin(c + f), OCT + DR * sin(e), q * cos(c + f)]
      }
      g.use(...mats[i % 2])
      if (!flat) g.surf(12, 20, (u, v) => p(lerp(-h, h, u), v * PI * 0.5), { flip: true })
      else {
        // Leave out the window field: e from 0.07 to 0.42, |f| < 0.095.
        const E0 = 0.06, E1 = 0.4, F = 0.098
        g.surf(6, 1, (u, v) => p(lerp(-h, h, u), v * E0), { flip: true })
        for (const s of [-1, 1]) g.surf(2, 4, (u, v) => p(s > 0 ? lerp(F, h, u) : lerp(-h, -F, u), lerp(E0, E1, v)), { flip: true })
        g.surf(6, 16, (u, v) => p(lerp(-h, h, u), lerp(E1, PI / 2, v)), { flip: true })
        // Splayed reveal out to the drum.
        const a = p(-F, E0), b = p(F, E0), d = p(F, E1), e = p(-F, E1), o = (q, k = 1.7) => [q[0] + sin(c) * k, q[1], q[2] + cos(c) * k]
        const ot = (q) => { const w = o(q); return [w[0] + sin(c) * (A * cos(E0) - A * cos(E1)), OCT + 2.86, w[2] + cos(c) * (A * cos(E0) - A * cos(E1))] }
        g.quad(a, o(a), o(b), b)
        g.quad(b, o(b), ot(d), d)
        g.quad(e, ot(e), o(a), a)
        g.quad(d, ot(d), ot(e), e)
      }
    }
    // Matt yellow glass between the gold; the hollows shade off to orange at their edges. Blue bands with white stones line the creases.
    for (const hollow of [false, true]) {
      const h = TAU / 32, r0 = A / cos(h), B = (f) => (hollow ? r0 + 0.98 * cos((f / h) * (PI / 2)) : A / cos(f))
      const p = (f, e, l = 0.02) => { const q = (r0 + (B(f) - r0) * pow(max(0, cos(e)), 0.7) - l) * cos(e); return [q * sin(f), OCT + (DR - l) * sin(e), q * cos(f)] }
      const art = Lib.piece(m, 'dome-segment-' + (hollow ? 'hollow' : 'flat'), { interior: true, plain: 0, shadow: false, far: 120 }, (d) => {
        const E1 = 1.32, rows = 62, rr = random(hollow ? 5 : 9)
        for (let i = 0; i < rows; i++) for (let f = -h + 0.012 + rr() * 0.05; f < h - 0.012;) {
          const e = 0.03 + (i / rows) * E1, w = 0.03 + rr() * 0.1, a = f, b = min(h - 0.01, f + w), c = 1 - abs((a + b) / 2) / h
          f = b + 0.012 + rr() * 0.03
          if (b - a < 0.02 || (!hollow && e < 0.43 && b > -0.115 && a < 0.115) || (!hollow && max(abs(a), abs(b)) > h - 0.03)) continue
          const k = 0.0145 * (0.8 + 0.5 * rr())
          d.use(M.mosaic, Lib.shadeOf(hollow ? Art.blend(0x9c6428, 0xdab56e, min(1, c * 1.25)) : 0xbd924c, 0.92 + 0.14 * rr())).surf(hollow ? 2 : 1, 1, (u, v) => p(lerp(a, b, u), e + k * v), { flip: true })
        }
        if (hollow) return
        for (const s of [-1, 1]) {
          d.use(M.mosaic, 0x35557f).surf(1, 26, (u, v) => p(s * (h - 0.026 * (s > 0 ? 1 - u : u)), 0.005 + v * 1.33, 0.024), { flip: true })
          for (let i = 0; i < 44; i++) { const e = 0.03 + (i / 44) * 1.24, q = p(s * (h - 0.0135), e, 0.03), t = 0.05 * (i % 4 ? 0.55 : 1); d.use(M.mosaic, i % 4 ? 0xf2e8cf : 0xb03a2c).ball(...q, t, { seg: 5 }) }
        }
        // Frame of the window.
        for (const [f0, f1, e0, e1] of [[-0.114, -0.1, 0.045, 0.43], [0.1, 0.114, 0.045, 0.43], [-0.1, 0.1, 0.402, 0.43]]) d.use(M.mosaic, 0x8e2c26).surf(3, 5, (u, v) => p(lerp(f0, f1, u), lerp(e0, e1, v), 0.024), { flip: true })
      })
      for (let i = hollow ? 1 : 0; i < 16; i += 2) Lib.put(m, g, art, 0, 0, 0, (i * TAU) / 16)
    }
    // Garlands along the creases and a cross in a blue starry medallion at the crown.
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) * TAU) / 16, line = []
      for (let k = 0; k <= 26; k++) { const e = (k / 26) * 1.36, q = (A / cos(TAU / 32) - 0.015) * cos(e); line.push([q * sin(a), OCT + DR * sin(e) - 0.01, q * cos(a)]) }
      g.use(M.mosaic, 0x3f6b45).tube(line, 0.05, { seg: 5, caps: false })
      for (let k = 1; k < 26; k += 2) g.use(M.mosaic, [0xb03a2c, 0xe9dcc0, 0x3c62a0][(k >> 1) % 3]).ball(...line[k], 0.075, { seg: 6 })
    }
  })
  m.part('dome-medallion', { interior: true }, (g) => {
    const y = OCT + DR
    const ringAt = (r, l) => [r, y - (DR * r * r) / (2 * A * A) - l]
    const strip = (r0, r1, l, mat, t) => g.use(mat, t).lathe(Array.from({ length: 5 }, (_, i) => ringAt(lerp(r0, r1, i / 4), l)), { seg: 48, crease: 2 })
    strip(0, 1.75, 0.02, M.mosaic, 0x2c4a86)
    strip(1.75, 1.85, 0.03, M.mosaic, 0xf4ead2)
    strip(1.85, 2.05, 0.03, M.mosaic, 0x8e2c26)
    strip(2.05, 2.12, 0.03, M.mosaic, 0xf4ead2)
    g.use(M.goldmosaic)
    for (let k = 0; k < 4; k++) g.at(0, y - 0.04, 0, (k * PI) / 2 + PI / 4 * 0, () => g.poly([[0, 0, 0], [0.24, -0.06, 1.45], [-0.24, -0.06, 1.45]]))
    for (let i = 0; i < 44; i++) {
      const r = 0.45 + 1.2 * ((i * 0.618) % 1), a = i * 2.4
      if (min(abs(sin(2 * a)), 1) < 0.35) continue
      g.at(r * sin(a), ringAt(r, 0.03)[1], r * cos(a), a, () => { for (const q of [0, PI / 4]) g.at(0, 0, 0, q, () => g.poly([[-0.045, 0, -0.045], [0.045, 0, -0.045], [0.045, 0, 0.045], [-0.045, 0, 0.045]])) })
    }
  })
  m.part('cornice-in', { interior: true }, (g) => {
    const o = Array.from({ length: 8 }, (_, i) => at(i, SIDE / 2, A)).reverse()
    band(g, o, OCT - 0.42, 0.42, { kind: 'cornice', out: 0.4, tint: 0xf6f0e3, flip: false })
    // Marble on the backs of the piers and on the jambs, as on the walls of the aisles.
    const lo = (r) => [{ h: 0.3, mat: [M.marble, 0xe6decf], w: 3, frame: false }, { h: 1.45, mat: r ? [M.verde] : [M.rosso, 0xf6e6dc], w: 0.9 }, { h: 2.15, mat: [M.proconnesian, 0xf8f1e4], w: 0.9 }, { h: 0.42, mats: [[M.porphyry], [M.giallo], [M.verde]], w: 0.45 }]
    const hi = [{ h: 1.1, mat: [M.rosso, 0xf6e6dc], w: 0.9 }, { h: 2.5, mat: [M.marble, 0xf6efe2], w: 0.9 }]
    for (let k = 0; k < 8; k++) {
      const a = at(k, W, A + T), b = at(k + 1, -W, A + T), l = hypot(b[0] - a[0], b[1] - a[1])
      if (k === 3 || k === 4) continue
      g.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => { revetment(g, l, 0, lo(k % 2), [], { z: 0.012 }); revetment(g, l, GAL, hi, [], { z: 0.012, fillet: 'light' }) })
    }
    // Marble on the piers, facing the nave.
    for (let k = 0; k < 8; k++)
      for (const s of [-1, 1]) frame(g, k, () => g.at(s > 0 ? SIDE / 2 : -W, 0, A - 0.015, PI, () => {
        // Tall slabs of veined marble, a narrow panel of coloured stone let into each, framed by a raised fillet.
        const w = SIDE / 2 - W, tall = (y0, y1, mat, tint) => {
          revetment(g, w, y0, [{ h: y1 - y0, mat: [M.proconnesian, 0xf8f1e4], w: 1 }], [], { z: 0.012 })
          const a = 0.2, b = w - 0.2, p = y0 + 0.3, q = y1 - 0.32, z = 0.05
          g.use(mat, tint).quad([a, p, z], [b, p, z], [b, q, z], [a, q, z])
          g.use(M.marble, 0xf6f0e2)
          for (const x of [a, b]) g.box(x, p - 0.025, 0.035, 0.05, q - p + 0.05, 0.07, { bevel: 0.014, skip: 'back bottom top' })
          for (const y of [p, q]) g.box(w / 2, y - 0.025, 0.036, b - a, 0.05, 0.07, { bevel: 0.014, skip: 'back left right' })
        }
        const red = k % 2 === 0
        revetment(g, w, 0, [{ h: 0.4, mat: [M.marble, 0xe9e2d4], w: 2, frame: false }], [], { z: 0.012 })
        tall(0.4, 4.42, red ? M.porphyry : M.verde, 0xffffff)
        revetment(g, w, 4.42, [{ h: 0.5, mats: [[M.giallo], [M.rosso, 0xf6e6dc]], w: 0.36 }], [], { z: 0.012 })
        tall(GAL + 0.12, 9.75, red ? M.verde : M.rosso, 0xffffff)
        revetment(g, w, 9.75, [{ h: 0.42, mats: [[M.porphyry], [M.giallo]], w: 0.36 }], [], { z: 0.012 })
      }))
  })
  // Octagonal drum outside with windows between buttresses, then the leaded melon.
  const DW = { y: OCT + 0.55, w: 1.7, h: 1.55, arch: 0.8 }
  const oc = Array.from({ length: 8 }, (_, i) => at(i, -(A + T) * Math.tan(PI / 8), A + T))
  m.part('drum', { far: 900 }, (g) => {
    for (let k = 0; k < 8; k++) {
      const a = oc[k], b = oc[(k + 1) % 8], L = hypot(b[0] - a[0], b[1] - a[1])
      g.use(M.brick, 0xf0cfb6).wallBetween(a, b, 13.3, OCT + 3.3 - 13.3, 0.75, [{ ...DW, x: L / 2 }], { seg: 12, mats: { back: pale, reveal: pale } })
      g.at(0, 0, 0, (k * PI) / 4, () => g.at(-L / 2, 0, A + T, () => {
        archBands(g, [{ ...DW, x: L / 2 }], { double: true })
        P.glazing(g, { ...DW, x: L / 2 }, -0.4, { bars: 1 })
      }))
      // Corner buttress.
      const [x, z] = at(k, (A + T) * Math.tan(PI / 8), A + T)
      g.use(M.brick, 0xe4bfa4).at(x, 11.6, z, ((k + 0.5) * PI) / 4, () => { g.box(0, 0, -0.1, 1.25, 4.6, 0.95, { skip: 'back bottom' }); g.use(M.lead).box(0, 4.6, -0.1, 1.4, 0.12, 1.1, { bevel: 0.03 }) })
    }
    sawtooth(g, oc, OCT + 2.95)
  })
  m.part('dome-out', {}, (g) => {
    const y = OCT + 3.2
    // Skirt of lead from the drum to the melon.
    g.use(M.lead).lathe([[(A + T) / cos(PI / 8) + 0.25, 0], [A + 0.6, 0.55]], { y: y + 0.08, seg: 8, start: PI / 8, crease: 0.1 })
    for (let i = 0; i < 16; i++) {
      const c = (i * TAU) / 16, h = TAU / 32, R = A + 0.85, H = 5.1
      g.use(M.lead, i % 2 ? 0xffffff : 0xf0f2f4).surf(8, 12, (u, v) => {
        const f = lerp(-h, h, u), e = v * PI * 0.5, q = (R + 0.42 * cos((f / h) * (PI / 2)) * cos(e)) * cos(e)
        return [q * sin(c + f), y + 0.3 + H * sin(e), q * cos(c + f)]
      })
    }
    g.use(M.gilt, 0xf0d49a).lathe([[0.36, -0.05], [0.18, 0.1], [0.1, 0.22], [0.22, 0.38], [0.1, 0.55]], { y: y + 5.4, seg: 16 })
    g.at(0, y + 5.9, 0, PI / 2 * 0, () => P.cross(g, 1.7))
  })
  // ------------------------------------------------------------ roofs over the aisles, narthex and bema
  const roofs = (near) => (g) => {
    const e = grow([[NX[0][0], NX[0][1]], [NX[1][0], NX[1][1]], OUT[2], OUT[3]], 0.32), t = near ? 0xffffff : 0xf6f6f6
    const up = Array.from({ length: 8 }, (_, i) => at(i, -(A + T) * Math.tan(PI / 8), A + T))
    // Lead sheets from the eaves up to the octagon: ring of facets between the two outlines.
    const E = (a) => {
      const d = [sin(a), cos(a)]
      let best = 1e9
      e.forEach((p, i) => { const q = e[(i + 1) % 4], u = [q[0] - p[0], q[1] - p[1]], det = d[0] * u[1] - d[1] * u[0], s = (p[0] * u[1] - p[1] * u[0]) / det, w = (p[0] * d[1] - p[1] * d[0]) / det; if (s > 0 && w > -1e-6 && w < 1 + 1e-6) best = min(best, s) })
      return best
    }
    const O = (a) => { const k = Math.round(a / (PI / 4)); return (A + T - 0.02) / cos(a - (k * PI) / 4) }
    const st = [...e, ...up].map(([x, z]) => { const a = atan2(x, z); return a < 0 ? a + TAU : a }).sort((a, b) => a - b)
    st.push(st[0] + TAU)
    for (let i = 0; i < st.length - 1; i++) {
      const [a, b] = [st[i], st[i + 1]]
      if (b - a < 1e-4) continue
      const p = (q, f, y) => [f(q) * sin(q), y, f(q) * cos(q)]
      g.use(M.lead, shade(t, 0.95 + 0.05 * ((i * 7) % 3) / 2)).poly([p(a, E, TOP - 0.2), p(b, E, TOP - 0.2), p(b, O, 13.6), p(a, O, 13.6)])
      if (near) for (let j = 1, n = Math.max(1, Math.round(((b - a) * 14) / 1.1)); j < n; j++) { const q = lerp(a, b, j / n); g.tube([p(q, E, TOP - 0.19), p(q, O, 13.61)], 0.035, { seg: 5, caps: false }) }
    }
  }
  m.part('roof', { far: 160 }, roofs(true))
  m.part('roof-mid', { near: 160, far: 700 }, roofs(false))
  m.collide((g) => { g.lathe([[A + 2, OCT], [A, OCT + 4], [4, OCT + 7], [0, OCT + 8]], { seg: 12 }); g.prism(grow(OUT, 0), 11.6, 12.2) })
  // ------------------------------------------------------------ far version
  m.part('far', { near: 700 }, (g) => {
    g.use(M.bands, 0xf0dcc8).prism([NX[0], NX[1], OUT[2], OUT[3]], -1.2, TOP, { top: false })
    g.use(M.brick, 0xf0cfb6).prism(oc, 11, OCT + 3.3, { top: false })
    roofs(false)(g)
  })
  // ------------------------------------------------------------ furniture
  m.part('templon', { interior: true }, (g) => {
    g.at(0, 0.32, -6.75, () => {
      for (const s of [-1, 1]) g.at(s * 1.62, 0, 0, () => P.parapet(g, 1.75, { h: 0.95, every: 1.8 }))
      g.use(M.marble, 0xf5eedf).box(0, 2.95, 0, 2 * W, 0.34, 0.3, { bevel: 0.02 })
      g.use(M.carved, 0xfff6e6).box(0, 3.0, 0, 2 * W - 0.1, 0.24, 0.325)
      for (const x of [-2.45, -0.78, 0.78, 2.45]) {
        g.use(M.verde).cyl(x, 0, 0, 0.1, 2.6, { seg: 16, top: 0.09 })
        g.at(x, 2.55, 0, () => P.capital(g, 0.1, 0.4, 'impost', M.marble, 1))
      }
    })
    // Altar under a silver canopy.
    g.at(0, 0.32, -11.6, () => {
      g.use(M.marble, 0xf6f0e2).box(0, 0, 0, 1.5, 0.95, 1.0, { bevel: 0.02 }).box(0, 0.95, 0, 1.8, 0.12, 1.25, { bevel: 0.03 })
      g.use(M.cloth, 0x8a2b3a).box(0, 0.12, 0, 1.56, 0.97, 1.06, { bevel: 0.02 })
      for (const x of [-1.15, 1.15]) for (const z of [-0.95, 0.95]) {
        g.use(M.proconnesian).cyl(x, 0, z, 0.1, 2.5, { seg: 16 })
        g.at(x, 2.5, z, () => P.capital(g, 0.1, 0.24, 'impost', M.marble, 1))
      }
      g.use(M.gilt, 0xd9d3c4)
      for (let k = 0; k < 4; k++) g.at(0, 2.74, 0, (k * PI) / 2, () => { g.at(-1.3, 0, k % 2 ? 1.27 : 1.07, () => g.wall(2.6, 0, 0.75, 0.08, [{ x: 1.3, y: 0, w: 1.9, h: 0.01, arch: 0.55 }])) })
      g.lathe([[1.62, 0], [1.0, 0.55], [0, 1.5]], { y: 3.45, seg: 8, start: PI / 8, crease: 0.1 })
      g.at(0, 4.9, 0, () => P.cross(g, 0.5))
    })
    // Synthronon bench in the apse.
    g.at(0, 0.32, EZ - 0.3, () => g.use(M.marble, 0xf0e9da).lathe([[AR - 0.9, 0], [AR - 0.9, 0.42], [AR - 0.45, 0.42], [AR - 0.45, 0.84], [AR - 0.02, 0.84]].reverse(), { start: PI / 2, sweep: PI, seg: 20, flip: false }))
  })
  // What a church in use holds: conjecture after inventories and pictures of the time.
  m.part('goods', { interior: true }, (g) => {
    const put = (n, ...a) => Lib.put(m, g, n, ...a)
    Fit.chancel(m, g, { z: -6.75, h: 0.32, w: 2 * W, az: -11.6, aw: 1.5, ad: 1.0, door: 1.5, top: 2.5, vault: 5.0, votY: 2.55, lect: 3.3, icons: 0.95, sides: false })
    put(Fit.offering(m), -2.12, 0.32, -8.5, PI / 2); put(Fit.reliquary(m), 2.12, 0.32, -8.5, -PI / 2)
    // Icons before four of the piers, benches along the walls of the aisles.
    for (const [k, q] of [[1, 'mother'], [2, 'christ'], [5, 'christ'], [6, 'mother']]) { const a = ((k + 0.5) * PI) / 4, r = A / cos(PI / 8) - 0.62; put(Fit.icon(m, q), r * sin(a), 0, r * cos(a), a + PI); put(Fit.tapers(m), (r - 0.35) * sin(a + 0.09), 0, (r - 0.35) * cos(a + 0.09)) }
    const R = [...IN].reverse()
    for (const [i, fs] of [[1, [0.19, 0.4, 0.61, 0.8]], [3, [0.2, 0.4, 0.6, 0.81]], [2, [0.33, 0.67]]]) side(g, R, i, (L) => { for (const f of fs) put(Fit.wallBench(m, 2.4), L * f, 0, 0.03) })
    put(Fit.chest(m), -11.9, 0, -12.2, 0); put(Fit.bookcase(m), 12.6, 0, -12.6, 0); put(Fit.lectern(m, 0x2f4660), 11.5, 0, -11.2, PI + 0.4); put(Fit.carpet(m, 1.5, 2.6), 11.2, 0.006, -10, 0.2)
    // Narthex: marble facing, curtains in the doors, benches, candles, icons.
    side(g, OUT, 0, (L) => {
      const rows = [{ h: 0.3, mat: [M.marble, 0xe6decf], w: 2.4, frame: false }, { h: 1.45, mat: [M.verde], w: 0.95 }, { h: 2.6, mat: [M.proconnesian, 0xf8f1e4], w: 0.9 }, { h: 0.42, mats: [[M.porphyry], [M.giallo], [M.verde]], w: 0.5 }]
      revetment(g, L, 0, rows, op[0].filter((o) => o.y < 5).map((o) => ({ ...o, w: o.w + 0.5, h: o.h + 0.5 })))
      band(g, [[0, 0], [L, 0]], 4.85, 0.2, { closed: false })
      for (const [i, o] of op[0].filter((o) => o.y < 0.5).entries()) Fit.curtain(m, g, o.w - 0.1, o.h - 0.12, { tint: i === 1 ? 0x5e2140 : 0x7d2f35, open: [2, 1, 1][i], x: o.x, z: -0.2 })
      for (const x of [L * 0.33, L * 0.62]) put(Fit.wallBench(m, 2.4), x, 0, 0.03)
      for (const s of [-1, 1]) put(Fit.greatCandle(m), L / 2 + s * 1.85, 0, 0.4)
      put(Fit.icon(m, 'mother'), L / 2 - 3.2, 0, 0.45); put(Fit.tapers(m), L / 2 - 3.9, 0, 0.8)
    })
    side(g, [NX[1], NX[0]].map(([x, z]) => [x, z - 1.05]), 0, (L) => {
      const X = (o) => L - o.x
      const rows = [{ h: 0.3, mat: [M.marble, 0xe6decf], w: 2.4, frame: false }, { h: 1.45, mat: [M.rosso, 0xf6e6dc], w: 0.95 }, { h: 2.6, mat: [M.proconnesian, 0xf8f1e4], w: 0.9 }, { h: 0.42, mats: [[M.porphyry], [M.giallo], [M.verde]], w: 0.5 }]
      revetment(g, L - 13.6, 0, rows, nOp[0].filter((o) => o.y < 5).map((o) => ({ ...o, x: X(o), w: o.w + 0.1 })), { x0: 12.6 })
      put(Fit.wallBench(m, 2.4), X({ x: 11.4 }), 0, 0.03); put(Fit.wallBench(m, 1.8), X({ x: 4.2 }), 0, 0.03); put(Fit.jars(m), X({ x: 1.9 }), 0, 0.5); put(Fit.cleaning(m), X({ x: 2.7 }), 0, 0.06)
    })
    // The two ends of the narthex.
    for (const [a, b, d, i] of [[[15.75, 14.8], NX[1], -1.05, 1], [NX[0], [-15.05, 14.2], 1.05, 3]]) side(g, [a, b].map(([x, z]) => [x + d, z]), 0, (L) => {
      const lo = i === 1 ? 0 : 1.05, w = L - 1.05
      g.at(lo, 0, 0, 0, () => revetment(g, w, 0, [{ h: 0.3, mat: [M.marble, 0xe6decf], w: 2.4, frame: false }, { h: 1.45, mat: [M.verde], w: 0.95 }, { h: 2.6, mat: [M.proconnesian, 0xf8f1e4], w: 0.9 }, { h: 0.42, mats: [[M.porphyry], [M.giallo], [M.verde]], w: 0.5 }], (nOp[i] ?? []).filter((o) => o.y < 5).map((o) => ({ ...o, x: L - o.x - lo, w: o.w + 0.1 }))))
    })
  })
  // ------------------------------------------------------------ lamps
  P.polykandelon(m, 'lamp-big', { r: 1.5, n: 24, drop: 15.2 })
  P.polykandelon(m, 'lamp-arch', { r: 0.42, n: 8, drop: 3 })
  P.polykandelon(m, 'lamp-aisle', { r: 0.4, n: 8, drop: 1.9 })
  P.placeLamp(m, 'lamp-big', 0, 5.6, 0, { n: 30 })
  for (let k = 0; k < 8; k++) {
    const [x, z] = at(k, 0, k === 4 ? A - 0.5 : A - 0.15)
    P.placeLamp(m, 'lamp-arch', x, 8.6, z, { n: 6 })
    if (k !== 4) { const [a, b] = at(k, 0, curved(k) ? 13.6 : 11.4); P.placeLamp(m, 'lamp-aisle', a, 3.6, b, { n: 7 }); P.placeLamp(m, 'lamp-aisle', a, GAL + 3.3, b, { n: 6 }) }
  }
  for (const x of [-9, 0]) P.placeLamp(m, 'lamp-aisle', x, 3.6, 17.4, { n: 6 })
  // ------------------------------------------------------------ outside: threshold paving and steps
  m.part('apron', { far: 400, solid: true }, (g) => {
    g.use(M.paving, 0xf0e8d8).prism([[-15.4, 20.2], [16, 20.8], [16, 24.6], [-15.4, 24]], -0.6, -0.02)
    // Paved forecourt with worn edge stones; it falls gently away from the porch.
    const r = [[-15.4, 24], [16, 24.6], [15.6, 31.4], [-15.2, 31]]
    g.use(M.paving, 0xe6dccb).quad([r[3][0], -0.165, r[3][1]], [r[2][0], -0.185, r[2][1]], [r[1][0], -0.05, r[1][1]], [r[0][0], -0.05, r[0][1]])
    g.use(M.marble, 0xe6decf)
    for (const o of nOp[0].filter((o) => o.y < 0.5)) side(g, nRing, 0, () => g.box(o.x, -0.3, -0.35, o.w + 0.9, 0.3, 1.5, { bevel: 0.02 }))
  })
  // Porch before the doors: the church shared a court with Saints Peter and Paul (Procopius, Buildings I.4); this form of it is conjecture.
  P.column(m, 'sb-porch', { h: 3.35, r: 0.27, shaft: M.proconnesian, kind: 'ionic', cap: 0.4, impost: 0.4, base: 0.3 })
  portico(new Local(m, 'sb-porch', NX[0][0] + 0.3, 0, NX[0][1] + 0.02, -atan2(NX[1][1] - NX[0][1], NX[1][0] - NX[0][0])), 'pt', { len: nLens - 0.6, depth: 3.3, bays: 7, h: 3.35, column: 'sb-porch', rise: 0.7, dado: false, far: 900, tile: 45 })
  m.part('porch-goods', { far: 160 }, (g) => {
    side(g, nRing, 0, (L) => {
      Lib.slabFloor(g, 0.2, 0.05, L - 0.2, 2.95, 0.0, { a: 1.9, b: 1, vary: 0.2, tilt: 0.003 })
      for (const s of [0.37, 0.63]) Lib.put(m, g, Fit.wallBench(m, 2.4), L * s, 0, 0.08)
      Lib.put(m, g, Fit.jars(m), 1.4, 0, 0.5); Lib.put(m, g, Fit.bench(m, 1.6), L - 2.2, 0, 0.45)
    })
    g.at(-10.4, -0.17, 28.6, () => Lib.wellhead(g, 0.55, 0.85))
    Lib.put(m, g, Fit.drain(m), -6.6, -0.14, 28.4); Lib.put(m, g, Fit.drain(m), 9.2, -0.15, 27.6)
    g.collidable(() => g.at(12.6, -0.2, 28.4, -PI / 2, () => g.use(M.marble, 0xe0d5c2).box(0, 0.34, 0, 2.4, 0.13, 0.52, { bevel: 0.025 }).box(-0.85, -0.05, 0, 0.26, 0.4, 0.44).box(0.85, -0.05, 0, 0.26, 0.4, 0.44)))
  })
  // Ground round the church: paved way along the south side, a few graves of the monks behind the apse, stores and pots along the walls. Conjecture.
  m.part('grounds', { far: 130 }, (g) => {
    const E = -0.12, flat = () => E, put = (n, ...a) => Lib.put(m, g, n, ...a)
    Yard.path(g, [[17.1, 24.2], [17.2, 14.5], [16.9, -4], [16.6, -15.6], [9.5, -19.4]], 2.1, flat)
    Yard.path(g, [[-16.7, 23.6], [-16.5, 6], [-16.1, -13]], 1.5, flat, { mat: M.gravel, tint: 0xe6d8c0, seed: 8 })
    for (const [x, z, k, y] of [[-7.4, -17.2, 0, 0.04], [-9.0, -17.4, 1, -0.03], [-10.9, -17.1, 2, 0.03], [-12.6, -17.3, 0, -0.05], [7.6, -16.6, 3, 0.05]]) put(Yard.grave(m, k), x, E, z, y)
    for (const [x, z, k] of [[-7.4, -18.45, 0], [-9.0, -18.65, 1], [-12.6, -18.55, 1], [7.6, -17.5, 0]]) put(Yard.marker(m, k), x, E, z, 0.03 * k)
    put(Yard.firewood(m), -15.25, E, -3.2, -PI / 2 - 0.013); put(Yard.firewood(m), -15.2, E, -5.6, -PI / 2 - 0.013); put(Yard.tools(m), -15.3, E, 1.4, -PI / 2 - 0.013)
    put(Yard.trough(m), -15.85, E, 6.4, PI / 2)
    for (const z of [10.6, 3.2, -8.8]) put(Fit.wallBench(m, 2.4), 15.5 + z * 0.017 + 0.12, E, z, PI / 2 + 0.017)
    for (const [z, k] of [[12.4, 1], [8.7, 0], [1.4, 2], [-1.2, 0], [-6.9, 1], [-10.7, 2]]) put(Yard.pot(m, k), 15.75 + z * 0.017, E, z, z)
    for (const x of [-15.0, 15.5]) put(Yard.pot(m, x > 0 ? 1 : 0), x, 0, 20.9 + (x > 0 ? 0.55 : 0), x)
    // Stumps of two columns of the older church of Peter and Paul, standing where they were left.
    g.collidable(() => { for (const [x, z, h, r] of [[-10.2, 26.6, 0.95, 0.31], [5.6, 29.4, 0.5, 0.33]]) g.use(M.proconnesian, 0xddd3c2).at(x, -0.35, z, x, () => g.lathe([[r + 0.09, 0], [r + 0.09, 0.32], [r, 0.38], [r * 0.98, 0.35 + h], [r * 0.7, 0.4 + h], [0, 0.36 + h]], { seg: 18, crease: 0.5 }), { roll: 0.02 }) })
  })
  m.extra('trees', [['plane', -13.4, 30.2, 9], ['cypress', 14.6, 30.4, 10]])
  m.volume([-16, -0.5, -19.5], [16.5, 22.5, 21.6], 0.9)
  m.zone('Saints Sergius and Bacchus', [[-15.2, 20.4], [15.8, 21], [15.3, -14.5], [3, -18.7], [-3, -18.7], [-14.8, -14.2]])
  m.stop('west', { title: 'Saints Sergius and Bacchus', x: 0, y: 0, z: 36, yaw: 0, pitch: 0.12, note: 'Justinian and Theodora built this church beside their palace between 527 and 536, before Hagia Sophia.' })
  m.stop('nave', { title: 'Under the pumpkin dome', x: 0, y: 0, z: 4.5, yaw: 0, pitch: 0.35, note: 'Sixteen segments, alternately flat and hollow, form a dome about 16 metres wide. The verse carved below the gallery praises Justinian and Theodora.' })
  m.stop('gallery', { title: 'The gallery', x: 0, y: GAL, z: 10.6, yaw: 0, pitch: -0.1, note: 'The gallery runs round the octagon behind columns of green Thessalian and red-veined Synnadan marble.' })
}
