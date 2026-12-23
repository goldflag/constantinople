// Building blocks shared by the churches: windows, brick dressing, cornices, domes, apses, roofs, marble walls, furniture.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, ceil, clamp, cos, floor, hypot, lerp, max, min, pow, random, round, sin, smooth, sqrt } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as K from '../../kit/columns.js'
import { Painter } from './paint.js'

// ------------------------------------------------------------------ placing repeated pieces from inside a part

// Builders run at three levels: g.level 0 full detail, 1 plain (true openings, no dressing: also used for shadows and baked light),
// 2 coarse (closed walls with dark windows, for the skyline). Pieces and lamps are only placed at level 0.

/** Instance of a proto in the current frame of g. Inside a piece() it is remembered and repeated with every copy. */
export function put(m, g, name, x = 0, y = 0, z = 0, yaw = 0, { tint = 0xffffff, solid = true, lamps = true, ...o } = {}) {
  const p = m.protos.get(name)
  if (!p) throw new Error('No proto ' + name)
  if (g.level) return
  g.at(x, y, z, yaw, () => {
    if (g.record) g.record.puts.push({ name, m: [...g.t], tint })
    else p.instances.push({ m: [...g.t], tint })
    const r = p.record
    if (!r) return
    for (const q of r.puts) g.frame(q.m, () => (g.record ? g.record.puts : m.protos.get(q.name).instances).push(g.record ? { name: q.name, m: [...g.t], tint: q.tint } : { m: [...g.t], tint: q.tint }))
    if (lamps) for (const [a, b, c, ...l] of r.lamps) lampAt(m, g, a, b, c, ...l)
    if (!solid) return
    const C = g.col, k = C.pos.length / 3
    for (let i = 0; i < r.col.pos.length; i += 3) C.pos.push(...g.world([r.col.pos[i], r.col.pos[i + 1], r.col.pos[i + 2]]))
    for (const i of r.col.idx) C.idx.push(k + i)
  }, o)
  for (const e of p.extra ?? []) g.at(x, y, z, yaw, () => put(m, g, e.name, 0, e.y, 0, 0, { scale: e.scale }), o)
}
/** A repeated chunk of building with everything in it (windows, columns, lamps, colliders). Build once, then put() it. */
export function piece(m, name, { far = 110, plain = 320, end = 1600, interior = false, shadow = 1, solid = shadow !== false, coarse = true, sky = null } = {}, build) {
  if (m.protos.has(name)) return name
  const record = { puts: [], lamps: [], col: { pos: [], idx: [] } }
  const at = (level) => (g) => {
    g.level = level
    if (!level) { g.record = record; g.solid = solid }
    build(g)
    if (!level) record.col = g.col
    if (!g.b.idx.length) g.tri([0, 0, 0], [0.001, 0, 0], [0, 0.001, 0])
  }
  const lods = [{ far: interior ? min(far, 130) : far, build: at(0) }]
  if (plain) lods.push({ far: interior ? 130 : plain, build: at(1) })
  if (!interior && coarse) lods.push({ far: end, build: at(2) })
  if (sky) lods.push({ far: 1e9, build: sky }) // a few boxes for the skyline
  m.proto(name, lods, { shadow: shadow === false ? false : min(shadow, lods.length - 1), interior })
  m.protos.get(name).record = record
  return name
}
/** One-off masonry in two parts from one builder: full detail up to `far`, then the coarse level up to `end`. */
export function shell(m, name, { far = 300, end = 1600, solid = true, shadow = true } = {}, build) {
  m.part(name, { far, solid, shadow }, build)
  m.part(name + '-mid', { near: far, far: end, shadow }, (g) => { g.level = 2; build(g); g.col.idx.length = 0 })
}
export function need(m, name, make) {
  if (!m.protos.has(name)) make(name)
  return name
}
/** Model position of a local point in the current frame of g (for lamps). */
export function lampAt(m, g, x, y, z, power, color) {
  if (g.level) return
  const [a, b, c] = g.world([x, y, z])
  if (g.record) g.record.lamps.push([a, b, c, power, color])
  else m.lamp(a, b, c, power, color)
}

/** Outline helpers. ring() orders a closed plan outline so that sweep() pushes mouldings outwards (or inwards). */
export const area = (r) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
export const ring = (r, inward = false) => (area(r) > 0 !== inward ? [...r].reverse() : r)
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
export const arcPts = (x, z, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [x + r * sin(a), z + r * cos(a)] })
/** Top line of a wall ending in a half round (or gable) between x0 and x1. */
export const roundTop = (len, y, x0, x1, rise, n = 14) => {
  const l = x0 > 0 ? [[0, y]] : [], c = (x0 + x1) / 2, w = (x1 - x0) / 2
  for (let i = 0; i <= n; i++) { const a = PI - (PI * i) / n; l.push([c + w * cos(a), y + rise * sin(a)]) }
  if (x1 < len) l.push([len, y])
  return l
}

const windowShape = (o, n = 6) => { const W = o.w / 2, l = [[o.x - W, o.y], [o.x + W, o.y], [o.x + W, o.y + o.h]]; if (o.arch) for (let i = 1; i < n; i++) l.push([o.x + W * cos((PI * i) / n), o.y + o.h + W * o.arch * sin((PI * i) / n)]); l.push([o.x - W, o.y + o.h]); return l }
export const darkWindows = (g, list, z = 0.02) => { for (const o of list) g.with(M.window, 0x9d978a, () => g.shape(windowShape(o), [], (a, b) => [a, b, z])) }
/** Half ring seen from the front: face, underside and top edge only. */
export function ringArch(g, x, y, z, r, w, d, seg = 14, rise = 1, flat = false) {
  const R = r + w, P3 = (a, q, k) => [x + q * cos(a), y + q * sin(a) * rise, z + k], L = PI * (r + w / 2)
  g.surf(seg, 1, (u, v) => P3(PI * u, lerp(R, r, v), 0), { uv: (u, v) => [v * w, u * L] })
  g.surf(seg, 1, (u, v) => P3(PI * u, r, lerp(0, -d, v)), { uv: (u, v) => [v * d, u * L] })
  if (!flat) g.surf(seg, 1, (u, v) => P3(PI * u, R, lerp(-d, 0, v)), { uv: (u, v) => [v * d, u * L] })
}
/** Cheap fillet along x with chamfered edges. */
export function fillet(g, x0, x1, y, h, z, out) {
  const e = min(h, out) * 0.35, q = (y0, z0, y1, z1) => g.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1])
  q(y, z, y, z + out - e)
  q(y, z + out - e, y + e, z + out)
  q(y + e, z + out, y + h - e, z + out)
  q(y + h - e, z + out, y + h, z + out - e)
  q(y + h, z + out - e, y + h, z)
}
const soft = (g, fn) => { const s = g.solid; g.solid = false; fn(g); g.solid = s }

// ------------------------------------------------------------------ curved walls

/**
 * One face of an upright round wall with openings, radius r, angles a0…a1 (0 = +Z, growing towards +X), x along the arc from a0.
 * inside: the face looks at the axis. Much lighter than Geom.curvedWall, which bends a whole flat wall.
 */
export function skin(g, r, a0, a1, y, h, openings = [], { step = 0.8, inside = false, arcs = 10, scale = 1 } = {}) {
  const len = (a1 - a0) * r, at = (x, yy) => { const a = a0 + x / r; return [r * sin(a), yy, r * cos(a)] }
  const strip = (xa, xb, n, lo, hi) => g.surf(n, 1, (u, v) => { const x = lerp(xa, xb, u); return at(x, lerp(lo(x), hi(x), v)) }, { flip: inside, uv: (u, v) => { const x = lerp(xa, xb, u); return [x, lerp(lo(x), hi(x), v)] } })
  const list = openings.map((o) => ({ ...o, x: o.x * scale, w: o.w * scale })).sort((a, b) => a.x - b.x), base = () => y, top = () => y + h
  let x = 0
  for (const o of list) {
    const p = o.x - o.w / 2, q = o.x + o.w / 2, n = o.arch ? arcs : max(2, ceil(o.w / step))
    if (p - x > 0.005) strip(x, p, max(1, ceil((p - x) / step)), base, top)
    if (o.y - y > 0.005) strip(p, q, max(2, ceil(o.w / step)), base, () => o.y)
    // Points crowd towards the springing of the arch, where it is steepest.
    const lift = (xx) => o.y + o.h + (o.arch ? (o.w / 2) * o.arch * sqrt(max(0, 1 - ((xx - o.x) / (o.w / 2)) ** 2)) : 0)
    if (y + h - lift(o.x) > 0.005) g.surf(n, 1, (u, v) => { const xx = o.x - (o.w / 2) * cos(PI * u); return at(xx, lerp(lift(xx), y + h, v)) }, { flip: inside, uv: (u, v) => { const xx = o.x - (o.w / 2) * cos(PI * u); return [xx, lerp(lift(xx), y + h, v)] } })
    x = q
  }
  if (len - x > 0.005) strip(x, len, max(1, ceil((len - x) / step)), base, top)
}
/** Collider of a round wall: flat strips, openings that reach near the floor left free as tall rectangles. */
export function roundCollider(g, r, a0, a1, y, h, t, openings = [], step = 1.3) {
  const at = (x, q, yy) => { const a = a0 + x / r; return [q * sin(a), yy, q * cos(a)] }, len = (a1 - a0) * r
  const strip = (xa, xb, lo, hi) => { const n = max(1, ceil((xb - xa) / step)); for (let i = 0; i < n; i++) { const p = lerp(xa, xb, i / n), q = lerp(xa, xb, (i + 1) / n); g.quad(at(p, r, lo), at(q, r, lo), at(q, r, hi), at(p, r, hi)).quad(at(q, r - t, lo), at(p, r - t, lo), at(p, r - t, hi), at(q, r - t, hi)) } }
  g.collider(() => {
    let x = 0
    for (const o of openings.filter((q) => q.y < y + 0.3).sort((p, q) => p.x - q.x)) {
      const p = o.x - o.w / 2, q = o.x + o.w / 2, top = o.y + o.h + (o.arch ? (o.w / 2) * o.arch * 0.8 : 0)
      if (p > x) strip(x, p, y, y + h)
      if (y + h > top) strip(p, q, top, y + h)
      g.quad(at(p, r, y), at(p, r - t, y), at(p, r - t, top), at(p, r, top)).quad(at(q, r - t, y), at(q, r, y), at(q, r, top), at(q, r - t, top))
      x = q
    }
    if (len > x) strip(x, len, y, y + h)
  })
}
/** Round wall with both faces and the insides of its openings. r: outer radius, x of the openings measured on it. mats as in Geom.wall. */
export function bentWall(g, r, a0, a1, y, h, t, openings = [], { step = 0.8, mats = {}, arcs = 10 } = {}) {
  if (g.solid) roundCollider(g, r, a0, a1, y, h, t, openings)
  const solid = g.solid, own = [g.id, g.tint ?? 0xffffff], use = (q) => q && g.use(...q)
  g.solid = false
  use(mats.front)
  skin(g, r, a0, a1, y, h, openings, { step, arcs })
  use(mats.reveal ?? mats.front)
  for (const o of openings) {
    const k = o.w / 2, l = [[o.x - k, o.y], [o.x - k, o.y + o.h]]
    if (o.arch) for (let i = 1; i < arcs; i++) l.push([o.x - k * cos((PI * i) / arcs), o.y + o.h + k * o.arch * sin((PI * i) / arcs)])
    l.push([o.x + k, o.y + o.h], [o.x + k, o.y])
    if (o.y > y + 0.01) l.push([o.x - k, o.y])
    const at = ([x, yy], q) => { const a = a0 + x / r; return [q * sin(a), yy, q * cos(a)] }
    for (let i = 0; i < l.length - 1; i++) g.quad(at(l[i], r), at(l[i], r - t), at(l[i + 1], r - t), at(l[i + 1], r))
  }
  use(mats.back ?? mats.front)
  skin(g, r - t, a0, a1, y, h, openings, { step, inside: true, arcs, scale: (r - t) / r })
  g.solid = solid
  void own
}

// ------------------------------------------------------------------ windows and doors

/** Pair of wooden door leaves as a shared piece, standing in the opening w × h. */
export function leaves(m, g, w, h, z, open = 1.35, { mat = M.planks, tint = 0xa8825c, ...o } = {}) {
  if (abs(open) < 0.05) doorBack(g, w, h, z, mat, tint)
  if (g.level) return
  // One leaf hinged at x = 0 and reaching to −x serves for both sides and every angle.
  const big = w > 1.65, W = big ? 1.1 : 0.6, H = big ? 3.6 : 2.4, name = `leaf-${big ? 'large' : 'small'}-${mat}`
  piece(m, name, { far: 45, plain: 200, coarse: false }, (q) => {
    const l = W - 0.01, x = -l / 2, T = 0.09, n = 3, ph = H / n, s = q.solid
    q.use(mat, 0xffffff)
    q.solid = false
    if (q.level) q.box(x, 0.02, 0, l, H - 0.04, 0.12, { bevel: 0 })
    else {
      q.box(x, 0.02, 0, l, H - 0.04, T, { bevel: 0.008 })
      for (const f of [-1, 1]) for (let i = 0; i < n; i++) {
        const y = i * ph + ph * 0.12, d = (f * T) / 2
        q.box(x, y, d, l * 0.78, ph * 0.76, 0.035, { bevel: 0.014 }).box(x, y + ph * 0.09, d + f * 0.012, l * 0.6, ph * 0.58, 0.035, { bevel: 0.014 })
        q.box(x, y + ph * 0.18, d + f * 0.03, l * 0.055, ph * 0.4, 0.022).box(x, y + ph * 0.42, d + f * 0.03, l * 0.3, l * 0.055, 0.022)
      }
      if (s) q.collider(() => q.box(x, 0, 0, l, H, 0.1))
    }
    q.solid = s
  })
  void o
  const sc = [w / 2 / W, h / H, 1]
  put(m, g, name, w / 2, 0, z, -open, { scale: sc, tint }) // opening inwards
  put(m, g, name, -w / 2, 0, z, PI + open, { scale: sc, tint })
}

