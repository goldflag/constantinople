// The euripus (spina) of the Hippodrome and its monuments.
//
// Sources: Golvin & Fauquet, "L'hippodrome de Constantinople" (AnTard 15, 2007); Dagron, L'hippodrome de Constantinople (2011);
// Bruns, Der Obelisk und seine Basis (1935); Gyllius, De topographia. The three surviving monuments stand where they are today.
// Which statue stood where is not known: the list (Scylla, Herakles of Lysippos, eagle and serpent, she-wolf, charioteers,
// emperors) is from Niketas Choniates and the Parastaseis, the arrangement is conjecture.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, hypot, lerp, max, min, random, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as C from '../../kit/columns.js'
import { OLD, WHITE, band, krepis, lods, pedestal, statue, text, vary } from './stone.js'
import { drawSculpture } from './sculpture.js'

export const E = { half: 4, n: -118, s: 108, top: 0.75, theodosius: -50, serpent: -12, masonry: 25 }
const stairsAt = [-84, -31, 7, 62], basins = [[-76, -62], [-41, -33], [-3, 13], [38, 58]]

// ------------------------------------------------------------------ hieroglyphs, outlines in a unit box

const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + rx * cos(a), cy + ry * sin(a)] })
const bar = (x0, y0, x1, y1, t) => { const l = hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * t / 2, ny = ((x1 - x0) / l) * t / 2; return [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]] }
const signs = {
  sun: [arc(0.5, 0.5, 0.36, 0.36, 0, TAU * 0.94, 14)],
  reed: [[[0.42, 0], [0.52, 0], [0.54, 0.35], [0.74, 0.6], [0.72, 0.9], [0.56, 1], [0.4, 0.75]]],
  water: [[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i / 8, i % 2 ? 0.64 : 0.46]).concat([8, 7, 6, 5, 4, 3, 2, 1, 0].map((i) => [i / 8, i % 2 ? 0.5 : 0.32]))],
  ankh: [[[0.45, 0], [0.55, 0], [0.55, 0.42], [0.8, 0.44], [0.8, 0.54], [0.56, 0.55], ...arc(0.5, 0.78, 0.19, 0.22, -0.9, PI + 0.9, 10), [0.44, 0.55], [0.2, 0.54], [0.2, 0.44], [0.45, 0.42]]],
  falcon: [[[0.12, 0.02], [0.3, 0.02], [0.32, 0.14], [0.4, 0.2], [0.55, 0.16], [0.95, 0.0], [0.98, 0.06], [0.74, 0.34], [0.6, 0.62], [0.52, 0.78], [0.47, 0.94], [0.34, 1.0], [0.2, 0.94], [0.1, 0.8], [0.2, 0.8], [0.22, 0.66], [0.16, 0.5], [0.18, 0.3], [0.24, 0.16], [0.22, 0.08], [0.12, 0.08]]],
  owl: [[[0.2, 0.02], [0.4, 0.02], [0.42, 0.12], [0.62, 0.14], [0.9, 0.02], [0.94, 0.1], [0.72, 0.42], [0.62, 0.68], [0.6, 0.92], [0.46, 1.0], [0.24, 0.98], [0.14, 0.84], [0.18, 0.66], [0.12, 0.44], [0.2, 0.2], [0.28, 0.12]]],
  bee: [[[0.05, 0.36], [0.3, 0.42], [0.46, 0.52], [0.36, 0.82], [0.62, 0.9], [0.58, 0.56], [0.76, 0.58], [0.9, 0.7], [0.98, 0.56], [0.84, 0.42], [0.72, 0.36], [0.74, 0.12], [0.66, 0.12], [0.62, 0.32], [0.46, 0.3], [0.44, 0.1], [0.36, 0.1], [0.36, 0.28], [0.12, 0.24]]],
  basket: [[[0.05, 0.62], ...arc(0.5, 0.62, 0.45, 0.4, PI, TAU, 10)]],
  mouth: [[...arc(0.5, 0.36, 0.5, 0.26, 0.55, PI - 0.55, 8), ...arc(0.5, 0.64, 0.5, 0.26, PI + 0.55, TAU - 0.55, 8)]],
  viper: [[[0.0, 0.42], [0.2, 0.42], [0.4, 0.34], [0.6, 0.42], [0.76, 0.42], [0.82, 0.62], [0.78, 0.76], [0.86, 0.7], [0.92, 0.8], [0.98, 0.62], [0.9, 0.4], [0.8, 0.28], [0.6, 0.3], [0.4, 0.22], [0.2, 0.3], [0.0, 0.32]]],
  house: [[[0.1, 0.25], [0.2, 0.25], [0.2, 0.65], [0.8, 0.65], [0.8, 0.25], [0.65, 0.25], [0.65, 0.17], [0.9, 0.17], [0.9, 0.75], [0.1, 0.75]]],
  was: [[[0.4, 0], [0.5, 0.06], [0.6, 0], [0.62, 0.08], [0.54, 0.16], [0.54, 0.84], [0.76, 0.76], [0.8, 0.84], [0.56, 1], [0.34, 0.98], [0.3, 0.9], [0.46, 0.86], [0.46, 0.16], [0.36, 0.08]]],
  arm: [[[0.0, 0.42], [0.6, 0.42], [0.8, 0.36], [0.98, 0.5], [0.94, 0.62], [0.78, 0.5], [0.6, 0.54], [0.12, 0.54], [0.12, 0.72], [0.0, 0.72]]],
  loaf: [[[0.2, 0.36], [0.8, 0.36], ...arc(0.5, 0.36, 0.3, 0.32, 0.1, PI - 0.1, 8)]],
  eye: [[[0.02, 0.52], [0.25, 0.68], [0.5, 0.74], [0.78, 0.66], [0.98, 0.5], [0.76, 0.38], [0.62, 0.36], [0.68, 0.16], [0.6, 0.14], [0.52, 0.34], [0.26, 0.38]]],
  scarab: [[[0.42, 0.08], [0.58, 0.08], [0.74, 0.2], [0.94, 0.12], [0.8, 0.32], [0.8, 0.5], [0.96, 0.62], [0.76, 0.62], [0.72, 0.74], [0.82, 0.94], [0.62, 0.82], [0.5, 0.9], [0.38, 0.82], [0.18, 0.94], [0.28, 0.74], [0.24, 0.62], [0.04, 0.62], [0.2, 0.5], [0.2, 0.32], [0.06, 0.12], [0.26, 0.2]]],
  tri: [bar(0.15, 0.2, 0.15, 0.8, 0.12), bar(0.5, 0.2, 0.5, 0.8, 0.12), bar(0.85, 0.2, 0.85, 0.8, 0.12)],
  bull: [[[0.02, 0.0], [0.12, 0.0], [0.16, 0.3], [0.6, 0.32], [0.62, 0.0], [0.72, 0.0], [0.76, 0.4], [0.94, 0.5], [0.98, 0.66], [0.86, 0.72], [0.96, 0.94], [0.84, 0.86], [0.76, 0.78], [0.6, 0.72], [0.14, 0.66], [0.06, 0.5], [0.0, 0.2]]],
}
const register = [['falcon'], ['bull', 'ankh'], ['sun', 'water'], ['reed', 'owl'], ['basket'], ['eye', 'loaf'], ['was', 'ankh', 'was'], ['scarab'], ['mouth', 'arm'], ['bee', 'reed'], ['house', 'tri'], ['viper'], ['falcon', 'sun'], ['water'], ['loaf', 'mouth'], ['owl', 'arm']]

