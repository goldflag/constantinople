// Forum of Constantine, the round square on the second hill, dedicated in 330 and still the ceremonial centre of the city around 1000.
// Local axes: ±Z the Mese (+Z to the west), −X north (Senate), +X south (nymphaeum).
// Sources: Bauer, Stadt, Platz und Denkmal (1996), 167–87; Mango, Studies on Constantinople (1993), II–IV (column);
// Müller-Wiener, Bildlexikon (1977), 255–7; Berger, Patria (1988), 288–309; Constantine of Rhodes (Senate, bronze doors); Lorck's drawing of the pedestal (1561).
// Choices: two-storey porticoes and two marble arches after Zosimus 2.30; diameter from the site plan, not known from remains.
// The statue of Constantine fell in 1106, so it still stands here. Arrangement of the other statues is conjecture.
import { M } from '../kit/materials.js'
import { PI, TAU, abs, cos, hypot, random, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as A from './forums/arch.js'
import * as S from './forums/sculpt.js'
import { arch, basin, one, podium, podiumCollider, wreathRing } from './forums/monument.js'
import { stoa } from './forums/stoa.js'
import { turned } from './forums/turn.js'

const R = 54, N = 84

/** Portico floors lie at y = 0 here, the square two steps lower; the whole is lifted so that the square meets the site level. */
export default function build(model) {
  const m = turned(model, 0, 0.34)
  const rand = random(330)
  // ---------------------------------------------------------------- porticoes: 84 bays, left out at the arches, the Senate and the nymphaeum
  const kit = stoa(m, 'ring', { L: (TAU * R) / N, D: 7.4, h: 5.6, r: 0.33, R, two: { h: 3.9, r: 0.23 }, steps: 2, drop: 3.5, kinds: ['wall', 'door'], shaft: M.proconnesian, dado: [M.rosso, M.verde], paint: 0xd8b890 })
  const step = TAU / N, open = (i) => [[0, 6], [N / 4, 6], [N / 2, 6], [(3 * N) / 4, 8]].some(([c, w]) => { const d = abs(((i + 0.5 - c + N * 1.5) % N) - N / 2); return d < w / 2 })
  const at = (a, r) => [r * sin(a), r * cos(a)] // angle 0 = +Z, growing towards +X
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) * step, [x, z] = at(a, R)
    if (!open(i)) { const k = i % 5 === 2 ? 'door' : 'wall'; kit.place(k, x, 0, z, a + PI).collider(k, x, 0, z, a + PI) }
    if (!open(i) || !open((i + N - 1) % N)) { const [u, w] = at(i * step, R); kit.column(u, 0, w, i * step + PI) }
    if (open(i) && abs(i + 0.5 - (3 * N) / 4) < 4.5) m.part('screen-' + i, { far: 1500, solid: true }, (g) => { // plain wall on both sides of the Senate house
      const w = (R + 8.3) * step, face = (y0, y1, mat, tint) => { g.use(mat, tint); g.at(0, 0, 0, a, () => g.box(0, y0, R + 7.8, w, y1 - y0, 0.8, { skip: 'left right' })) }
      face(-3, 8.2, M.bands, 0xeadfcd); face(8.2, 8.5, M.marble, 0xf0e8d9)
    })
    // end walls of the rows
    if (open(i) !== open((i + N - 1) % N)) {
      const s = open(i) ? 1 : -1
      m.part('end-' + i, { far: 1500, solid: true }, (g) => g.at(0, 0, 0, i * step, () => {
        g.use(M.marble, 0xece2d0).box(s * 0.3, -1, R + 4.2, 0.6, kit.top + 2, 9.2, { bevel: 0.03 })
        g.box(s * 0.32, kit.top + 1, R + 4.2, 0.9, 0.22, 9.5, { bevel: 0.04 }).box(s * 0.32, 5.5, R + 4.2, 0.74, 0.3, 9.34, { bevel: 0.04 })
      }))
    }
  }
  // ---------------------------------------------------------------- paving: slabs with rings of dark stone
  m.part('paving', { solid: true, shadow: false }, (g) => {
    const ring = (r0, r1, mat, tint, y = -0.34) => { g.use(mat, tint); const n = 96; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, q = (r, c) => { const [x, z] = at(c, r); return [x, y, z] }; if (r0 > 0) g.quad(q(r0, a), q(r1, a), q(r1, b), q(r0, b)); else g.tri([0, y, 0], q(r1, a), q(r1, b)) } }
    ring(0, 12.4, M.marblefloor, 0xf4ebdc); ring(12.4, 13.3, M.verde, 0xd8dcd4); ring(13.3, 30.4, M.marblefloor, 0xf0e6d6); ring(30.4, 31.2, M.rosso, 0xdcd2cc); ring(31.2, 50.6, M.marblefloor, 0xf4ebdc); ring(50.6, 53.6, M.proconnesian, 0xe8e0d4)
    ring(53.6, 66.2, M.marblefloor, 0xe8dcc8, -0.35)
  })
  // ---------------------------------------------------------------- arches where the Mese enters
  A.column(m, 'arch-col', { h: 11.3, r: 0.56, shaft: M.proconnesian, tint: 0xf4efe6, pedestal: 1.9, last: 900, reach: [18, 55, 200], solid: 'box' })
  const nike = S.figure({ dress: 'chiton', wings: true, right: { elbow: [-0.36, 1.35, 0.1], hand: [-0.42, 1.62, 0.22] }, seed: 7 }), cuir = S.figure({ dress: 'cuirass', right: { elbow: [-0.36, 1.25, 0.05], hand: [-0.42, 1.5, 0.12] }, seed: 3 }), toga = S.figure({ dress: 'toga', seed: 12 }), lady = S.figure({ dress: 'chiton', seed: 21, head: { veil: true } }), nude = S.figure({ dress: 'nude', cloak: true, seed: 5 })
  S.statue(m, 'nike', nike, { lo: [-1.05, -0.02, -0.7], hi: [1.05, 2.0, 0.6], cell: 0.034, tint: 0xdcc08a })
  S.statue(m, 'toga', toga, { mat: M.marble, tint: 0xf0e8da, cell: 0.026 })
  S.statue(m, 'cuirass', cuir, { tint: 0xd0b888, cell: 0.026 })
  S.statue(m, 'lady', lady, { mat: M.marble, tint: 0xeee4d4, cell: 0.026 })
  S.statue(m, 'nude', nude, { tint: 0xc4ae84, cell: 0.026 })
  for (const s of [-1, 1]) {
    const z = s * 57
    arch(m, 'arch', 0, -0.34, z, 0, { bays: [{ x: 0, w: 7.2, h: 6.6 }, { x: -7.2, w: 3, h: 3.6 }, { x: 7.2, w: 3, h: 3.6 }], W: 21.4, T: 4.6, h: 11.3, ent: 1.7, attic: 3.2, columns: [-9.75, -4.65, 4.65, 9.75], column: 'arch-col', stand: 1.0 })
    for (const c of [-9.75, 9.75]) m.instance('nike', c * 0.93, 15.86, z, c > 0 ? 0.4 : -0.4, { scale: 1.45 })
    m.instance('cuirass', 0, 15.86, z, s > 0 ? PI : 0, { scale: 1.7 })
  }
  // ---------------------------------------------------------------- the porphyry column
  const Y0 = -0.34, st = { n: 5, rise: 0.34, run: 0.62, w: 13.2 }, top0 = Y0 + st.n * st.rise, ped = 6.3, base = 1.5, r0 = 1.46, dh = 3.3
  const yP = top0, yB = yP + ped, yS = yB + base, yC = yS + 7 * dh
  const gown = S.figure({ dress: 'toga', seed: 30 }), nk = nike
  const column = (level) => (g) => {
    podium(g, st.w, st.n, st.rise, st.run, { level, y: Y0, tint: 0xece2d1 })
    const w = 5.3
    g.use(M.marble, 0xeee4d3)
    g.box(0, yP, 0, w + 1.5, 0.5, w + 1.5, { bevel: level ? 0 : 0.04 }).box(0, yP + 0.5, 0, w + 1.0, 0.4, w + 1.0, { bevel: level ? 0 : 0.06 })
    g.box(0, yP + 0.9, 0, w, ped - 1.7, w, { bevel: level ? 0 : 0.03 })
    g.box(0, yP + ped - 0.8, 0, w + 0.7, 0.36, w + 0.7, { bevel: level ? 0 : 0.08 }).box(0, yP + ped - 0.44, 0, w + 1.3, 0.44, w + 1.3, { bevel: level ? 0 : 0.05 })
    // relief of the pedestal after Lorck: two Victories and barbarians offering before the crowned bust, garlands on the other sides
    if (level < 2) for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      const y = yP + 1.15, z = w / 2
      g.use(M.marble, 0xe9dfcd).box(0, y - 0.12, z + 0.02, w * 0.92, 0.12, 0.14, { skip: 'back' }).box(0, y + ped - 2.55, z + 0.02, w * 0.92, 0.12, 0.14, { skip: 'back' })
      for (const s of [-1, 1]) g.box(s * w * 0.45, y, z + 0.02, 0.12, ped - 2.55, 0.14, { skip: 'back' })
      if (level) return g.with(M.carved, 0xe9dfcd, () => g.quad([-w * 0.42, y, z + 0.03], [w * 0.42, y, z + 0.03], [w * 0.42, y + ped - 2.6, z + 0.03], [-w * 0.42, y + ped - 2.6, z + 0.03]))
      const c = 0.05
      for (const s of [-1, 1]) g.at(s * 1.25, y, z - 0.02, 0, () => S.sculpt(g.use(M.marble, 0xe9dfcd), (x, yy, zz) => nk(s * x, yy, zz), [-1.05, -0.02, 0], [1.05, 2.0, 0.6], c), { scale: [1.35, 1.6, 0.72] })
      if (k % 2 === 0) g.at(0, y + 1.5, z, 0, () => { g.use(M.marble, 0xe4d9c6).ball(0, 0.35, 0.02, 0.34, { seg: 20 }); g.lathe([[0.48, -0.06], [0.58, 0], [0.48, 0.06]], { y: 0, seg: 4 }) ; g.at(0, 0.35, 0.02, 0, () => g.around(9, () => g.box(0, 0.4, 0, 0.05, 0.22, 0.05)), { pitch: PI / 2 }) })
      else for (const s of [-1, 1]) g.at(s * 0.42, y, z - 0.02, s * -0.5, () => S.sculpt(g.use(M.marble, 0xe4d9c6), gown, [-0.7, -0.02, 0], [0.7, 1.95, 0.6], c), { scale: [1.1, 1.25, 0.7] })
    })
    // base of the shaft
    g.use(M.porphyry, 0xd0b4b0).box(0, yB, 0, 3.9, 0.45, 3.9, { bevel: level ? 0 : 0.05 })
    g.lathe([[1.94, 0.45], [2.02, 0.62], [2.02, 0.8], [1.9, 0.94], [1.72, 0.97], [1.68, 1.1], [1.76, 1.2], [1.76, 1.36], [1.6, 1.44], [1.52, 1.5]], { y: yB, seg: [64, 28, 14][level] })
    for (let i = 0; i < 7; i++) {
      const a = r0 * (1 - 0.018 * i), b = r0 * (1 - 0.018 * (i + 0.8))
      g.use(M.porphyry, 0xd8bcb8, 0.94 + 0.06 * ((i * 5) % 3) / 2).lathe([[a, yS + i * dh], [b, yS + (i + 1) * dh]], { seg: [64, 28, 14][level] })
      if (i < 6) wreathRing(g, b, yS + (i + 1) * dh, 0.62, level, M.porphyry, 0xd0b4b0)
      // bronze straps put on after the fire and earthquake damage
      if (level < 2 && i % 2 === 0) g.use(M.iron, 0x7a6a58).lathe([[a + 0.02, 0], [a + 0.035, 0.02], [a + 0.035, 0.12], [a + 0.02, 0.14]], { y: yS + i * dh + 1.5, seg: 48 })
    }
    g.at(0, yC, 0, 0, () => P.capital(g, r0 * 0.88, 2.5, 'corinthian', M.marble, level > 1 ? 1 : level))
    g.use(M.marble, 0xeee4d3).box(0, yC + 2.5, 0, 3.3, 0.7, 3.3, { bevel: level ? 0 : 0.06 }).box(0, yC + 3.2, 0, 2.0, 0.5, 2.0, { bevel: level ? 0 : 0.05 })
  }
  one(m, 'column', 0, 0, 0, 0, [[70, column(0)], [320, column(1)], [1e9, column(2)]], { shadow: 1 })
  // Constantine as Helios: radiate crown, spear in the right hand, globe in the left
  const helios = S.figure({ dress: 'nude', cloak: true, right: { elbow: [-0.38, 1.36, 0.05], hand: [-0.46, 1.62, 0.16] }, left: { elbow: [0.28, 1.16, 0.06], hand: [0.3, 1.12, 0.34] }, globe: 0.085, head: { rays: true, hair: 1 }, seed: 330 })
  S.statue(m, 'helios', helios, { hi: [0.7, 2.1, 0.6], cell: 0.018, tint: 0xffd890, mat: M.gilt, reach: [60, 130, 400], base: S.spear(-0.46, 0.16, 2.15, 0.016) })
  m.instance('helios', 0, yC + 3.7, 0, PI, { scale: 2.75 }) // facing the rising sun
  podiumCollider(m, 0, 0, st.w, st.n, st.rise, st.run, Y0)
  m.collide((g) => g.box(0, yP, 0, 6.8, 8, 6.8))
  // ---------------------------------------------------------------- chapel of St Constantine against the north side of the pedestal
  const chapel = (level) => (g) => g.at(-6.6, Y0, 0, -PI / 2, () => {
    const w = 4.2, h = 3.7
    g.use(M.marble, 0xe6dac6).box(0, 0, 0, w + 0.5, 0.36, w + 0.5, { bevel: 0.03 })
    g.use(M.brick, 0xf0e0d0)
    const o = [{ x: w / 2, y: 0.36, w: 1.1, h: 2.0, arch: 1 }], blind = [{ x: w / 2, y: 1.3, w: 1.5, h: 1.0, arch: 1, back: false, depth: 0.2 }]
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      g.use(M.brick, 0xf0e0d0).at(-w / 2, 0, w / 2, 0, () => g.wall(w, 0.36, h, 0.45, k ? blind : o, { seg: level ? 6 : 14, caps: false }))
      if (!k) { g.at(0, 0.36, w / 2 - 0.3, 0, () => P.doors(g, 1.1, 2.0, { open: 0.0, panels: 3 })); g.use(M.goldmosaic, 0xe8c878).quad([-0.55, 2.36, w / 2 - 0.25], [0.55, 2.36, w / 2 - 0.25], [0.4, 2.8, w / 2 - 0.25], [-0.4, 2.8, w / 2 - 0.25]) }
      g.use(M.brick, 0xf0e0d0).sweep(P.prof('string', 0.26, 0.22), [[-w / 2, w / 2], [w / 2, w / 2]], { y: h + 0.1, caps: true })
      // gable of each arm
      g.use(M.brick, 0xf0e0d0).shape([[-w / 2, h + 0.36], [w / 2, h + 0.36], [0, h + 1.25]], [], (a, b) => [a, b, w / 2 - 0.02])
      g.use(M.rooftile, 0xf0d8c8).quad([0, h + 1.3, w / 2 + 0.1], [w / 2 + 0.15, h + 0.36, w / 2 + 0.1], [w / 2 + 0.15, h + 0.36, 0], [0, h + 1.3, 0]).quad([-w / 2 - 0.15, h + 0.36, w / 2 + 0.1], [0, h + 1.3, w / 2 + 0.1], [0, h + 1.3, 0], [-w / 2 - 0.15, h + 0.36, 0])
    })
    g.use(M.brick, 0xf0e0d0).lathe([[1.25, h + 0.6], [1.25, h + 2.3], [1.42, h + 2.38], [1.42, h + 2.5]], { seg: 8 })
    if (!level) g.use(M.window, 0xffffff).around(8, () => g.quad([-0.17, h + 1.35, 1.17], [0.17, h + 1.35, 1.17], [0.17, h + 2.15, 1.17], [-0.17, h + 2.15, 1.17]), PI / 8)
    g.use(M.lead, 0xdcd8d0).dome(0, h + 2.45, 0, 1.4, { outside: true, seg: level ? 12 : 24, rows: 6, rise: 0.8 })
    g.at(0, h + 3.5, 0, 0, () => P.cross(g, 0.7))
  })
  one(m, 'chapel', 0, 0, 0, 0, [[60, chapel(0)], [1e9, chapel(1)]])
  m.collide((g) => g.box(-6.6, Y0, 0, 4.6, 5, 4.6))
  // ---------------------------------------------------------------- Senate house on the north side: four great porphyry columns, bronze doors
  A.column(m, 'senate-col', { h: 9.6, r: 0.62, shaft: M.porphyry, tint: 0xd8bcb8, last: 1500, reach: [22, 70, 250] })
  const senate = (level) => (g) => g.at(-R + 2, Y0, 0, PI / 2, () => {
    const W = 27, pw = 17, h = 9.6 + 1.02, hh = 13.4, D = 10.6
    // steps and floor of the porch
    for (let i = 0; i < 6; i++) g.use(M.marble, 0xece2d1).box(0, i * 0.17, 0.4 + (6 - i) * 0.17 + 1.2, pw + 2.4 + (6 - i) * 0.68, 0.17, 6.2 + (6 - i) * 0.34, { bevel: level ? 0 : 0.014, skip: 'bottom' })
    g.use(M.marblefloor, 0xf4eadb).quad([-W / 2, 1.021, 4.3], [W / 2, 1.021, 4.3], [W / 2, 1.021, -3], [-W / 2, 1.021, -3])
    // front of the hall: great door, two smaller ones, niches
    const door = [{ x: W / 2, y: 1.02, w: 3.6, h: 6.4 }, { x: W / 2 - 5.4, y: 1.02, w: 1.9, h: 3.4 }, { x: W / 2 + 5.4, y: 1.02, w: 1.9, h: 3.4 }, ...[-10.4, 10.4].map((x) => ({ x: W / 2 + x, y: 2.2, w: 1.7, h: 2.8, arch: 1, back: false, depth: 0.6 }))]
    g.use(M.marble, 0xf2e9da)
    g.at(-W / 2, 0, -3, 0, () => g.wall(W, 0, hh, 0.9, door.map((d) => (d.y < 1.1 ? { ...d, y: 1.03 } : d)), { seg: level ? 6 : 14, mats: { back: [M.plaster, 0x8a7a66] } }))
    if (level < 2) {
      for (const x of [-12.9, -8, -3, 3, 8, 12.9]) g.use(M.verde, 0xe4e8e0).box(x, 1.4, -2.94, 0.8, 7.6, 0.16, { bevel: level ? 0 : 0.02, skip: 'back' }).use(M.marble, 0xf6efe2).box(x, 1.02, -2.92, 1.0, 0.4, 0.24, { skip: 'back' }).box(x, 9.0, -2.9, 1.0, 0.7, 0.3, { bevel: level ? 0 : 0.05, skip: 'back' })
      for (const d of door.slice(0, 3)) { const x = d.x - W / 2; g.use(M.porphyry, 0xd0b4b0); for (const s of [-1, 1]) g.box(x + s * (d.w / 2 + 0.22), 1.02, -2.95, 0.44, d.h, 0.26, { bevel: level ? 0 : 0.03, skip: 'back' }); g.box(x, 1.02 + d.h, -2.95, d.w + 0.88, 0.5, 0.26, { bevel: level ? 0 : 0.03, skip: 'back' }).use(M.marble, 0xf6efe2).sweep(P.prof('cornice', 0.42, 0.5), [[x - d.w / 2 - 0.6, -2.95], [x + d.w / 2 + 0.6, -2.95]], { y: 1.52 + d.h }) }
    }
    // the bronze doors, said to come from the temple of Artemis at Ephesus: battle of gods and giants in panels
    for (const d of door.slice(0, 3)) g.at(d.x - W / 2, 1.03, -3.35, 0, () => {
      for (const s of [-1, 1]) {
        g.use(M.bronze, 0xe0b878).box((s * d.w) / 4, 0, 0, d.w / 2 - 0.02, d.h, 0.16)
        if (level > 1) continue
        const n = d.h > 5 ? 5 : 3
        for (let i = 0; i < n; i++) {
          const y = 0.25 + (i * (d.h - 0.4)) / n, q = (d.h - 0.4) / n - 0.18, pwid = d.w / 2 - 0.36
          g.use(M.bronze, 0xf0c888).box((s * d.w) / 4, y, 0.1, pwid + 0.12, q, 0.06, { bevel: level ? 0 : 0.02, skip: 'back' })
          if (!level && d.h > 5) for (const [f, u] of [[nude, -0.3], [cuir, 0.32]]) g.at((s * d.w) / 4 + u * pwid * 0.7, y + 0.06, 0.12, u > 0 ? -0.6 : 0.6, () => S.sculpt(g.use(M.bronze, 0xe8c080), f, [-0.7, -0.02, -0.1], [0.7, 1.95, 0.6], 0.07), { scale: [q * 0.5, q * 0.5, 0.22] })
          else if (!level) g.ball((s * d.w) / 4, y + q / 2, 0.13, 0.1, { seg: 12 })
        }
        g.use(M.gilt).ball(s * 0.28, 1.6, 0.14, 0.1, { seg: level ? 8 : 16 })
      }
    })
    // porch: architrave, frieze, pediment, coffered ceiling
    const yb = 9.6 + 1.02, x0 = -pw / 2, zf = 3.2
    g.use(M.marble, 0xf4ebdc)
    const path = [[x0, -3], [x0, zf], [-x0, zf], [-x0, -3]]
    g.sweep([[0.62, 0], [0.62, 0.3], [0.68, 0.32], [0.68, 0.62], [0.78, 0.72], [0.72, 0.74], [0.72, 1.25], [0.86, 1.32], [0.96, 1.5], [1.4, 1.56], [1.4, 1.74], [1.6, 1.95], [-0.62, 1.95], [-0.62, 0], [0.62, 0]], path, { y: yb, crease: 0.4 })
    const ap = 3.1, ty = yb + 1.95
    g.shape([[x0 - 0.7, ty], [-x0 + 0.7, ty], [0, ty + ap]], [], (a, b) => [a, b, zf + 0.6])
    for (const s of [-1, 1]) {
      const l = hypot(-x0 + 1.7, ap + 0.2), t = Math.atan2(ap + 0.2, -x0 + 1.7)
      g.use(M.marble, 0xf4ebdc).at((s * (-x0 + 1.7)) / 2, ty + ap / 2 + 0.08, zf + 0.95, 0, () => g.box(0, -0.2, 0, l, 0.4, 1.3, { bevel: level ? 0 : 0.05 }), { roll: -s * t })
      g.use(M.lead, 0xd8d4cc).quad(...(s > 0 ? [[0, ty + ap + 0.35, zf + 1.6], [-x0 + 1.75, ty + 0.1, zf + 1.6], [-x0 + 1.75, ty + 0.1, -3.2], [0, ty + ap + 0.35, -3.2]] : [[x0 - 1.75, ty + 0.1, zf + 1.6], [0, ty + ap + 0.35, zf + 1.6], [0, ty + ap + 0.35, -3.2], [x0 - 1.75, ty + 0.1, -3.2]]))
    }
    if (level < 2) { // figures in the pediment
      const list = [[0, 1.42, cuir], [-1.5, 1.22, toga], [1.5, 1.22, lady], [-2.9, 1.0, nude], [2.9, 1.0, toga], [-4.3, 0.78, lady], [4.3, 0.78, cuir]]
      for (const [x, k, f] of list) g.at(x, ty + 0.02, zf + 0.95, x * -0.08, () => S.sculpt(g.use(M.marble, 0xf6efe2), f, [-0.7, -0.02, -0.35], [0.7, 1.95, 0.6], level ? 0.16 : 0.065), { scale: k })
      g.use(M.planks, 0xc0a080, 0.9, 0.6).quad([x0, yb + 0.6, -3], [-x0, yb + 0.6, -3], [-x0, yb + 0.6, zf], [x0, yb + 0.6, zf])
      g.use(M.gilt, 0xe8c890, 0.9, 0.6)
      if (!level) for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) g.box(x0 + 1 + i * 1.88, yb + 0.5, -2.3 + j * 1.5, 0.5, 0.12, 0.5, { bevel: 0.04 })
    }
    // hall behind
    g.use(M.bands, 0xeadfcd)
    g.quad([W / 2, -2, -3.9], [W / 2, -2, -3 - D], [W / 2, hh, -3 - D], [W / 2, hh, -3.9]).quad([-W / 2, -2, -3 - D], [-W / 2, -2, -3.9], [-W / 2, hh, -3.9], [-W / 2, hh, -3 - D]).quad([W / 2, -2, -3 - D], [-W / 2, -2, -3 - D], [-W / 2, hh, -3 - D], [W / 2, hh, -3 - D])
    g.use(M.marble, 0xf0e8d9).sweep(P.prof('cornice', 0.7, 0.7), [[-W / 2, -3 - D], [-W / 2, -3], [W / 2, -3], [W / 2, -3 - D]], { y: hh - 0.5, closed: true })
    g.use(M.lead, 0xdcd8d0)
    const e = 0.7, y0 = hh + 0.2, y1 = hh + 3.4, zm = -3 - D / 2
    g.quad([-W / 2 - e, y0, -3 + e], [W / 2 + e, y0, -3 + e], [W / 2 - 5, y1, zm], [-W / 2 + 5, y1, zm]).quad([W / 2 + e, y0, -3 - D - e], [-W / 2 - e, y0, -3 - D - e], [-W / 2 + 5, y1, zm], [W / 2 - 5, y1, zm])
    g.tri([W / 2 + e, y0, -3 + e], [W / 2 + e, y0, -3 - D - e], [W / 2 - 5, y1, zm]).tri([-W / 2 - e, y0, -3 - D - e], [-W / 2 - e, y0, -3 + e], [-W / 2 + 5, y1, zm])
  })
  one(m, 'senate', 0, 0, 0, 0, [[70, senate(0)], [260, senate(1)], [1e9, senate(2)]], { shadow: 1 })
  const sx = (x, z) => [-R + 2 + z, -x] // porch frame → model
  for (const x of [-7.8, -2.9, 2.9, 7.8]) { const [u, v] = sx(x, 3.2); m.instance('senate-col', u, Y0 + 1.02, v, PI / 2) }
  m.collide((g) => g.at(-R + 2, Y0, 0, PI / 2, () => {
    for (let i = 0; i < 6; i++) g.box(0, i * 0.17, 0.4 + (6 - i) * 0.17 + 1.2, 19.4 + (6 - i) * 0.68, 0.17, 6.2 + (6 - i) * 0.34)
    g.box(0, 1.02, -8.5, 27, 8, 11)
  }))
  // Bronze Athena beside the porch, some nine metres high, and opposite her the statue called Thetis or Amphitrite
  const athena = S.figure({ dress: 'chiton', right: { elbow: [-0.36, 1.24, 0.1], hand: [-0.52, 1.28, 0.34] }, left: { elbow: [0.28, 1.14, 0.0], hand: [0.36, 0.98, 0.14] }, head: { helmet: true }, seed: 1203 })
  S.statue(m, 'athena', athena, { hi: [0.7, 2.1, 0.6], cell: 0.02, tint: 0xc8b48c, reach: [40, 110, 300] })
  m.instance('athena', -R + 9, Y0 + 2.2, 13.6, PI / 2 + 0.25, { scale: 4.1 })
  m.instance('lady', -R + 9, Y0 + 2.2, -13.6, PI / 2 - 0.25, { scale: 2.6 })
  m.part('big-bases', { solid: true, far: 1200 }, (g) => { for (const z of [13.6, -13.6]) g.at(-R + 9, Y0, z, PI / 2, () => S.pedestal(g, 2.6, 2.2, 2.6, { mat: M.marble, tint: 0xeee4d4 })) })
  // ---------------------------------------------------------------- nymphaeum on the south side: a curved wall of columns and niches over a long basin
  A.column(m, 'nym-col', { h: 5.4, r: 0.3, shaft: M.verde, tint: 0xffffff, last: 600 })
  const nymph = (level) => (g) => g.at(R - 1, Y0, 0, -PI / 2, () => {
    const rr = 11.2, zc = 1.5 // hollow half circle open to +Z
    const n = 7
    g.use(M.marble, 0xf2e9da).at(0, 0, zc, 0, () => {
      // seven flat bays along the half circle
      for (let i = 0; i < n; i++) {
        const a = PI + (PI * (i + 0.5)) / n - PI / 2, w = 2 * rr * Math.tan(PI / n / 2), cx = rr * sin(a), cz = rr * cos(a)
        g.at(cx, 0, cz, a + PI, () => {
          g.use(M.marble, 0xf2e9da)
          g.at(-w / 2, 0, 0, 0, () => g.wall(w, 0, 8.8, 1.3, [{ x: w / 2, y: 1.7, w: 2.1, h: 2.6, arch: 1, back: false, depth: 0.75, mat: [M.mosaic, 0x5a8a9c] }], { seg: level ? 6 : 16, caps: true, mats: { back: [M.bands, 0xeadfcd], reveal: [M.mosaic, 0xc8b070] } }))
          if (level < 2) {
            g.use(M.rosso, 0xffffff).quad([-w / 2, 0.9, 0.02], [w / 2, 0.9, 0.02], [w / 2, 1.5, 0.02], [-w / 2, 1.5, 0.02])
            g.use(M.marble, 0xf6eee0).arch(0, 4.3, 0.0, 1.05, 0.24, 0.12, { seg: 16, soffit: false }).box(0, 1.55, 0.1, 2.6, 0.16, 0.34, { bevel: 0.03, skip: 'back' })
          }
          g.use(M.marble, 0xf6eee0).box(0, 6.0, 0.35, w + 0.5, 0.75, 0.9, { bevel: level ? 0 : 0.04 }).box(0, 6.75, 0.45, w + 0.8, 0.3, 1.2, { bevel: level ? 0 : 0.05 }).box(0, 8.8, 0, w + 0.3, 0.3, 1.6, { bevel: level ? 0 : 0.05 })
          // spout: a bronze lion mask and a thread of water
          if (level < 2) { g.use(M.bronze, 0xc8b078).ball(0, 1.15, 0.06, 0.17, { seg: 14 }); g.use(M.window, 0xe8f0f0).tube([[0, 1.1, 0.2], [0, 0.98, 0.42], [0, 0.7, 0.52]], 0.018, { seg: 5, caps: false }) }
        })
      }
      // basin in front
      const p = Array.from({ length: 25 }, (_, i) => { const a = PI / 2 + (PI * i) / 24; return [(rr - 3) * sin(a), (rr - 3) * cos(a)] })
      g.use(M.marble, 0xeee4d3).sweep([[0.2, 0], [0.2, 0.62], [0.28, 0.66], [0.28, 0.78], [-0.28, 0.78], [-0.28, 0.4]], p, { flip: true })
      g.use(M.wetstone, 0x5a6a68, 1, 1).shape([...p, ...Array.from({ length: 25 }, (_, i) => { const a = 1.5 * PI - (PI * i) / 24; return [rr * sin(a), rr * cos(a)] })].map(([x, z]) => [x, -z]), [], (a, b) => [a, 0.58, -b])
    })
  })
  one(m, 'nymphaeum', 0, 0, 0, 0, [[60, nymph(0)], [240, nymph(1)], [1e9, nymph(2)]], { shadow: 1 })
  for (let i = 0; i <= 7; i++) {
    const a = PI / 2 + (PI * i) / 7, q = 10.5, x = q * sin(a), z = 1.5 + q * cos(a) // porch frame
    m.instance('nym-col', R - 1 - z, Y0 + 0.62, x, a)
    if (i < 7) { const b = PI / 2 + (PI * (i + 0.5)) / 7; m.instance(['nude', 'lady', 'toga'][i % 3], R - 1 - (1.5 + 11.5 * cos(b)), Y0 + 1.72, 11.5 * sin(b), b + PI / 2 + PI, { scale: 1.12 }) }
  }
  m.collide((g) => g.at(R - 1, Y0, 1.5 * 0, -PI / 2, () => { const q = Array.from({ length: 13 }, (_, i) => { const a = PI / 2 + (PI * i) / 12; return [8.4 * sin(a), 1.5 + 8.4 * cos(a)] }); for (let i = 0; i < 12; i++) g.quad([q[i][0], 0, q[i][1]], [q[i + 1][0], 0, q[i + 1][1]], [q[i + 1][0], 3, q[i + 1][1]], [q[i][0], 3, q[i][1]]) }))
  // ---------------------------------------------------------------- Daniel among the lions, a bronze fountain that Constantine set up
  const fx = 27, fz = 21, orant = S.figure({ dress: 'chiton', right: { elbow: [-0.3, 1.2, 0.08], hand: [-0.36, 1.5, 0.16] }, left: { elbow: [0.3, 1.2, 0.08], hand: [0.36, 1.5, 0.16] }, seed: 6 })
  S.statue(m, 'daniel', orant, { tint: 0xe8c488, cell: 0.022 })
  S.statue(m, 'lion', S.lion({ sit: true }), { lo: [-0.45, -0.02, -0.75], hi: [0.45, 1.35, 0.6], tint: 0xe0bc84, cell: 0.024 })
  one(m, 'daniel-basin', fx, Y0, fz, 0, [0, 1, 2].map((level) => [[45, 160, 900][level], (g) => {
    podium(g, 10.4, 2, 0.17, 0.5, { level })
    g.at(0, 0.34, 0, 0, () => { basin(g, 3.7, 0.95, { level }); g.use(M.marble, 0xe4d8c4).lathe([[1.5, 0.3], [1.45, 0.9], [1.2, 1.15], [1.15, 1.5], [1.3, 1.6], [1.3, 1.75], [0, 1.75]], { seg: level ? 12 : 32 }) })
    if (level < 2) for (const s of [-1, 1]) g.use(M.window, 0xe8f0f0).tube([[s * 1.85, 2.55, 0.6], [s * 2.3, 2.45, 0.9], [s * 2.6, 1.8, 1.1], [s * 2.7, 1.12, 1.16]], 0.022, { seg: 5, caps: false })
  }]))
  m.instance('daniel', fx, Y0 + 2.09, fz, PI, { scale: 1.2 })
  for (const s of [-1, 1]) m.instance('lion', fx + s * 1.75, Y0 + 1.24, fz, PI + s * 0.45, { scale: 1.25 })
  m.part('lion-blocks', { far: 400 }, (g) => { for (const s of [-1, 1]) g.use(M.marble, 0xe4d8c4).box(fx + s * 1.75, Y0 + 0.4, fz, 1.0, 0.84, 1.5, { bevel: 0.03 }) })
  m.collide((g) => { g.box(fx, Y0, fz, 10.4, 0.17, 10.4).box(fx, Y0 + 0.17, fz, 9.4, 0.17, 9.4).lathe([[3.9, 0], [3.9, 3]], { x: fx, y: Y0, z: fz, seg: 16 }) })
  // ---------------------------------------------------------------- statues before the columns
  m.proto('base', [{ far: 60, build: (g) => S.pedestal(g, 0.95, 1.5, 0.95, { mat: M.marble, tint: 0xeee5d6 }) }, { build: (g) => g.use(M.marble, 0xeee5d6).box(0, 0, 0, 0.95, 1.5, 0.95) }], { solid: 'box' })
  for (let i = 0; i < N; i += 3) {
    if (open(i) || open((i + 1) % N) || open((i + N - 1) % N)) continue
    const a = i * step, [x, z] = at(a, R - 2.6)
    m.instance('base', x, Y0, z, a + PI).instance(rand.pick(['toga', 'cuirass', 'lady', 'nude', 'toga']), x, Y0 + 1.5, z, a + PI + rand.range(-0.2, 0.2), { scale: rand.range(1.05, 1.18) })
  }
  // ---------------------------------------------------------------- visitor information
  const poly = Array.from({ length: 32 }, (_, i) => at((i / 32) * TAU, 63.5))
  m.zone('Forum of Constantine', poly, -3, 60)
  m.stop('forum', { title: 'Forum of Constantine', x: 7, y: Y0, z: -40, yaw: PI - 0.12, pitch: 0.12, note: 'Constantine laid out this round forum outside the old city wall and dedicated his new capital here on 11 May 330.' })
  m.stop('column', { title: 'Column of Constantine', x: 13, y: Y0, z: -13, yaw: PI + 0.78, pitch: 0.42, note: 'The porphyry column carried a bronze Constantine with the rays of the sun; the statue fell in a gale in 1106, the column still stands.' })
  m.stop('senate', { title: 'Senate house', x: -26, y: Y0, z: 6, yaw: -PI / 2 - 0.12, pitch: 0.1, note: 'The porch had four porphyry columns, and bronze doors with a battle of gods and giants.' })
}