/**
 * Board inside the thickness of a pair of closed leaves. The leaves stop a centimetre short of each other, of the lintel and of the sill, and the
 * sun throws a sharp line through such a joint across the dark floor. The board overlaps the opening all round and shows only as a dark joint.
 */
export function doorBack(g, w, h, z, mat = M.planks, tint = 0xa8825c) {
  const s = g.solid
  g.solid = false
  g.use(mat, shadeOf(tint, 0.55)).box(0, -0.03, z, w + 0.05, h + 0.07, 0.03, { bevel: 0 })
  g.solid = s
}

/** Pierced marble window slab, w wide, h to the springing, with real openings that let the light through. Origin: middle of the sill. */
export function transenna(m, w, h, { arch = 1, kind = 'round', cell = min(0.27, (w - 0.08) / 3), mat = M.marble, tint = 0xf0ead9 } = {}) {
  const name = `transenna-${kind}-${w.toFixed(2)}x${h.toFixed(2)}-${arch}`
  return need(m, name, () => {
    const W = w / 2, top = (x) => h + (arch ? W * arch * sqrt(max(0, 1 - (x / W) ** 2)) : 0)
    const outline = (n) => { const l = [[-W, 0], [W, 0]]; for (let i = 0; i <= n; i++) { const x = W * cos((PI * i) / n); l.push([x, arch ? h + W * arch * sin((PI * i) / n) : h]) } return arch ? l : [[-W, 0], [W, 0], [W, h], [-W, h]] }
    const nx = max(1, round((w - 0.08) / cell)), c = (w - 0.08) / nx, holes = []
    const H = h + (arch ? W * arch : 0), ny = floor((H - 0.05) / c)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = -W + 0.04 + (i + 0.5) * c, y = 0.05 + (j + 0.5) * c, r = c * (kind === 'round' ? 0.4 : 0.41)
        if (top(abs(x) + r) - 0.03 < y + r * 0.8 || abs(x) + r > W - 0.02) continue
        holes.push([x, y, r])
      }
    const cut = (n) => holes.map(([x, y, r]) => (kind === 'round' ? Array.from({ length: n }, (_, k) => [x + r * cos((k / n) * TAU), y + r * sin((k / n) * TAU)]) : [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]))
    const t = 0.035
    const fine = (g) => {
      g.use(mat, tint)
      const hs = cut(10)
      g.shape(outline(12), hs, (a, b) => [a, b, t])
      g.shape(outline(12), hs, (a, b) => [a, b, -t], true)
      for (const l of hs) for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; g.quad([b[0], b[1], t], [a[0], a[1], t], [a[0], a[1], -t], [b[0], b[1], -t]) }
    }
    const mid = (g) => {
      g.use(mat, tint)
      const hs = cut(6)
      g.shape(outline(8), hs, (a, b) => [a, b, 0.01])
      g.shape(outline(8), hs, (a, b) => [a, b, -0.01], true)
    }
    const far = (g) => {
      g.use(M.window)
      g.shape(outline(6), [], (a, b) => [a, b, 0.01])
      g.shape(outline(6), [], (a, b) => [a, b, -0.01], true)
    }
    // Level 1 is never drawn (it starts where it ends): the light baker reads it, and a clear pane there stands for the glazed holes.
    const pane = (g) => g.use(M.window).shape(outline(6), [], (a, b) => [a, b, 0])
    m.proto(name, [{ far: 16, build: fine }, { far: 16, build: pane }, { far: 110, build: mid }, { far: 330, build: far }], { shadow: 2 })
  })
}
/** Fills openings with pierced slabs. Same o as g.wall; z is where the slab stands in the wall. */
export function glaze(m, g, list, z = -0.3, o2 = {}) {
  for (const o of [].concat(list)) {
    // A few standard sizes, stretched to fit and let a little into the reveals.
    const a = o.arch ?? 0, w = max(0.6, round(o.w / 0.3) * 0.3), h = max(0.4, round(o.h / 0.4) * 0.4)
    put(m, g, transenna(m, w, h, { arch: a, ...o2 }), o.x, o.y - 0.02, z, 0, { scale: [(o.w / w) * 1.05, (o.h + (o.w / 2) * a + 0.06) / (h + (w / 2) * a), 1] })
  }
}
/** Ring of radial bricks over an arched opening, just proud of the wall, with an optional second thin order. */
export function voussoirs(g, o, { z = 0, w = 0.36, d = 0.22, mat = M.brick, tint = 0xf2dccb, seg = 12, hood = false, proud = 0.02 } = {}) {
  if (g.level) return
  seg = min(seg, round(8 + o.w * 1.6))
  soft(g, () => g.with(mat, tint, () => {
    ringArch(g, o.x, o.y + o.h, z + proud, o.w / 2 - 0.012, w, d, seg, o.arch || 1, proud < 0.04)
    if (hood) ringArch(g, o.x, o.y + o.h, z + 0.055, o.w / 2 + w + 0.005, 0.075, 0.06, seg, o.arch || 1)
  }))
}
export function sill(g, o, { z = 0, h = 0.12, out = 0.09, mat = M.marble } = {}) {
  if (g.level) return
  soft(g, () => g.with(mat, 0xe9e2d2, () => g.box(o.x, o.y - h, z + out / 2 - 0.15, o.w + 0.3, h, out + 0.3, { skip: 'back bottom' })))
}
/** Skin of a window reveal in the material of the room, from depth z0 (the pane) to z1 (inner face), with a marble sill. */
export function lining(g, o, z0, z1, mat, { e = 0.012, slab = true } = {}) {
  if (g.level || z0 - z1 < 0.06) return
  const W = o.w / 2 - e, n = o.arch ? 9 : 0, l = [[o.x + W, o.y], [o.x + W, o.y + o.h]]
  for (let i = 1; i < n; i++) l.push([o.x + W * cos((PI * i) / n), o.y + o.h + W * o.arch * sin((PI * i) / n)])
  if (!o.arch) l[1][1] -= e
  l.push([o.x - W, l[1][1]], [o.x - W, o.y])
  soft(g, () => g.with(...[].concat(mat), () => {
    for (let i = 0; i < l.length - 1; i++) { const [a, b] = [l[i], l[i + 1]]; g.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]) }
    if (slab) g.use(M.marble, 0xe9e2d2).box(o.x, o.y - 0.035, (z0 + z1) / 2 - 0.02, 2 * W, 0.05, z0 - z1 + 0.04, { skip: 'bottom' })
  }))
}
/** Open scaffold holes in a masonry wall of the local XY plane, from y0 to y + h, clear of the given openings. */
export function putlogHoles(g, len, y0, h, topline, holes, y = 0) {
  const r = random(round(len * 613) + round((y0 + h) * 97)), n = floor((len - 0.9) / 2.3) + 1, top = (x) => { if (!topline) return y + h; for (let i = 0; i < topline.length - 1; i++) { const [a, b] = [topline[i], topline[i + 1]]; if (x >= a[0] && x <= b[0]) return lerp(a[1], b[1], (x - a[0]) / max(1e-6, b[0] - a[0])) } return y0 }
  if (len < 1.6) return
  soft(g, () => g.with(M.dirt, 0x1c1713, () => {
    for (let q = y0; q < y0 + h + 12; q += 1.65) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (len / n) + (r() - 0.5) * 0.3, v = q + (r() - 0.5) * 0.07, s = 0.055 + r() * 0.02
      if (r() < 0.22 || top(x) < v + 0.6 || holes.some((o) => { const d = abs(x - o.x); return d < o.w / 2 && v > o.y - 0.3 && v < o.y + o.h + (o.arch ? (o.w / 2) * o.arch * sqrt(max(0, 1 - (d / (o.w / 2)) ** 2)) : 0) })) continue
      g.quad([x - s, v - s, 0.004], [x + s, v - s, 0.004], [x + s, v + s, 0.004], [x - s, v + s, 0.004])
    }
  }))
}
/** Projecting base course of squared stones along a wall, from x0 to x1, with a sloping top. */
export function baseCourse(g, x0, x1, y, h, { out = 0.07, mat = M.ashlar, tint = 0xe6dac6 } = {}) {
  if (g.level) return
  soft(g, () => g.with(mat, tint, () => {
    const n = max(1, round((x1 - x0) / 1.4)), w = (x1 - x0) / n, r = random(round((x1 - x0) * 977) + round(h * 100))
    for (let i = 0; i < n; i++) {
      const a = x0 + i * w, b = a + w, z = out + (r() - 0.5) * 0.016, t = y + h + (r() - 0.5) * 0.02, e = 0.008
      g.use(mat, shadeOf(tint, 0.9 + 0.14 * r()))
      g.quad([a + e, y - 0.12, z], [b - e, y - 0.12, z], [b - e, t - 0.05, z], [a + e, t - 0.05, z]).quad([a + e, t - 0.05, z], [b - e, t - 0.05, z], [b, t, 0], [a, t, 0])
      if (!i) g.quad([a + e, y - 0.12, 0], [a + e, y - 0.12, z], [a + e, t - 0.05, z], [a, t, 0])
      if (i === n - 1) g.quad([b - e, y - 0.12, z], [b - e, y - 0.12, 0], [b, t, 0], [b - e, t - 0.05, z])
    }
    g.use(mat, shadeOf(tint, 0.55)).quad([x0, y - 0.12, out - 0.03], [x1, y - 0.12, out - 0.03], [x1, y + h - 0.06, out - 0.03], [x0, y + h - 0.06, out - 0.03])
  }))
}
/**
 * Masonry wall with stepped recessed arches (the interior vaults drawn on the outside).
 * bays: [{ x, w, y, h, arch = 1, steps = 2, windows: [o…] }], openings run through everything (doors). Other options as in g.wall.
 * A bay wider than its wall is narrowed to fit. ends: draw the two end faces (not needed where another wall runs on at the corner).
 * putlogs: small square holes where the beams of the masons' scaffold sat, left open as on most Byzantine walls.
 * line: material of the window reveals behind the panes, as seen from the room (default: mats.back). socle: height of a projecting base course.
 */
export function facade(m, g, { len, y, h, t = 0.8, bays = [], openings = [], step = 0.13, topline, mats = {}, arches = true, glass = true, back, archTint = 0xf2dccb, sills = true, seg = 12, ends = true, line = mats.back, socle = 0, putlogs = !mats.front && [M.brick, M.bands, M.ashlar, M.rubble].includes(g.id) }) {
  bays = bays.map((b) => { const room = 2 * min(b.x, len - b.x) - 0.16, cut = b.w - room; return cut > 0 ? { ...b, w: room, h: b.h + (cut / 2) * (b.arch ?? 1) } : b })
  const N = max(0, ...bays.map((b) => b.steps ?? 2)), solid = g.solid
  // One layer of the wall. Without end faces only the top edge is drawn.
  const layer = (own, list, o) => {
    if (ends) return g.wall(len, y, h, own, list, o)
    const cur = [g.id, g.rgb, g.wear], top = topline ?? [[0, y + h], [len, y + h]]
    g.wall(len, y, h, own, list, { ...o, caps: false })
    if (o.mats.top) g.use(...[].concat(o.mats.top))
    for (let i = 0; i < top.length - 1; i++) { const [a, b] = [top[i], top[i + 1]]; g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -own], [a[0], a[1], -own]) }
    ;[g.id, g.rgb, g.wear] = cur
  }
  if (solid) g.collider(() => g.wall(len, y, h, t, openings, { topline, seg: 4 }))
  g.solid = false
  if (g.level) {
    const list = bays.flatMap((b) => b.windows ?? [])
    layer(t, g.level === 1 ? [...openings, ...list] : openings, { topline, mats, seg: 6 })
    if (g.level === 2) darkWindows(g, list)
    g.solid = solid
    return
  }
  for (let k = 0; k <= N; k++) {
    const list = [...openings]
    for (const b of bays) {
      const s = b.steps ?? 2
      if (k < s) list.push({ x: b.x, y: b.y ?? y, w: b.w - 2 * k * step * 1.15, h: b.h, arch: b.arch ?? 1 })
      else list.push(...(b.windows ?? []))
    }
    const last = k === N, own = last ? t - N * step : step
    g.at(0, 0, -k * step, () => {
      layer(own, list, { topline, mats: last ? mats : { ...mats, back: mats.front }, seg })
      if (arches) for (const b of bays) if (k < (b.steps ?? 2)) voussoirs(g, { x: b.x, y: b.y ?? y, w: b.w - 2 * k * step * 1.15, h: b.h, arch: b.arch ?? 1 }, { w: 0.3, tint: archTint, hood: k === 0 && b.hood !== false, d: 0.12, seg: 16 })
    })
  }
  for (const b of bays) {
    const z = -(b.steps ?? 2) * step
    for (const o of b.windows ?? []) {
      if (arches && o.arch) voussoirs(g, o, { z, w: min(0.3, o.w * 0.4), tint: archTint })
      if (sills && o.y > y + 0.3) sill(g, o, { z })
    }
    if (glass) glaze(m, g, (b.windows ?? []).filter((o) => o.glass !== false && o.y > y + 0.3), z - 0.22)
    if (line) for (const o of b.windows ?? []) lining(g, o, z - 0.24, -t, line)
  }
  if (putlogs) putlogHoles(g, len, y + max(1.5, socle + 1), h, topline, [...bays.map((b) => ({ x: b.x, w: b.w + 0.7, y: b.y ?? y, h: b.h + 0.35, arch: b.arch ?? 1 })), ...openings.map((o) => ({ ...o, w: o.w + 1, h: o.h + 0.7 }))], y)
  if (socle) {
    const cuts = openings.filter((o) => o.y < y + socle).map((o) => [o.x - o.w / 2 - 0.24, o.x + o.w / 2 + 0.24]).sort((a, b) => a[0] - b[0])
    let x = 0
    for (const [a, b] of [...cuts, [len, len]]) { if (a - x > 0.08) baseCourse(g, x, a, y, socle); x = max(x, b) }
    // It runs on in front of the recesses and ends there in a sloping ledge.
    for (const b of bays) if ((b.y ?? y) < y + socle && !openings.some((o) => abs(o.x - b.x) < (o.w + b.w) / 2 && o.y < y + socle)) { const q = -(b.steps ?? 2) * step, e = b.w / 2; g.use(M.ashlar, 0xd6cab6).quad([b.x - e, y + socle - 0.01, 0.004], [b.x + e, y + socle - 0.01, 0.004], [b.x + e, y + socle + 0.03, q], [b.x - e, y + socle + 0.03, q]) }
  }
  g.solid = solid
}
/** Moulded marble surround of a doorway w × h standing in the local XY plane, with lintel cornice, jamb lining and worn threshold. */
export function doorframe(g, w, h, { f = 0.32, depth = 0.8, mat = M.marble, tint = 0xf0e9db, crown = true, wear = 0.03, back = true } = {}) {
  if (g.level) return
  const solid = g.solid
  g.solid = false
  const k = f / 0.34, sec = [[0.34, 0], [0.34, 0.17], [0.3, 0.19], [0.27, 0.16], [0.25, 0.13], [0.17, 0.12], [0.16, 0.095], [0.08, 0.085], [0.07, 0.065], [0, 0.055], [0, 0]].map(([a, b]) => [a * k, b * k])
  g.use(mat, tint)
  const frame = () => g.at(0, 0, 0, 0, () => g.sweep(sec, [[-w / 2, 0], [-w / 2, -h], [w / 2, -h], [w / 2, 0]], { flip: true, caps: false }), { pitch: PI / 2 })
  frame()
  if (back) g.at(0, 0, -depth, PI, frame)
  // Jamb and lintel lining just inside the opening.
  const q = 0.015
  g.quad([-w / 2 + q, 0, 0], [-w / 2 + q, 0, -depth], [-w / 2 + q, h, -depth], [-w / 2 + q, h, 0])
  g.quad([w / 2 - q, 0, -depth], [w / 2 - q, 0, 0], [w / 2 - q, h, 0], [w / 2 - q, h, -depth])
  g.quad([-w / 2, h - q, 0], [-w / 2, h - q, -depth], [w / 2, h - q, -depth], [w / 2, h - q, 0])
  if (crown) for (const [z, a] of back ? [[0, 0], [-depth, PI]] : [[0, 0]]) g.at(0, h + f, z, a, () => g.sweep(P.prof('cornice', f * 0.8, f * 0.75), [[-w / 2 - f, -0.04], [-w / 2 - f, 0], [w / 2 + f, 0], [w / 2 + f, -0.04]], { caps: false }))
  g.use(M.marble, 0xe3dac8)
  // Threshold hollowed by feet.
  g.surf(10, 2, (u, v) => [(u - 0.5) * w * 1.02, 0.045 - wear * sin(PI * u) ** 2 * (0.6 + 0.4 * sin(PI * v)), 0.06 - (depth + 0.12) * v])
  // Its two faces follow the worn edge: open below, the sunlit ground outside would shine in as a bright line at the foot of the door.
  for (const [k, z] of [[1, 0.06], [-1, -depth - 0.06]]) g.surf(10, 1, (u, v) => [k * (u - 0.5) * w * 1.02, lerp(-0.1, 0.045 - wear * 0.6 * sin(PI * u) ** 2, v), z])
  g.solid = solid
}

