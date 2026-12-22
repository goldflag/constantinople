// Ships of about AD 1000, as prototypes that src/world/ships.js puts on the water. Bow towards −Z, y = 0 is the waterline.
// Dromon: two-masted bireme of about 31 m with 25 oars per bank and side, a spur above the water, a bronze siphon for liquid
//   fire under the forecastle and a wooden castle by the mainmast (Pryor & Jeffreys, The Age of the ΔΡΟΜΩΝ, 2006).
// Chelandion: the lighter galley, one bank of oars, used for horses and men.
// Merchantmen: the 15.6 m × 5.2 m flat-floored Serçe Limanı ship (c. 1025) with two lateen sails, and the smaller round-hulled
//   coasters of the harbour of Theodosius (Yenikapı YK 1, YK 12) with one. Quarter rudders; no stern rudder before the 13th century.
import { M } from '../kit/materials.js'
import { PI, abs, clamp, cos, lerp, max, min, pow, random, round, sin } from '../kit/geom.js'

const WOOD = [M.planks, 0xc9a983], DARK = [M.timber, 0xa88f72], PITCH = [M.timber, 0x4a4038], ROPE = [M.reed, 0xc8b592], SAIL = 0xe9ddc2, RED = 0x9c3b2a

/** Shape of a hull. u 0 (bow) … 1 (stern), v 0 (keel) … 1 (rail). */
function shape({ L, B, D, F, bow, stern, p = 2.6, e = 0.36, rakeB = 1.4, rakeS = 1.1, w = 0 }) {
  const half = (u) => { const t = abs(2 * u - 1), k = u > 0.5 ? p * 0.92 : p; return (B / 2) * pow(max(0, 1 - pow(t, k)), 0.62) + w }
  const rail = (u) => F + bow * pow(max(0, 0.42 - u) / 0.42, 2.2) + stern * pow(max(0, u - 0.62) / 0.38, 2.2)
  const keel = (u) => { const t = abs(2 * u - 1); return -D + (D + rail(u) * 0.55) * pow(t, 9) }
  const at = (u, v, s = 1, inset = 0) => {
    const y = lerp(keel(u), rail(u), v), x = max(0, half(u) * pow(max(0, v), e) - inset)
    const z = (u - 0.5) * L - rakeB * pow(max(0, 1 - 2 * u), 5) * v + rakeS * pow(max(0, 2 * u - 1), 5) * v
    return [x * s, y, z]
  }
  const vAt = (u, y) => clamp((y - keel(u)) / (rail(u) - keel(u)), 0, 1)
  return { L, B, half, rail, keel, at, vAt }
}
const line = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))

