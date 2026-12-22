// The column of Justinian with the bronze rider, foot of the steps at the origin, rider looking to −Z.
//
// Procopius, Buildings I.2: seven steps, a stone column "not a monolith" cased in bronze with garlands, the emperor in the
// "armour of Achilles", globe with cross in the left hand, right hand stretched out to the east. Height with statue about 70 m
// (Müller-Wiener 1977; Stichel, Die römische Kaiserstatue, 1982; Boeck, The Bronze Horseman of Justinian, 2021). The plumed
// headdress follows the drawing in Budapest (University Library, MS 35). Blind arches on the base: conjecture after Gyllius.
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, lerp, random, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { drawSculpture } from './sculpture.js'
import { OLD, WHITE, band, krepis, lods, vary } from './stone.js'

const STEPS = 7, RISE = 0.38, RUN = 0.27, BASE = 4.9, PED = 7.4, SHAFT = 42, R0 = 1.85, R1 = 1.62
export const J = { half: BASE / 2 + (STEPS - 1) * RUN, foot: STEPS * RISE }
const y1 = J.foot, y2 = y1 + PED, y3 = y2 + 1.5, y4 = y3 + SHAFT, y5 = y4 + 3.2, y6 = y5 + 2.3
const rad = (y) => lerp(R0, R1, ((y - y3) / SHAFT) ** 1.6)

