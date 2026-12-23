// Courts and gardens: fountains, pools, clipped hedges, beds, paths, benches, vine frames, covered passages.
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, hypot, lerp, max, min, round, sin } from '../../kit/geom.js'
import { noise2 } from '../forums/masonry.js'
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
  // Body, and on it rows of scales in a spiral: each a low pyramid whose edges are sunk into the body and whose tip points up and outwards.
  const r = h * 0.3, prof = [[r * 0.35, 0], [r * 0.6, h * 0.06], [r * 0.93, h * 0.2], [r, h * 0.36], [r * 0.86, h * 0.6], [r * 0.5, h * 0.84], [r * 0.2, h * 0.95], [0, h]]
  const at = (y) => { let i = 1; while (i < prof.length - 1 && prof[i][1] < y) i++; const [p, q] = [prof[i - 1], prof[i]], k = Math.max(0, Math.min(1, (y - p[1]) / (q[1] - p[1]))); return p[0] + (q[0] - p[0]) * k }
  g.use(mat, shade(tint, 0.72)).lathe(prof, { seg: 16 })
  g.use(mat, tint)
  const n = 96
  for (let i = 0; i < n; i++) {
    const y = h * (0.04 + 0.91 * ((i + 0.5) / n)), a = i * 2.39996, k = h * (0.03 + 0.058 * Math.sqrt(at(y) / r))
    const on = (u, v, l) => { const yy = Math.min(h * 0.985, Math.max(0, y + v)), q = at(yy) + l, f = a + u / Math.max(at(yy), r * 0.22); return [q * sin(f), yy + l * 0.35, q * cos(f)] }
    const ring = [on(-k, 0, -0.004), on(0, -k * 1.05, -0.004), on(k, 0, -0.004), on(0, k * 1.05, -0.004)], tip = on(0, k * 0.42, k * 0.42)
    for (let j = 0; j < 4; j++) g.poly([ring[j], ring[(j + 1) % 4], tip])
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
/** Tint of M.grass for clipped box: the scan is dark already. */
export const BOX = 0xa3b574
// Section of a clipped hedge: a little wider at the foot, so that light reaches the lower leaves, with worn shoulders. [across, up] as parts of w/2 and h.
const CUT = [[-0.98, 0], [-1.02, 0.3], [-0.97, 0.66], [-0.86, 0.9], [-0.5, 1], [0, 1.02], [0.5, 1], [0.86, 0.9], [0.97, 0.66], [1.02, 0.3], [0.98, 0]]
/** Low clipped hedge of box or myrtle along a path of points [x, z, y]. One skin runs round all corners; leaves: single leaves that break the outline, per metre. */
export function hedge(g, pts, { h = 0.5, w = 0.42, closed = true, tint = BOX, leaves = 34 } = {}) {
  const n = pts.length, dir = (i) => { const a = pts[(i + n) % n], b = pts[(i + 1 + n) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l] }
  const st = [] // stations: point, direction across, distance along the path
  let way = 0
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n], d = dir(i), p = closed || i ? dir(i - 1) : d, k = max(2, round(d[2] / 0.34)), r = min(0.09, d[2] / 4)
    const mx = -d[1] - p[1], mz = d[0] + p[0], c = 2 / (mx * mx + mz * mz) // mitre between the two sides
    st.push([a[0], a[1], a[2] ?? 0, mx * c * (d === p ? 1 : 0.93), mz * c * (d === p ? 1 : 0.93), way])
    for (let q = 0; q <= k; q++) { const t = lerp(r, d[2] - r, q / k), u = t / d[2]; st.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2] ?? 0, b[2] ?? 0, u), -d[1], d[0], way + t]) }
    way += d[2]
  }
  if (closed) st.push([...st[0].slice(0, 5), way])
  else { const e = pts.at(-1), d = dir(n - 2); st.push([e[0], e[1], e[2] ?? 0, -d[1], d[0], way]) }
  const m = CUT.length, P = st.map(([x, z, y, ax, az]) => CUT.map(([a, b]) => {
    const px = x + ax * a * w * 0.5, pz = z + az * a * w * 0.5, big = noise2(px * 1.3 + 40, pz * 1.3 + b, 5) - 0.5, small = noise2(px * 5.3 + 90, pz * 5.3 + b * 4, 6) - 0.5, k = 1 + 0.16 * big + 0.13 * small
    return [x + ax * a * w * 0.5 * k, y + b * h * (1 + 0.14 * big + 0.1 * small), z + az * a * w * 0.5 * k]
  }))
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], S = st.length - 1
  const nor = (i, j) => {
    const a = i === 0 ? (closed ? S - 1 : 0) : i - 1, b = i === S ? (closed ? 1 : S) : i + 1, u = sub(P[b][j], P[a][j]), v = sub(P[i][min(m - 1, j + 1)], P[i][max(0, j - 1)])
    const c = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]], l = hypot(...c) || 1
    return c.map((q) => q / l)
  }
  g.use(M.grass, tint)
  const rgb = g.rgb, wear = g.wear, id = P.map((row, i) => row.map((p, j) => {
    const k = (0.8 + 0.4 * noise2(p[0] * 2.1 + 7, p[2] * 2.1 + p[1], 9)) * lerp(0.62, 1, Math.sqrt(CUT[j][1]))
    g.rgb = rgb.map((c) => min(255, round(c * k))); g.wear = round(wear * lerp(0.55, 1, CUT[j][1]))
    return g.vertex(p, nor(i, j), st[i][5], j * 0.13)
  }))
  g.rgb = rgb; g.wear = wear
  for (let i = 0; i < S; i++) for (let j = 0; j + 1 < m; j++) { const [a, b, c, d] = [id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]]; g.face(a, c, b), g.face(a, d, c) }
  if (!closed) for (const [row, f] of [[P[0], 0], [P[S], 1]]) g.poly(f ? row : [...row].reverse())
  // sprigs that have grown since the last cut
  for (let q = 0; q < way * leaves; q++) {
    const i = min(S - 1, Math.floor(g.rand() * S)), j = 1 + Math.floor(g.rand() * (m - 3)), u = g.rand(), v = g.rand(), a = P[i], b = P[i + 1], N = nor(i, j), t = g.rand() * TAU, l = 0.018 + 0.03 * g.rand()
    const p = [0, 1, 2].map((c) => lerp(lerp(a[j][c], b[j][c], u), lerp(a[j + 1][c], b[j + 1][c], u), v) - N[c] * 0.004), e = [cos(t), 0.2, sin(t)], tip = [0, 1, 2].map((c) => p[c] + N[c] * l * 0.9 + e[c] * l * 0.7)
    g.use(M.grass, shade(tint, 0.95 + g.rand() * 0.5), 1, 0.95)
    const o = [g.vertex([p[0] - e[2] * l * 0.4, p[1], p[2] + e[0] * l * 0.4], N, u, v), g.vertex([p[0] + e[2] * l * 0.4, p[1], p[2] - e[0] * l * 0.4], N, u + 0.02, v), g.vertex(tip, N, u, v + 0.03)]
    g.face(...o), g.face(o[0], o[2], o[1])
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
      const n = min(420, round(a * b * 6))
      for (let i = 0; i < n; i++) {
        const x = (g.rand() - 0.5) * (a - 1.3), z = (g.rand() - 0.5) * (b - 1.3), h = 0.07 + g.rand() * 0.16, c = flowers[(round(x * 0.45 + 9) + v * 2 + seed) % flowers.length]
        g.at(x, 0.06, z, g.rand() * TAU, () => {
          g.use(M.grass, shade(0xc9dc9a, 0.75 + g.rand() * 0.5))
          for (let k = 0; k < 6; k++) g.at(0, 0, 0, (k * TAU) / 6 + g.rand(), () => { // narrow leaves, lit like the bed they stand in
            const l = h * (0.6 + 0.7 * g.rand()), b = 0.011 + 0.008 * g.rand(), o = [[-b, 0, 0.01], [b, 0, 0.01], [0, l, 0.03 + l * 0.55]].map((p) => g.vertex(p, [0, 0.9, 0.43], p[0], p[1])); g.face(...o), g.face(o[0], o[2], o[1])
          })
          if (i % 3 === 0) g.use(M.cloth, shade(c, 1.15)).at(0.03, h + 0.02, 0, 0, () => g.poly(Array.from({ length: 5 }, (_, k) => [0.026 * sin((k * TAU) / 5), 0, 0.026 * cos((k * TAU) / 5)])), { pitch: 0.3 })
        })
      }
    } },
    { far: 160, build: (g) => { soil(g); g.use(M.grass, shade(BOX, 0.9)); const o = rect(-a / 2 + 0.1, -b / 2 + 0.1, a / 2 - 0.1, b / 2 - 0.1), q = rect(-a / 2 + 0.5, -b / 2 + 0.5, a / 2 - 0.5, b / 2 - 0.5); g.prism(o, 0, 0.5, { holes: [q] }); g.use(M.grass, 0xa9b87a).poly([[-a / 2 + 0.5, 0.14, b / 2 - 0.5], [a / 2 - 0.5, 0.14, b / 2 - 0.5], [a / 2 - 0.5, 0.14, -b / 2 + 0.5], [-a / 2 + 0.5, 0.14, -b / 2 + 0.5]]) } },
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
export function pavilion(L, name, x, z, w, d, h, { open = [], skin = [M.brick, 0xf0d3bc], arch = 2.6, spring = h * 0.55, foot = 0.6, t = 0.62, rise = w * 0.24, far = 420, tiles = 2 } = {}) {
  const ring = rect(-w / 2, -d / 2, w / 2, d / 2), ops = [w, d, w, d].map((len, i) => (open.includes(i) ? [{ x: len / 2, y: -foot, w: min(arch, len - 1.6), h: spring + foot, arch: 1 }] : []))
  const S = L.sub(name, x, 0, z)
  S.part('walls', { far, solid: true }, (g) => {
    g.use(...skin)
    walls(g, ring, -foot, h + foot, t, ops, { mats: { back: [M.plaster, 0xf0e4d0], reveal: [M.brick, 0xf0cdb4] } })
    ring.forEach((a, i) => { const b = ring[(i + 1) % 4]; g.at(a[0], 0, a[1], -Math.atan2(b[1] - a[1], b[0] - a[0]), () => { archBands(g, ops[i], { w: 0.32, sill: false, both: t }); { const len = hypot(b[0] - a[0], b[1] - a[1]), o = ops[i][0]; for (const [p, q] of o ? [[0, o.x - o.w / 2], [o.x + o.w / 2, len]] : [[0, len]]) band(g, [[p, 0], [q, 0]], spring, 0.18, { closed: false }) } }) })
    sawtooth(g, ring, h - 0.32, { near: true })
    g.use(M.planks, 0xa98a6c).quad([-w / 2, h - 0.1, d / 2], [-w / 2, h - 0.1, -d / 2], [w / 2, h - 0.1, -d / 2], [w / 2, h - 0.1, d / 2])
  })
  if (tiles > 1) S.part('roof', { far: 70 }, (g) => roof(g, -w / 2, -d / 2, w / 2, d / 2, h, rise, { kind: 'hip', lod: 2 }))
  S.part('roof-mid', { near: tiles > 1 ? 70 : 0, far }, (g) => roof(g, -w / 2, -d / 2, w / 2, d / 2, h, rise, { kind: 'hip', lod: 1 }))
  return S
}
