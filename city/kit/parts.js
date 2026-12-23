// Shared architectural parts. Functions taking `g` draw in the current frame, functions taking `m` register a proto.
import { M } from './materials.js'
import { PI, TAU, abs, clamp, cos, hypot, lerp, max, min, pow, sin, smooth, sqrt } from './geom.js'
import * as C from './columns.js'
import { carving, drawCarving } from './carving.js'

/** Moulding sections for g.sweep: [out, up] from bottom to top, for a unit height; scale with prof(). */
export const profiles = {
  // Deep classical crown: fascia, ovolo, corona, cyma.
  cornice: [[0, 0], [0.12, 0], [0.12, 0.1], [0.17, 0.12], [0.26, 0.22], [0.3, 0.3], [0.32, 0.36], [0.62, 0.38], [0.62, 0.58], [0.66, 0.6], [0.7, 0.68], [0.78, 0.8], [0.88, 0.88], [0.92, 0.9], [0.92, 1], [0, 1.02]],
  // Byzantine string course: splay and fillet.
  string: [[0, 0], [0.1, 0], [0.16, 0.12], [0.62, 0.58], [0.7, 0.62], [0.7, 1], [0, 1.02]],
  base: [[0, 0], [0.6, 0], [0.6, 0.34], [0.55, 0.4], [0.58, 0.5], [0.52, 0.62], [0.34, 0.68], [0.24, 0.78], [0.22, 0.9], [0, 1]],
  architrave: [[0, 0], [0.1, 0], [0.1, 0.26], [0.17, 0.28], [0.17, 0.56], [0.25, 0.58], [0.25, 0.82], [0.32, 0.86], [0.42, 0.95], [0.42, 1], [0, 1]],
  coping: [[0, 0], [0.4, 0], [0.42, 0.5], [0.36, 0.8], [0, 1]],
}
export const prof = (name, h, out = h) => profiles[name].map(([a, b]) => [a * out, b * h])

/** One acanthus leaf growing up +Y from the origin and curling over towards +Z. */
export function acanthus(g, w, h, curl = 0.3, detail = 1) {
  const nu = detail > 1 ? 14 : 6, nv = detail > 1 ? 14 : 6
  const point = (u, v, lift) => {
    const a = (u - 0.5) * 2, lobes = 0.8 + 0.2 * abs(sin(v * PI * 4.2 + abs(a) * 0.8))
    const wide = w * 0.5 * pow(sin(PI * clamp(v * 0.86 + 0.13, 0, 1)), 0.62) * lobes
    const bend = pow(v, 2.6), y = h * (v - 0.2 * pow(v, 6) - 0.12 * smooth(0.86, 1, v)), z = h * curl * bend
    const rib = 0.05 * h * (1 - abs(a)) * (1 - v * 0.6), flute = 0.018 * h * cos(a * PI * 5 + v * 5) * (1 - abs(a) * 0.5)
    return [a * wide, y - pow(abs(a), 2) * h * 0.06 * v, z + rib + flute - abs(a) * abs(a) * h * 0.07 + lift]
  }
  g.surf(nu, nv, (u, v) => point(u, v, 0))
  if (detail > 1) g.surf(nu, nv, (u, v) => point(u, v, -0.035 * h * (1 - v * 0.4)), { flip: true })
}
/**
 * Kinds of capitals and where the city had them. All are carved by tools/carve after the pieces that survive (see kit/carving.js):
 * corinthian   two rows of large-toothed acanthus, about 400–520: streets, forums, reused pieces everywhere
 * fine         the same with fine-toothed acanthus: state monuments around 400–450 (Golden Gate, column of Marcian)
 * composite    Theodosian composite: eggs and large volutes over fine-toothed leaves (Stoudios, forum basilicas)
 * windblown    composite with leaves turned aside by the wind, later fifth century
 * cistern      Corinthian left unfinished: leaves only blocked out
 * basket       bowl under openwork, sixth century       fold        eight-lobed, Sts Sergius and Bacchus
 * polyeuktos   vase and palmettes on a pyramid          impost      cross and vines on a trapezoid, sixth century
 * byzantine    shallow impost capital with feathered leaves and interlace, ninth to eleventh century
 * ionic        ionic cushion; when taller than 1.5 r it carries its impost in the same piece      doric       plain
 * none         nothing: the capital is a piece of its own, placed on the shaft by the caller
 */