/** Planking outside and in, rails, wales, stem and stern posts. deck: height above water, or null for an open boat. */
function hull(g, S, q, { deck = null, paint = null, wales = [0.72, 0.86], floor = -0.1, tint = 0xc9a983 }) {
  const nu = [44, 20, 9][q], nv = [9, 5, 2][q], ends = (u) => u // more stations at the ends come from the shape itself
  const wet = (u) => S.vAt(u, 0.16)
  for (const s of [-1, 1]) {
    const skin = (v0, v1, n) => g.surf(nu, n, (u, v) => S.at(ends(u), lerp(v0(u), v1(u), v), s), { flip: s > 0, uv: (u, v) => [lerp(v0(u), v1(u), v) * S.B * 0.75, u * S.L] })
    g.use(...PITCH)
    skin(() => 0, wet, max(1, nv >> 1))
    g.use(M.planks, tint)
    skin(wet, paint ? () => 0.87 : () => 1, nv)
    if (paint) (g.use(M.planks, paint), skin(() => 0.87, () => 1, 1))
    if (q === 2) continue
    // Inside of the bulwark, or of the whole boat
    const low = (u) => S.vAt(u, deck ?? floor)
    g.use(M.planks, 0xb39a7c)
    g.surf(nu, deck === null ? 5 : 1, (u, v) => S.at(u, lerp(low(u), 1, v), s, 0.09), { flip: s < 0, uv: (u, v) => [v * 2, u * S.L] })
    g.use(...DARK)
    g.tube(line(nu, (u) => S.at(u, 1, s, 0.04)), 0.075, { seg: q ? 4 : 6 })
    for (const w of wales) g.tube(line(nu, (u) => { const a = S.at(u, w, s); return [a[0] + s * 0.02, a[1], a[2]] }), 0.065, { seg: q ? 4 : 6 })
  }
  // Keel, stem and sternpost in one curve
  g.use(...DARK).tube(line([26, 14, 6][q], (t) => (t < 0.5 ? S.at(0.004, 1 - t * 2) : S.at(0.996, t * 2 - 1))).map((a) => [0, a[1], a[2]]), 0.13, { seg: q ? 4 : 6 })
  const y = deck ?? floor, inner = (u) => S.at(u, S.vAt(u, y), 1, 0.09)[0]
  g.use(...(deck === null ? [M.planks, 0x9d8568] : [M.planks, 0xd2bb98])).surf(nu, q ? 1 : 4, (u, v) => { const a = lerp(0.02, 0.98, u), z = S.at(a, S.vAt(a, y))[2]; return [inner(a) * (2 * v - 1), y + (q ? 0 : 0.03 * (1 - pow(2 * v - 1, 2))), z] }, { uv: (u, v) => [v * S.B, u * S.L] })
}
/** Ribs and rowing benches of open boats. */
function ribs(g, S, { floor, step = 0.55, benches = [] }) {
  g.use(M.timber, 0xb79c7b)
  const n = round((S.L * 0.86) / step)
  for (let i = 0; i <= n; i++) {
    const u = lerp(0.07, 0.93, i / n), lo = S.vAt(u, floor)
    for (const s of [-1, 1]) g.tube(line(5, (t) => S.at(u, lerp(lo, 0.97, t), s, 0.12)), 0.04, { seg: 4 })
  }
  for (const u of benches) { const y = S.rail(u) - 0.3, x = S.at(u, S.vAt(u, y), 1, 0.12)[0], z = S.at(u, 0.5)[2]; g.use(M.planks, 0xcfb48f).box(0, y, z, x * 2, 0.05, 0.26, { bevel: 0.01 }) }
}
const rope = (g, a, b, r = 0.018, sag = 0, seg = 3) => g.use(...ROPE).tube(line(sag ? 8 : 1, (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]), r, { seg, caps: false })
/** Steering oars on both quarters. */
function rudders(g, S, q, { u = 0.88, h = 2.6 } = {}) {
  for (const s of [-1, 1]) {
    const a = S.at(u, 1, s), x = a[0] + s * 0.16, top = [x, a[1] + h * 0.42, a[2] - 0.5], foot = [x + s * 0.12, -h * 0.42, a[2] + 0.75]
    g.use(...DARK).tube([top, [lerp(top[0], foot[0], 0.55), lerp(top[1], foot[1], 0.55), lerp(top[2], foot[2], 0.55)], foot], 0.075, { seg: q ? 4 : 7 })
    const m = [lerp(top[0], foot[0], 0.62), lerp(top[1], foot[1], 0.62), lerp(top[2], foot[2], 0.62)], blade = (dz, t) => [lerp(m[0], foot[0], t), lerp(m[1], foot[1], t) + dz * 0.38, lerp(m[2], foot[2], t) + dz]
    for (const f of [0.03, -0.03]) { const p = [blade(-0.12, 0), blade(0.22, 0.1), blade(0.34, 1), blade(-0.16, 1.05)].map((c) => [c[0] + f, c[1], c[2]]); g.use(M.planks, 0x9f8564).poly(f > 0 ? p : p.reverse()) }
    if (q === 0) g.box(x - s * 0.12, a[1] - 0.12, a[2], 0.34, 0.16, 0.3, { bevel: 0.02 })
  }
}
/**
 * Mast with a lateen yard. set: 0 furled, ±1 sail drawn with its belly to that side. z: foot of the mast, H: height above y,
 * Y: length of the yard, foot: height of the lower corner.
 */