// ------------------------------------------------------------------ mouldings

/** Carved marble cornice: fillet, splay covered with rinceau, top fillet. path as in sweep. */
export function carvedCornice(g, path, y, h = 0.3, { out = h * 0.8, closed = false, flip = false, mat = M.marble, tint = 0xefe8da, caps = true } = {}) {
  if (g.level) return g.use(mat, tint).sweep([[0, 0], [out, h * 0.7], [out, h], [0, h]], path, { y, closed, flip, caps: false })
  const o = { y, closed, flip, caps }
  g.use(mat, tint).sweep([[0, 0], [out * 0.18, 0], [out * 0.24, h * 0.1], [out * 0.2, h * 0.18]], path, { ...o, caps: false })
  g.use(M.carved, tint).sweep([[out * 0.2, h * 0.18], [out * 0.5, h * 0.42], [out * 0.88, h * 0.7]], path, { ...o, caps: false, crease: 0.9 })
  g.use(mat, tint).sweep([[out * 0.88, h * 0.7], [out * 0.96, h * 0.72], [out, h * 0.78], [out, h * 0.98], [0, h]], path, { ...o, caps: false })
  if (caps && !closed) g.use(mat, tint).sweep([[0, 0], [out * 0.2, h * 0.02], [out * 0.88, h * 0.7], [out, h * 0.78], [out, h * 0.98], [0, h]], [path[0], path[0].map((c, i) => c + (path[1][i] - c) * 1e-3)], { y, flip }).sweep([[0, 0], [out * 0.2, h * 0.02], [out * 0.88, h * 0.7], [out, h * 0.78], [out, h * 0.98], [0, h]], [path[path.length - 1].map((c, i) => c + (path[path.length - 2][i] - c) * 1e-3), path[path.length - 1]], { y, flip })
}
/** Brick cornice: rows of saw-tooth bricks between projecting fillets. Returns the height and projection at the top. */
export function eaves(m, g, path, y, { rows = 2, closed = false, flip = false, mat = M.brick, tint = 0xe9d2c0, size = 0.115, out = 0.07, z0 = 0 } = {}) {
  need(m, 'sawtooth', (n) => m.proto(n, [
    { far: 38, build: (g) => { g.use(M.brick, 0xf0dccd); const k = 7; for (let i = 0; i < k; i++) { const a = i / k, b = (i + 0.5) / k, c = (i + 1) / k; g.quad([a, 0, 0], [b, 0, 0.082], [b, 1, 0.082], [a, 1, 0]).quad([b, 0, 0.082], [c, 0, 0], [c, 1, 0], [b, 1, 0.082]) } } },
    { far: 200, build: (g) => { g.use(M.brick, 0xb59d8c).quad([0, 0, 0.045], [1, 0, 0.045], [1, 1, 0.045], [0, 1, 0.045]) } },
  ], { shadow: false }))
  const f = size * 0.55, lines = []
  let Y = y, q = z0 + 0.03
  const solid = g.solid
  g.solid = false
  g.use(mat, tint)
  if (g.level) { const h = f + rows * (f + size), o2 = q + rows * out + 0.055; g.sweep([[z0, 0], [q, 0], [o2, h], [z0, h]], path, { y, closed, flip, caps: false }); g.solid = solid; return { y: y + h, out: o2 } }
  for (let r = 0; r <= rows; r++) {
    const w = q + 0.055
    g.sweep([[z0, 0], [w, 0], [w, f], [z0, f]], path, { y: Y, closed, flip, caps: true })
    Y += f
    if (r < rows) { lines.push([Y, q]); g.sweep([[q, 0], [q, size]], path, { y: Y, closed, flip, caps: false }); Y += size; q += out }
  }
  const n = path.length
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    let a = path[i], b = path[(i + 1) % n]
    if (flip) [a, b] = [b, a]
    const L = hypot(b[0] - a[0], b[1] - a[1])
    if (L < 0.15) continue
    const k = max(1, round(L))
    for (const [ly, lq] of lines)
      g.at(a[0], ly, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => { for (let j = 0; j < k; j++) put(m, g, 'sawtooth', (j * L) / k, 0, lq - 0.005, 0, { scale: [L / k, size, 1] }) })
  }
  g.solid = solid
  return { y: Y, out: q + 0.055 }
}

// ------------------------------------------------------------------ roofs

/** Collects roof slopes and writes them as a near part with real tile relief and a flat far part. slopes: [a, b, c, d] as in g.tiles. */
/**
 * Pendentives over a square of half-width r, springing at y. The lower edges take the very points of four barrel arches drawn with
 * `seg` (even) equal steps over the half circle, so no light comes through between the two.
 */
export function pendentives(g, y, r, seg, rows = 10) {
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.surf(seg, rows, (u, v) => {
    const q = PI * u, side = u <= 0.5, e = side ? [r * sin(q), r] : [r, r * sin(q)], l = r / hypot(...e)
    const px = lerp(e[0], e[0] * l, v), pz = lerp(e[1], e[1] * l, v)
    return [px, y + sqrt(max(0, 2 * r * r - px * px - pz * pz)), pz]
  }, { flip: true }))
}
/** Closes the hair of light between the top of the pendentives (radius r, height y) and the many-sided foot of the drum: a ring facing down, just above the joint. */
export const domeFoot = (g, y, r, seg = 48) => g.surf(seg, 1, (u, v) => { const a = u * TAU, q = lerp(r - 0.004, r + 0.45, v); return [q * sin(a), y + 0.006, q * cos(a)] })
/** A flat roof slope with no underside, for roofs that lie close over a vault. Corners as in g.tiles. */
export const slope = (g, a, b, c, d) => {
  const l = (p, q) => hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), W = l(a, b), H = max(l(a, d), l(b, c))
  return g.quad(a, b, c, d, [[0, 0], [W, 0], [l(c, d), H], [0, H]])
}
/** Boards under a slope of tiles or lead, seen from below at overhangs and in open porticoes. */
export function boards(g, [a, b, c, d], drop = 0.05) {
  const q = g.solid, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = -drop / (hypot(...n) || 1)
  g.solid = false
  g.use(M.planks, 0xa98a6a).quad(...[d, c, b, a].map((p) => p.map((x, i) => x + n[i] * l)))
  g.solid = q
}
export function roof(m, name, slopes, { mat = M.rooftile, tint = 0xffffff, near = 70, far = 1600, relief = 1, ridges = [], solid = false } = {}) {
  const draw = (rel) => (g) => {
    for (const [a, b, c, d] of slopes) {
      g.use(mat, shadeOf(tint, 0.94 + 0.12 * g.rand()))
      g.tiles(a, b, c, d, { relief: mat === M.rooftile ? rel : 0 })
      boards(g, [a, b, c, d])
      if (rel && mat === M.rooftile) { // Dark edge under the first course.
        const n = 0.05
        g.use(M.brick, 0x9c8474).quad([a[0], a[1] - n, a[2]], [b[0], b[1] - n, b[2]], b, a)
      }
    }
    for (const [a, b] of ridges) g.use(mat, shadeOf(tint, 0.92)).tube([a, b], mat === M.rooftile ? 0.12 : 0.07, { seg: rel ? 8 : 4 })
  }
  if (mat !== M.rooftile || !relief) return m.part(name, { far, solid }, draw(0))
  m.part(name + '-near', { far: near }, draw(relief))
  return m.part(name + '-far', { near, far }, draw(0))
}
export const shadeOf = (c, k) => [16, 8, 0].reduce((s, b) => s | (clamp(round(((c >> b) & 255) * k), 0, 255) << b), 0)

// ------------------------------------------------------------------ domes

/**
 * Drum and dome over the circle of inner radius r, springing at y. Every opening is real.
 * n windows; sides: 0 round, else polygon; h window zone height; t wall thickness; ripple: eaves waving over the window arches;
 * shell: outer cap rise factor; lobes: umbrella dome inside. inner / outer: [material, tint].
 * Draws the masonry with g (outer) and gi (interior faces). tight: the flat back of a many-sided wall stays behind the round skin inside (without it
 * strips of brick show under and over the windows), and a ring closes the joint between skin and dome.
 */
