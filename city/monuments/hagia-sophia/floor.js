// Pavement of the church: sawn Proconnesian slabs laid like water, four green "rivers" across the nave, the Omphalion.
import { M } from '../../kit/materials.js'
import { lerp } from './math.js'
import { D } from './dims.js'
import { DOORS } from './openings.js'
import { annulus, disc, slab, stone } from './lib.js'
import { WAYS, flags, leaf, put, strip, jag, take, threshold, tread } from './marbles.js'

/** Floor surface at height y: u = x, v = −z, so that slabs can use the wall tools. */
export const ground = (y = 0) => (u, v, d = 0) => [u, y + d, -v]
/** Thickness of the bed: the sub-floor lies this far below the walking level. */
const BED = 0.025

export const RIVERS = [[17.3, 0.62], [6.1, 0.62], [-5.4, 0.62], [-17.2, 0.62]]
export const OMPH = { x: 9.35, z: -10.2, s: 2.83 }
function omphalion(g) {
  const { x, z, s } = OMPH, F = (u, v, d = 0) => [x + u, 0.008 + d, z - v]
  g.use(M.opus, 0xf3ead8)
  slab(g, F, -s, -s, s, s, [3, 5], false)
  stone(g, 'white')
  for (const [a, b, c, e] of [[-s, -s, s, -s + 0.1], [-s, s - 0.1, s, s], [-s, -s, -s + 0.1, s], [s - 0.1, -s, s, s]]) slab(g, F, a, b, c, e, [1, 2], false, [], 0.003)
  const round1 = (u, v, r, core, ring = 'white') => {
    stone(g, ring)
    annulus(g, F, u, v, r * 0.86, r, 0.004, 32)
    if (core === 'granite') g.use(M.limestone, 0xb9b4b4)
    else stone(g, core)
    disc(g, F, u, v, r * 0.87, 0.004, 32)
  }
  // One great disc of grey granite, thirty smaller ones round it, no two rings alike.
  round1(0.05, 0, 1.56, 'granite')
  stone(g, 'por')
  annulus(g, F, 0.05, 0, 1.56, 1.66, 0.003, 40)
  const c = [
    [-2.05, -2.05, 0.62, 'por'], [2.05, -2.05, 0.64, 'verde'], [2.05, 2.05, 0.62, 'por'], [-2.05, 2.05, 0.6, 'verde'],
    [0, 2.18, 0.5, 'gia'], [0, -2.18, 0.5, 'ros'], [2.2, 0, 0.48, 'por'], [-2.2, 0, 0.48, 'verde'],
    [1.08, 2.3, 0.4, 'verde'], [-1.08, 2.3, 0.4, 'por'], [1.08, -2.3, 0.4, 'por'], [-1.08, -2.3, 0.4, 'gia'],
    [2.32, 1.08, 0.36, 'gia'], [2.32, -1.08, 0.36, 'ros'], [-2.32, 1.08, 0.36, 'ros'], [-2.32, -1.08, 0.36, 'por'],
    [1.36, 1.36, 0.25, 'ros'], [-1.36, 1.36, 0.25, 'gia'], [1.36, -1.36, 0.25, 'gia'], [-1.36, -1.36, 0.25, 'verde'],
  ]
  for (const [u, v, r, m] of c) round1(u, v, r, m)
  // The great disc has cracked across, and mortar has been worked into the gap.
  const D = 0.0085, r = g.rand
  g.use(M.limestone, 0x5b5349, 0.8)
  strip(g, F, jag([-1.2, -0.55], [1.16, 0.72], 13, 0.05, r), 0.006, 0.003, D)
  strip(g, F, jag([0.1, 0.12], [0.62, -1.2], 8, 0.04, r), 0.004, 0.002, D)
  g.use(M.plaster, 0xb9ab92, 0.7)
  strip(g, F, jag([-2.6, 1.5], [-0.9, 1.9], 8, 0.04, r), 0.009, 0.005, D)
}
/** Outline of the floor, inside the outer walls. */
const half = [[34.6, 48.2], [34.6, -37.8], [8.7, -37.8], [4.6, -44.8]]
const PLAN = [[31.2, 55.6], ...half, ...half.map(([x, z]) => [-x, z]).reverse(), [-31.2, 55.6]].flatMap((p, i) => (i === 0 ? [p, [31.2, 48.2]] : i === 9 ? [[-31.2, 48.2], p] : [p]))
/** One of the four bands of green marble: long pieces of unequal length, cracked and hollowed like the floor beside them. */
function river(g, z, w, X) {
  const F = ground(), r = g.rand
  F.flat = true
  let a = -X
  for (let k = 0; a < X - 0.01; k++) {
    let b = a + 2.1 + r() * 1.1
    if (b > X - 1.2) b = X
    const col = take(g, 'verde', r, 0.18), o = [r() * 30, r() * 30], lift = 0.004 + (r() - 0.5) * 0.004, deep = (u, v) => lift - tread(u, -v, WAYS) * 0.006
    leaf(g, F, a, -z - w / 2, b, -z + w / 2, { nu: 2, deep, tone: (u, v) => { const t = 0.86 + 0.14 * tread(u, -v, WAYS); return [t, t, t] }, uv: (u, v) => [u + o[0], v + o[1]], color: col, edge: 0.008, joint: 0.0015 + r() * 0.003, back: 0.012, dark: [0.5, 0.45, 0.4], jolt: 0.008 })
    if (r() < 0.35) { g.use(M.plaster, 0xb9ab92, 0.62); const u = lerp(a + 0.3, b - 0.3, r()); strip(g, F, jag([u, -z - w / 2 + 0.01], [u + (r() - 0.5) * 0.5, -z + w / 2 - 0.01], 5, 0.03, r), 0.009, 0.005, deep(u, -z) + 0.0012) }
    a = b
  }
}
export function pavement(m) {
  // The solid, invisible-from-above base also closes the floor for the light bake.
  m.part('f-base', { solid: true, interior: true, far: 400 }, (g) => {
    g.use(M.limestone, 0x4a443c).prism(PLAN, -0.1, -BED)
  })
  m.collide((g) => g.prism(PLAN, -0.1, 0))
  const X = D.AX + 0.6, om = [OMPH.x - OMPH.s, OMPH.x + OMPH.s, OMPH.z - OMPH.s, OMPH.z + OMPH.s]
  const cuts = [36.7, ...RIVERS.flatMap(([z, w]) => [z + w / 2, z - w / 2]), -31.6]
  for (let i = 0; i < cuts.length; i += 2)
    m.part('f-nave-' + i / 2, { interior: true, shadow: false }, (g) => {
      flags(g, -X, X, cuts[i + 1], cuts[i], { holes: [om], L: 3.7, W: 1.5 })
      if (i / 2 === 3) omphalion(g)
      if (i < 8) river(g, ...RIVERS[i / 2], X)
    })
  for (const s of [-1, 1])
    m.part('f-aisle-' + (s < 0 ? 'n' : 's'), { interior: true, shadow: false }, (g) => {
      const a = s < 0 ? -34.2 : X, b = s < 0 ? -X : 34.2
      flags(g, a, b, -36.75, 36.7, { along: 'z', L: 3.0, W: 1.28, field: 1.6 })
      // Behind the eastern exedrae, beside the raised floor of the sanctuary.
      flags(g, s < 0 ? -X : 7.4, s < 0 ? -7.4 : X, -36.75, -31.6, { L: 3.0, W: 1.28 })
    })
  m.part('f-west', { interior: true, shadow: false }, (g) => {
    flags(g, -30.45, 30.45, 38.2, 46.4, { along: 'x', L: 3.4, W: 1.37 })
    flags(g, -30.45, 30.45, 48.3, 53.6, { along: 'x', L: 2.6, W: 1.06 })
  })
  // Thresholds. Beside the middle door the marble is also hollowed where, for centuries, somebody stood on guard.
  m.part('f-sills', { interior: true, shadow: false }, (g) => {
    for (const d of DOORS.church) threshold(g, d.x, 36.66, 38.24, d.w - 0.01, d.x ? { name: Math.abs(d.x) < 8 ? 'grey' : 'pro' } : { h: 0.055, worn: 1.5, more: [[-1.3, 38.0, 0.016, 0.24], [1.3, 38.0, 0.018, 0.24]] })
    for (const d of DOORS.inner) threshold(g, d.x, 46.36, 48.34, d.w - 0.01, { worn: d.x ? 1 : 1.4 })
    for (const d of DOORS.front) threshold(g, d.x, 53.56, 55.62, d.w - 0.01, { worn: d.x ? 1 : 1.4 })
  })
}