function rig(g, S, q, { z, y, H, Y, foot, set = 0, tint = SAIL, stripe = null, seed = 1 }) {
  const k0 = clamp(Y / 14, 0.42, 1), r = (0.011 * H + 0.05) * k0, R = random(seed)
  const mast = (t) => [0, lerp(y, y + H, t), z - H * 0.09 * t]
  g.use(...DARK).tube(line(4, mast), r, { seg: q === 2 ? 4 : 9, end: r * 0.6 })
  const head = mast(0.965), side = set || 1, off = side * (r + 0.1)
  // The yard hangs from the masthead at about two fifths of its length and slopes down to the bow.
  const slope = set ? 0.86 : 0.42, hang = set ? head : mast(0.5), front = 0.4 * Y, back = 0.6 * Y
  const yard = (t) => { const k = lerp(-front, back, t); return [off, hang[1] - 0.15 + k * sin(slope) - 0.012 * k * k * 0.5, hang[2] + k * cos(slope)] }
  g.use(...DARK).tube(line(q === 2 ? 2 : 10, yard), (0.085 + Y * 0.0022) * k0, { seg: q === 2 ? 4 : 7, end: 0.06 * k0 })
  if (set) {
    const clew = [off + side * 0.5, foot, z + Y * 0.46], tack = yard(0.02), peak = yard(0.985), n = [22, 12, 5][q]
    const cloth = (u, v) => {
      // u along the yard, v from the yard down to the loose corner
      const a = [lerp(tack[0], peak[0], u), yard(lerp(0.02, 0.985, u))[1], lerp(tack[2], peak[2], u)], t = v * (0.94 + 0.06 * u), c = [0, 1, 2].map((k) => lerp(a[k], clew[k], t))
      const belly = sin(PI * clamp(v, 0, 1) * 0.92 + 0.08) * (0.35 + 0.65 * sin(PI * clamp(u * 0.9 + 0.06, 0, 1))) * Y * 0.115
      c[0] += side * (belly + 0.05 * sin(u * 31) * (1 - v) * (1 - v))
      return c
    }
    for (const f of [false, true]) {
      g.use(M.cloth, tint)
      g.surf(n, n, cloth, { flip: f, uv: (u, v) => [u * Y * (1 - v * 0.5), v * Y * 0.7] })
    }
    if (stripe && q < 2) for (const s of [0, 1]) { g.use(M.cloth, stripe); g.surf(n, 1, (u, v) => { const c = cloth(u, 0.3 + v * 0.06); return [c[0] + (s ? 0.012 : -0.012), c[1], c[2]] }, { flip: !!s }) }
    if (q === 0) for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const u = i / 9; g.use(M.cloth, 0xcbbd9e).tube(line(12, (v) => { const c = cloth(u, v * 0.985); return [c[0] + s * 0.012, c[1], c[2]] }), 0.012, { seg: 3, caps: false }) } // seams
    if (q < 2) rope(g, clew, S.at(0.9, 1, side, 0), 0.022)
  } else {
    // Sail bundled along the yard
    const n = q === 2 ? 4 : 26, w = line(n, (t) => k0 * (0.1 + 0.19 * pow(sin(PI * clamp(t * 0.9 + 0.05, 0, 1)), 0.7) * (0.85 + R() * 0.3)))
    g.use(M.cloth, tint).surf(q === 2 ? 4 : 9, n, (u, v) => { const c = yard(lerp(0.05, 0.95, v)), k = w[round(v * n)] * (1 + (q ? 0 : 0.12 * sin(v * 95))), a = u * 2 * PI; return [c[0] + k * 0.8 * cos(a), c[1] - 0.12 * k0 + k * sin(a), c[2]] }, { uv: (u, v) => [u * 1.4, v * Y] })
    if (q === 0) for (let i = 1; i < 16; i++) { const t = lerp(0.05, 0.95, i / 16), c = yard(t); g.use(...ROPE).tube(line(8, (u) => [c[0] + 0.25 * k0 * cos(u * 6.28), c[1] - 0.12 * k0 + 0.27 * k0 * sin(u * 6.28), c[2]]), 0.014 * k0, { seg: 3, caps: false }) }
  }
  if (q === 2) return
  // Shrouds, halyard, forestay
  const u0 = z / S.L + 0.5
  for (const s of [-1, 1]) for (const d of q ? [0.05] : [-0.02, 0.03, 0.08]) rope(g, head, S.at(clamp(u0 + d, 0.05, 0.95), 1, s, 0), 0.018 * k0)
  rope(g, head, [0, S.rail(0.03) - 0.1, S.at(0.04, 1)[2]], 0.022 * k0)
  rope(g, head, [0.1, y + 0.4, z + 0.6], 0.016 * k0)
  if (q === 0) { g.use(...DARK).box(0, y + H * 0.965, head[2], r * 2.4, 0.3 * k0, r * 2.8, { bevel: 0.03 }); rope(g, yard(0.02), S.at(0.06, 1), 0.016); rope(g, yard(0.98), S.at(0.95, 1), 0.016, set ? 0.5 : 0.2) }
}
/** Sweeps held level just above the water. */
function oars(g, S, q, { n, u0, u1, y, out, len, dip, tint = 0xc6a780 }) {
  if (q === 2) {
    // From afar a bank of oars is a comb of thin blades
    n = n >> 1
  }
  for (let i = 0; i < n; i++) {
    const u = lerp(u0, u1, i / (n - 1)), v = S.vAt(u, y), z = S.at(u, v)[2]
    for (const s of [-1, 1]) {
      const x = S.at(u, v, s)[0], a = [x - s * 0.5, y + 0.12, z], b = [x + s * out, y - dip, z + 0.25], seg = q ? 3 : 5
      g.use(M.planks, tint).tube([a, [lerp(a[0], b[0], 0.86), lerp(a[1], b[1], 0.86), lerp(a[2], b[2], 0.86)]], 0.045, { seg, end: 0.032, caps: false })
      const c = [lerp(a[0], b[0], 0.84), lerp(a[1], b[1], 0.84), lerp(a[2], b[2], 0.84)], h = 0.1
      for (const f of [0, 1]) { const p = [[c[0], c[1], c[2] - 0.035], [b[0], b[1], b[2] - h], [b[0], b[1], b[2] + h], [c[0], c[1], c[2] + 0.035]].map((k) => [k[0], k[1] + (f ? 0.012 : -0.012), k[2]]); g.poly((s > 0) === !!f ? p.reverse() : p) }
      if (q === 0) g.use(M.timber, 0x3a2c22).ball(x + s * 0.01, y + 0.06, z, 0.1, { seg: 6, sy: 1.1 })
    }
  }
}
/** Amphorae standing in rows. */
export function jar(g, x, y, z, h, tint, q = 0) {
  const r = h * 0.29
  g.use(M.terracotta, tint).lathe([[0, 0], [r * 0.6, h * 0.04], [r, h * 0.3], [r * 0.96, h * 0.55], [r * 0.4, h * 0.78], [r * 0.27, h * 0.84], [r * 0.34, h]], { x, y, z, seg: q ? 5 : 9, crease: 0.6 })
  if (q) return
  for (const s of [-1, 1]) g.tube([[x + s * r * 0.3, y + h * 0.93, z], [x + s * r * 0.78, y + h * 0.9, z], [x + s * r * 0.8, y + h * 0.62, z]], h * 0.028, { seg: 4, caps: false })
}
const bale = (g, x, y, z, w, h, d, tint, yaw = 0) => g.at(x, y, z, yaw, () => { g.use(M.cloth, tint).box(0, 0, 0, w, h, d, { bevel: min(w, h, d) * 0.22 }); g.use(...ROPE); for (const k of [-0.25, 0.25]) { g.box(k * w, -0.005, 0, 0.03, h + 0.01, d + 0.012); g.box(0, -0.005, k * d, w + 0.012, h + 0.01, 0.03) } })