export function drumDome(m, g, gi, { x = 0, z = 0, y = 0, r, n = 8, h = 2.4, t = 0.7, w = null, sides = n, ripple = 0, outer = [M.brick, 0xf0dccc], inner = [M.goldmosaic, 0xffffff], cap = [M.lead, 0xffffff], colonnettes = true, rise = 1, shell = 0.9, lobes = 0, sillY = 0.25, seg = null, cross = 1.1, glass = 'round', toothed = true, innerRise = 1, marbleShafts = false, ribs = 0, wh = null, tight = false } = {}) {
  const R = (r + t) / (sides ? cos(PI / sides) : 1), ap = r + t
  const side = sides ? 2 * R * sin(PI / sides) : (TAU * ap) / n
  w ??= min(1.25, side * 0.42)
  wh ??= h - sillY - w / 2 - 0.35
  const o = (cx) => ({ x: cx, y: sillY, w, h: wh, arch: 1 })
  const S = seg ?? max(32, min(96, round(r * 14)))
  const solid0 = g?.solid
  if (g) g.solid = false
  if (!g) ;
  else if (g.level) g.at(x, y, z, () => {
    const H = r * innerRise * shell + t * 0.55, up = ripple * 0.55
    g.use(...outer)
    if (g.level === 2) {
      g.lathe([[sides ? R : ap, 0], [sides ? R : ap, h + up]], { seg: sides || 16, start: sides ? PI / sides : 0, crease: 0 })
      for (let i = 0; i < n; i++) g.at(0, 0, 0, (i / n) * TAU, () => g.at(0, 0, ap, () => darkWindows(g, [o(0)], 0.05)))
    } else if (sides) for (let i = 0; i < sides; i++) g.at(0, 0, 0, (i / sides) * TAU, () => g.at(-side / 2, 0, ap, () => g.use(...outer).wall(side, 0, h + up, t, i % (sides / n) === 0 ? [o(side / 2)] : [], { seg: 5, caps: false })))
    else bentWall(g, ap, -PI / n, TAU - PI / n, 0, h, t - 0.01, Array.from({ length: n }, (_, i) => o((i + 0.5) * side)), { step: 1.2, arcs: 5, mats: { front: outer, reveal: outer, back: inner } })
    g.use(...outer).lathe([[ap - 0.1, h + up], [ap + 0.22, h + up + 0.02], [ap + 0.2, h + up + 0.2]], { seg: 20 })
    g.use(...cap).surf(24, 7, (u, v) => { const a = u * TAU, e = v * (PI / 2), k = (ap + 0.18) * pow(cos(e), 0.92); return [k * sin(a), h + up + 0.18 + H * rise * sin(e), k * cos(a)] }, { uv: (u, v) => [u * TAU * ap, v * H * 1.5] })
    if (cross) g.at(0, h + 0.3 + H * rise, 0, () => P.cross(g, cross))
  })
  else g.at(x, y, z, () => {
    if (sides) {
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * TAU, win = i % (sides / n) === 0
        g.at(0, 0, 0, a, () => g.at(-side / 2, 0, ap, () => {
          g.use(...outer)
          const top = ripple ? roundTop(side, h, side * 0.06, side * 0.94, ripple, 10) : null
          const deep = 0.14
          // Outer order: a tall arch on each side that frames the window.
          const big = { x: side / 2, y: 0, w: min(side * 0.74, w + 0.5), h: sillY + wh + 0.02, arch: 1 }
          g.wall(side, 0, h, deep, win ? [big] : [{ ...big, back: false, depth: deep - 0.02 }], { topline: top, seg: 10 })
          voussoirs(g, big, { w: min(0.26, (side - big.w) / 2), d: 0.1, tint: outer[1], seg: 10 })
          g.at(0, 0, -deep, () => { g.wall(side, 0, h, t - deep + (tight ? -0.05 : 0.02), win ? [o(side / 2)] : [], { seg: 10, caps: false }); if (win) { voussoirs(g, o(side / 2), { w: 0.22, d: 0.1, tint: outer[1], seg: 10 }); lining(g, o(side / 2), -0.22, deep - t - 0.01, inner) } })
          if (win && glass) glaze(m, g, o(side / 2), -deep - 0.2, { kind: glass })
        }))
        if (colonnettes) {
          const c = a + PI / sides
          need(m, 'colonnette', (nm) => m.proto(nm, [
            { far: 60, build: (q) => { q.use(M.marble, 0xf0e9dc).lathe([[0.16, 0], [0.16, 0.05], [0.12, 0.08], [0.105, 0.1], [0.1, 0.9], [0.125, 0.915], [0.17, 0.96], [0.19, 0.97], [0.19, 1]], { seg: 10 }) } },
            { far: 330, build: (q) => { q.use(M.marble, 0xe6dccb).lathe([[0.12, 0], [0.12, 1]], { seg: 5 }) } }], { shadow: 1 }))
          const k = R - 0.02
          if (marbleShafts) put(m, g, 'colonnette', k * sin(c), 0, k * cos(c), c, { scale: [r > 3 ? 1.4 : 1, h * 0.98, r > 3 ? 1.4 : 1] })
          else g.use(...outer).lathe([[0.13, 0], [0.13, h * 0.94], [0.17, h * 0.95], [0.17, h]], { x: k * sin(c), z: k * cos(c), seg: 8 })
        }
      }
    } else {
      const list = Array.from({ length: n }, (_, i) => o((i + 0.5) * side))
      bentWall(g, ap, -PI / n, TAU - PI / n, 0, h, t - 0.01, list, { step: max(0.5, ap * 0.12), mats: { front: outer, reveal: tight ? inner : outer, back: inner } })
      for (let i = 0; i < n; i++) g.at(0, 0, 0, (i / n) * TAU, () => g.at(0, 0, ap - 0.03, () => { voussoirs(g, { ...o(0) }, { w: 0.24, d: 0.1, tint: outer[1] }); if (glass) glaze(m, g, o(0), -0.3, { kind: glass }) }))
    }
    // Eaves.
    const N = sides ? sides * (ripple ? 10 : 4) : 64
    const wave = (a) => { if (!ripple) return 0; const f = (((a / TAU) * sides + 0.5) % 1 + 1) % 1, u = clamp((f - 0.06) / 0.88, 0, 1) * 2 - 1; return ripple * sqrt(max(0, 1 - u * u)) }
    const rad = (a) => { if (!sides) return ap; const f = (((a / TAU) * sides + 0.5) % 1 + 1) % 1 - 0.5; return ap / cos((f * TAU) / sides) }
    if (ripple) {
      const sec = [[0, -0.02], [0.07, -0.02], [0.07, 0.06], [0.14, 0.08], [0.14, 0.17], [0, 0.18]]
      g.use(outer[0], outer[1])
      for (let i = 0; i < sec.length - 1; i++) g.surf(N, 1, (u, v) => { const a = u * TAU, q = rad(a) + lerp(sec[i][0], sec[i + 1][0], v), yy = h + wave(a) + lerp(sec[i][1], sec[i + 1][1], v); return [q * sin(a), yy, q * cos(a)] })
    } else {
      const P2 = sides ? Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * TAU; return [R * sin(a), R * cos(a)] }) : arcPts(0, 0, ap, 0, TAU, 48).slice(0, 48)
      if (toothed) eaves(m, g, ring(P2), h - 0.02, { rows: 1, closed: true, mat: outer[0] === M.bands ? M.brick : outer[0], tint: outer[1] })
      else g.use(M.marble, 0xe9e0d0).sweep(P.prof('string', 0.28), ring(P2), { y: h, closed: true })
    }
    // Outer cap, springing from the eaves line.
    const y0 = h + (ripple ? 0.17 : 0.2), H = r * innerRise * shell + t * 0.55
    g.use(...cap)
    const lip = ripple ? 0.17 : 0.16
    const C = (a, v) => {
      const e = v * (PI / 2), rr = (rad(a) + lip) * (ribs ? 1 + 0.0 * ribs : 1), k = pow(cos(e), 0.92)
      const up = pow(1 - v, 2.2), base = lerp(rr, ap + lip, smooth(0, 0.35, v))
      return [base * k * sin(a), y0 + wave(a) * up + H * rise * sin(e), base * k * cos(a)]
    }
    const seams = max(2.4, round(((ap * TAU) / 2.4)) * 2.4)
    g.surf(ripple ? N : max(32, S), 9, (u, v) => C(u * TAU, v), { uv: (u, v) => [u * seams, v * H * 1.5] })
    if (ribs) for (let i = 0; i < ribs; i++) { const a = (i / ribs) * TAU, l = []; for (let k = 0; k <= 9; k++) l.push(C(a, (k / 9) * 0.97)); g.tube(l, 0.035, { seg: 5, caps: false }) }
    if (cross) { g.use(M.gilt).ball(0, y0 + H * rise + 0.05, 0, 0.13 * min(1.6, cross), { seg: 10 }); g.at(0, y0 + H * rise + 0.12, 0, () => P.cross(g, cross)) }
    g.use(M.brick, 0x8a7666).surf(N, 1, (u, v) => { const a = u * TAU, q = lerp(rad(a) - 0.1, rad(a) + lip, v); return [q * sin(a), h + wave(a) + 0.12 + 0.05 * v, q * cos(a)] }, { flip: false })
  })
  if (g) g.solid = solid0
  // Interior skin.
  if (gi && gi.level !== 2) gi.at(x, y, z, () => {
    const solid1 = gi.solid
    gi.solid = false
    if (sides) {
      const list = Array.from({ length: n }, (_, i) => o(((i + 0.5) / n) * TAU * r))
      skin(gi.use(...inner), r, -PI / n, TAU - PI / n, 0, h, list, { step: r * 0.14, inside: true, arcs: gi.level ? 5 : 10 })
    }
    if (tight) gi.use(...inner).surf(gi.level ? 24 : S, 1, (u, v) => { const a = -u * TAU, q = r + 0.035; return [q * sin(a), h - 0.12 + 0.3 * v, q * cos(a)] }, { uv: (u, v) => [u * TAU * r, v * 0.3] })
    gi.use(...inner)
    if (lobes) gi.surf(lobes * 8, 14, (u, v) => { const a = u * TAU, e = v * (PI / 2), s = abs(sin((a * lobes) / 2 + PI / 2)), q = r * cos(e) * (1 - 0.03 * smooth(0, 0.2, v)) * (1 + 0.075 * (s - 0.45) * smooth(0, 0.12, v)); return [q * sin(a), h + r * innerRise * sin(e), q * cos(a)] }, { flip: true, uv: (u, v) => [u * TAU * r, v * r * 1.57] })
    else gi.dome(0, h, 0, r, { seg: gi.level ? 24 : S, rows: gi.level ? 7 : round(S / 4), rise: innerRise })
    gi.solid = solid1
    gi.collider(() => gi.dome(0, h, 0, r, { seg: 12, rows: 4, rise: innerRise }))
  })
  return { top: y + h + r * innerRise, apothem: ap, R }
}

// ------------------------------------------------------------------ apses

/**
 * Apse opening towards local −Z from the chord z = 0 (model frame: put it with g.at so that −Z is outwards… it already is).
 * r inner radius, sides 3, 5 or 7 outside (0 = round), y floor, h springing of the conch, windows per side with sill wy, width ww, height wh.
 */
export function apse(m, g, gi, { x = 0, z = 0, y = 0, r, h, t = 0.8, sides = 3, windows = null, outer = [M.brick, 0xf0dccc], inner = [M.marble, 0xffffff], conch = [M.goldmosaic, 0xffffff], roofMat = [M.rooftile, 0xffffff], roofRise = null, deep = 0.12, teeth = true, base = 0, stilt = 0, niches = false, glass = 'round', seg = 48, parapetH = 0.5, socle = 0 } = {}) {
  const ap = r + t, R = sides ? ap / cos(PI / 2 / sides) : ap, H = h + parapetH
  const W = windows ?? { y: 1.6, w: 0.9, h: 1.4 }
  g?.at(x, y, z - stilt, PI, () => {
    if (sides) {
      const V = Array.from({ length: sides + 1 }, (_, i) => { const a = -PI / 2 + (i * PI) / sides; return [R * sin(a), R * cos(a)] })
      for (let i = 0; i < sides; i++) {
        const a = V[i], b = V[i + 1], len = hypot(b[0] - a[0], b[1] - a[1]), k = W.only ? W.only.includes(i) : true
        const o = { x: len / 2, y: W.y, w: W.w, h: W.h, arch: 1 }
        const bw = min(len - 0.36, W.w + 0.8)
        const bay = { x: len / 2, w: bw, y: base, h: W.y + W.h - base + 0.12, steps: deep > 0.1 ? 2 : 1, windows: k ? [o] : [] }
        g.use(...outer)
        g.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => {
          facade(m, g, { len, y: base, h: H - base, t: t * 0.98, bays: [bay], archTint: outer[1], glass: false, step: deep, seg: 10, ends: false, socle: base ? 0 : socle })
          if (k) lining(g, o, -t * 0.75 - 0.02, -t, inner)
          if (k && glass) glaze(m, g, o, -t * 0.75, { kind: glass })
          if (niches) for (const s of [-1, 1]) { }
        })
      }
      const path = ring([...V, [R, -0.4], [-R, -0.4]])
      if (teeth) eaves(m, g, V.slice().reverse().map((p) => p), H, { rows: 2, flip: true, tint: outer[1] })
      // Half-cone roof.
      const E = V.map(([a, b]) => [a * (1 + 0.32 / R), b * (1 + 0.32 / R)]), y1 = H + 0.36, top = h + r + 0.4 + (roofRise ?? 0)
      // Two slopes, broken where a single one would cut into the vault below.
      const k = 0.66, mid = max(lerp(y1, top, 0.45), h + sqrt(max(0, r * r - (k * R * cos(PI / 2 / sides)) ** 2)) + 0.3)
      for (let i = 0; i < sides; i++) {
        const a = E[i], b = E[i + 1]
        slope(g.use(...roofMat), [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0] * k, mid, b[1] * k], [a[0] * k, mid, a[1] * k])
        slope(g, [a[0] * k, mid, a[1] * k], [b[0] * k, mid, b[1] * k], [b[0] * 0.02, top, 0], [a[0] * 0.02, top, 0])
      }
      g.use(M.brick, 0x9c8474)
      for (let i = 0; i < sides; i++) g.quad([V[i][0], y1 - 0.03, V[i][1]], [V[i + 1][0], y1 - 0.03, V[i + 1][1]], [E[i + 1][0], y1, E[i + 1][1]], [E[i][0], y1, E[i][1]].map((c, k) => c - (k === 1 ? 0.001 : 0)))
    } else {
      const L = PI * ap, n = W.n ?? 3, list = Array.from({ length: n }, (_, i) => ({ x: (L * (i + 1)) / (n + 1), y: W.y, w: W.w, h: W.h, arch: 1 }))
      g.use(...outer).curvedWall(ap, -PI / 2, PI / 2, base, H - base, t, list, { seg: 10 })
      const arc = arcPts(0, 0, ap, PI / 2, -PI / 2, 20)
      if (teeth) eaves(m, g, arc, H, { rows: 2, flip: true, tint: outer[1] })
      const y1 = H + 0.36, up = h + r + 0.4 - y1
      g.use(...roofMat).surf(24, 6, (u, v) => { const a = lerp(-PI / 2, PI / 2, u), e = (v * PI) / 2, q = (ap + 0.32) * cos(e); return [q * sin(a), y1 + up * sin(e), q * cos(a)] }, { uv: (u, v) => [u * L, v * ap * 1.4] })
    }
  })
  if (gi && gi.level !== 2) gi.at(x, y, z - stilt, PI, () => {
    const solid1 = gi.solid
    gi.solid = false
    const L = PI * r, n = sides || (W.n ?? 3), step = L / n
    const list = []
    for (let i = 0; i < n; i++) if (W.only ? W.only.includes(i) : true) list.push({ x: sides ? (i + 0.5) * step : (L * (i + 1)) / (n + 1), y: W.y, w: W.w, h: W.h, arch: 1 })
    skin(gi.use(...inner), r, -PI / 2, PI / 2, 0, h, list, { step: max(0.25, r * 0.1), inside: true, arcs: gi.level ? 5 : 10 })
    gi.use(...conch).dome(0, h, 0, r, { a0: -PI / 2, sweep: PI, seg, rows: max(16, round(r * 5)) })
    if (!gi.level) gi.collider(() => { gi.dome(0, h, 0, r, { a0: -PI / 2, sweep: PI, seg: 8, rows: 3 }); gi.curvedWall(r + 0.02, -PI / 2, PI / 2, 0, h, 0.02, [], { step: r * 0.3 }) })
    if (stilt) for (const s of [-1, 1]) {
      gi.use(...inner)
      s < 0 ? gi.quad([-r, 0, 0], [-r, 0, -stilt], [-r, h, -stilt], [-r, h, 0]) : gi.quad([r, 0, -stilt], [r, 0, 0], [r, h, 0], [r, h, -stilt])
      gi.use(...conch).barrel(0, h, -stilt / 2, r, stilt, { seg: 24 })
    }
    gi.solid = solid1
  })
}
/** map for a Painter on a conch: picture x along the arc at mid height, y up from the springing. Same frame as the apse chord centre (−Z outwards). */
export const conchMap = (r, h, z = 0, x = 0) => (u, v) => { const e = clamp(v / r, 0, PI / 2), a = u / (r * max(0.25, cos(min(e, 0.9)))), c = r * cos(e); return [x + c * sin(a), h + r * sin(e), z - c * cos(a)] }
/** map for a dome picture: origin at angle a0 (0 = +Z), y measured up from the springing along the meridian. The head points to the crown. */
export const domeMap = (r, h, a0, rise = 1) => (u, v) => { const e = v / r, c = r * cos(e), a = a0 + PI - u / (r * max(0.2, cos(e * 0.8))) + PI; return [c * sin(a), h + r * rise * sin(e), c * cos(a)] }
/** map for a roundel at the crown of a dome, seen from below with its top towards −Z (east). */
export const crownMap = (r, h, rise = 1) => (u, v) => { const q = hypot(u, v), a = q / r, s = q > 1e-6 ? sin(a) / q : 1 / r; return [-u * r * s, h + r * rise * cos(a), -v * r * s] }

