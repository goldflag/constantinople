// Age of the covered cisterns, drawn as geometry and vertex colours: hydraulic mortar with the lines the water left, mortar fallen off the brick,
// lime crusts on the vaults with the print of the centring boards, shafts stained by the water. Seen in the Basilica cistern, in Binbirdirek and in
// the cistern of Theodosius; where exactly each stain lies is of course made up.
import { M } from '../../kit/materials.js'
import { PI, abs, atan2, clamp, cos, floor, hypot, lerp, max, min, random, sin, smooth, sqrt } from '../../kit/geom.js'
import { noise1, noise2 } from './masonry.js'

/** Noise of two octaves, about 0…1. */
export const cloud = (x, y, s = 0) => noise2(x, y, s) * 0.68 + noise2(x * 2.7 + 5.1, y * 2.7, s + 31) * 0.32
export const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n))

/**
 * Sheet over the grid us × vs: pos(u,v) → point, nor(u,v) → normal, uv(u,v) → metres, tone(u,v) → [r, g, b, ao] as factors of the current colour.
 * field(u,v): only where it is above zero, cut along its outline; rim: thickness of the broken edge there.
 * split: cells that the outline may cross (field below `near`) are cut into pieces of at most this many metres.
 */
export function sheet(g, us, vs, pos, o) {
  const { split = 0, near = 0.12, field } = o, far = (a, b) => max(1, Math.ceil(hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / split - 0.2))
  if (!split || !field) return grid(g, us, vs, pos, o)
  const f = vs.map((v) => us.map((u) => field(u, v))), skip = new Set()
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
    const c = [f[j][i], f[j][i + 1], f[j + 1][i], f[j + 1][i + 1]]
    if (max(...c) < -near * 2) skip.add(j * us.length + i)
    else if (min(...c) < near) { skip.add(j * us.length + i); const p = pos(us[i], vs[j]); grid(g, span(us[i], us[i + 1], far(p, pos(us[i + 1], vs[j]))), span(vs[j], vs[j + 1], far(p, pos(us[i], vs[j + 1]))), pos, o) }
  }
  return grid(g, us, vs, pos, { ...o, field: null, skip })
}
function grid(g, us, vs, pos, { nor, uv, tone, field = null, rim = 0, skip = null }) {
  const base = g.rgb, wear = g.wear, w = us.length, known = new Map(), F = field && vs.map((v) => us.map((u) => field(u, v)))
  const put = (u, v, sink = 0, dark = 1) => {
    const t = tone(u, v), n = nor(u, v), p = pos(u, v)
    g.rgb = base.map((c, i) => clamp(floor(c * t[i] * dark), 0, 255))
    g.wear = clamp(floor(wear * (t[3] ?? 1) * dark), 0, 255)
    return g.vertex(sink ? p.map((c, i) => c - n[i] * sink) : p, n, ...uv(u, v))
  }
  const once = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key) }
  const at = ([i, j]) => once(j * w + i, () => put(us[i], vs[j]))
  const cut = (a, b) => { // point on the edge a–b where the field is zero
    const [p, q] = a[1] * w + a[0] < b[1] * w + b[0] ? [a, b] : [b, a], fp = F[p[1]][p[0]], t = fp / (fp - F[q[1]][q[0]])
    return [`${p}/${q}`, lerp(us[p[0]], us[q[0]], t), lerp(vs[p[1]], vs[q[1]], t)]
  }
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < w; i++) {
    if (skip?.has(j * w + i)) continue
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
    for (const t of (i + j) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
      const k = t.map((q) => c[q])
      if (!F) { g.face(...k.map(at)); continue }
      const p = [], open = []
      for (let e = 0; e < 3; e++) {
        const a = k[e], b = k[(e + 1) % 3], fa = F[a[1]][a[0]] > 0, fb = F[b[1]][b[0]] > 0
        if (fa) p.push(at(a))
        if (fa !== fb) { const x = cut(a, b); p.push(once(x[0], () => put(x[1], x[2], 0, 0.8))); open[fa ? 0 : 1] = x }
      }
      for (let e = 1; e + 1 < p.length; e++) g.face(p[0], p[e], p[e + 1])
      if (rim && open.length === 2) {
        const [[, a, b], [, d, e]] = open, l = put(a, b, rim, 0.5), r = put(d, e, rim, 0.5)
        g.face(l, r, put(d, e, 0, 0.62)), g.face(l, put(d, e, 0, 0.62), put(a, b, 0, 0.62))
      }
    }
  }
  g.rgb = base
  g.wear = wear
  return g
}