function galley(g, q, { L, B, banks, castle, siphon, set = 0, shields, tint, moored = false }) {
  const S = shape({ L, B, D: 0.95, F: 1.55, bow: 0.95, stern: 1.5, p: 5.2, e: 0.42, rakeB: 1.2, rakeS: 2.2 }), deck = 1.05, bench = banks === 2 ? 25 : 23
  hull(g, S, q, { deck, paint: RED, wales: [0.55, 0.68, 0.86], tint })
  if (moored) { if (q < 2) for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const x = s * (0.62 + 0.11 * (i % 5)), y = deck + 0.44 + 0.1 * ((i / 5) | 0), z = -L * 0.26 + ((i * 7) % 15) * 0.55; g.use(M.planks, 0xd0b48d).tube([[x, y, z], [x, y, z + 5.2]], 0.045, { seg: q ? 3 : 5, end: 0.032 }) } } // oars taken in
  else if (banks === 2) oars(g, S, q, { n: bench, u0: 0.19, u1: 0.8, y: 0.52, out: 3.1, len: 4.6, dip: 0.36 })
  if (!moored) oars(g, S, q, { n: bench, u0: 0.18, u1: 0.79, y: 1.42, out: 4, len: 5.6, dip: 0.98, tint: 0xd0b48d })
  // Spur: above the water, made to ride up over an enemy's oars
  const nose = S.at(0.01, 0.62)
  g.use(...DARK).tube([[0, nose[1], nose[2] + 0.6], [0, nose[1] + 0.1, nose[2] - 1.4], [0, nose[1] + 0.32, nose[2] - 3]], 0.19, { seg: q ? 5 : 9, end: 0.09 })
  g.use(M.bronze, 0xd8b070).cyl(0, nose[1] + 0.32 - 0.14, nose[2] - 3.05, 0.13, 0.28, { seg: q ? 5 : 10, top: 0.1 })
  // Stern ornament: planks that curl up and forward
  for (const s of [-1, 1]) g.use(M.timber, 0xb58e62).tube(line(q ? 6 : 14, (t) => { const a = t * 2.5; return [s * (0.42 - 0.2 * t), S.rail(1) - 0.2 + 1.55 * sin(a * 0.62), S.at(0.985, 1)[2] + 0.5 * sin(a) - 0.95 * t * t] }), 0.1, { seg: q ? 4 : 7, end: 0.05 })
  if (q === 2) { rig(g, S, q, { z: 2, y: deck, H: 10, Y: 17, foot: 2.4, set }); rig(g, S, q, { z: -L * 0.27, y: deck, H: 8, Y: 13, foot: 2.4, set }); return }
  // Benches of the upper bank and the gangway between them
  if (q === 0) for (let i = 0; i < bench; i++) { const u = lerp(0.19, 0.8, i / (bench - 1)), z = S.at(u, 1)[2], x = S.half(u) - 0.2; for (const s of [-1, 1]) g.use(M.planks, 0xbfa27c).box((s * (x + 0.55)) / 2, deck + 0.34, z + 0.3, x - 0.6, 0.05, 0.24, { bevel: 0.008 }) }
  g.use(M.planks, 0xb1966f).box(0, deck + 0.02, 0, 0.9, 0.1, L * 0.66)
  // Shields hung along the rail
  if (shields) { const n = q ? 0 : bench * 2, r = random(5); for (let i = 0; i < n; i++) { const u = lerp(0.17, 0.81, i / (n - 1)), s = i % 2 ? 1 : -1, a = S.at(u, 0.97, s); g.at(a[0] + s * 0.1, a[1] - 0.05, a[2], (s * PI) / 2, () => { g.use(M.plaster, r.pick([0x9c3b2a, 0x35506b, 0xcaa04a, 0x5a6b3c, 0xb9ab8f])); g.at(0, 0, 0, 0, () => g.lathe([[0.36, 0], [0.3, 0.05], [0.09, 0.09], [0.09, 0.13], [0, 0.16]], { seg: 14, crease: 0.9 }), { pitch: PI / 2 }) }) } }
  // Forecastle; below it the siphon looks out over the spur
  const zf = -L * 0.42, wf = S.half(0.1) * 1.55
  g.use(M.planks, 0xc4a67f).box(0, deck + 1.55, zf, wf, 0.1, 3.4, { bevel: 0.01 })
  g.use(...DARK)
  for (const x of [-1, 1]) for (const z of [-1.5, 0, 1.5]) g.box((x * wf) / 2 - x * 0.08, deck, zf + z, 0.13, 2.45, 0.13, { bevel: 0.01 })
  for (const x of [-1, 1]) { g.use(M.planks, x > 0 ? 0xa94a35 : 0xa04431).box((x * wf) / 2, deck + 1.65, zf, 0.06, 0.8, 3.4); g.use(...DARK).box((x * wf) / 2, deck + 2.45, zf, 0.12, 0.08, 3.5) }
  g.use(M.planks, 0xa94a35).box(0, deck + 1.65, zf - 1.7, wf, 0.8, 0.06)
  if (siphon) {
    g.use(M.bronze, 0xe2b978).tube([[0, deck + 0.85, zf + 0.7], [0, deck + 0.95, zf - 1.2], [0, deck + 1.12, zf - 2.9]], 0.11, { seg: 12, end: 0.09, caps: false })
    g.cyl(0, deck + 0.35, zf + 0.9, 0.34, 0.9, { seg: 18 })
    g.at(0, deck + 1.12, zf - 2.9, 0, () => g.lathe([[0.09, 0], [0.13, 0.1], [0.2, 0.42], [0.22, 0.46], [0.17, 0.44], [0.08, 0.1]], { seg: 14, crease: 0.7 }), { pitch: -PI / 2 + 0.12 })
    g.use(M.iron, 0x8c8177).box(0, deck, zf - 0.4, 0.5, 0.75, 0.3, { bevel: 0.02 })
  }
  if (castle) {
    // Wooden castle beside the mainmast
    const z = 1.2, w = B * 0.78
    g.use(...DARK)
    for (const x of [-1, 1]) for (const d of [-1.3, 1.3]) g.box((x * w) / 2, deck, z + d, 0.16, 3.1, 0.16, { bevel: 0.015 })
    g.use(M.planks, 0xc2a47c).box(0, deck + 2.1, z, w + 0.3, 0.1, 3)
    for (const [x, d, a, b] of [[-w / 2 - 0.1, 0, 0.06, 3], [w / 2 + 0.1, 0, 0.06, 3], [0, -1.5, w + 0.3, 0.06], [0, 1.5, w + 0.3, 0.06]]) g.use(M.planks, 0x9f4230).box(x, deck + 2.2, z + d, a, 0.95, b)
  }
  // Tent of the captain on the poop
  const zt = L * 0.4, wt = S.half(0.88) * 0.95
  for (const f of [false, true]) g.use(M.cloth, 0xa83a2c).surf(q ? 6 : 14, q ? 2 : 6, (u, v) => { const a = PI * u; return [wt * cos(a), deck + 0.9 + 1.25 * sin(a) - 0.04 * sin(v * PI * 3), zt + (v - 0.5) * 3.2] }, { flip: f, uv: (u, v) => [u * 4, v * 3.2] })
  rudders(g, S, q, { u: 0.9, h: 3.4 })
  rig(g, S, q, { z: 2.2, y: deck, H: 10.4, Y: 17.5, foot: 2.6, set, seed: 3 })
  rig(g, S, q, { z: -L * 0.26, y: deck, H: 8.3, Y: 13.2, foot: 2.4, set, seed: 4 })
}