// ------------------------------------------------------------------ marble walls and floors

const slabs = [M.proconnesian, M.verde, M.rosso, M.giallo, M.porphyry, M.blackmarble, M.marble]
/** One polished slab; twin slabs share the same piece of stone, mirrored, like sawn halves opened as a book. */
function slab(g, x0, x1, y0, y1, id, tint, seed, mirror, z) {
  const r = g.rand, q = random(seed)
  g.rand = q
  g.use(id, tint)
  const w = x1 - x0, h = y1 - y0
  g.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], mirror ? [[w, 0], [0, 0], [0, h], [w, h]] : [[0, 0], [w, 0], [w, h], [0, h]])
  g.rand = r
}
/**
 * Marble revetment on a wall face: local XY plane facing +Z, x from 0 to len, y0 to y1. holes: [{x0,x1,y0,y1}] are left out.
 * scheme: list of rows from the bottom { h (metres or fraction < 1 of what is left), w slab width, mats: [ids], tints }.
 */
export function revet(g, len, y0, y1, holes = [], { rows = null, z = 0.03, seed = 1, plinth = 0.28, bead = 0.05 } = {}) {
  if (g.level) return
  const solid = g.solid
  g.solid = false
  const H = y1 - y0 - plinth
  rows ??= [{ h: H * 0.3, w: 1.1, mats: [M.verde, M.rosso] }, { h: H * 0.12, w: 1.6, mats: [M.proconnesian] }, { h: H * 0.58, w: 0.95, mats: [M.proconnesian, M.rosso, M.proconnesian, M.verde] }]
  const cuts = [0, len]
  for (const o of holes) cuts.push(clamp(o.x0, 0, len), clamp(o.x1, 0, len))
  cuts.sort((a, b) => a - b)
  const spans = []
  for (let i = 0; i < cuts.length - 1; i++) if (cuts[i + 1] - cuts[i] > 0.02) spans.push([cuts[i], cuts[i + 1]])
  const free = (a, b, lo, hi) => { // vertical pieces of [lo,hi] outside holes over the span
    let list = [[lo, hi]]
    for (const o of holes) if (o.x0 < b - 0.01 && o.x1 > a + 0.01) list = list.flatMap(([p, q]) => (o.y1 <= p || o.y0 >= q ? [[p, q]] : [[p, min(q, o.y0)], [max(p, o.y1), q]].filter(([s, e]) => e - s > 0.03)))
    return list
  }
  let k = seed * 131
  for (const [a, b] of spans) for (const [p, q] of free(a, b, y0, y0 + plinth)) { g.use(M.proconnesian, 0xd8d2c6); fillet(g, a, b, p, q - p, 0, 0.075) }
  let y = y0 + plinth
  rows.forEach((row, ri) => {
    const h = row.h, top = min(y1, y + h)
    for (const [a, b] of spans) {
      const n = max(1, round((b - a) / row.w)), w = (b - a) / n
      for (let i = 0; i < n; i++) {
        const pair = floor(i / 2), id = row.mats[(pair + ri) % row.mats.length], tint = shadeOf(row.tint ?? 0xffffff, 0.93 + 0.1 * g.rand())
        for (const [p, q] of free(a, b, y, top - bead)) slab(g, a + i * w + 0.004, a + (i + 1) * w - 0.004, p, q, id, tint, k + pair * 17 + ri * 101, i % 2 === 1, z)
      }
      for (const [p, q] of free(a, b, top - bead, top)) { g.use(M.marble, 0xeee6d6); fillet(g, a, b, p, q - p, 0, z + 0.024) }
    }
    k += 977
    y = top
  })
  g.solid = solid
}
/** Slender column for screens, canopies and tombs: like P.column with a plainer capital, about a tenth of the size. */
export function slimColumn(m, name, { h, r, shaft = M.marble, tint = 0xffffff, cap = r * 2.3, base = r * 1.1, kind = 'corinthian', interior = false, stone = M.marble } = {}) {
  return need(m, name, () => m.proto(name, [0, 1, 2].map((l) => ({ far: [16, 70, 600][l], build: (g) => {
    const seg = [22, 10, 6][l], t = h - cap
    K.base(g.use(stone, 0xf2ede2), r, base, l, { seg, plinth: 2.75, bevel: 0.01 })
    g.use(shaft, tint).lathe(K.shaft(r, base, t, l, { n: [4, 2, 1][l] }), { seg, crease: 0.9 })
    g.at(0, t, 0, () => P.capital(g, r * 0.88, cap, kind, stone, l === 2 ? 2 : 1))
  } })), { shadow: 1, solid: 'cylinder', solidScale: 0.85, interior }))
}
/** Field of geometric marble floor with strips and roundels: rectangle x0..x1, z0..z1 at y. */
export function opusField(g, x0, z0, x1, z1, y, { strip = 0.22, mats = [M.verde, M.marble, M.porphyry], roundel = true, base = M.opus, tint = 0xffffff } = {}) {
  const flat = (a, b, c, d, id, t, h = 0.002) => g.use(id, t ?? 0xffffff).quad([a, y + h, d], [c, y + h, d], [c, y + h, b], [a, y + h, b])
  flat(x0, z0, x1, z1, M.marble, 0xe9e2d2)
  flat(x0 + strip, z0 + strip, x1 - strip, z1 - strip, mats[0], 0xffffff, 0.003)
  flat(x0 + strip * 1.7, z0 + strip * 1.7, x1 - strip * 1.7, z1 - strip * 1.7, base, tint, 0.004)
  if (!roundel) return
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = min(w, d) * 0.3
  const disc = (x, z, r, id, h, t = 0xffffff) => g.use(id, t).lathe([[r, 0], [0, 0.0001]], { x, y: y + h, z, seg: 28 })
  disc(cx, cz, R * 1.12, M.marble, 0.005, 0xf1eadb)
  disc(cx, cz, R, mats[2], 0.006)
  if (min(w, d) > 3) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = R * 0.36, px = cx + sx * (w / 2 - strip * 2 - q * 1.5), pz = cz + sz * (d / 2 - strip * 2 - q * 1.5); disc(px, pz, q * 1.15, M.marble, 0.005, 0xf1eadb); disc(px, pz, q, sx * sz > 0 ? M.verde : M.giallo, 0.006) }
}
/** Marble slab floor laid in rows with slight tilts and different tones, so that reflections break up like a real pavement. */
export function slabFloor(g, x0, z0, x1, z1, y, { a = 1.6, b = 0.9, mat = M.proconnesian, tint = 0xe9e2d4, vary = 0.12, tilt = 0.0025 } = {}) {
  const nz = max(1, round((z1 - z0) / b)), dz = (z1 - z0) / nz
  for (let j = 0; j < nz; j++) {
    const nx = max(1, round((x1 - x0) / a)), dx = (x1 - x0) / nx, off = j % 2 ? dx / 2 : 0
    for (let i = 0; i <= nx; i++) {
      const p = max(x0, x0 + i * dx - off), q = min(x1, x0 + (i + 1) * dx - off)
      if (q - p < 0.02) continue
      const h = () => y + (g.rand() - 0.5) * tilt * 2
      g.use(mat, shadeOf(tint, 1 - vary * g.rand()))
      g.quad([p + 0.003, h(), z0 + (j + 1) * dz - 0.003], [q - 0.003, h(), z0 + (j + 1) * dz - 0.003], [q - 0.003, h(), z0 + j * dz + 0.003], [p + 0.003, h(), z0 + j * dz + 0.003])
    }
  }
}

// ------------------------------------------------------------------ furniture

