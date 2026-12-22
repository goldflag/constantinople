// Pavement of the church: sawn Proconnesian slabs laid like water, four green "rivers" across the nave, the Omphalion.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, ceil, cos, floor, hypot, lerp, max, min, round, sin } from './math.js'
import { D } from './dims.js'
import { annulus, decal, disc, slab, stone } from './lib.js'

/** Floor surface at height y: u = x, v = −z, so that slabs can use the wall tools. */
export const ground = (y = 0) => (u, v, d = 0) => [u, y + d, -v]
/** Rows of long slabs over a rectangle [x0,x1]×[z0,z1]. along: 'x' or 'z' = direction of the rows. */
export function slabs(g, x0, x1, z0, z1, { y = 0, along = 'x', L = 3.4, W = 1.35, holes = [], mat = 'pro', wear = 0.006 } = {}) {
  const r = g.rand, F = ground(y), H = holes.map((h) => ({ x: (h[0] + h[1]) / 2, y: -h[3], w: h[1] - h[0], h: h[3] - h[2] }))
  const A = along === 'x' ? [x0, x1] : [-z1, -z0], B = along === 'x' ? [-z1, -z0] : [x0, x1]
  const rows = max(1, round((B[1] - B[0]) / W))
  for (let j = 0; j < rows; j++) {
    const b0 = lerp(B[0], B[1], j / rows) + 0.005, b1 = lerp(B[0], B[1], (j + 1) / rows) - 0.005
    let a = A[0] - r() * L * 0.7, k = floor(r() * 4), o = [r() * 40, r() * 40]
    while (a < A[1]) {
      let e = a + L * lerp(0.72, 1.2, r())
      // No slivers at either end of a row.
      if (e < A[0] + 0.7) e = A[0] + 0.7 + r() * L * 0.5
      if (e > A[1] - 0.7) e = A[1] + 0.1
      const p0 = max(a, A[0]) + 0.005, p1 = min(e, A[1]) - 0.005
      if (k++ % 2 === 0) o = [r() * 40, r() * 40]
      const lift = (r() - 0.5) * wear, tone = 0.82 + r() * 0.2
      if (mat === 'pro' && r() < 0.05) g.use(M.marble, 0xe9e2d5, tone)
      else stone(g, mat, tone)
      if (p1 - p0 > 0.05) {
        const q = along === 'x' ? [p0, b0, p1, b1] : [b0, p0, b1, p1]
        slab(g, F, q[0], q[1], q[2], q[3], o, k % 2 === 1, H, 0.004 + lift, (along === 'z') === (r() < 0.93))
      }
      a = e
    }
  }
}
/** Bed under the slabs, seen in the joints. */
const bed = (g, x0, x1, z0, z1, y = 0) => g.use(M.limestone, 0x4a443c).quad([x0, y - 0.004, z1], [x1, y - 0.004, z1], [x1, y - 0.004, z0], [x0, y - 0.004, z0])

export const RIVERS = [[17.3, 0.62], [6.1, 0.62], [-5.4, 0.62], [-17.2, 0.62]]
export const OMPH = { x: 9.35, z: -10.2, s: 2.83 }
function omphalion(g) {
  const { x, z, s } = OMPH, F = (u, v, d = 0) => [x + u, 0.004 + d, z - v]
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
}
/** Outline of the floor, inside the outer walls. */
const half = [[34.6, 48.2], [34.6, -37.8], [8.7, -37.8], [4.6, -44.8]]
const PLAN = [[31.2, 55.9], ...half, ...half.map(([x, z]) => [-x, z]).reverse(), [-31.2, 55.9]].flatMap((p, i) => (i === 0 ? [p, [31.2, 48.2]] : i === 9 ? [[-31.2, 48.2], p] : [p]))
export function pavement(m) {
  // The solid, invisible-from-above base also closes the floor for the light bake.
  m.part('f-base', { solid: true, interior: true, far: 400 }, (g) => {
    g.use(M.limestone, 0x4a443c).prism(PLAN, -0.1, -0.004)
  })
  m.collide((g) => g.prism(PLAN, -0.1, 0))
  const X = D.AX + 0.6, om = [OMPH.x - OMPH.s, OMPH.x + OMPH.s, OMPH.z - OMPH.s, OMPH.z + OMPH.s]
  const cuts = [36.7, ...RIVERS.flatMap(([z, w]) => [z + w / 2, z - w / 2]), -31.6]
  for (let i = 0; i < cuts.length; i += 2)
    m.part('f-nave-' + i / 2, { interior: true, shadow: false }, (g) => {
      slabs(g, -X, X, cuts[i + 1], cuts[i], { holes: [om], L: 3.7, W: 1.5 })
      if (i / 2 === 3) omphalion(g)
      if (i < 8) {
        const [z, w] = RIVERS[i / 2], F = ground(), n = 13
        for (let k = 0; k < n; k++) {
          stone(g, 'verde', 0.9 + g.rand() * 0.2)
          slab(g, F, lerp(-X, X, k / n) + 0.003, -z - w / 2 + 0.003, lerp(-X, X, (k + 1) / n) - 0.003, -z + w / 2 - 0.003, [g.rand() * 30, g.rand() * 30], k % 2 === 1, [], 0.005)
        }
      }
    })
  for (const s of [-1, 1])
    m.part('f-aisle-' + (s < 0 ? 'n' : 's'), { interior: true, shadow: false }, (g) => {
      const a = s < 0 ? -34.2 : X, b = s < 0 ? -X : 34.2
      slabs(g, a, b, -36.75, 36.7, { along: 'z', L: 3.0, W: 1.28 })
      // Behind the eastern exedrae, beside the raised floor of the sanctuary.
      slabs(g, s < 0 ? -X : 7.4, s < 0 ? -7.4 : X, -36.75, -31.6, { L: 3.0, W: 1.28 })
    })
  m.part('f-west', { interior: true, shadow: false }, (g) => {
    slabs(g, -30.45, 30.45, 38.2, 46.4, { along: 'x', L: 3.4, W: 1.37 })
    slabs(g, -30.45, 30.45, 48.3, 53.6, { along: 'x', L: 2.6, W: 1.06 })
    // Thresholds between the rooms.
    for (const [z0, z1] of [[36.7, 38.2], [46.4, 48.2], [53.6, 55.6]]) slabs(g, z0 > 48 ? -31 : -34.2, z0 > 48 ? 31 : 34.2, z0, z1, { L: 3.6, W: 0.8, mat: 'verde', wear: 0.002 })
  })
}