const CARVED = { corinthian: 'corinthian', fine: 'fine', composite: 'composite', windblown: 'blown', cistern: 'cistern', basket: 'basket', fold: 'fold', polyeuktos: 'polyeuktos', impost: 'impost', byzantine: 'middle' }
/** Capital standing on y = 0, lower radius r, height h. kinds: above. level 0 near, 1 middle, 2 and 3 outlines for the distance. */
export function capital(g, r, h, kind = 'corinthian', mat = M.marble, level = 0) {
  if (kind === 'none') return g
  g.use(mat, 0xf6f1e6)
  if (kind === 'doric') {
    if (level > 1) return g.lathe([[r * 0.6, 0], [r, 0], [r * 1.36, h * 0.6], [r * 1.36, h * 0.66]], { seg: 8 }).box(0, h * 0.66, 0, r * 2.9, h * 0.34, r * 2.9)
    return g.lathe([[r * 0.6, 0], [r, 0], [r * 1.05, h * 0.08], [r * 1.05, h * 0.16], [r * 1.01, h * 0.2], [r * 1.1, h * 0.36], [r * 1.24, h * 0.5], [r * 1.35, h * 0.58], [r * 1.38, h * 0.64], [r * 1.34, h * 0.67], [r, h * 0.67]], { seg: level ? 16 : 32, crease: 0.7 }).box(0, h * 0.66, 0, r * 2.9, h * 0.34, r * 2.9, { bevel: level ? 0 : 0.01 })
  }
  if (kind === 'ionic') {
    const low = h > r * 1.5 ? min(h * 0.42, r) : h
    drawCarving(g, 'ionic', level, [r, low, r])
    return h > low ? g.at(0, low, 0, () => imposed(g, r, h - low, level)) : g
  }
  if (!CARVED[kind]) throw new Error('Unknown capital: ' + kind)
  return drawCarving(g, CARVED[kind], level, [r, h / carving(CARVED[kind]).H, r])
}
/** Impost block in the current material: 1.25 r half width below, 1.75 r above, h high, a ring with a cross on every side. plain: without carving. */
export function imposed(g, r, h, level = 0, plain = h < r * 0.3) {
  if (!plain) return drawCarving(g, 'block', level, [r, h / carving('block').H, r])
  const a = r * 1.25, b = r * 1.75
  if (level > 1) return g.box(0, 0, 0, b * 1.9, h, b * 1.9)
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.quad([-a, 0, a], [a, 0, a], [b * 0.98, h * 0.72, b * 0.98], [-b * 0.98, h * 0.72, b * 0.98]))
  return g.quad([-a, 0, -a], [a, 0, -a], [a, 0, a], [-a, 0, a]).box(0, h * 0.72, 0, b * 2, h * 0.28, b * 2, { bevel: level ? 0 : min(0.012, h * 0.05) })
}
/**
 * Column proto with base, shaft (entasis, astragals) and capital: total height h, shaft radius r at the foot.
 * options: shaft material and tint, capital kind, plinth false, collar (bronze rings, as in Hagia Sophia), impost block height.
 */
export function column(m, name, { h, r, shaft = M.marble, tint = 0xffffff, kind = 'corinthian', cap = r * (kind === 'ionic' ? 1.5 : 2.5), base = r * 1.05, collar = false, impost = 0, flutes = 0, interior = false, stone = M.marble } = {}) {
  const build = (level) => (g) => {
    const seg = [36, 16, 8][level], sh = h - base - cap - impost
    g.use(stone, 0xf2ede2)
    C.base(g, r, base, level, { seg })
    g.use(shaft, tint)
    const line = C.shaft(r, base, base + sh, level)
    if (flutes && !level) {
      // fluted body between the plain foot and neck
      const a = base + r * 0.26, b = base + sh - r * 0.34
      g.lathe(line.filter(([, y]) => y <= a + 1e-6), { seg, crease: 0.9 }).lathe(line.filter(([, y]) => y >= b - 1e-6), { seg, crease: 0.9 })
      g.surf(flutes * 6, 10, (u, v) => C.ringPoint(u, C.fluted(u, r * (1 - 0.14 * pow((lerp(a, b, v) - base) / sh, 1.8)), flutes), lerp(a, b, v)))
    } else g.lathe(line, { seg, crease: 0.9 })
    if (collar && level < 2) {
      g.use(M.bronze, 0xd9b27a)
      for (const y of [base + r * 0.05, base + sh - r * 0.3]) g.lathe([[r * 1.02, 0], [r * 1.13, r * 0.04], [r * 1.13, r * 0.2], [r * 1.02, r * 0.24]], { y, seg })
    }
    const low = kind === 'ionic' && impost ? min(cap, r * 0.95) : cap, top = h - base - sh - low // only one block over an ionic cushion
    g.at(0, base + sh, 0, () => capital(g, r * 0.88, low, kind, stone, level && level * 2 - 1))
    if (impost) g.at(0, h - top, 0, () => imposed(g.use(stone, 0xf0eadd), r, top, level && level * 2 - 1, kind === 'cistern' || impost < r * 0.3))
  }
  return m.proto(name, [{ far: 18, build: build(0) }, { far: 90, build: build(1) }, { build: build(2) }], { shadow: 1, solid: 'cylinder', solidScale: 0.85, interior })
}