/** Hanging glass lamp on a chain of length drop. */
export function hangingLamp(m, name = 'glass-lamp', drop = 2) {
  return need(m, name, () => m.proto(name, [0, 1].map((l) => ({ far: l ? 200 : 14, build: (g) => {
    g.use(M.bronze, 0xd8b27c).lathe([[0.075, 0], [0.085, 0.01], [0.075, 0.02], [0.065, 0.01], [0.075, 0]], { seg: l ? 6 : 14 })
    g.use(M.marble, 0xffe9c0).lathe([[0.004, -0.14], [0.03, -0.1], [0.045, -0.02], [0.07, 0.06]], { seg: l ? 5 : 12 })
    g.use(M.flame, 0xffb45a).lathe([[0, 0.0], [0.013, 0.03], [0.009, 0.06], [0, 0.1]], { seg: l ? 4 : 8 })
    g.use(M.iron, 0x9a8a76)
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; g.tube([[0.075 * sin(a), 0.01, 0.075 * cos(a)], [0, 0.42, 0]], 0.004, { seg: 3, caps: false }) }
    g.tube([[0, 0.42, 0], [0, drop, 0]], 0.005, { seg: 3, caps: false })
  } })), { shadow: false, interior: true }))
}
/** Standing bronze candlestick with a lit candle, 1.5 m high. */
/** Ring of lamps hanging at x, y, z on a chain `drop` long. One ring for all sizes and one metre of chain, both scaled. */
export function hangRing(m, g, x, y, z, { r = 0.75, n = 12, drop = 4 } = {}) {
  need(m, `lamp-ring-${n}`, (nm) => P.polykandelon(m, nm, { r: 0.75, n, drop: 1.4 }))
  const k = r / 0.75
  put(m, g, `lamp-ring-${n}`, x, y, z, 0, { scale: k })
  if (drop > 1.4 * k) chain(m, g, x, y + 1.38 * k, z, y + drop)
}
/** Iron chain straight up from height y0 to y1. */
export function chain(m, g, x, y0, z, y1) {
  put(m, g, need(m, 'chain', (nm) => m.proto(nm, [{ far: 60, build: (q) => q.use(M.iron, 0x9a8a76).tube([[0, 0, 0], [0, 1, 0]], 0.009, { seg: 4, caps: false }) }], { interior: true })), x, y0, z, 0, { scale: [1, y1 - y0, 1] })
}
export function candlestick(m) {
  return need(m, 'candlestick', (n) => m.proto(n, [0, 1].map((l) => ({ far: l ? 200 : 16, build: (g) => {
    g.use(M.bronze, 0xd2a869)
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; g.tube([[0.05 * sin(a), 0.2, 0.05 * cos(a)], [0.14 * sin(a), 0.12, 0.14 * cos(a)], [0.21 * sin(a), 0.0, 0.21 * cos(a)]], 0.02, { seg: l ? 3 : 6 }) }
    g.lathe([[0.02, 0.14], [0.06, 0.18], [0.03, 0.24], [0.026, 0.55], [0.055, 0.6], [0.026, 0.66], [0.022, 1.08], [0.05, 1.12], [0.15, 1.16], [0.155, 1.18], [0.03, 1.18]], { seg: l ? 6 : 16 })
    g.use(M.marble, 0xf3dfae).cyl(0, 1.18, 0, 0.028, 0.32, { seg: l ? 5 : 10 })
    g.use(M.flame, 0xffb45a).lathe([[0, 1.5], [0.012, 1.525], [0.009, 1.56], [0, 1.6]], { seg: l ? 4 : 8 })
  } })), { shadow: 1, interior: true, solid: 'cylinder', solidScale: 0.6 }))
}
/** Chancel screen: posts with carved slabs, colonnettes with an architrave, open doors in the middle. Along X, centred, facing +Z. */
export function templon(m, g, w, { h = 2.9, slab: sh = 1.05, n = 4, door = 1.2, mat = M.marble, shaft = M.verde, beam = M.marble, curtain = null, solid = true, icons = false } = {}) {
  const r = 0.085, half = (w - door) / 2, per = max(1, round(n / 2)), d = half / per
  need(m, `templon-post-${h}`, (nm) => m.proto(nm, [0, 1].map((l) => ({ far: l ? 200 : 20, build: (q) => {
    q.use(mat, 0xf0e8d8).box(0, 0, 0, 0.24, sh + 0.02, 0.22, { bevel: l ? 0 : 0.012 })
    q.lathe([[0.115, sh], [0.12, sh + 0.05], [0.09, sh + 0.09]], { seg: l ? 8 : 20 })
    q.use(shaft).lathe([[r, sh + 0.09], [r * 0.88, h - 0.52]], { seg: l ? 8 : 20 })
    q.at(0, h - 0.54, 0, () => P.capital(q, r * 0.95, 0.24, 'byzantine', mat, l ? 2 : 1))
  } })), { shadow: 1, interior: true }))
  const xs = []
  for (let i = 0; i <= per; i++) xs.push(-w / 2 + i * d, w / 2 - i * d)
  for (const x of xs) put(m, g, `templon-post-${h}`, x, 0, 0)
  for (const s of [-1, 1]) for (let i = 0; i < per; i++) {
    const x = s * (door / 2 + (i + 0.5) * d), a = d - 0.24
    g.use(mat, 0xefe8d9).box(x, 0, 0, a, 0.1, 0.16, { bevel: 0.01 }).box(x, 0.1, 0, a, sh - 0.2, 0.07, { bevel: 0.006 }).box(x, sh - 0.12, 0, a, 0.12, 0.18, { bevel: 0.014 })
    for (const f of [0, PI]) g.at(x, 0.2, 0, f, () => {
      const W = a - 0.16, H = sh - 0.42
      g.use(M.carved, 0xf0e8d8).quad([-W / 2, 0, 0.042], [W / 2, 0, 0.042], [W / 2, H, 0.042], [-W / 2, H, 0.042])
      g.use(mat, 0xf4ecdd)
      for (const [cx, cy, ww, hh] of [[0, -0.03, W + 0.06, 0.03], [0, H, W + 0.06, 0.03], [-W / 2 - 0.015, 0, 0.03, H], [W / 2 + 0.015, 0, 0.03, H]]) g.box(cx, cy, 0.04, ww, hh, 0.03, { bevel: 0.006 })
      // Cross in a ring at the centre of the slab.
      const c = min(W, H) * 0.32
      g.at(0, H / 2, 0.05, () => { g.arch(0, 0, 0, c, 0.03, 0.03, { seg: 24, sweep: TAU }); for (const q of [0, PI / 2, PI, -PI / 2]) g.at(0, 0, 0, () => g.prismY([[-0.014, 0], [0.014, 0], [0.035, c * 0.95], [-0.035, c * 0.95]], 0.03), { roll: q }) })
    })
    if (curtain && i % 2 === 0) g.use(M.cloth, curtain).surf(16, 3, (u, v) => [x + (u - 0.5) * a * 0.96, lerp(sh + 0.04, h - 0.34, v), 0.035 * sin(u * PI * 9 + s) * (0.6 + 0.4 * (1 - v)) - 0.02])
  }
  // Architrave.
  g.use(beam, 0xf2ebdd).box(0, h - 0.3, 0, w + 0.24, 0.3, 0.26, { bevel: 0.012 })
  for (const f of [0, PI]) g.at(0, h - 0.27, 0, f, () => g.use(M.carved, 0xf4ecdd).quad([-w / 2, 0, 0.134], [w / 2, 0, 0.134], [w / 2, 0.24, 0.134], [-w / 2, 0.24, 0.134]))
  g.use(beam, 0xf2ebdd).box(0, h, 0, w + 0.34, 0.07, 0.38, { bevel: 0.02 })
  if (solid) g.collider(() => { for (const s of [-1, 1]) g.box(s * (door / 2 + half / 2), 0, 0, half + 0.1, h * 0.8, 0.22) })
}
/** Altar table with cloth, cross and candles under a canopy on four columns. size = canopy side. */
export function altar(m, g, { size = 2.6, h = 4.6, w = 1.5, d = 0.95, canopy = true, shaft = M.porphyry, roofMat = M.gilt, clothTint = 0x9b2b2f, dome = false } = {}) {
  g.use(M.marble, 0xefe7d8).box(0, 0, 0, w + 0.5, 0.14, d + 0.5, { bevel: 0.02 })
  g.use(M.cloth, clothTint).box(0, 0.14, 0, w, 0.92, d, { bevel: 0.02 })
  g.use(M.cloth, shadeOf(clothTint, 1.05))
  for (const f of [0, PI]) g.at(0, 0, 0, f, () => g.surf(26, 1, (u, v) => [(u - 0.5) * w, 0.16 + v * 0.9, d / 2 + 0.018 + 0.014 * sin(u * 60) * (1 - v)]))
  g.use(M.gilt)
  for (const f of [0, PI]) g.at(0, 0, f ? 0 : 0, f, () => { g.box(0, 0.94, d / 2 + 0.026, w, 0.07, 0.012); g.at(0, 0.34, d / 2 + 0.03, () => P.cross(g, 0.5, { t: 0.01 })) })
  g.at(0, 1.06, -d * 0.22, () => { g.use(M.gilt).lathe([[0.13, 0], [0.11, 0.03], [0.03, 0.06], [0.025, 0.12], [0.085, 0.145], [0.085, 0.16], [0, 0.16]], { seg: 12 }); g.at(0, 0.16, 0, () => P.cross(g, 0.55, { t: 0.025 })) })
  g.use(M.gilt, 0xf0d9b0).box(w * 0.22, 1.06, d * 0.12, 0.34, 0.07, 0.26, { bevel: 0.012 })
  g.collider(() => g.box(0, 0, 0, w + 0.1, 1.2, d + 0.1))
  if (!canopy) return
  const s = size / 2, ch = h * 0.62, nm = `ciborium-${shaft}`
  slimColumn(m, nm, { h: 2.6, r: 0.13, shaft, interior: true, cap: 0.34 })
  for (const x of [-s, s]) for (const z of [-s, s]) put(m, g, nm, x, 0, z, 0, { scale: [max(0.85, ch / 2.6), ch / 2.6, max(0.85, ch / 2.6)] })
  const o = [{ x: size / 2, y: 0, w: size - 0.4, h: 0.02, arch: 0.8 }]
  for (let q = 0; q < 4; q++) g.at(0, ch, 0, (q * PI) / 2, () => g.at(-size / 2, 0, s + 0.09, () => { g.use(roofMat).wall(size, 0, size * 0.44 + 0.12, 0.18, o, { caps: true }); g.sweep(P.prof('string', 0.14), [[-0.02, 0], [size + 0.02, 0]], { y: size * 0.44 + 0.1 }) }))
  const y = ch + size * 0.44 + 0.22, a = s + 0.12
  if (dome) g.use(roofMat).dome(0, y, 0, a * 0.98, { outside: true, seg: 24, rows: 8 })
  else for (let q = 0; q < 8; q++) { const A = (q / 8) * TAU, B = ((q + 1) / 8) * TAU, k = (t) => a / max(abs(sin(t)), abs(cos(t))); g.use(roofMat).tri([k(A) * sin(A), y, k(A) * cos(A)], [k(B) * sin(B), y, k(B) * cos(B)], [0, y + size * 0.55, 0]) }
  g.at(0, y + (dome ? a * 0.95 : size * 0.55), 0, () => { g.use(M.gilt).lathe([[0.17, -0.12], [0.15, -0.03], [0.09, 0], [0.12, 0.05], [0.09, 0.11], [0.09, 0.13], [0, 0.13]], { seg: 14 }); g.at(0, 0.13, 0, () => P.cross(g, 0.6)) })
}
/** Concentric benches for the clergy in an apse of radius r (−Z outwards from the chord centre), with a bishop's throne. */
export function synthronon(g, r, n = 3, { rise = 0.42, run = 0.55, mat = M.marble, throne = true, tint = 0xeae2d2, gap = 0 } = {}) {
  g.at(0, 0, 0, PI, () => {
    for (let i = 0; i < n; i++) {
      const R = r - (n - 1 - i) * run, y = (i + 1) * rise
      g.use(mat, shadeOf(tint, 0.95 + 0.05 * (i % 2)))
      g.lathe([[r + 0.02, y], [R - run + 0.03, y], [R - run, y - 0.02], [R - run, y - 0.09], [R - run + 0.05, y - 0.11], [R - run + 0.05, y - rise]].map(([a, b]) => [max(0.05, a), b]), { seg: 40, start: -PI / 2, sweep: PI, flip: false, crease: 0.4 })
    }
    g.collider(() => { for (let i = 0; i < n; i++) g.lathe([[r - (n - i) * run, i * rise], [r - (n - i) * run, (i + 1) * rise], [r, (i + 1) * rise]], { seg: 16, start: -PI / 2, sweep: PI, flip: true }) })
    if (throne) {
      const y = n * rise, z = r - 0.35
      g.use(mat, 0xf2ebdd).box(0, y, z - 0.1, 0.9, 0.42, 0.55, { bevel: 0.02 }).box(0, y, z + 0.2, 0.95, 1.25, 0.14, { bevel: 0.03 })
      for (const s of [-1, 1]) g.box(s * 0.42, y + 0.42, z - 0.08, 0.1, 0.28, 0.52, { bevel: 0.02 })
    }
  })
}
/** Pulpit on small columns with a stair on two sides (long axis along Z). panels: carved slabs in raised frames on the cheeks of the stairs. */
export function ambo(m, g, { h = 1.9, r = 1.15, shaft = M.verde, mat = M.marble, panels = false } = {}) {
  slimColumn(m, 'ambo-column', { h: h - 0.25, r: 0.11, shaft, cap: 0.26, interior: true })
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; put(m, g, 'ambo-column', r * 0.82 * sin(a), 0, r * 0.82 * cos(a)) }
  g.collidable(() => g.use(mat, 0xf0e8d9).lathe([[0, -0.25], [r * 0.95, -0.25], [r, -0.18], [r, -0.03], [r * 0.97, 0], [0, 0.001]], { y: h, seg: 32 }))
  for (const s of [-1, 1]) {
    // Curved parapets left and right.
    g.at(0, h, 0, (s * PI) / 2, () => { g.use(M.carved, 0xf1e9da).lathe([[r - 0.04, 0], [r - 0.04, 0.85]], { seg: 16, start: -0.95, sweep: 1.9 }); g.use(mat, 0xf1e9da).lathe([[r - 0.14, 0.85], [r - 0.14, 0]], { seg: 16, start: -0.95, sweep: 1.9, flip: false }).lathe([[r - 0.02, 0.8], [r + 0.02, 0.84], [r + 0.02, 0.92], [r - 0.16, 0.92], [r - 0.16, 0.8]], { seg: 16, start: -0.97, sweep: 1.94 }) })
    g.at(0, 0, s * (r - 0.1), s > 0 ? 0 : PI, () => {
      const n = 9, run = 0.27, w = 1.0
      g.at(0, 0, n * run, () => g.use(mat, 0xeae2d2).stairs(0, 0, 0, w, n, h / n, run, { bevel: 0 }))
      for (const q of [-1, 1]) {
        const x = q * (w / 2 + 0.05), z1 = n * run
        g.use(mat, 0xf1e9da)
        const pts = [[0, h * 0.12], [0, h + 0.86], [-0.12, h + 0.9], [-z1, 0.95], [-z1 - 0.05, 0], [-z1 + 0.3, 0]]
        g.at(x, 0, 0, PI / 2, () => g.prismY(pts, 0.1))
        g.collider(() => g.at(x, 0, 0, PI / 2, () => g.prismY(pts, 0.1)))
        if (panels && !g.level) for (const f of [-1, 1]) g.at(x, 0, 0, f > 0 ? PI / 2 : -PI / 2, () => {
          // Lower and upper edge of the cheek at t (0 at the platform, 1 at the foot of the stair)
          const X = (t) => -f * lerp(0.07, z1 + 0.02, t), lo = (t) => f * f * max(0.06, lerp(h * 0.12, 0, t)), hi = (t) => lerp(h + 0.88, 0.95, t)
          for (const [a, b, plain] of [[0, 0.46, false], [0.5, 0.94, true]]) {
            const quad = (e, z) => [[a, lo(a) + e, e], [b, lo(b) + e, -e], [b, hi(b) - e, -e], [a, hi(a) - e, e]].map(([t, y, k]) => [X(t) - f * k, y, z])
            const out = quad(0.03, 0.074), inn = quad(0.13, 0.074), back = quad(0.13, 0.055), T = (l) => (f > 0 ? l : l.slice().reverse())
            g.use(mat, 0xf4ecdd)
            for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(...T([out[j], out[i], inn[i], inn[j]])); g.quad(...T([inn[j], inn[i], back[i], back[j]])); const o2 = quad(0.03, 0.05); g.quad(...T([out[i], out[j], o2[j], o2[i]])) }
            g.use(plain ? M.carved : M.verde, plain ? 0xf0e8d8 : 0xffffff).quad(...T([back[1], back[0], back[3], back[2]]))
            if (!plain) g.at((X(a) + X(b)) / 2, (lo(a) + hi(b)) / 2 + 0.12, 0.06, () => { g.use(mat, 0xf6eedf).arch(0, 0, 0, 0.34, 0.045, 0.035, { seg: 28, sweep: TAU }); for (const e of [0, PI / 2, PI, -PI / 2]) g.at(0, 0, 0, () => g.prismY([[-0.02, 0], [0.02, 0], [0.055, 0.33], [-0.055, 0.33]], 0.035), { roll: e }) })
          }
          g.use(mat, 0xf1e9da) // rail along the top edge
          g.at(X(0.5), (hi(0) + hi(1)) / 2 + 0.03, -0.05, () => g.box(0, -0.04, 0, hypot(X(1) - X(0), hi(0) - hi(1)), 0.1, 0.17, { bevel: 0.025 }), { roll: atan2(hi(1) - hi(0), X(1) - X(0)) + (f > 0 ? PI : 0) })
        })
      }
    })
  }
}
/** Long wooden board (or iron bar) struck with a mallet to call the monks: hung between two posts under a little roof. */
export function semantron(g, { w = 2.4 } = {}) {
  g.use(M.timber)
  for (const s of [-1, 1]) g.box((s * w) / 2, 0, 0, 0.14, 2.5, 0.14, { bevel: 0.01 })
  g.box(0, 2.4, 0, w + 0.7, 0.14, 0.16, { bevel: 0.01 })
  g.use(M.planks, 0xd8c3a2).box(0, 1.35, 0, w * 0.8, 0.26, 0.07, { bevel: 0.015 })
  g.use(M.iron, 0x9a8a76)
  for (const s of [-1, 1]) g.tube([[s * w * 0.3, 1.6, 0], [s * w * 0.3, 2.42, 0]], 0.01, { seg: 4 })
  g.use(M.planks, 0xc9b08c)
  for (const s of [-1, 1]) g.quad(...(s > 0 ? [[-w / 2 - 0.5, 2.5, 0.6], [w / 2 + 0.5, 2.5, 0.6], [w / 2 + 0.5, 2.95, 0], [-w / 2 - 0.5, 2.95, 0]] : [[w / 2 + 0.5, 2.5, -0.6], [-w / 2 - 0.5, 2.5, -0.6], [-w / 2 - 0.5, 2.95, 0], [w / 2 + 0.5, 2.95, 0]]))
  g.quad([w / 2 + 0.5, 2.49, 0.6], [-w / 2 - 0.5, 2.49, 0.6], [-w / 2 - 0.5, 2.94, 0], [w / 2 + 0.5, 2.94, 0]).quad([-w / 2 - 0.5, 2.49, -0.6], [w / 2 + 0.5, 2.49, -0.6], [w / 2 + 0.5, 2.94, 0], [-w / 2 - 0.5, 2.94, 0])
  g.collider(() => { for (const s of [-1, 1]) g.box((s * w) / 2, 0, 0, 0.2, 2.5, 0.2) })
}
/** Slab-sided well head or fountain basin. */
export function wellhead(g, r = 0.55, h = 0.85) {
  g.use(M.marble, 0xe6dccb).lathe([[r * 1.12, 0], [r * 1.12, 0.1], [r, 0.14], [r, h - 0.14], [r * 1.12, h - 0.1], [r * 1.12, h], [r * 0.72, h], [r * 0.7, h - 0.05], [r * 0.7, 0.1], [0, 0.1]], { seg: 24, crease: 0.4 })
  g.collider(() => g.cyl(0, 0, 0, r * 1.1, h, { seg: 10 }))
}
/** Canopied fountain (phiale) of a monastery court. */
export function phiale(m, g, { r = 2, h = 3, n = 8, shaft = M.proconnesian, roofMat = M.lead } = {}) {
  const nm = slimColumn(m, `phiale-${h}`, { h, r: 0.14, shaft, cap: 0.34 })
  g.collidable(() => g.use(M.marble, 0xe8dfce).lathe([[r + 0.45, 0], [r + 0.45, 0.16], [0, 0.161]], { seg: 32 }))
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; put(m, g, nm, r * sin(a), 0.16, r * cos(a)); g.at(0, 0.16, 0, a + PI / n, () => g.use(M.marble, 0xece4d4).box(0, 0, r * cos(PI / n), 2 * r * sin(PI / n) - 0.3, 0.8, 0.1, { bevel: 0.015 })) }
  g.at(0, 0.16, 0, () => wellhead(g, 0.8, 0.9))
  const side = 2 * (r + 0.12) * sin(PI / n), ap = (r + 0.12) * cos(PI / n)
  for (let i = 0; i < n; i++) g.at(0, h + 0.16, 0, ((i + 0.5) / n) * TAU, () => g.at(-side / 2, 0, ap + 0.05, () => g.use(M.brick, 0xf0dccc).wall(side, 0, 1.15, 0.24, [{ x: side / 2, y: 0, w: side - 0.34, h: 0.05, arch: 1 }], { mats: { back: [M.plaster, 0xe8dcc6] } })))
  const P2 = ring(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = (r + 0.12) * 1.02; return [q * sin(a), q * cos(a)] }))
  const e = eaves(m, g, P2, h + 1.3, { rows: 1, closed: true })
  g.use(roofMat).lathe([[r * 0.8, e.y - 0.06], [r + 0.33, e.y - 0.06], [r + 0.33, e.y]], { seg: 32 })
  g.use(roofMat).dome(0, e.y - 0.02, 0, r + 0.32, { outside: true, seg: 32, rows: 8, rise: 0.72 })
  g.use(M.plaster, 0xe8dcc6).dome(0, h + 1.2, 0, r + 0.05, { seg: 24, rows: 6, rise: 0.7 })
  g.at(0, e.y + (r + 0.32) * 0.72, 0, () => P.cross(g, 0.8))
}
/** Timber roof truss proto spanning w (along X) with the given rise: tie beam, king post, rafters, struts. y = 0 is the wall plate. */
export function truss(m, name, w, rise, { s = 0.28, over = 0.4 } = {}) {
  return need(m, name, () => m.proto(name, [0, 1].map((l) => ({ far: l ? 400 : 25, build: (g) => {
    g.use(M.timber, 0xf0dcc4)
    const b = l ? 0 : 0.018
    g.box(0, -s * 0.5, 0, w + 0.5, s, s * 0.85, { bevel: b })
    const L = hypot(w / 2 + over, rise * (1 + (2 * over) / w)), a = atan2(rise, w / 2)
    for (const k of [-1, 1]) {
      g.at((k * w) / 4, rise / 2, 0, () => g.box(0, 0, 0, L, s * 0.85, s * 0.75, { bevel: b }), { roll: -k * a })
      g.at(k * w * 0.13, rise * 0.34, 0, () => g.box(0, -s * 0.3, 0, w * 0.3, s * 0.6, s * 0.6, { bevel: b }), { roll: k * -(PI / 2 - a) * 0.75 + k * 0.05 })
    }
    g.box(0, 0, 0, s * 0.8, rise, s * 0.8, { bevel: b })
  } })), { shadow: 1 }))
}