function merchant(g, q, { L, B, F, masts, set = 0, cargo = 0, tint, sail = SAIL, stripe = null, seed = 1 }) {
  const S = shape({ L, B, D: 1.05 * (L / 15), F, bow: 0.75, stern: 1, p: 2.7, e: 0.24, rakeB: 1.6, rakeS: 1.1 }), deck = F - 0.55, r = random(seed)
  hull(g, S, q, { deck, wales: [0.6, 0.74, 0.88], tint })
  const main = masts === 2 ? 0.9 : -L * 0.02
  if (q < 2) {
    // Hatch, cargo, water cask, anchors, cooking hearth under an awning
    const zh = L * 0.13
    g.use(...DARK).box(0, deck, zh, B * 0.42, 0.28, L * 0.17, { bevel: 0.02 })
    g.use(M.planks, 0xbb9f7b).box(0, deck + 0.28, zh, B * 0.42 - 0.1, 0.05, L * 0.17 - 0.1, { bevel: 0.01 })
    if (cargo) for (let i = 0; i < 46; i++) { const u = 0.27 + 0.028 * (i % 8), k = (i / 8) | 0, z = S.at(u, 1)[2] - 0.05, x = (k - 2.5) * 0.44; if (abs(x) > S.half(u) - 0.45 || abs(z - main) < 0.3) continue; jar(g, x + r.range(-0.03, 0.03), deck, z, 0.62, [0xc98f66, 0xbf835c, 0xd4a078][i % 3], q) }
    if (cargo > 1) for (let i = 0; i < 7; i++) bale(g, (i % 2 ? 1 : -1) * (B * 0.23), deck, zh + L * 0.12 + ((i / 2) | 0) * 0.75, 0.95, 0.62, 0.66, [0xd6c8a8, 0xb49a72, 0xc9b58d][i % 3], i * 0.09)
    for (const s of [-1, 1]) { const a = S.at(0.12, 1, s); g.use(M.iron, 0x7a6a5e).tube([[a[0] * 1.03, a[1] + 0.2, a[2]], [a[0] * 1.03 + s * 0.1, a[1] - 1.1, a[2] + 0.15]], 0.045, { seg: 5 }); g.tube([[a[0] * 1.03 + s * 0.1, a[1] - 0.75, a[2] - 0.45], [a[0] * 1.03 + s * 0.12, a[1] - 1.12, a[2] + 0.15], [a[0] * 1.03 + s * 0.1, a[1] - 0.8, a[2] + 0.75]], 0.045, { seg: 5, end: 0.02 }) }
    const zt = L * 0.36, wt = S.half(0.86) * 0.9
    for (const f of [false, true]) g.use(M.cloth, 0xbfae8a).surf(6, 3, (u, v) => { const a = PI * u; return [wt * cos(a), deck + 0.75 + 0.95 * sin(a), zt + (v - 0.5) * L * 0.13] }, { flip: f })
    g.use(M.terracotta, 0xb7805c).lathe([[0, 0], [0.24, 0.03], [0.4, 0.42], [0.36, 0.82], [0.24, 0.98], [0.29, 1.06]], { x: B * 0.26, y: deck, z: -L * 0.24, seg: q ? 8 : 16, crease: 0.8 })
    if (q === 0) for (const [x, z] of [[-B * 0.2, -L * 0.3], [B * 0.2, L * 0.27]]) for (let k = 0; k < 4; k++) g.use(...ROPE).tube(line(16, (t) => [x + (0.32 - k * 0.03) * cos(t * 6.28), deck + 0.05 + k * 0.055, z + (0.32 - k * 0.03) * sin(t * 6.28)]), 0.03, { seg: 4, caps: false })
    rudders(g, S, q, { h: 2.4 + L * 0.05 })
  }
  rig(g, S, q, { z: main, y: deck, H: L * 0.62, Y: L * 1.02, foot: deck + 1.3, set, tint: sail, stripe, seed })
  if (masts === 2) rig(g, S, q, { z: -L * 0.33, y: deck, H: L * 0.47, Y: L * 0.72, foot: deck + 1.2, set, tint: sail, seed: seed + 1 })
}