/** Obelisk shaft from y = 0: base width a, top width b, height h, pyramidion p, with one column of signs cut into each side. */
function obelisk(g, a, b, h, p, level) {
  const granite = [M.limestone, 0xb7998b], w = (y) => lerp(a, b, y / h) / 2
  for (let s = 0; s < 4; s++) g.at(0, 0, 0, (s * PI) / 2, () => {
    const r = random(90 + s), P3 = (x, y, d = 0) => [x * (w(y) / w(0)), y, w(y) - d]
    const outline = [[-a / 2, 0], [a / 2, 0], [a / 2, h], [-a / 2, h]]
    if (level > 1) return g.use(...granite).quad(...outline.map(([x, y]) => P3(x, y)))
    const holes = [], put = (name, x, y, W, H, flip) => { for (const q of signs[name]) { const l = q.map(([u, v]) => [x + (flip ? 1 - u : u) * W, y + v * H]); holes.push(flip ? l.reverse() : l) } }
    let y = h - 2.9, i = s * 3
    // scene at the top: king offering before the seated god
    for (const [n, x, W, H] of [['falcon', -0.62, 0.5, 1.5], ['was', -0.02, 0.4, 1.3], ['ankh', 0.3, 0.42, 1.5]]) put(n, x, h - 2.2, W, H, s % 2)
    while (y > 0.7) {
      const set = register[i++ % register.length], H = set.length === 1 ? r.range(0.75, 1.0) : set.length === 3 ? 0.8 : r.range(0.52, 0.72), W = 1.12 / set.length
      if (set.length === 1 && set[0] !== 'falcon' && set[0] !== 'scarab') put(set[0], -0.5, y - H * 0.7, 1.0, H * 0.7, s % 2), (y -= H * 0.72)
      else set.forEach((n, k) => put(n, -0.56 + k * W + 0.03, y - H, W - 0.06, H, s % 2)), (y -= H + 0.06)
    }
    for (const x of [-0.74, 0.74]) holes.push([[x - 0.018, 0.5], [x + 0.018, 0.5], [x + 0.018, h - 2.5], [x - 0.018, h - 2.5]])
    g.use(...granite)
    if (level) {
      g.quad(...outline.map(([x, y]) => P3(x, y)))
      g.use(M.limestone, 0x7d675d)
      for (const q of holes) g.shape(q, [], (x, y) => P3(x, y, -0.006))
      return
    }
    g.shape(outline, holes, (x, y) => P3(x, y))
    for (const q of holes) {
      const ring = q.reduce((t, c, k) => t + c[0] * q[(k + 1) % q.length][1] - q[(k + 1) % q.length][0] * c[1], 0) > 0 ? q : [...q].reverse()
      g.use(M.limestone, 0x9c8276, 1, 0.75)
      for (let k = 0; k < ring.length; k++) { const A = ring[k], B = ring[(k + 1) % ring.length]; g.quad(P3(...A), P3(...B), P3(...B, 0.035), P3(...A, 0.035)) }
      g.use(M.limestone, 0xa1877b, 1, 0.8).shape(ring, [], (x, y) => P3(x, y, 0.035))
    }
  })
  g.use(...granite).quad([-a / 2, 0, -a / 2], [a / 2, 0, -a / 2], [a / 2, 0, a / 2], [-a / 2, 0, a / 2])
  g.lathe([[(b / 2) * Math.SQRT2, 0], [0.001, p]], { y: h, seg: 4, start: PI / 4 })
}
function theodosius(m) {
  const z = E.theodosius, build = (level) => (g) => g.at(0, 0, z, 0, () => {
    // a relief without its flat back, which lies on the face of the block where nobody sees it; half = distance of that face from the middle
    const relief = (name, half) => {
      const { pos, idx } = g.b, from = idx.length, back = (i) => Math.max(Math.abs(pos[i * 3]), Math.abs(pos[i * 3 + 2] - z)) < half + 0.004
      drawSculpture(g, name, level)
      let n = from
      for (let k = from; k < idx.length; k += 3) if (!(back(idx[k]) && back(idx[k + 1]) && back(idx[k + 2]))) { idx[n++] = idx[k]; idx[n++] = idx[k + 1]; idx[n++] = idx[k + 2] }
      idx.length = n
    }
    const r = random(12)
    let y = E.top
    if (level) g.use(M.proconnesian, OLD).box(0, 0, 0, 6.6, E.top + 0.3, 6.6).box(0, 0, 0, 5.6, E.top + 0.6, 5.6).box(0, 0, 0, 4.7, E.top + 0.9, 4.7)
    else krepis(g, r, 4.7, 4.7, 4, 0.3, 0.46, { y: E.top - 0.3 })
    y += 0.9
    // lower block with the race, the raising of the obelisk and the two inscriptions
    g.use(M.marble, 0xe4d9c5).box(0, y, 0, 3.42, 1.24, 3.42, { bevel: level ? 0 : 0.03 })
    if (!level) band(g, 'base', 3.42, 3.42, y, 0.2, 0.12)
    for (const [yaw, n] of [[0, 'base-race'], [PI, 'base-raising']]) g.at(0, y + 0.24, 0, yaw, () => g.at(0, 0, 1.712, 0, () => (level > 1 ? null : (g.use(M.marble, 0xe4d9c5), relief(n, 1.71)))))
    if (!level) {
      g.at(1.713, y + 0.24, 0, PI / 2, () => text(g, ['DIFFICILIS QVONDAM DOMINIS PARERE SERENIS', 'IVSSVS ET EXTINCTIS PALMAM PORTARE TYRANNIS', 'OMNIA THEODOSIO CEDVNT SVBOLIQVE PERENNI', 'TER DENIS SIC VICTVS EGO DOMITVSQVE DIEBVS', 'IVDICE SVB PROCLO SVPERAS ELATVS AD AVRAS'], 3.0, 0.9))
      g.at(-1.713, y + 0.24, 0, -PI / 2, () => text(g, ['ΚΙΟΝΑ ΤΕΤΡΑΠΛΕΥΡΟΝ ΑΕΙ ΧΘΟΝΙ ΚΕΙΜΕΝΟΝ ΑΧΘΟΣ', 'ΜΟΥΝΟΣ ΑΝΑΣΤΗΣΑΙ ΘΕΥΔΟΣΙΟΣ ΒΑΣΙΛΕΥΣ', 'ΤΟΛΜΗΣΑΣ ΠΡΟΚΛΟΣ ΕΠΕΚΕΚΛΕΤΟ ΚΑΙ ΤΟΣΟΣ ΕΣΤΗ', 'ΚΙΩΝ ΗΕΛΙΟΙΣ ΕΝ ΤΡΙΑΚΟΝΤΑ ΔΥΩ'], 3.0, 0.86))
    }
    y += 1.24
    // four granite cubes at the corners, then the carved upper block
    g.use(M.marble, 0xe2d6c1).box(0, y, 0, 3.0, 0.14, 3.0, { bevel: level ? 0 : 0.02 })
    y += 0.14
    g.box(0, y, 0, 2.86, 2.36, 2.86)
    for (let s = 0; s < 4; s++) if (level < 2) g.at(0, y, 0, (s * PI) / 2, () => g.at(0, 0, 1.432, 0, () => (g.use(M.marble, 0xe6dac4), relief('base-' + s, 1.43))))
    y += 2.36
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.use(M.bronze, 0xd0b48c).box(sx * 0.98, y, sz * 0.98, 0.46, 0.46, 0.46, { bevel: level ? 0 : 0.03 })
    y += 0.46
    g.at(0, y, 0, 0, () => obelisk(g, 2.48, 1.72, 18.0, 1.55, level))
  })
  lods(m, 'theodosius', [[42, build(0)], [260, build(1)], [1e9, build(2)]])
  m.collide((g) => g.box(0, 0, z, 6.6, E.top + 0.3, 6.6).box(0, 0, z, 5.6, E.top + 0.6, 5.6).box(0, 0, z, 4.7, E.top + 0.9, 4.7).box(0, 0, z, 3.45, 6, 3.45))
}
function serpent(m) {
  const z = E.serpent, y0 = E.top + 0.62, H = 5.5, turns = 9.4
  const strand = (k, n) => {
    const p = []
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = (k * TAU) / 3 + TAU * turns * (t - 0.12 * t * t) / 0.88, q = lerp(0.185, 0.118, t)
      p.push([q * sin(a), y0 + 0.08 + H * t, q * cos(a)])
    }
    return p
  }
  const end = (k) => (k * TAU) / 3 + TAU * turns
  const build = (level) => (g) => g.at(0, 0, z, 0, () => {
    g.use(M.marble, OLD)
    if (level < 2) g.lathe([[1.15, 0], [1.15, 0.16], [1.0, 0.18], [1.02, 0.26], [0.94, 0.34], [0.8, 0.4], [0.76, 0.46], [0.74, 0.54], [0.7, 0.62], [0, 0.62]], { y: E.top, seg: level ? 16 : 40 })
    else g.box(0, E.top, 0, 1.6, 0.62, 1.6)
    g.use(M.bronze, 0xc4bfa4)
    if (level > 1) return g.cyl(0, y0, 0, 0.27, H, { seg: 6, top: 0.19 })
    for (let k = 0; k < 3; k++) {
      g.tube(strand(k, level ? 110 : 260), 0.118, { seg: level ? 6 : 12, end: 0.082 })
      const a = end(k)
      g.at(0.11 * sin(a), y0 + H, 0.11 * cos(a), a, () => drawSculpture(g, 'serpent-head', level), { scale: 0.95 })
    }
  })
  lods(m, 'serpent', [[32, build(0)], [150, build(1)], [900, build(2)]])
  m.collide((g) => g.cyl(0, E.top, z, 1.1, 0.6, { seg: 10 }).cyl(0, E.top, z, 0.5, 6, { seg: 8 }))
}
function masonry(m) {
  const z = E.masonry, y0 = E.top + 0.9 + 2.1, H = 27.4, a = 3.25, b = 2.35, w = (y) => lerp(a, b, y / H) / 2
  const build = (level) => (g) => g.at(0, 0, z, 0, () => {
    const r = random(33)
    if (level) g.use(M.proconnesian, OLD).box(0, 0, 0, 6.8, E.top + 0.3, 6.8).box(0, 0, 0, 5.9, E.top + 0.6, 5.9).box(0, 0, 0, 5.0, E.top + 0.9, 5.0)
    else krepis(g, r, 5.0, 5.0, 4, 0.3, 0.46, { y: E.top - 0.3 })
    pedestal(g, 3.75, 3.75, 2.1, { y: E.top + 0.9, tint: 0xe2d7c3, level, inscription: ['ΤΟ ΤΕΤΡΑΠΛΕΥΡΟΝ ΘΑΥΜΑ ΤΩΝ ΜΕΤΑΡΣΙΩΝ', 'ΧΡΟΝΩ ΦΘΑΡΕΝ ΝΥΝ ΚΩΝΣΤΑΝΤΙΝΟΣ ΔΕΣΠΟΤΗΣ', 'ΟΥ ΡΩΜΑΝΟΣ ΠΑΙΣ ΔΟΞΑ ΤΗΣ ΣΚΗΠΤΟΥΧΙΑΣ', 'ΚΡΕΙΤΤΟΝ ΝΕΟΥΡΓΕΙ ΤΗΣ ΠΑΛΑΙ ΘΕΩΡΙΑΣ', 'Ο ΓΑΡ ΚΟΛΟΣΣΟΣ ΘΑΜΒΟΣ ΗΝ ΕΝ ΤΗ ΡΟΔΩ', 'ΚΑΙ ΧΑΛΚΟΣ ΟΥΤΟΣ ΘΑΜΒΟΣ ΕΣΤΙΝ ΕΝΘΑΔΕ'] })
    // Gilded bronze plates nailed over the masonry, each lying a little differently.
    for (let s = 0; s < 4; s++) g.at(0, y0, 0, (s * PI) / 2, () => {
      if (level > 1) {
        for (let i = 0; i < 6; i++) { const p = (H * i) / 6, q = (H * (i + 1)) / 6; g.use(M.gilt, vary(r, 0xecd2a2, 0.05)).quad([-w(p), p, w(p)], [w(p), p, w(p)], [w(q), q, w(q)], [-w(q), q, w(q)]) }
        return
      }
      g.use(M.bronze, 0x6a5a44).quad([-w(0), 0, w(0) - 0.02], [w(0), 0, w(0) - 0.02], [w(H), H, w(H) - 0.02], [-w(H), H, w(H) - 0.02])
      const rows = 25, h = H / rows, lean = Math.atan2(w(0) - w(H), H)
      for (let i = 0; i < rows; i++) {
        const y = i * h, W = w(y + h / 2) * 2, n = 3
        for (let j = 0; j < n; j++) {
          const q = r(), x = -W / 2 + (W * (j + 0.5)) / n, pw = W / n - 0.012
          g.use(q < 0.012 ? M.bronze : M.gilt, q < 0.012 ? vary(r, 0xf0d8a8, 0.08) : vary(r, [0xf4dcb0, 0xf0d6a6, 0xe8cda0][r.int(3)], 0.05))
          g.at(x, y + h / 2, w(y + h / 2), (r() - 0.5) * 0.09, () => {
            g.box(0, -h / 2 + 0.006, 0, pw, h - 0.012, 0.03, { bevel: level || i > 10 ? 0 : 0.012, skip: 'back' })
            if (!level && i < 5) {
              g.box(0, -h / 2 + 0.13, 0.017, pw - 0.24, h - 0.26, 0.016, { bevel: 0.007, skip: 'back' })
              for (const sx of [-1, 1]) for (const v of [-1, 0, 1]) g.at(sx * (pw / 2 - 0.05), v * (h / 2 - 0.06), 0.015, 0, () => g.lathe([[0.014, 0], [0.01, 0.008], [0, 0.011]], { seg: 5 }), { pitch: PI / 2 })
            }
          }, { pitch: -lean + (r() - 0.5) * 0.09, roll: (r() - 0.5) * 0.004 })
        }
      }
    })
    g.use(M.gilt, 0xffe9bb).lathe([[(b / 2) * Math.SQRT2, 0], [0.12, 2.2]], { y: y0 + H, seg: 4, start: PI / 4 })
    if (level < 2) g.ball(0, y0 + H + 2.4, 0, 0.3, { seg: level ? 8 : 20 })
  })
  lods(m, 'masonry-obelisk', [[45, build(0)], [300, build(1)], [1e9, build(2)]])
  m.collide((g) => g.box(0, 0, z, 6.8, E.top + 0.3, 6.8).box(0, 0, z, 5.9, E.top + 0.6, 5.9).box(0, 0, z, 5, E.top + 0.9, 5).box(0, 0, z, 4.1, 8, 4.1))
}