/** Colours the vertices made since `from` again: tone(x, y, z, nx, ny, nz) → factors [r, g, b, ao], in the frame of the model. */
export function repaint(g, from, tone) {
  const { pos, nor, col } = g.b
  for (let i = from; i < pos.length / 3; i++) {
    const t = tone(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2])
    for (let c = 0; c < 4; c++) col[i * 4 + c] = clamp(floor(col[i * 4 + c] * (t[c] ?? 1)), 0, 255)
  }
}

/** Heights above the floor where the water stood for a while, with the strength of the line. */
export const TIDES = [[0.86, 1], [1.62, 0.8], [2.9, 0.6], [4.7, 0.9], [6.6, 0.7], [8.6, 0.8], [10.4, 0.6]]
/** Rows of a mesh that shows those lines, from 0 to `top`: a pair of rows for every line. */
export const tideRows = (top, water, fine = true) => [...new Set([0, water * 0.6, water, water + 0.12, water + 0.26, ...(fine ? TIDES : TIDES.slice(0, 3)).flatMap(([h]) => (fine ? [h - 0.55, h - 0.16, h - 0.02, h + 0.05] : [h])), top].map((h) => +h.toFixed(3)))].filter((h) => h >= 0 && h <= top).sort((a, b) => a - b)
/**
 * What the water left at height h above the floor, along x (metres; on a shaft the way round it): green-black where it stands now, a crust of lime at its edge,
 * paler and paler lines above up to `full`, the level of a full cistern.
 */
export function stain(h, x, { water = 0.68, full = 5.6, seed = 0, crust = 1, moss = 1 } = {}) {
  const damp = moss * (1 - smooth(water + 0.05, water + 0.55 + 0.5 * noise1(x * 0.7, seed + 3), h)), under = 1 - smooth(water - 0.12, water + 0.06, h)
  const slow = cloud(x * 0.33, h * 0.42, seed), run = smooth(0.58, 0.86, noise1(x * 2.1, seed + 11)) * smooth(0.3, 0.75, noise2(x * 0.8, h * 0.24, seed + 17))
  let k = 0.72 + 0.42 * (slow - 0.5), white = 0
  for (const [y, s] of TIDES) {
    if (y > full + 0.1) break
    const d = h - y, here = s * smooth(0.25, 0.75, cloud(x * 0.36, y * 3.3, seed + 5))
    // each lower stand of the water left a film that ends in a line; here and there a thread of lime sits on it
    k -= 0.21 * here * smooth(-0.6, -0.05, d) * (1 - smooth(-0.02, 0.05, d))
    white = max(white, smooth(0.55, 0.85, noise1(x * 0.9, seed + y)) * s * (1 - smooth(0, 0.07, abs(d + 0.01))))
  }
  if (h > full) k += 0.05
  k = lerp(k, 0.34, damp * 0.8) * (1 - 0.16 * run)
  k = lerp(k, 0.95, crust * clamp(white * 0.45 + 0.3 * run * smooth(water + 0.3, water + 1.2, h), 0, 1))
  // algae: green goes last
  const g = damp * 0.75 + under * 0.25
  return [k * (1 - 0.2 * g), k * (1 - 0.02 * g), k * (1 - 0.36 * g), 1 - 0.25 * under]
}