/**
 * Glazed window filling an opening (same o as in g.wall, drawn at depth z): stone or plaster grille with small panes.
 * frame > 0 adds a raised surround; bars > 0 adds that many stone mullions.
 */
export function glazing(g, o, z = -0.25, { bars = 0, frame = 0, mat = M.marble } = {}) {
  const W = o.w / 2, top = (x) => o.y + o.h + (o.arch ? W * o.arch * sqrt(max(0, 1 - (x / W) ** 2)) : 0)
  const n = o.arch ? 14 : 1, line = []
  for (let i = 0; i <= n; i++) line.push([lerp(W, -W, i / n), top(lerp(W, -W, i / n))])
  g.use(M.window)
  for (const flip of [false, true]) g.shape([[o.x - W, o.y], [o.x + W, o.y], ...line.map(([x, y]) => [o.x + x, y])], [], (a, b) => [a, b, z + (flip ? -0.02 : 0.02)], flip)
  g.use(mat, 0xf2ecdf)
  for (let i = 1; i <= bars; i++) {
    const x = -W + (o.w * i) / (bars + 1)
    g.box(o.x + x, o.y, z, 0.12, top(x) - o.y, 0.16, { bevel: 0.012 })
  }
  if (bars) g.box(o.x, o.y + o.h - 0.06, z, o.w, 0.12, 0.17, { bevel: 0.012 })
  if (frame) {
    g.box(o.x, o.y - frame, 0.03, o.w + frame * 3, frame, 0.14, { bevel: 0.012 })
    if (o.arch) g.arch(o.x, o.y + o.h, 0.02, W, frame, 0.1, { seg: 16, rise: o.arch })
    for (const s of [-1, 1]) g.box(o.x + s * (W + frame / 2), o.y, 0.02, frame, o.h, 0.1, { bevel: 0.01 })
  }
}
/** Double door in the local XY plane, hinged at ±w/2, standing on y = 0. open in radians (0 = shut). Collides only when nearly shut. */
export function doors(g, w, h, { open = 1.35, mat: given = M.bronze, tint = 0xc9a070, panels = 4, thick = 0.09 } = {}) {
  // The scan of bronze is blotched like rust on large leaves: they take the calmer worn gilding, darkened to brown metal.
  const mat = given === M.bronze ? M.gilt : given, wood = mat === M.planks || mat === M.timber, soft = given === M.bronze ? 0.74 : 1
  const by = (k) => [16, 8, 0].reduce((c, b) => c | (min(255, ((tint >> b) & 255) * soft * k) << b), 0)
  // Frame rubbed bright by hands, panels a little darker, edges in between.
  // Shut leaves leave a hair of light at the hinges and between them: a dark board within closes it.
  if (Math.abs(open) < 0.05) g.use(mat, by(0.5)).box(0, -0.03, 0, w + 0.05, h + 0.07, thick * 0.3, { bevel: 0 })
  const bright = by(1.06), dark = by(wood ? 0.86 : 0.8), core = thick * 0.42, L = w / 2 - 0.01
  const sw = clamp(L * 0.15, 0.06, 0.19), rail = min(sw * 1.05, (h / panels) * 0.2), rise = clamp(L * 0.034, 0.018, 0.038)
  const ph = (h - 0.04 - rail) / panels, pw = L - sw * 2, nail = clamp(L * 0.02, 0.011, 0.024)
  /** Low pyramid with sloping sides from half size a to b, standing d proud of z. */
  const boss = (x, y, z, f, ax, ay, bx, by1, d) => {
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]], o = p.map(([i, k]) => [x + i * f * ax, y + k * ay, z]), t = p.map(([i, k]) => [x + i * f * bx, y + k * by1, z + f * d])
    for (let i = 0; i < 4; i++) g.quad(o[i], o[(i + 1) % 4], t[(i + 1) % 4], t[i])
    g.quad(...t)
  }
  for (const s of [-1, 1])
    g.at((s * w) / 2, 0, 0, s * open, () => {
      const x = (-s * L) / 2, y0 = 0.02, H = h - 0.04
      g.use(mat, dark).box(x, y0, 0, L, H, core, { skip: 'leftrighttopbottom' })
      // Stiles and rails, proud of the panels on both faces and with a small bevel that catches the light.
      const T = core + rise * 2
      g.use(mat, bright)
      for (const k of [-1, 1]) g.box(x + (k * (L - sw)) / 2, y0, 0, sw, H, T, { bevel: 0.007 })
      for (let i = 0; i <= panels; i++) g.box(x, y0 + i * ph, 0, L - sw * 1.9, rail, T - 0.004, { bevel: 0.007, skip: 'leftright' })
      for (const f of [-1, 1]) {
        const z = (f * core) / 2, face = (f * T) / 2
        for (let i = 0; i < panels; i++) {
          const y = y0 + rail + i * ph + (ph - rail) / 2, a = pw / 2, b = (ph - rail) / 2, m = min(a, b) * 0.16
          // Raised field inside a sunk margin.
          g.use(mat, dark)
          boss(x, y, z, f, a - m, b - m, a - m * 1.75, b - m * 1.75, rise * 0.55)
          if (wood) continue
          // A cross with flared arms, on a stepped foot in the lowest row but one.
          const r = min(a, b) * 0.6, up = min(b * 0.66, r * 1.35), zz = z + f * rise * 0.55, c0 = r * 0.1, c1 = r * 0.24, q = rise * 0.6
          g.use(mat, bright)
          const arm = (dx, dy, len) => {
            const p = [[-c0, 0], [c0, 0], [c1, len], [-c1, len]].map(([e, l]) => [x + f * (e * dy + l * dx), y + r * 0.12 + l * dy - e * dx])
            const o = p.map(([u, v]) => [u, v, zz]), t = p.map(([u, v]) => [u, v, zz + f * q])
            g.quad(...t)
            for (const k of [1, 2, 3]) g.quad(o[k], o[(k + 1) % 4], t[(k + 1) % 4], t[k])
          }
          arm(1, 0, r * 0.82), arm(-1, 0, r * 0.82), arm(0, 1, up * 0.9), arm(0, -1, up * 1.06)
        }
        // Nail heads: on every crossing of the frame and between.
        g.use(mat, by(1.16))
        for (let i = 0; i <= panels; i++)
          for (const k of wood ? [-0.84, -0.5, -0.17, 0.17, 0.5, 0.84] : [-1, -0.5, 0, 0.5, 1]) boss(x + (k * (L - sw)) / 2, y0 + i * ph + rail / 2, face, f, nail, nail, nail * 0.45, nail * 0.45, nail * 0.8)
        if (!wood) for (let i = 0; i < panels; i++) for (const k of [-1, 1]) boss(x + (k * (L - sw)) / 2, y0 + rail / 2 + (i + 0.5) * ph, face, f, nail, nail, nail * 0.45, nail * 0.45, nail * 0.8)
        // Ring handle on a round plate near the meeting edge.
        const hx = x - s * (L - sw) * 0.5, hy = clamp(h * 0.3, 1.0, 1.35), R = clamp(L * 0.075, 0.05, 0.085)
        g.use(wood ? M.iron : mat, wood ? 0xb0a498 : by(1.2))
        g.at(hx, hy, face, f > 0 ? 0 : PI, () => {
          g.at(0, 0, 0, 0, () => g.lathe([[R * 0.8, 0], [R * 0.72, 0.008], [R * 0.42, 0.012], [R * 0.3, 0.03], [0, 0.036]], { seg: 10, crease: 0.9 }), { pitch: PI / 2 })
          g.tube(Array.from({ length: 12 }, (_, i) => [R * sin((i / 12) * TAU), -R * 0.95 + R * cos((i / 12) * TAU), 0.03]), 0.008, { seg: 5, closed: true })
        })
      }
      if (open < 0.5) g.collider(() => g.box(x, 0, 0, L, h, thick))
    })
}
/** Carved marble parapet slab between posts along X, length len, standing on y = 0. */
export function parapet(g, len, { h = 1.05, t = 0.14, every = 2.1, mat = M.marble, tint = 0xf3eee3 } = {}) {
  const n = max(1, Math.round(len / every)), w = len / n
  g.use(mat, tint)
  for (let i = 0; i <= n; i++) g.box(-len / 2 + i * w, 0, 0, 0.2, h * 1.04, t * 1.5, { bevel: 0.015 })
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * w
    g.box(x, 0, 0, w - 0.2, h * 0.94, t * 0.6, { bevel: 0.008 })
    for (const f of [-1, 1]) {
      const a = w - 0.5, b = h * 0.66
      g.at(x, h * 0.14, f * t * 0.3, f > 0 ? 0 : PI, () => {
        g.with(M.carved, tint, () => g.quad([-a / 2, 0, 0.012], [a / 2, 0, 0.012], [a / 2, b, 0.012], [-a / 2, b, 0.012]))
        for (const [cx, cy, W, H] of [[0, -0.03, a + 0.08, 0.035], [0, b, a + 0.08, 0.035], [-a / 2 - 0.02, 0, 0.035, b], [a / 2 + 0.02, 0, 0.035, b]]) g.box(cx, cy, 0.012, W, H, 0.035, { bevel: 0.008 })
      })
    }
  }
  g.box(0, h * 0.94, 0, len + 0.1, h * 0.1, t * 1.7, { bevel: 0.02 })
  g.collider(() => g.box(0, 0, 0, len, h * 1.05, t * 1.5))
}
/** Free-standing cross with flared arms, height h, foot at the origin. */
export function cross(g, h, { mat = M.gilt, tint = 0xffffff, t = h * 0.07 } = {}) {
  g.use(mat, tint)
  const c = h * 0.62, w = h * 0.045
  for (const [a, L] of [[0, h - c], [PI / 2, h * 0.3], [-PI / 2, h * 0.3], [PI, c]])
    g.at(0, c, 0, () => g.prismY([[-w, 0], [w, 0], [w * 2.3, L], [-w * 2.3, L]], t), { roll: a })
}
/** Bronze ring of glass oil lamps hung by chains: centre at the origin, chains rise to `drop`. Registers proto + lamps via placeLamp. */
export function polykandelon(m, name, { r = 0.7, n = 12, drop = 6 } = {}) {
  const build = (level) => (g) => {
    const seg = level ? 14 : 40
    g.use(M.bronze, 0xd8b27c)
    for (const [q, w] of [[r, 0.05], [r * 0.42, 0.035]]) g.lathe([[q - w, -0.012], [q + w, -0.012], [q + w, 0.012], [q - w, 0.012], [q - w, -0.012]], { seg, crease: 0.3 })
    for (let i = 0; i < 6; i++) g.at(0, 0, 0, (i * PI) / 3, () => g.box(0, -0.008, r * 0.7, 0.03, 0.016, r * 0.56))
    g.use(M.iron, 0x9a8a76)
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3
      g.tube([[r * sin(a), 0, r * cos(a)], [0, r * 1.7, 0]], 0.007, { seg: level ? 3 : 5, caps: false })
    }
    g.tube([[0, r * 1.7, 0], [0, drop, 0]], 0.009, { seg: level ? 3 : 5, caps: false })
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU
      g.at(r * sin(a), 0, r * cos(a), () => {
        g.use(M.marble, 0xfff0d2).lathe([[0.004, -0.12], [0.022, -0.09], [0.035, 0], [0.05, 0.05]], { seg: level ? 5 : 12 })
        g.use(M.flame, 0xffb45a).lathe([[0, 0.02], [0.012, 0.045], [0.009, 0.075], [0, 0.115]], { seg: level ? 4 : 8 })
      })
    }
  }
  return m.proto(name, [{ far: 14, build: build(0) }, { far: 200, build: build(1) }], { shadow: 1, interior: true })
}
export function placeLamp(m, name, x, y, z, { n = 12, yaw = 0 } = {}) {
  m.instance(name, x, y, z, yaw)
  m.lamp(x, y + 0.05, z, n)
}