// ------------------------------------------------------------------ the long platform

function metae(g, s, level) {
  // three gilded cones on a rounded base; s = −1 north, 1 south
  const z = s < 0 ? E.n : E.s, r = random(7 + s), y = 1.9, seg = level ? 8 : 26, R = E.half
  g.at(0, 0, z, s < 0 ? PI : 0, () => {
    const prof1 = [[R, 0], [R, y - 0.42], [R + 0.02, y - 0.42]]
    g.use(M.proconnesian, OLD).lathe(prof1, { seg, start: -PI / 2, sweep: PI })
    g.use(M.marble, WHITE)
    if (!level) for (const [n, a, h, o] of [['base', 0, 0.34, 0.2], ['cornice', y - 0.42, 0.42, 0.34]]) g.lathe(P.prof(n, h, o).map(([q, v]) => [R + q, v]), { y: a, seg, start: -PI / 2, sweep: PI })
    else g.lathe([[R + 0.3, y - 0.3], [R + 0.3, y]], { seg, start: -PI / 2, sweep: PI })
    g.use(M.marblefloor, OLD).shape([[-R - 0.3, 0], ...arc(0, 0, R + 0.3, R + 0.3, PI, 0, seg)].slice(1), [], (a, b) => [a, y, b], true)
    g.use(M.proconnesian, OLD).quad([R, 0, 0], [-R, 0, 0], [-R, y, 0], [R, y, 0])
    if (!level) for (let i = 0; i < 9; i++) { const a = -PI / 2 + ((i + 0.5) * PI) / 9; g.at(R * sin(a), 0.45, R * cos(a), a, () => g.use(M.carved, 0xe8ddca).box(0, 0, 0.02, 0.95, 0.92, 0.05, { bevel: 0.012, skip: 'back' })) }
    for (const [x, d] of [[-1.75, 1.0], [0, 2.35], [1.75, 1.0]]) g.at(x, y, d, 0, () => {
      const h = 4.3
      g.use(M.marble, OLD).lathe([[0.86, 0], [0.86, 0.22], [0.78, 0.26], [0.8, 0.36], [0.7, 0.44], [0.62, 0.5]], { seg: level ? 8 : 24 })
      g.use(M.gilt, vary(r, 0xe8cd98, 0.08))
      const c = [[0.62, 0.5]]
      for (let i = 1; i <= 5; i++) { const t = i / 6, q = lerp(0.6, 0.18, t * t * 0.5 + t * 0.5), v = 0.5 + (h - 0.9) * t; c.push([q + 0.012, v - 0.07], [q + 0.05, v - 0.05], [q + 0.05, v + 0.05], [q, v + 0.07]) }
      g.lathe([...c, [0.13, h - 0.32], [0.19, h - 0.26], [0.19, h - 0.2], [0.12, h - 0.16]], { seg: level ? 7 : 26 })
      g.ball(0, h + 0.06, 0, 0.21, { seg: level ? 6 : 16, sy: 1.35 })
    })
  })
}
function laps(g, z, eggs, level) {
  // counters: seven dolphins on one frame, seven eggs on the other
  g.at(0, E.top, z, 0, () => {
    for (const x of [-1.9, 1.9]) {
      pedestal(g, 0.62, 0.62, 0.8, { x, level, tint: OLD })
      g.at(x, 0.8, 0, 0, () => { g.use(M.marble, WHITE); C.base(g, 0.155, 0.13, level) })
      g.use(M.verde, 0xd5dbd2).lathe([[0, 0.92], [0.17, 0.92], [0.155, 0.99], [0.14, 3.46], [0.17, 3.54], [0, 3.56]], { x, seg: level ? 7 : 18, crease: 0.5 })
      g.at(x, 3.56, 0, 0, () => P.capital(g, 0.15, 0.42, 'corinthian', M.marble, level ? 2 : 1))
    }
    g.use(M.marble, OLD).box(0, 3.98, 0, 4.7, 0.34, 0.5, { bevel: level ? 0 : 0.02 })
    if (level) g.box(0, 4.32, 0, 4.76, 0.18, 0.56, { skip: 'top bottom' })
    else band(g, 'cornice', 4.7, 0.5, 4.32, 0.2, 0.18)
    g.box(0, 4.5, 0, 4.86, 0.05, 0.66)
    for (let i = 0; i < 7; i++) {
      const x = -1.95 + i * 0.65
      if (eggs) { g.use(M.marble, 0xfbf6ea); if (i !== 3) g.ball(x, 4.82, 0, 0.17, { seg: level ? 6 : 16, sy: 1.6 }) }
      else {
        g.use(M.bronze, 0xe0c494)
        // Diving, nose down: beak, thick shoulders, thin tail with its flukes.
        const at = (v) => [4.55 + 0.27 * sin(v * 2.7) + v * 0.2, 0.42 - v * 0.8], fat = (v) => (v < 0.13 ? 0.028 + v * 0.12 : 0.028 + 0.088 * sin(PI * min(1, (v - 0.09) / 0.93) ** 0.62) ** 0.8)
        g.surf(level ? 6 : 12, level ? 6 : 16, (u, v) => { const [y, z] = at(v), a = -u * 2 * PI; return [x + cos(a) * fat(v), y + sin(a) * fat(v) * 1.12, z] })
        if (!level) {
          const [ty, tz] = at(0.98), [by, bz] = at(0.45), [sy, sz] = at(0.3)
          for (const q of [-1, 1]) {
            g.tube([[x, ty, tz + 0.02], [x + q * 0.09, ty + 0.05, tz - 0.03], [x + q * 0.17, ty + 0.05, tz - 0.12]], 0.034, { seg: 6, end: 0.01 })
            g.tube([[x + q * 0.08, sy - 0.04, sz], [x + q * 0.19, sy - 0.12, sz - 0.1]], 0.032, { seg: 6, end: 0.008 })
          }
          g.tube([[x, by + 0.09, bz + 0.03], [x, by + 0.2, bz - 0.07]], 0.04, { seg: 6, end: 0.008 })
        }
      }
    }
  })
}
function platform(g, level) {
  const r = random(21), H = E.top, X = E.half
  // side walls in marble slabs with foot and coping, broken by steps
  const cuts = stairsAt.flatMap((z) => [z - 1.3, z + 1.3]), runs = []
  let a = E.n
  for (let i = 0; i < cuts.length; i += 2) runs.push([a, cuts[i]]), (a = cuts[i + 1])
  runs.push([a, E.s])
  for (const s of [-1, 1]) {
    for (const [p, q] of runs) {
      if (level) { g.use(M.proconnesian, OLD).box(s * (X - 0.2), 0, (p + q) / 2, 0.4, H + 0.12, q - p, { skip: 'bottom' }); continue }
      const n = max(1, Math.round((q - p) / 2.1))
      for (let i = 0; i < n; i++) {
        const z0 = lerp(p, q, i / n), z1 = lerp(p, q, (i + 1) / n), gone = r() < 0.06
        g.use(gone ? M.rubble : r() < 0.6 ? M.proconnesian : M.marble, vary(r, gone ? 0xc9baa2 : OLD, 0.1, 0.03)).box(s * (X - 0.2 - (gone ? 0.05 : 0)), 0.1, (z0 + z1) / 2, 0.36, H - 0.1, z1 - z0 - 0.008, { bevel: 0.012, skip: 'bottom top' })
        g.use(M.marble, vary(r, OLD, 0.08)).box(s * (X - 0.2), H - 0.06, (z0 + z1) / 2, 0.52, 0.18, z1 - z0 - 0.01, { bevel: 0.03 })
      }
      const path = s > 0 ? [[X - 0.02, q], [X - 0.02, p]] : [[-X + 0.02, p], [-X + 0.02, q]]
      g.use(M.marble, 0xcabfab).sweep(P.prof('base', 0.22, 0.14), path, { y: 0 })
    }
    for (const z of stairsAt) g.at(s * (X + 0.02), 0, z, (s * PI) / 2, () => {
      if (level) return g.use(M.proconnesian, OLD).box(0, 0, -0.5, 2.6, H * 0.6, 1)
      for (let i = 0; i < 4; i++) g.use(M.proconnesian, vary(r, OLD)).box(0, 0, -0.17 - i * 0.32 - 0.16, 2.6, (H * (i + 1)) / 4, 0.34, { bevel: 0.016, skip: 'bottom back' })
      for (const q of [-1, 1]) g.use(M.marble, OLD).box(q * 1.38, 0, -0.66, 0.2, H + 0.12, 1.36, { bevel: 0.02 })
    })
  }
  // floor: big worn slabs, sunk here and there
  const hole = (x, z) => basins.some(([p, q]) => z > p && z < q && abs(x) < 2.2)
  if (level) {
    let p = E.n
    g.use(M.marblefloor, 0xd2c8b6)
    for (const [b, c] of [...basins, [E.s, E.s]]) {
      g.quad([-X + 0.3, H, b], [X - 0.3, H, b], [X - 0.3, H, p], [-X + 0.3, H, p])
      for (const s of [-1, 1]) if (c > b) g.quad([s * 3 - 0.8, H, c], [s * 3 + 0.8, H, c], [s * 3 + 0.8, H, b], [s * 3 - 0.8, H, b])
      p = c
    }
  } else {
    for (let z = E.n; z < E.s - 0.1; z += 2) for (let i = 0; i < 4; i++) {
      const x = -X + 0.4 + (i + 0.5) * 1.8
      if (hole(x, z + 1)) continue
      const dy = r() < 0.12 ? -0.02 * r() : 0
      g.use(r() < 0.88 ? M.marblefloor : M.limestone, vary(r, 0xd2c8b6, 0.1, 0.03)).quad([x - 0.895, H + dy, z + 1.995], [x + 0.895, H + dy, z + 1.995], [x + 0.895, H + dy, z + 0.005], [x - 0.895, H + dy, z + 0.005])
    }
    g.use(M.dirt, 0x77695a)
    let p = E.n
    for (const [b, c] of [...basins, [E.s, E.s]]) { g.quad([-X + 0.3, H - 0.024, b], [X - 0.3, H - 0.024, b], [X - 0.3, H - 0.024, p], [-X + 0.3, H - 0.024, p]); for (const s of [-1, 1]) if (c > b) g.quad([s * 3 - 0.8, H - 0.024, c], [s * 3 + 0.8, H - 0.024, c], [s * 3 + 0.8, H - 0.024, b], [s * 3 - 0.8, H - 0.024, b]); p = c }
  }
  for (const [p, q] of basins) {
    const z = (p + q) / 2, d = q - p, w = 4.4
    g.use(M.blackmarble, 0x5e7468).quad([-w / 2, H - 0.02, q], [w / 2, H - 0.02, q], [w / 2, H - 0.02, p], [-w / 2, H - 0.02, p])
    if (level) { for (const s of [-1, 1]) g.use(M.marble, OLD).box(s * w / 2, H - 0.05, z, 0.34, 0.5, d + 0.3).box(0, H - 0.05, z + (s * d) / 2, w, 0.5, 0.34); continue }
    g.use(M.wetstone, 0xb7b9a8)
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.03), H - 0.06, z, 0.12, 0.3, d).box(0, H - 0.06, z + s * (d / 2 - 0.03), w, 0.3, 0.12)
    const n = Math.round(d / 1.9)
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) g.use(r() < 0.5 ? M.marble : M.proconnesian, vary(r, OLD)).box(s * (w / 2 + 0.08), H, p + (d * (i + 0.5)) / n, 0.26, 0.4, d / n - 0.008, { bevel: 0.02, skip: 'bottom' }).use(M.marble, vary(r, WHITE)).box(s * (w / 2 + 0.06), H + 0.38, p + (d * (i + 0.5)) / n, 0.4, 0.1, d / n - 0.008, { bevel: 0.03 })
      for (let i = 0; i < 2; i++) g.use(M.marble, vary(r, OLD)).box((i - 0.5) * (w / 2 + 0.1), H, z + s * (d / 2 + 0.08), w / 2 + 0.1, 0.4, 0.26, { bevel: 0.02, skip: 'bottom' }).use(M.marble, vary(r, WHITE)).box((i - 0.5) * (w / 2 + 0.16), H + 0.38, z + s * (d / 2 + 0.06), w / 2 + 0.16, 0.1, 0.4, { bevel: 0.03 })
    }
    // a small fountain in the middle
    g.use(M.marble, OLD).lathe([[0.42, -0.1], [0.42, 0.1], [0.2, 0.18], [0.16, 0.62], [0.22, 0.72], [0.62, 0.86], [0.7, 0.96], [0.66, 0.98], [0.3, 0.86], [0, 0.84]], { z, y: H, seg: 28 })
  }
}