/** Paint for A.column: stains round a shaft whose foot stands on the floor, runs of lime from the vault. seed chooses another column. */
export const wetColumn = ({ water = 0.68, full = 5.6, seed = 0, moss = 1, h: H }) => (g, from, level) => repaint(g, from, (x, y, z) => {
  const a = atan2(x, z)
  const loop = abs(a) * 1.7 + seed * 3.7 // runs down the shaft, mirrored at the back so that they do meet
  const t = stain(y, loop, { water, full, seed, moss })
  if (level > 1) return t
  const drip = smooth(0.6, 0.85, noise1(loop * 2.3, seed + 23)) * smooth(-0.1, 0.5, noise1(loop * 1.1, seed + 29) - (H - y) / (H * 1.3))
  const chalk = noise1(loop * 1.3, seed + 41) > 0.5, soot = smooth(H * 0.72, H, y) * 0.16
  return t.map((c, i) => (i > 2 ? c : lerp(c * (1 - soot), chalk ? 1.05 : c * 0.6, drip * 0.55)))
})

/**
 * Panel of a basin wall along +X, 0…L, looking towards +Z: brick behind, hydraulic mortar up to `mortar` above the floor with its stains, broken off in places.
 * Both ends are alike in all panels, so that they can stand side by side in any order.
 */
export function mortarWall(g, L, { floor: y0, top, mortar = 5.6, water = 0.68, seed = 0, step = 0.6, grain = 0.17, lost = 0.3, z = 0.04, fine = true }) {
  const m = Math.round(L / step), end = (x) => smooth(1.6, 0, min(x, L - x)), mix = (a, b, t) => a.map((c, i) => lerp(c, b[i], t))
  const dull = (x, y) => { const k = 0.8 + 0.3 * lerp(cloud(x * 0.23, y * 0.35, seed + 2) - 0.5, 0, end(x)); return [k, k * 0.98, k * 0.95, 0.85] }
  g.use(M.brick, 0xdccfc2, 1, 0.9)
  sheet(g, span(0, L, Math.round(L / 2.5)), [y0, y0 + mortar * 0.5, y0 + mortar, lerp(y0 + mortar, top, 0.5), top], (x, y) => [x, y, 0], { nor: () => [0, 0, 1], uv: (x, y) => [x, y], tone: dull })
  // edge of the plaster above, holes where it came away: mostly high up, where it dried out every summer
  const field = (x, y) => {
    const h = y - y0, e = end(x), fray = 0.1 * (noise2(x * 2.3, h * 2.3, seed + 19) - 0.5) + 0.06 * (noise2(x * 7.1, h * 6.3, seed + 23) - 0.5), edge = (mortar - 0.1 - h) * 0.5 - 0.42 * lerp(cloud(x * 0.42, 3.3, seed + 7), 0.4, e)
    return min(edge, 0.82 - lost * smooth(1.2, mortar, h) - lerp(cloud(x * 0.42, h * 0.62, seed + 13), 0.2, e)) + fray * (1 - e)
  }
  g.use(M.plaster, 0xd6c4b8, 1, 0.95)
  sheet(g, span(0, L, m), tideRows(mortar, water, fine).map((h) => y0 + h), (x, y) => [x, y, z], {
    nor: () => [0, 0, 1], uv: (x, y) => [x, y], field, rim: fine ? z : 0, split: fine ? grain : 0, near: 0.07,
    tone: (x, y) => mix(stain(y - y0, x, { water, full: mortar, seed }), stain(y - y0, 0, { water, full: mortar, seed: 1 }), end(x)),
  })
}

/**
 * Lime and mortar left on the underside of a groin vault bay w × d (springing at y = 0, as A.vault): a thin skin with the print of the boards of the centring,
 * thicker along the groins and round the drips. share: how much of the vault it covers.
 */