// ------------------------------------------------------------------ stairs, vaults, tombs

/**
 * Stair winding round a solid core in a rectangular well, going from corner 0 to corner 1, 2, 3, 0 …
 * corners: [[x, z] × 4] centre points of the landings in walking order. flights: [steps…]. Rises from y0 to y1.
 */
export function wellStair(g, corners, w, y0, y1, flights, { mat = M.marble, tint = 0xd9d0c0, slab = 0.22, core = true, wall = M.brick, m = null, lamp = 9 } = {}) {
  const W = w + 0.16 // ends of the steps are built into the walls
  const rise = (y1 - y0) / flights.reduce((a, b) => a + b, 0)
  let y = y0
  const landing = (c, h) => g.collidable(() => g.use(mat, tint).box(c[0], h - slab + 0.003, c[1], W, slab, W))
  const light = (k, h) => { // a glass lamp over every second landing and at the top
    if (!m || g.level || (k % 2 && k < flights.length)) return
    const c = corners[k % 4]
    put(m, g, hangingLamp(m), c[0], h + 2.3, c[1], 0, { solid: false })
    lampAt(m, g, c[0], h + 2.3, c[1], lamp)
  }
  flights.forEach((n, i) => {
    const a = corners[i % 4], b = corners[(i + 1) % 4], L = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], run = (L - w) / n
    if (i) landing(a, y)
    light(i, y)
    g.at(a[0] + (d[0] * w) / 2, y, a[1] + (d[1] * w) / 2, atan2(-d[0], -d[1]), () => {
      g.use(mat, tint).stairs(0, 0, 0, W, n, rise, run, { side: false, bevel: 0.01 })
      const H = n * rise, Z = -n * run
      g.use(M.plasterWorn, 0xe5d8c2).quad([-W / 2, -slab, 0], [-W / 2, H - slab, Z], [W / 2, H - slab, Z], [W / 2, -slab, 0])
    })
    y += n * rise
  })
  landing(corners[flights.length % 4], y1)
  light(flights.length, y1)
  if (core) {
    const xs = corners.map((c) => c[0]), zs = corners.map((c) => c[1])
    const a = min(...xs) + w / 2, b = max(...xs) - w / 2, c = min(...zs) + w / 2, d = max(...zs) - w / 2
    g.collidable(() => g.use(wall).box((a + b) / 2, y0, (c + d) / 2, b - a, y1 - y0 + 2.6, d - c))
  }
}
/** Groin vault bay as an instance (w along x, d along z, springing at y = 0). */
export function vaultBay(m, w, d, rise, [mat, tint] = [M.goldmosaic, 0xffffff], seg = 6) {
  const name = `groin-${w.toFixed(2)}-${d.toFixed(2)}-${rise.toFixed(2)}-${mat}-${tint}`
  return need(m, name, () => m.proto(name, [{ far: 40, build: (g) => g.use(mat, tint).groin(0, 0, 0, w, d, { seg, rise }) }, { far: 130, build: (g) => g.use(mat, tint).groin(0, 0, 0, w, d, { seg: 3, rise }) }], { shadow: 1, interior: true }))
}
/** Imperial sarcophagus with a ridged lid and corner acroteria: length along x. */
export function sarcophagus(m, mat = M.porphyry, { l = 2.6, w = 1.35, h = 1.5, lid = 0.75, cross: cr = true, tint = 0xffffff } = {}) {
  const name = `sarcophagus-${mat}-${l}-${h}`
  return need(m, name, () => m.proto(name, [0, 1].map((lv) => ({ far: lv ? 400 : 30, build: (g) => {
    const b = lv ? 0 : 0.03
    g.use(M.marble, 0xded6c8).box(0, 0, 0, l + 0.5, 0.24, w + 0.5, { bevel: b })
    g.use(mat, tint).box(0, 0.24, 0, l + 0.16, 0.16, w + 0.16, { bevel: b }).box(0, 0.4, 0, l, h - 0.4, w, { bevel: b }).box(0, h, 0, l + 0.2, 0.16, w + 0.2, { bevel: b })
    const L = l / 2 + 0.08, W = w / 2 + 0.08, y = h + 0.16
    g.quad([-L, y, W], [L, y, W], [L, y + lid, 0], [-L, y + lid, 0]).quad([L, y, -W], [-L, y, -W], [-L, y + lid, 0], [L, y + lid, 0]).tri([L, y, W], [L, y, -W], [L, y + lid, 0]).tri([-L, y, -W], [-L, y, W], [-L, y + lid, 0])
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.at(sx * (L - 0.13), y - 0.02, sz * (W - 0.13), () => g.lathe([[0.15, 0], [0.17, 0.2], [0.1, 0.36], [0, 0.42]], { seg: lv ? 6 : 12 }))
    if (cr) for (const f of [0, PI]) g.at(0, 0, 0, f, () => {
      const r = min(0.36, h * 0.28)
      g.at(0, (h + 0.4) / 2, w / 2 + 0.012, () => { g.arch(0, 0, 0, r, 0.05, 0.05, { seg: lv ? 12 : 28, sweep: TAU }); for (const q of [0, PI / 2, PI, -PI / 2]) g.at(0, 0, 0, () => g.prismY([[-0.03, 0], [0.03, 0], [0.065, r], [-0.065, r]], 0.05), { roll: q }) })
      if (!lv) for (const s of [-1, 1]) g.box(s * (l * 0.33), 0.52, w / 2, l * 0.2, h - 0.68, 0.035, { bevel: 0.015 })
    })
  } })), { shadow: 1, solid: 'box', solidScale: 0.96 }))
}

/** Full column in two pieces: the shaft and a capital that all columns of the model with the same order share. Place it with put(). */
export function column(m, name, { h, r, kind = 'corinthian', cap = r * (kind === 'ionic' ? 1.5 : 2.5), impost = 0, interior = false, stone = M.marble, ...o }) {
  // An ionic capital carries its impost in one piece: here only the cushion, the block above it is the impost.
  const low = kind === 'ionic' && impost ? r * 0.95 : cap, y = h - cap - impost, H = low < cap ? 1 : 2.84, top = `capital-${kind}${low < cap ? '-low' : ''}-${stone}`
  need(m, top, () => m.proto(top, [0, 1, 3].map((l, i) => ({ far: [18, 60, 900][i], build: (g) => P.capital(g, 1, H, kind, stone, l) })), { shadow: 1, interior }))
  return need(m, name, () => {
    P.column(m, name, { h: y, r, cap: 0, kind: 'none', stone, interior, ...o })
    const p = m.protos.get(name), l = p.lods
    l[1].far = 60
    l[2].far = 900
    p.extra = [{ name: top, y, scale: [r * 0.88, low / H, r * 0.88] }]
    const flat = kind === 'cistern' || impost + cap - low < r * 0.3
    if (impost) p.extra.push({ name: need(m, `impost-${flat ? 'plain-' : ''}${stone}`, (n) => m.proto(n, [0, 1, 3].map((q, i) => ({ far: [18, 60, 900][i], build: (g) => P.imposed(g.use(stone, 0xf0eadd), 1, 1, q, flat) })), { shadow: 1, interior })), y: y + low, scale: [r, h - y - low, r] })
  })
}
/** One painted figure (or anything) on the inside of a dome, as a piece to be turned round the axis. draw(painter) with y up the meridian. */
export function onDome(m, name, r, draw, { rise = 1, q = 0.6, edge = 0.4, lift = 0.012 } = {}) {
  return piece(m, name, { far: 1e9, plain: 0, interior: true, shadow: false }, (g) => draw(new Painter(g, { map: domeMap(r, 0, 0, rise), edge, q, lift })))
}

// ------------------------------------------------------------------ age

/** Nothing old is true: bends the finished model by a few centimetres with a slow noise. Same field for walls, pieces and colliders. */
export function settle(m, amp = 0.02, size = 7, seed = 3) {
  const r = random(seed), k = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => [r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1), r() * TAU]))
  const f = (c, x, y, z) => { let s = 0; for (const [a, b, d, p] of k[c]) s += sin((x * a + y * b + z * d) * (TAU / size) * 0.7 + p); return (s / 3) * amp }
  const move = (a, i) => { const x = a[i], y = a[i + 1], z = a[i + 2], e = min(1, max(0, y) / 3); a[i] = x + f(0, x, y, z) * (0.3 + 0.7 * e); a[i + 1] = y + f(1, x, y, z) * 0.7 * e; a[i + 2] = z + f(2, x, y, z) * (0.3 + 0.7 * e) }
  for (const p of m.parts) for (let i = 0; i < p.g.pos.length; i += 3) move(p.g.pos, i)
  for (const c of m.colliders) for (let i = 0; i < c.pos.length; i += 3) move(c.pos, i)
  for (const p of m.protos.values()) for (const q of p.instances) { const v = [q.m[3], q.m[7], q.m[11]]; move(v, 0); q.m[3] = v[0]; q.m[7] = v[1]; q.m[11] = v[2] }
}
export { M, P }