export function euripus(m) {
  // the platform in three lengths so that far pieces can be coarse
  lods(m, 'euripus', [[70, (g) => platform(g, 0)], [900, (g) => platform(g, 1)], [1e9, (g) => g.use(M.marblefloor, 0xd2c8b6).box(0, 0, (E.n + E.s) / 2, E.half * 2, E.top, E.s - E.n + 8)]])
  for (const s of [-1, 1]) lods(m, 'metae' + s, [[60, (g) => metae(g, s, 0)], [900, (g) => metae(g, s, 1)]])
  for (const [z, e] of [[-104, 0], [94, 1]]) lods(m, 'laps' + z, [[45, (g) => laps(g, z, e, 0)], [420, (g) => laps(g, z, e, 1)]])
  theodosius(m), serpent(m), masonry(m)
  m.collide((g) => {
    const X = E.half
    let a = E.n
    for (const z of [...stairsAt, null]) {
      const b = z === null ? E.s : z - 1.3
      for (const s of [-1, 1]) g.box(s * (X - 0.2), 0, (a + b) / 2, 0.45, E.top + 0.12, b - a)
      if (z !== null) for (const s of [-1, 1]) {
        g.quad(...[[s * (X + 0.05), 0, z + 1.3], [s * (X + 0.05), 0, z - 1.3], [s * (X - 1.4), E.top, z - 1.3], [s * (X - 1.4), E.top, z + 1.3]])
        for (const q of [-1.38, 1.38]) g.box(s * (X - 0.66), 0, z + q, 1.36, E.top + 0.12, 0.2)
      }
      a = z + 1.3
    }
    g.quad([-X + 1.4, E.top, E.s], [X - 1.4, E.top, E.s], [X - 1.4, E.top, E.n], [-X + 1.4, E.top, E.n])
    a = E.n
    for (const z of [...stairsAt, null]) { const b = z === null ? E.s : z - 1.3; for (const s of [-1, 1]) g.quad([s * 3.3 - 0.75, E.top, b], [s * 3.3 + 0.75, E.top, b], [s * 3.3 + 0.75, E.top, a], [s * 3.3 - 0.75, E.top, a]); a = z + 1.3 }
    for (const [p, q] of basins) for (const s of [-1, 1]) g.box(s * 2.28, E.top, (p + q) / 2, 0.36, 1, q - p + 0.4).box(0, E.top, (p + q) / 2 + s * ((q - p) / 2 + 0.08), 4.9, 1, 0.36)
    for (const s of [-1, 1]) g.cyl(0, 0, s < 0 ? E.n : E.s, 4.15, 2.6, { seg: 16 })
    for (const z of [-104, 94]) for (const x of [-1.9, 1.9]) g.box(x, E.top, z, 0.7, 3, 0.7)
  })
  // statues
  const set = [
    ['eur-herakles', 'herakles', { size: 2.5, base: [2.0, 2.0, 1.5], mat: M.bronze, tint: 0xc9b68f }], ['eur-emperor', 'emperor', { size: 1.7, base: [1.15, 1.15, 2.5], mat: M.gilt, tint: 0xe2c592 }],
    ['eur-driver', 'orator', { size: 1.35, base: [1.2, 1.2, 3.3], mat: M.bronze, tint: 0xd9c3a0, inscription: ['ΠΟΡΦΥΡΙΟΣ', 'ΝΙΚΑ'] }], ['eur-wolf', 'wolf', { size: 1.5, base: [1.3, 2.4, 1.5], mat: M.bronze, tint: 0xcab58e }],
    ['eur-lady', 'helena', { size: 1.45, base: [1.05, 1.05, 2.1], mat: M.bronze, tint: 0xcbb990 }], ['eur-lion', 'lion', { size: 1.7, base: [1.5, 1.2, 1.3], mat: M.marble, tint: OLD }], ['eur-athlete', 'athlete', { size: 1.4, base: [1.0, 1.0, 1.7], mat: M.bronze, tint: 0xd2bd96 }],
  ]
  for (const [n, f, o] of set) statue(m, n, f, o)
  const shaft = (g, y, level) => { g.use(M.porphyry, 0xffffff).lathe([[0.5, y], [0.5, y + 0.14], [0.42, y + 0.2], [0.44, y + 0.3], [0.35, y + 0.38], [0.29, y + 5.2], [0.34, y + 5.26]], { seg: level ? 8 : 24 }); g.at(0, y + 5.26, 0, 0, () => P.capital(g, 0.3, 0.8, 'corinthian', M.marble, min(2, level))); return y + 6.06 }
  statue(m, 'eur-eagle', 'eagle', { size: 1.7, base: [1.3, 1.3, 1.2], mat: M.bronze, tint: 0xcdb98f, column: shaft })
  for (const [n, x, z, yaw] of [['eur-wolf', 0, -111, 0], ['eur-lion', 0, -97, PI], ['eur-driver', -2.3, -91, -PI / 2], ['eur-driver', 2.3, -91, PI / 2], ['eur-emperor', 0, -80, PI], ['eur-eagle', 0, -58.8, 0], ['eur-athlete', 0, -43.4, PI], ['eur-lady', -1.4, -27.5, -PI / 2], ['eur-lady', 1.4, -27.5, PI / 2], ['eur-herakles', 0, -19.6, PI / 2], ['eur-athlete', 0, 17.3, 0], ['eur-driver', -2.3, 33, -PI / 2], ['eur-driver', 2.3, 33, PI / 2], ['eur-emperor', 0, 66, PI], ['eur-lion', 0, 74, 0], ['eur-lady', 0, 82, PI], ['eur-athlete', 0, 101, 0]]) m.instance(n, x, E.top, z, yaw)
}