export function vaultSkin(g, w, d, rise, { seed = 0, well = 0, share = 0.4, depth = 0.014, grain = 0.13, tint = 0xbdb4a6 } = {}) {
  const H = (t) => rise * sqrt(max(0, 1 - t * t)), r = random(seed + 5)
  g.use(M.plaster, tint, 1, 0.8)
  for (const along of [true, false]) for (const s of [-1, 1]) {
    // plan of a web: a across the barrel, q from the crown to the wall side; |a| ≤ q. Boards run along the barrel.
    const X = along ? w / 2 : d / 2, Z = along ? d / 2 : w / 2, n = Math.round((X * PI) / 0.24), lines = [], lift = [], shade = []
    for (let i = 0; i < n; i++) { const p = -cos((PI * i) / n), q = -cos((PI * (i + 1)) / n); lines.push(p, lerp(p, q, 0.94)); lift.push(r.range(0, 0.012)); shade.push(r.range(0.84, 1.03)) }
    const board = (a) => { let i = 0; while (i + 1 < n && lines[i * 2 + 2] <= a + 1e-9) i++; return [i, clamp((a - lines[i * 2]) / (lines[i * 2 + 1] - lines[i * 2]), 0, 1)] }
    const place = (a, q, down) => (along ? [a * X, H(a) - down, s * q * Z] : [s * q * Z, H(a) - down, a * X])
    sheet(g, lines, span(well, 1, 9), (a, q) => place(a, q, depth + lift[board(a)[0]]), {
      split: grain, near: 0.05,
      nor: (a) => { const [, f] = board(a), t = Math.asin(clamp(a, -0.999, 0.999)) + (f - 0.5) * -0.32; const v = [-sin(t), -cos(t)]; return along ? [v[0], v[1], 0] : [0, v[1], v[0]] },
      uv: (a, q) => [s * q * Z + seed, Math.asin(clamp(a, -1, 1)) * X],
      field: (a, q) => { const [x, , z] = place(a, q, 0), n2 = cloud(x * 0.55 + seed * 9.1, z * 0.55, seed) * 0.8 + 0.13 * noise2(x * 3.1, z * 3.1, seed + 51) + 0.07 * noise2(x * 8.3, z * 8.3, seed + 53), groin = smooth(0.3, 0, q - abs(a)); return min((q - abs(a)) * 4 + 0.02, n2 + groin * 0.16 - (1 - share) + 0.12) },
      tone: (a, q) => { const [x, , z] = place(a, q, 0), [i, f] = board(a), k = (0.74 + 0.4 * cloud(x * 1.3, z * 1.3, seed + 3)) * shade[i] * (f < 0.001 || f > 0.999 ? 0.82 : 1), wet = smooth(0.62, 0.8, noise2(x * 0.7, z * 0.7, seed + 9)); return [k * (1 - 0.3 * wet), k * (1 - 0.32 * wet), k * (1 - 0.36 * wet), 1] },
    })
  }
}
/** Tone for the bricks of a vault bay: damp along the groins, soot, pale lime where water comes through. */
export const vaultTone = (w, d, seed) => (x, y, z) => {
  const c = cloud(x * 0.6 + seed * 9.1, z * 0.6, seed), k = 0.66 + 0.5 * c, g = smooth(0.22, 0.02, abs(abs(x / w) - abs(z / d)) * 2)
  return [k * (1 - 0.16 * g), k * (1 - 0.13 * g), k * (1 - 0.1 * g), 1]
}
/** Drops of lime hanging from a vault: a few cones at y = 0 pointing down. */
export function limeDrops(g, seed) {
  const r = random(seed + 77)
  g.use(M.plaster, 0xe2dacb, 0.9, 0.9)
  for (let i = 0; i < 7; i++) {
    const l = r.range(0.05, 0.24) * (i ? 0.7 : 1.3), q = r.range(0.012, 0.026) * (i ? 1 : 1.6)
    g.lathe([[0.002, -l], [q * 0.35, -l * 0.7], [q * 0.6, -l * 0.3], [q * 1.5, 0], [q * 2.6, 0.03]], { x: r.range(-0.22, 0.22), z: r.range(-0.22, 0.22), seg: 6, crease: 2 })
  }
}