function boat(g, q, { L, B, F, oarsN = 0, mast = false, kind, tint, seed = 1 }) {
  const S = shape({ L, B, D: 0.38, F, bow: 0.38, stern: 0.3, p: 2.5, e: 0.34, rakeB: 0.5, rakeS: 0.35 }), floor = -0.12, r = random(seed)
  hull(g, S, q, { floor, wales: [0.82], tint })
  if (q < 2) {
    ribs(g, S, { floor, step: q ? 1.2 : 0.5, benches: line(kind === 'ferry' ? 4 : 2, (t) => lerp(0.24, 0.78, t)) })
    for (let i = 0; i < oarsN; i++) for (const s of [-1, 1]) {
      // Shipped oars lying along the benches
      const x = s * (B * 0.2 + i * 0.07), y = S.rail(0.5) - 0.2 + i * 0.03
      g.use(M.planks, 0xcaae88).tube([[x, y, -L * 0.3], [x + s * 0.05, y + 0.06, L * 0.36]], 0.032, { seg: 5 })
      g.box(x, y - 0.01, -L * 0.33, 0.14, 0.025, 0.6)
    }
    if (kind === 'fishing') {
      for (let i = 0; i < 5; i++) g.use(M.reed, 0xa08a63).lathe([[0, 0], [0.42 - i * 0.05, 0.02], [0.36 - i * 0.05, 0.13], [0, 0.17]], { x: r.range(-0.1, 0.1), y: floor + 0.04 + i * 0.1, z: L * 0.24, seg: 11 }) // heaped net
      for (const z of [-L * 0.12, -L * 0.02]) g.use(M.reed, 0xb5945f).lathe([[0.2, 0], [0.28, 0.24], [0.25, 0.25], [0.17, 0.03], [0, 0.02]], { x: B * 0.13, y: floor + 0.03, z, seg: 12 })
      for (let i = 0; i < 6; i++) g.use(M.planks, 0xd9c7a0).ball(-B * 0.15 + 0.1 * (i % 3), floor + 0.1, L * 0.1 + 0.12 * i, 0.055, { seg: 6 })
    }
    if (kind === 'ferry') bale(g, 0, floor + 0.02, -L * 0.3, 0.7, 0.4, 0.5, 0xc6b38c)
  }
  if (mast) rig(g, S, q, { z: -L * 0.08, y: floor, H: L * 0.7, Y: L * 0.85, foot: 1, set: mast === true ? 0 : mast, seed })
}