function base(g, level) {
  const r = random(40), fine = level === 0
  if (fine) krepis(g, r, BASE, BASE, STEPS, RISE, RUN, { block: 1.5 })
  else for (let i = 0; i < STEPS; i++) g.use(M.proconnesian, OLD).box(0, i * RISE, 0, BASE + 2 * RUN * (STEPS - 1 - i), RISE, BASE + 2 * RUN * (STEPS - 1 - i), { skip: 'bottom' })
  const w = 4.3
  g.use(M.marble, 0xe6dcca).box(0, y1, 0, w + 0.3, 0.5, w + 0.3, { bevel: fine ? 0.03 : 0 })
  if (fine) band(g, 'base', w, w, y1 + 0.5, 0.35, 0.16), band(g, 'cornice', w, w, y2 - 0.6, 0.6, 0.42)
  else g.box(0, y2 - 0.45, 0, w + 0.6, 0.45, w + 0.6)
  g.box(0, y1 + 0.5, 0, w - 0.5, PED - 0.5, w - 0.5)
  g.around(4, () => g.at(0, 0, w / 2, 0, () => {
    // blind arcade: two arches on three small columns
    const o = [-0.98, 0.98].map((x) => ({ x: x + w / 2, y: y1 + 1.0, w: 1.45, h: 3.5, arch: 1, back: false, depth: 0.24, mat: [M.proconnesian, 0xd2c7b4] }))
    g.at(-w / 2, 0, 0, 0, () => g.use(M.marble, 0xeae0ce).wall(w, y1 + 0.5, PED - 0.5, 0.25, o, { seg: fine ? 18 : 6, caps: false }))
    if (!fine) return
    for (const x of [-1.95, 0, 1.95]) g.use(M.verde, 0xe4e8e0).lathe([[0.15, y1 + 1.0], [0.15, y1 + 1.12], [0.115, y1 + 1.18], [0.1, y1 + 4.1], [0.13, y1 + 4.15], [0.2, y1 + 4.48]], { x: x * 0.985, z: 0.06, seg: 16 })
    for (const x of [-0.98, 0.98]) { g.use(M.marble, WHITE).arch(x, y1 + 4.5, 0.02, 0.74, 0.2, 0.12, { seg: 20 }); g.at(x, y1 + 2.0, -0.2, 0, () => P.cross(g, 1.9, { mat: M.bronze, tint: 0xd9bd8c, t: 0.05 })) }
  }))
}
function garland(g, y, r, seg) {
  // laurel wreath round the shaft
  g.use(M.bronze, 0xe6c795).lathe([[r, -0.26], [r + 0.1, -0.24], [r + 0.19, -0.13], [r + 0.22, 0], [r + 0.19, 0.13], [r + 0.1, 0.24], [r, 0.26]], { y, seg })
  if (seg < 40) return
  const n = 44
  g.use(M.bronze, 0xf0d2a0)
  for (let i = 0; i < n; i++) for (const k of [-1, 0, 1]) { const a = ((i + (k ? 0.5 : 0)) * TAU) / n; g.at((r + 0.2 - Math.abs(k) * 0.05) * sin(a), y + k * 0.13, (r + 0.2 - Math.abs(k) * 0.05) * cos(a), a, () => g.lathe([[0.001, -0.02], [0.05, 0.05], [0.055, 0.11], [0.001, 0.26]], { seg: 5 }), { roll: -1.15, pitch: 0.12 }) }
}
function shaft(g, level) {
  const r = random(41), fine = level === 0, seg = [48, 20, 9][level]
  g.use(M.bronze, 0xd8ba88)
  g.lathe([[2.2, y2], [2.2, y2 + 0.3], [2.32, y2 + 0.42], [2.36, y2 + 0.62], [2.3, y2 + 0.82], [2.06, y2 + 0.9], [2.0, y2 + 1.0], [2.12, y2 + 1.14], [2.06, y2 + 1.32], [1.9, y2 + 1.38], [1.88, y3]], { seg })
  const rings = 11, H = SHAFT / rings
  if (level > 1) { g.lathe([[R0, y3], [lerp(R0, R1, 0.33), y3 + SHAFT / 2], [R1, y4]], { seg }); return }
  for (let i = 0; i < rings; i++) {
    const a = y3 + i * H, b = a + H
    if (i) garland(g, a, rad(a), fine ? (i < 6 ? 48 : 32) : seg)
    // two rows of bronze plates between the garlands
    for (let j = 0; j < 2; j++) {
      const p = lerp(a, b, j / 2), q = lerp(a, b, (j + 1) / 2), n = 9, turn = ((i * 2 + j) % 2) * (PI / n)
      for (let k = 0; k < n; k++) {
        const A = (k * TAU) / n + turn, B = ((k + 1) * TAU) / n + turn, d = (r() - 0.5) * 0.02, e = 0.008
        g.use(M.bronze, vary(r, [0xdabc8a, 0xe4c898, 0xcfb07c, 0xd6c39c][r.int(4)], 0.06))
        g.surf(fine ? 5 : 2, 1, (u, v) => { const t = lerp(A + e, B - e, u), y = lerp(p + 0.012, q - 0.012, v), s = rad(y) + 0.02 + d; return [s * sin(t), y, s * cos(t)] })
      }
    }
    if (fine) g.use(M.dirt, 0x3a3128).lathe([[rad(a), a], [rad(b), b]], { seg: 36 })
  }
}
function head(g, level) {
  const fine = level === 0, w = 2.55
  g.at(0, y4, 0, 0, () => P.capital(g, R1 + 0.02, 3.2, 'corinthian', M.bronze, level))
  g.use(M.marble, 0xe2d8c5).box(0, y5, 0, w * 2, 0.4, w * 2.3, { bevel: fine ? 0.03 : 0 }).box(0, y5 + 0.4, 0, w * 2 - 0.6, 1.5, w * 2.3 - 0.6, { bevel: fine ? 0.02 : 0 }).box(0, y5 + 1.9, 0, w * 2 - 0.1, 0.4, w * 2.3 - 0.1, { bevel: fine ? 0.05 : 0 })
  if (fine) band(g, 'string', w * 2 - 0.6, w * 2.3 - 0.6, y5 + 1.55, 0.35, 0.24)
}
const S = 3.3
export function justinian(m, x, z) {
  const here = (fn) => (g) => g.at(x, 0, z, 0, () => fn(g))
  lods(m, 'justinian-base', [[45, here((g) => base(g, 0))], [280, here((g) => base(g, 1))], [1e9, here((g) => g.use(M.marble, 0xe0d6c4).box(0, 0, 0, J.half * 1.7, J.foot, J.half * 1.7).box(0, J.foot, 0, 4.4, PED, 4.4))]])
  lods(m, 'justinian-shaft', [[60, here((g) => { shaft(g, 0); head(g, 0) })], [380, here((g) => { shaft(g, 1); head(g, 1) })], [1e9, here((g) => { shaft(g, 2); head(g, 2) })]])
  lods(m, 'justinian-rider', [[70, 0], [220, 1], [900, 2], [1e9, 3]].map(([far, level]) => [far, here((g) => g.at(0, y6, 0.3, PI, () => {
    g.use(M.bronze, 0xe0c290)
    if (level < 3) return drawSculpture(g, 'justinian', level)
    g.box(0, 0.75, 0, 0.45, 0.6, 1.5).box(0, 1.3, 0.75, 0.25, 0.6, 0.4).box(0, 1.3, -0.1, 0.4, 0.95, 0.35).box(0, 0, 0.5, 0.35, 0.8, 0.15).box(0, 0, -0.6, 0.35, 0.8, 0.15).box(0, 2.25, -0.1, 0.3, 0.45, 0.3)
  }, { scale: S }))]))
  m.collide((g) => g.at(x, 0, z, 0, () => {
    for (let i = 0; i < STEPS; i++) { const w = BASE + 2 * RUN * (STEPS - 1 - i); g.box(0, 0, 0, w, (i + 1) * RISE, w) }
    g.box(0, 0, 0, 4.6, 9, 4.6)
  }))
}