// ------------------------------------------------------------------ frames, plain walls, rooms

/** The same model seen from a building placed at x, y, z and turned by yaw: parts, stops, zones and volumes given in its own frame. */
export function frame(m, { x = 0, y = 0, z = 0, yaw = 0, tag = '' } = {}) {
  const f = Object.create(m), c = cos(yaw), s = sin(yaw), at = (px, pz) => [x + px * c + pz * s, z - px * s + pz * c]
  f.part = (name, options, build) => {
    if (typeof options === 'function') [options, build] = [{}, options]
    m.part(tag + name, options, (g) => g.at(x, y, z, yaw, () => build(g)))
    return f
  }
  f.volume = (a, b, cell) => {
    const p = rect(a[0], a[2], b[0], b[2]).map(([px, pz]) => at(px, pz)), X = p.map((q) => q[0]), Z = p.map((q) => q[1])
    m.volume([min(...X), y + a[1], min(...Z)], [max(...X), y + b[1], max(...Z)], cell)
    return f
  }
  f.zone = (title, poly, y0, y1) => (m.zone(title, poly.map(([px, pz]) => at(px, pz)), y0 === undefined ? undefined : y + y0, y1 === undefined ? undefined : y + y1), f)
  f.stop = (id, o) => { const [px, pz] = at(o.x, o.z); m.stop(id, { ...o, x: px, y: y + (o.y ?? 0), z: pz, yaw: (o.yaw ?? 0) - yaw }); return f }
  f.at = (px, pz) => [...at(px, pz), y]
  f.tree = (kind, px, pz, h, py, turn) => { const [a, b] = at(px, pz); (m.more.trees ??= []).push(py === undefined ? [kind, a, b, h] : [kind, a, b, h, y + py, (turn ?? 0) + yaw]); return f }
  return f
}
/** Runs build in the frame of a wall seen from its outer side, x growing to the right from 0. side: 'n' −X, 's' +X, 'e' −Z, 'w' +Z. */
export function face(g, side, X, a, b, build) {
  if (side === 's') return g.at(X, 0, b, PI / 2, () => build(b - a))
  if (side === 'n') return g.at(X, 0, a, -PI / 2, () => build(b - a))
  if (side === 'e') return g.at(b, 0, X, PI, () => build(b - a))
  return g.at(a, 0, X, 0, () => build(b - a))
}
const OUT = { n: [-1, 0], s: [1, 0], e: [0, -1], w: [0, 1] }
/**
 * A plain rectangular building: cells, halls, wings. Box x0…x1, z0…z1 (outer faces), walls h high and t thick, doors and windows per side
 * { n: [o…], s, e, w } with x measured from the left end as seen from outside, roof 'x' | 'z' (gable along that axis), 'n'|'s'|'e'|'w' (falls that way) or null.
 */
export function house(m, name, o) {
  shell(m, name, { far: o.far ?? 220 }, (g) => houseInto(m, g, o))
  const { x0, z0, x1, z1, y = 0, h, roof: R = 'x', over, mat, tint, roofFar } = o
  if (R) roofOver(m, name + '-roof', R, x0, z0, x1, z1, y + h, roofRise(o), { over, mat, tint, far: roofFar })
}
const roofRise = ({ x0, x1, z0, z1, roof: R = 'x', rise }) => { const X = x1 - x0, Z = z1 - z0; return rise ?? (R === 'x' ? Z : R === 'z' ? X : 0) * 0.23 + ({ n: X, s: X, e: Z, w: Z }[R] ?? 0) * 0.3 }
/** The walls, floor and ceiling of house(), drawn into g (for use inside a piece). */
export function houseInto(m, g, { x0, z0, x1, z1, h, t = 0.55, y = 0, open = {}, wall = [M.rubble, 0xe9dcc8], inner = [M.plasterWorn, 0xeadfca], roof: R = 'x', rise = null, floor = [M.paving, 0xe5d8c4], floors = [], ceiling = [M.planks, 0xc2a888], mat = M.rooftile, frames = true, arches = true, glass = true, teeth = true } = {}) {
  const X = x1 - x0, Z = z1 - z0, up = roofRise({ x0, x1, z0, z1, roof: R, rise })
  const top = { // top line of each wall under the roof
    x: { n: [[0, h], [Z / 2, h + up], [Z, h]], s: [[0, h], [Z / 2, h + up], [Z, h]] },
    z: { e: [[0, h], [X / 2, h + up], [X, h]], w: [[0, h], [X / 2, h + up], [X, h]] },
    n: { s: [[0, h + up], [Z, h + up]], e: [[0, h + up], [X, h]], w: [[0, h], [X, h + up]] }, s: { n: [[0, h + up], [Z, h + up]], e: [[0, h], [X, h + up]], w: [[0, h + up], [X, h]] },
    e: { w: [[0, h + up], [X, h + up]], n: [[0, h], [Z, h + up]], s: [[0, h + up], [Z, h]] }, w: { e: [[0, h + up], [X, h + up]], n: [[0, h + up], [Z, h]], s: [[0, h], [Z, h + up]] },
  }[R] ?? {}
  g.at(0, y, 0, () => {
    for (const [s, X0, a, b] of [['n', x0, z0, z1], ['s', x1, z0, z1], ['e', z0, x0, x1], ['w', z1, x0, x1]]) face(g, s, X0, a, b, (len) => {
      const list = open[s] ?? [], line = top[s], doors = list.filter((o) => o.y < 0.3), wins = list.filter((o) => o.y >= 0.3), solid = g.solid
      if (solid) g.collider(() => g.wall(len, 0, line ? 0 : h, t, doors, { topline: line, seg: 4 }))
      g.solid = false
      g.use(...wall).wall(len, 0, line ? 0 : h, t, g.level === 2 ? doors : list, { topline: line, mats: { front: wall, back: inner }, seg: g.level ? 5 : 10, caps: false })
      if (g.level) darkWindows(g, wins)
      else {
        if (arches) for (const o of list) if (o.arch) voussoirs(g, o, { w: 0.24 })
        for (const o of wins) {
          sill(g, o)
          if (o.shut) g.at(o.x, o.y, -0.16, () => g.use(M.planks, 0xa98c6c).box(0, 0, 0, o.w, o.h, 0.04, { bevel: 0 }))
          else if (glass && o.glass !== false) glaze(m, g, [o], -t * 0.5, { cell: 0.2 })
        }
        for (const o of doors) if (frames) g.at(o.x, o.y, 0, () => { if (!o.arch) doorframe(g, o.w, o.h, { depth: t, f: 0.2, crown: false }); if (o.leaf !== false) { if (abs(o.leaf ?? 1.3) < 0.05) doorBack(g, o.w, o.h, -t * 0.6, M.planks, 0x8a7050); g.at(0, 0, -t * 0.6, () => P.doors(g, o.w, o.h, { open: o.leaf ?? 1.3 })) } })
      }
      g.solid = solid
    })
    if (floor && g.level !== 2) g.use(...floor).quad([x0 + t, 0.01, z1 - t], [x1 - t, 0.01, z1 - t], [x1 - t, 0.01, z0 + t], [x0 + t, 0.01, z0 + t])
    if (g.level !== 2) for (const f of [...floors, ...(ceiling ? [h - 0.02] : [])]) {
      g.use(...(ceiling ?? [M.planks]))
      g.quad([x0 + t, f - 0.12, z0 + t], [x1 - t, f - 0.12, z0 + t], [x1 - t, f - 0.12, z1 - t], [x0 + t, f - 0.12, z1 - t])
      g.quad([x0 + t, f, z1 - t], [x1 - t, f, z1 - t], [x1 - t, f, z0 + t], [x0 + t, f, z0 + t])
      const long = X > Z, n = round((long ? X : Z) / 0.9), s = g.solid
      g.solid = false
      g.use(M.timber, 0xd9c2a4)
      for (let i = 1; i < n; i++) long ? g.box(x0 + (i * X) / n, f - 0.32, (z0 + z1) / 2, 0.16, 0.2, Z - t, { bevel: 0 }) : g.box((x0 + x1) / 2, f - 0.32, z0 + (i * Z) / n, X - t, 0.2, 0.16, { bevel: 0 })
      g.solid = s
    }
    if (R && !ceiling && g.level !== 2) { // boards on the underside of an open roof
      const q = g.solid, a = h - 0.02, b = h + up - 0.02, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
      g.solid = false
      g.use(M.planks, 0xb89a78)
      if (R === 'x') g.quad([x0, b, cz], [x1, b, cz], [x1, a, z1], [x0, a, z1]).quad([x0, a, z0], [x1, a, z0], [x1, b, cz], [x0, b, cz])
      else if (R === 'z') g.quad([x0, a, z0], [cx, b, z0], [cx, b, z1], [x0, a, z1]).quad([cx, b, z0], [x1, a, z0], [x1, a, z1], [cx, b, z1])
      else { const k = { n: [a, b, b, a], s: [b, a, a, b], e: [a, a, b, b], w: [b, b, a, a] }[R]; g.quad([x0, k[0], z0], [x1, k[1], z0], [x1, k[2], z1], [x0, k[3], z1]) }
      g.collider(() => g.quad([x0, b, z0], [x1, b, z0], [x1, b, z1], [x0, b, z1]))
      g.solid = q
    }
    if (!R) g.use(mat === M.rooftile ? M.plaster : mat).quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0])
    else if (teeth) for (const s of { x: ['e', 'w'], z: ['n', 's'] }[R] ?? [R]) {
      const side = s === 'n' || s === 's'
      face(g, s, { n: x0, s: x1, e: z0, w: z1 }[s], side ? z0 : x0, side ? z1 : x1, (len) => eaves(m, g, [[0, 0], [len, 0]], h - 0.32, { rows: 1 }))
    }
  })
}
/** Tiled gable ('x', 'z') or lean-to ('n', 's', 'e', 'w' = the low side) over a box, walls ending at y. */
export function roofOver(m, name, R, x0, z0, x1, z1, y, up, { over = 0.4, mat = M.rooftile, tint = 0xffffff, far = 1500, near = 70 } = {}) {
  const o = over, e = 0.06
  let slopes, ridges = []
  if (R === 'x') {
    const c = (z0 + z1) / 2, k = up / (c - z0), lo = y - o * k + e, hi = y + up + e
    slopes = [[[x0 - o, lo, z1 + o], [x1 + o, lo, z1 + o], [x1 + o, hi, c], [x0 - o, hi, c]], [[x1 + o, lo, z0 - o], [x0 - o, lo, z0 - o], [x0 - o, hi, c], [x1 + o, hi, c]]]
    ridges = [[[x0 - o, hi + 0.03, c], [x1 + o, hi + 0.03, c]]]
  } else if (R === 'z') {
    const c = (x0 + x1) / 2, k = up / (c - x0), lo = y - o * k + e, hi = y + up + e
    slopes = [[[x1 + o, lo, z1 + o], [x1 + o, lo, z0 - o], [c, hi, z0 - o], [c, hi, z1 + o]], [[x0 - o, lo, z0 - o], [x0 - o, lo, z1 + o], [c, hi, z1 + o], [c, hi, z0 - o]]]
    ridges = [[[c, hi + 0.03, z0 - o], [c, hi + 0.03, z1 + o]]]
  } else {
    const w = OUT[R][0] ? x1 - x0 : z1 - z0, k = up / w, lo = y - o * k + e, hi = y + up + 0.08 * k + e
    slopes = [R === 's' ? [[x1 + o, lo, z1 + o], [x1 + o, lo, z0 - o], [x0 - 0.08, hi, z0 - o], [x0 - 0.08, hi, z1 + o]]
      : R === 'n' ? [[x0 - o, lo, z0 - o], [x0 - o, lo, z1 + o], [x1 + 0.08, hi, z1 + o], [x1 + 0.08, hi, z0 - o]]
      : R === 'w' ? [[x0 - o, lo, z1 + o], [x1 + o, lo, z1 + o], [x1 + o, hi, z0 - 0.08], [x0 - o, hi, z0 - 0.08]]
      : [[x1 + o, lo, z0 - o], [x0 - o, lo, z0 - o], [x0 - o, hi, z1 + 0.08], [x1 + o, hi, z1 + 0.08]]]
  }
  roof(m, name, slopes, { mat, ridges, tint, far, near })
}

/**
 * A whole building written with m.part() packed into two pieces, so that it can stand at many places: `name` the outside in four levels of detail,
 * `name-in` everything marked interior. make(m) gets a stand-in for the model and may return measurements, which are handed back.
 */
export function bundle(m, name, make, { far = 80, plain = 330, end = 1440, sky = true } = {}) {
  const list = [], f = Object.create(m)
  f.part = (n, o, build) => { if (typeof o === 'function') [o, build] = [{}, o]; list.push({ near: 0, far: 1e9, ...o, build }); return f }
  f.volume = f.stop = f.zone = f.hole = f.extra = () => f
  const info = make(f), draw = (d, inside) => (g) => {
    const level = g.level, solid = g.solid
    for (const p of list) if (!!p.interior === inside && p.near <= d && d < p.far) { g.level = level; g.solid = !!p.solid; p.build(g) }
    g.level = level
    g.solid = solid
  }
  piece(m, name, { far, plain, end, sky: sky ? draw(3000, false) : null }, (g) => draw([10, 150, 700][g.level || 0], false)(g))
  if (list.some((p) => p.interior)) piece(m, name + '-in', { interior: true, plain: 0, far: 90 }, draw(10, true))
  return info
}