function barge(g, q, { L, B, cargo }) {
  // Flat-bottomed lighter with square ends
  const S = shape({ L, B, D: 0.6, F: 0.75, bow: 0.4, stern: 0.35, p: 9, e: 0.16, rakeB: 0.9, rakeS: 0.8 }), floor = 0.02
  hull(g, S, q, { floor, wales: [0.8], tint: 0xb79a78 })
  if (q === 2) { g.use(cargo === 'stone' ? M.marble : M.timber, 0xd8d0c0).box(0, floor, 0, B * 0.6, 0.8, L * 0.55); return }
  ribs(g, S, { floor, step: q ? 1.6 : 0.8 })
  const r = random(9)
  if (cargo === 'stone') {
    for (let i = 0; i < 12; i++) g.at((i % 2 ? 0.95 : -0.95) + r.range(-0.1, 0.1), floor, lerp(-L * 0.28, L * 0.28, ((i / 2) | 0) / 5), r.range(-0.12, 0.12), () => g.use(M.proconnesian, 0xf0ece2).box(0, 0, 0, r.range(1.1, 1.5), r.range(0.5, 0.85), r.range(0.8, 1.2), { bevel: 0.03 }))
    g.at(0, floor + 0.88, 0.5, 0.04, () => g.use(M.proconnesian, 0xf6f2ea).at(0, 0.3, 0, 0, () => g.cyl(0, -2.6, 0, 0.3, 5.2, { seg: q ? 10 : 22, top: 0.27 }), { pitch: PI / 2 }))
  } else for (let i = 0; i < 26; i++) { const row = i < 9 ? 0 : i < 17 ? 1 : i < 23 ? 2 : 3, n = [9, 8, 6, 3][row], k = i - [0, 9, 17, 23][row]; g.at((k - (n - 1) / 2) * 0.36, floor + 0.17 + row * 0.31, r.range(-0.4, 0.4), 0, () => g.use(M.timber, r.pick([0xcdb08a, 0xb59872, 0xdcc39c])).cyl(0, -L * 0.3, 0, 0.17, L * 0.6, { seg: q ? 6 : 11, top: 0.14 }), { pitch: PI / 2 }) }
  for (const s of [-1, 1]) g.use(M.planks, 0xcaae88).tube([[s * B * 0.4, 0.9, L * 0.12], [s * (B * 0.4 + 0.2), 0.85, L * 0.46]], 0.045, { seg: 5 })
}

