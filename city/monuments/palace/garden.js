// Courts and gardens: fountains, pools, clipped hedges, beds, paths, benches, vine frames, covered passages.
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, hypot, max, min, round, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { archBands, band, rect, roof, sawtooth, shade, walls } from './lib.js'

export const WATER = [M.blackmarble, 0x4a6a66]
/** Floor of a basin, seen through the water: marble gone green. Dark enough to pass for water where the surface is no longer drawn. */
const BED = [M.marble, 0x7d9c90]
const found = []
/** Remembers a basin of the current frame of g; pools() turns them into water surfaces. */
export function basin(g, poly, y) { const q = poly.map(([x, z]) => g.world([x, y, z])); found.push({ poly: q.map(([x, , z]) => [round(x * 1000) / 1000, round(z * 1000) / 1000]), y: round(q[0][1] * 1000) / 1000 }) }
/** The surface of a fountain() with these options standing at x, y, z of a Local frame (for fountains drawn as instances). */
export function fountainWater(L, x, y, z, { r = 1.9, h = 0.85 } = {}) { const [a, b] = L.p(x, z); found.push({ poly: ring(r - 0.17).map(([u, v]) => [round((a + u) * 1000) / 1000, round((b + v) * 1000) / 1000]), y: round((L.y + y + 0.29 + h * 0.78) * 1000) / 1000 }) }
const ring = (r, n = 28) => Array.from({ length: n }, (_, i) => [r * sin((i * TAU) / n), r * cos((i * TAU) / n)])
/** Call last in a model: real water for every basin so far, and plain sheets that world.js removes when it draws it. */
export function pools(m) {
  const list = found.splice(0)
  if (!list.length) return
  m.extra('water', list.map((w) => ({ ...w, sky: true, tint: 0xa6c4b6, ripple: 0.3, far: 120 })))
  m.part('water', { shadow: false, far: 120 }, (g) => { for (const { poly, y } of list) { const p = poly.map(([x, z]) => [x, y - 0.02, z]); g.use(...WATER).poly(g.newell(p)[1] > 0 ? p : p.reverse()) } })
}
/** Pine cone of marble or bronze, the usual spout of a Byzantine fountain. */
export function pinecone(g, h, mat = M.bronze, tint = 0xd9b27a) {
  const r = h * 0.3
  g.use(mat, tint).lathe([[r * 0.35, 0], [r * 0.5, h * 0.06], [r * 0.95, h * 0.2], [r, h * 0.36], [r * 0.8, h * 0.6], [r * 0.45, h * 0.84], [0, h]], { seg: 16 })
  for (let i = 0; i < 90; i++) {
    const t = (i + 0.5) / 90, y = h * (0.08 + 0.86 * t), a = i * 2.39996, q = r * (t < 0.3 ? 0.55 + 1.5 * t : 1.02 - 0.92 * Math.pow((t - 0.3) / 0.7, 1.7))
    g.at(q * sin(a), y, q * cos(a), a, () => g.poly([[-h * 0.045, 0, 0], [0, -h * 0.03, h * 0.028], [h * 0.045, 0, 0], [0, h * 0.045, h * 0.03]]))
  }
}
/** Round fountain: steps, basin with moulded rim, pedestal bowl and pine cone. */
export function fountain(g, { r = 1.9, mat = M.porphyry, tint = 0xffffff, bowl = true, h = 0.85, water = true } = {}) {
  g.collidable(() => g.use(M.marble, 0xe9e2d4).lathe([[r + 0.75, 0], [r + 0.75, 0.14], [r + 0.4, 0.15], [r + 0.4, 0.29], [0, 0.3]], { seg: 32, crease: 0.3 }))
  g.use(mat, tint).lathe([[r + 0.12, 0], [r + 0.12, 0.08], [r - 0.02, 0.14], [r - 0.02, h * 0.72], [r + 0.1, h * 0.86], [r + 0.12, h], [r - 0.14, h], [r - 0.18, h * 0.7], [r - 0.18, 0.1]], { y: 0.29, seg: 48, crease: 0.4 })
  g.use(...BED).lathe([[r - 0.17, 0.11], [0, 0.11]], { y: 0.29, seg: 32 })
  g.collider(() => g.cyl(0, 0.29, 0, r + 0.12, h, { seg: 14 }))
  if (water) basin(g, ring(r - 0.17), 0.29 + h * 0.78)
  if (bowl) {
    g.use(mat, tint).lathe([[0.36, 0.1], [0.36, 0.3], [0.2, 0.42], [0.17, 0.9], [0.22, 1.02], [0.5, 1.12], [0.86, 1.3], [0.92, 1.4], [0.84, 1.4], [0.6, 1.26], [0, 1.2]], { y: 0.29, seg: 32, crease: 0.5 })
    g.use(...WATER).lathe([[0.78, 0], [0, 0]], { y: 0.29 + 1.35, seg: 20 })
    g.at(0, 1.6, 0, () => pinecone(g, 0.85))
  } else g.at(0, 0.4, 0, () => pinecone(g, 1.8))
}
/** Long marble pool let into the ground, with a raised rim and a carved spout. */
export function pool(g, w, d, { h = 0.45, mat = M.marble, tint = 0xece5d6 } = {}) {
  const o = rect(-w / 2, -d / 2, w / 2, d / 2)
  g.collidable(() => g.use(mat, tint).prism(o, -0.6, h, { holes: [rect(-w / 2 + 0.4, -d / 2 + 0.4, w / 2 - 0.4, d / 2 - 0.4)] }))
  g.use(mat, shade(tint, 1.03)).sweep(P.prof('coping', 0.12, 0.1), o, { y: h - 0.1, closed: true })
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const i = rect(-w / 2 + 0.4, -d / 2 + 0.4, w / 2 - 0.4, d / 2 - 0.4), p = i[a], q = i[b]; g.quad([q[0], -0.1, q[1]], [p[0], -0.1, p[1]], [p[0], h, p[1]], [q[0], h, q[1]]) }
  const a = w / 2 - 0.4, b = d / 2 - 0.4
  g.use(...BED).quad([-a, 0.03, b], [a, 0.03, b], [a, 0.03, -b], [-a, 0.03, -b])
  g.use(M.verde, 0xa9c0b2).prism(rect(-a + 0.5, -b + 0.5, a - 0.5, b - 0.5), 0, 0.045, { holes: [rect(-a + 0.8, -b + 0.8, a - 0.8, b - 0.8)] })
  basin(g, rect(-a - 0.01, -b - 0.01, a + 0.01, b + 0.01), h - 0.14)
}
/** Low clipped hedge of box or myrtle along a path of points. */
export function hedge(g, pts, { h = 0.5, w = 0.42, closed = true, tint = 0x5f7a42 } = {}) {
  const n = closed ? pts.length : pts.length - 1
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = hypot(b[0] - a[0], b[1] - a[1]), k = max(1, round(L / 0.55))
    g.at(a[0], a[2] ?? 0, a[1], -Math.atan2(b[1] - a[1], b[0] - a[0]), () => {
      const slope = ((b[2] ?? 0) - (a[2] ?? 0)) / L
      // A bumpy loaf: every ring is pushed in and out a little.
      const bump = Array.from({ length: k + 1 }, () => Array.from({ length: 7 }, () => 0.88 + g.rand() * 0.24))
      g.use(M.grass, shade(tint, 0.85 + g.rand() * 0.25)).surf(k, 6, (u, v) => {
        const f = PI * v, m = bump[round(u * k)][round(v * 6)], x = u * L
        return [x, x * slope + h * Math.pow(max(0, sin(f)), 0.55) * m, -cos(f) * (w / 2) * m * (0.75 + 0.25 * sin(f))]
      }, { flip: true })
    })
  }
}
/** Four quarter beds round a middle point: earth, a box border, flowers and herbs. Beds of one size share a prototype. */
export function parterre(L, x0, y0, z0, w, d, { path = 1.6, seed = 0, flowers = [0xb0566a, 0xd8c37a, 0xe9e2d6, 0x7a6aa8] } = {}) {
  const a = (w - path) / 2, b = (d - path) / 2, m = L.m, name = (v) => `bed-${a.toFixed(1)}-${b.toFixed(1)}-${v}`
  const curb = (g) => g.use(M.marble, 0xd9d1c0).prism(rect(-a / 2 - 0.12, -b / 2 - 0.12, a / 2 + 0.12, b / 2 + 0.12), -0.1, 0.1, { holes: [rect(-a / 2, -b / 2, a / 2, b / 2)] })
  const soil = (g) => g.use(M.soil, 0xffffff).poly([[-a / 2, 0.06, b / 2], [a / 2, 0.06, b / 2], [a / 2, 0.06, -b / 2], [-a / 2, 0.06, -b / 2]])
  for (const v of [0, 1]) if (!m.protos.has(name(v))) m.proto(name(v), [
    { far: 26, build: (g) => {
      curb(g)
      soil(g)
      hedge(g, rect(-a / 2 + 0.3, -b / 2 + 0.3, a / 2 - 0.3, b / 2 - 0.3))
      const n = min(420, round(a * b * 5))
      for (let i = 0; i < n; i++) {
        const x = (g.rand() - 0.5) * (a - 1.3), z = (g.rand() - 0.5) * (b - 1.3), h = 0.07 + g.rand() * 0.16, c = flowers[(round(x * 0.45 + 9) + v * 2 + seed) % flowers.length]
        g.at(x, 0.06, z, g.rand() * TAU, () => {
          g.use(M.grass, shade(0xc9dc9a, 0.75 + g.rand() * 0.5))
          for (let k = 0; k < 3; k++) g.at(0, 0, 0, (k * TAU) / 3, () => { const p = [[-0.05, 0, 0.0], [0.05, 0, 0.0], [0, h, 0.12]]; g.poly(p).poly([...p].reverse()) })
          if (i % 3 === 0) g.use(M.cloth, shade(c, 1.15)).at(0.03, h + 0.02, 0, 0, () => g.poly(Array.from({ length: 5 }, (_, k) => [0.042 * sin((k * TAU) / 5), 0, 0.042 * cos((k * TAU) / 5)])), { pitch: 0.3 })
        })
      }
    } },
    { far: 160, build: (g) => { soil(g); g.use(M.grass, 0x5f7a42); const o = rect(-a / 2 + 0.1, -b / 2 + 0.1, a / 2 - 0.1, b / 2 - 0.1), q = rect(-a / 2 + 0.5, -b / 2 + 0.5, a / 2 - 0.5, b / 2 - 0.5); g.prism(o, 0, 0.5, { holes: [q] }); g.use(M.grass, 0xa9b87a).poly([[-a / 2 + 0.5, 0.14, b / 2 - 0.5], [a / 2 - 0.5, 0.14, b / 2 - 0.5], [a / 2 - 0.5, 0.14, -b / 2 + 0.5], [-a / 2 + 0.5, 0.14, -b / 2 + 0.5]]) } },
    { build: (g) => g.use(M.grass, 0x7f9560).box(0, 0, 0, a, 0.4, b, { skip: 'bottom' }) },
  ], { shadow: 1, solid: 'box' })
  let k = 0
  for (const s of [-1, 1]) for (const t of [-1, 1]) L.instance(name(k++ % 2 ^ (t > 0)), x0 + (s * (path + a)) / 2, y0, z0 + (t * (path + b)) / 2)
}
export function bench(g, len = 1.9) {
  g.use(M.marble, 0xe6dfd0).box(0, 0.4, 0, len, 0.1, 0.48, { bevel: 0.02 })
  for (const s of [-1, 1]) g.box(s * (len / 2 - 0.25), 0, 0, 0.16, 0.4, 0.4, { bevel: 0.02 })
  g.collider(() => g.box(0, 0, 0, len, 0.5, 0.48))
}
/** Square corner pavilion with a hipped roof, arches on the chosen sides (0 front, 1 right, 2 back, 3 left). */
export function pavilion(L, name, x, z, w, d, h, { open = [], skin = [M.brick, 0xf0d3bc], arch = 2.6, spring = h * 0.55, foot = 0.6, t = 0.62, rise = w * 0.24, far = 420 } = {}) {
  const ring = rect(-w / 2, -d / 2, w / 2, d / 2), ops = [w, d, w, d].map((len, i) => (open.includes(i) ? [{ x: len / 2, y: -foot, w: min(arch, len - 1.6), h: spring + foot, arch: 1 }] : []))
  const S = L.sub(name, x, 0, z)
  S.part('walls', { far, solid: true }, (g) => {
    g.use(...skin)
    walls(g, ring, -foot, h + foot, t, ops, { mats: { back: [M.plaster, 0xf0e4d0], reveal: [M.brick, 0xf0cdb4] } })
    ring.forEach((a, i) => { const b = ring[(i + 1) % 4]; g.at(a[0], 0, a[1], -Math.atan2(b[1] - a[1], b[0] - a[0]), () => { archBands(g, ops[i], { w: 0.32, sill: false, both: t }); { const len = hypot(b[0] - a[0], b[1] - a[1]), o = ops[i][0]; for (const [p, q] of o ? [[0, o.x - o.w / 2], [o.x + o.w / 2, len]] : [[0, len]]) band(g, [[p, 0], [q, 0]], spring, 0.18, { closed: false }) } }) })
    sawtooth(g, ring, h - 0.32, { near: true })
    g.use(M.planks, 0xa98a6c).quad([-w / 2, h - 0.1, d / 2], [-w / 2, h - 0.1, -d / 2], [w / 2, h - 0.1, -d / 2], [w / 2, h - 0.1, d / 2])
  })
  S.part('roof', { far: 70 }, (g) => roof(g, -w / 2, -d / 2, w / 2, d / 2, h, rise, { kind: 'hip', lod: 2 }))
  S.part('roof-mid', { near: 70, far }, (g) => roof(g, -w / 2, -d / 2, w / 2, d / 2, h, rise, { kind: 'hip', lod: 1 }))
  return S
}