/** Everything afloat: [name, draw(g, q), distances of the levels, open boat?] */
export const fleet = [
  ...[0, -1, 1].map((set) => ['dromon' + (set ? (set < 0 ? '-port' : '-star') : ''), (g, q) => galley(g, q, { L: 31, B: 4.7, banks: 2, castle: true, siphon: true, shields: true, set, tint: 0xb9977a }), [110, 420]]),
  ...[false, true].map((moored) => ['chelandion' + (moored ? '-moored' : ''), (g, q) => galley(g, q, { L: 27, B: 5, banks: 1, castle: false, siphon: false, shields: false, moored, tint: 0xc4a582 }), [100, 380]]),
  ...[0, -1, 1].map((set) => ['merchant' + (set ? (set < 0 ? '-port' : '-star') : ''), (g, q) => merchant(g, q, { L: 15.6, B: 5.2, F: 1.75, masts: 2, cargo: 2, set, tint: 0xc6a782, seed: 3 }), [80, 320]]),
  ...[0, -1, 1].map((set) => ['coaster' + (set ? (set < 0 ? '-port' : '-star') : ''), (g, q) => merchant(g, q, { L: 11.5, B: 3.9, F: 1.35, masts: 1, cargo: 1, set, tint: 0xb8946d, sail: 0xd9b48c, stripe: 0x9c4a30, seed: 8 }), [70, 280]]),
  ['fishing', (g, q) => boat(g, q, { L: 6.6, B: 2, F: 0.55, oarsN: 1, mast: true, kind: 'fishing', tint: 0x7f9aa0, seed: 2 }), [45, 170], true],
  ['skiff', (g, q) => boat(g, q, { L: 4.8, B: 1.6, F: 0.48, oarsN: 1, kind: 'fishing', tint: 0xc2a076, seed: 6 }), [40, 150], true],
  ['ferry', (g, q) => boat(g, q, { L: 8.4, B: 2.1, F: 0.6, oarsN: 2, kind: 'ferry', tint: 0xa9573d, seed: 4 }), [45, 180], true],
  ['barge-stone', (g, q) => barge(g, q, { L: 14, B: 4.6, cargo: 'stone' }), [60, 240], true],
  ['barge-timber', (g, q) => barge(g, q, { L: 15, B: 4.4, cargo: 'timber' }), [60, 240], true],
]
const lids = { fishing: [6.6, 2, 0.55, 2.5], skiff: [4.8, 1.6, 0.48, 2.5], ferry: [8.4, 2.1, 0.6, 2.5], 'barge-stone': [14, 4.6, 0.75, 9], 'barge-timber': [15, 4.4, 0.75, 9] }

export default function build(m) {
  for (const [name, draw, far] of fleet) m.proto(name, [0, 1, 2].map((q) => ({ far: far[q], build: (g) => draw(g, q) })))
  // Invisible covers that keep the sea out of open boats
  for (const [name, [L, B, F, p]] of Object.entries(lids))
    m.proto(name + '-lid', [{ build: (g) => g.use(M.planks).surf(16, 1, (u, v) => [(2 * v - 1) * max(0, (B / 2) * pow(max(0, 1 - pow(abs(2 * u - 1), p)), 0.62) - 0.06), F - 0.04, (u - 0.5) * L * 0.98]) }])
}
