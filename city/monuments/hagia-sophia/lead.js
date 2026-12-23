// Lead roofs: sheets about 0.6 m wide, laid along the fall of the roof, dressed over wooden rolls at their long edges.
// Known: the roofs of the church are covered with lead about a quarter of an inch thick (Salzenberg, in Lethaby & Swainson 1894).
// Conjecture: size of the sheets, patches, dents and spouts.
// The texture of the lead has its seams 0.6 m apart along v: sheet number i lies at u = 0.6 i, so the rolls stand on the painted seams.
import { M } from '../../kit/materials.js'
import { vec } from '../../kit/geom.js'
import { TAU, abs, cos, floor, hypot, lerp, max, min, sin } from './math.js'
import { here, noise2 } from './facing.js'

export const SHEET = 0.6
/** Mean colour of the sheets, for the far levels and for small pieces. */
export const LEAD = [M.lead, 0xc2c6ca]
const TONES = [0xc3c8cd, 0xbcc2c8, 0xc9cccd, 0xbfc5cb, 0xb5bcc4, 0xcfd0cd]
const { sub, cross, norm } = vec

/** Half-round roll from a to b on a surface with normal n (all in the frame of g). r = half its width. */
export function roll(g, a, b, n, r = 0.034, tint = 0xffffff) {
  const { m } = here
  if (!m.protos.has('lead-roll')) m.proto('lead-roll', [{ far: 120, build: (q) => {
    const sec = [[1.35, -0.1], [0.85, 0.75], [0, 1.05], [-0.85, 0.75], [-1.35, -0.1]]
    q.use(M.lead, 0xaeb3b9)
    const id = sec.map(([x, z]) => [0, 1].map((y) => q.vertex([x, y, z], norm([x * 0.9, 0, max(0.15, z)]), 0.3 + x * 0.03, y * 2)))
    for (let i = 0; i < 4; i++) q.face(id[i][0], id[i][1], id[i + 1][1]), q.face(id[i][0], id[i + 1][1], id[i + 1][0])
  } }], { interior: false, shadow: false })
  const A = g.world(a), B = g.world(b), N = g.dir(n), y = sub(B, A), x = norm(cross(y, N)), z = norm(cross(x, y)), k = r * 1.15
  m.protos.get('lead-roll').instances.push({ m: [x[0] * r, y[0], z[0] * k, A[0], x[1] * r, y[1], z[1] * k, A[1], x[2] * r, y[2], z[2] * k, A[2]], tint })
}
const at = (S, s, d) => S(s, d)
const normal = (S, s, d, flip) => {
  const e = 1e-3, a = at(S, max(0, s - e), d), b = at(S, min(1, s + e), d), c = at(S, s, max(0, d - e * 5)), f = at(S, s, d + e * 5), n = norm(cross(sub(b, a), sub(f, c)))
  return flip ? n.map((v) => -v) : n
}
/** Tone of a sheet and what the weather did to it: darker in the runs, chalky where it stays dry. */
const tone = (g) => { const r = g.rand, k = r(); return k < 0.03 ? [0x8d959f, 1] : k < 0.05 ? [0xe6e4da, 1] : [TONES[floor(r() * TONES.length)], 0.93 + 0.09 * r()] }
const stained = (g, base, d, len) => {
  const w = g.world(base.p), n = noise2(w[0] * 0.23 + w[1] * 0.1, w[2] * 0.23 + 7), m = noise2(w[0] * 1.1, w[2] * 1.1 + w[1])
  const k = 0.8 + 0.3 * n + 0.12 * (m - 0.5) - 0.12 * max(0, 1 - d / 0.8) - 0.1 * max(0, 1 - (len - d) / 0.7)
  g.rgb = base.rgb.map((c, i) => min(255, c * k * (i === 2 ? lerp(1.03, 0.97, n) : 1)))
}
/**
 * Sheets over a surface S(s, d): s from 0 to 1 along the eave, d metres up the slope from the eave.
 * n sheets side by side, len(s) = length of the slope, step = distance of the cross joints. flat: one straight roll along every seam.
 * far: [nu, nv] of the plain surface at the middle and last level.
 */
export function leads(g, L, S, { n, len, step = 2.1, far = [[6, 2], [2, 1]], flip = false, flat = false, rolls = true, ends = false }) {
  const l = typeof len === 'function' ? len : () => len
  if (L) {
    const [nu, nv] = far[L - 1]
    g.use(...LEAD).surf(nu, nv, (u, v) => S(u, v * l(u)), { flip, uv: (u, v) => [u * n * SHEET, v * l(u)] })
    return
  }
  const r = g.rand, edge = (s) => {
    const q = l(s), out = [0]
    for (let d = step; d < q - step * 0.35; d += step) out.push(d)
    if (q > 0.02) out.push(q)
    return out
  }
  let A = edge(0)
  for (let i = 0; i < n; i++) {
    const s0 = i / n, s1 = (i + 1) / n, B = edge(s1), rows = max(A.length, B.length) - 1
    let [col, shade] = tone(g), left = 0, bend = [0, 0, 0], row = null
    for (let j = 0; j < rows; j++) {
      const a0 = A[min(j, A.length - 1)], a1 = A[min(j + 1, A.length - 1)], b0 = B[min(j, B.length - 1)], b1 = B[min(j + 1, B.length - 1)]
      if (left <= 0) { [col, shade] = tone(g); left = 2 + floor(r() * 3); bend = [0, 1, 2].map(() => (r() - 0.5) * 0.085); row = null }
      left--
      const put = (s, d) => {
        const p = S(s, d), nn = normal(S, s, d, flip).map((c, k) => c + bend[k] + (r() - 0.5) * 0.04)
        g.use(M.lead, col, shade)
        stained(g, { p, rgb: g.rgb }, d, l(s))
        return g.vertex(p, norm(nn), SHEET * (i + (s === s0 ? 0 : 1)), d)
      }
      const p = row ?? [put(s0, a0), put(s1, b0)], q = [put(s0, a1), put(s1, b1)]
      const f = flip ? (x, y, z) => g.face(x, z, y) : (x, y, z) => g.face(x, y, z)
      if (b1 > b0) f(p[0], p[1], q[1])
      if (a1 > a0) f(p[0], q[1], q[0])
      row = q
      if (rolls && (i || ends) && a1 > a0 && !flat) roll(g, S(s0, a0), S(s0, a1), normal(S, s0, (a0 + a1) / 2, flip), 0.03 + 0.008 * r())
    }
    if (rolls && flat && (i || ends) && A.length > 1) roll(g, S(s0, 0), S(s0, A[A.length - 1]), normal(S, s0, 0.1, flip), 0.03 + 0.008 * r())
    A = B
  }
  if (rolls && ends && A.length > 1) for (let j = 0; j + 1 < A.length; j++) roll(g, S(1, A[j]), S(1, A[j + 1]), normal(S, 1, (A[j] + A[j + 1]) / 2, flip))
  // Patches: a piece of newer lead beaten over a hole.
  const area = n * SHEET * l(0.5)
  for (let k = 0; k < area / 55; k++) {
    const i = floor(r() * n), s = (i + 0.5) / n, q = l(s)
    if (q < 1.4) continue
    const w = 0.34 / n * (0.75 + 0.5 * r()), h = 0.22 + 0.35 * r(), d = 0.4 + r() * (q - 0.8 - h), t = 0.014
    g.use(M.lead, r() < 0.6 ? 0x8b939d : 0xe2e1da)
    const N = normal(S, s, d + h / 2, flip), up = (p) => p.map((c, x) => c + N[x] * t), c = [[s - w, d], [s + w, d + 0.02], [s + w * 0.95, d + h], [s - w * 0.9, d + h - 0.03]].map(([a, b]) => S(a, b)), o = flip ? [...c].reverse() : c
    g.quad(...o.map(up))
    o.forEach((p, x) => { const e = o[(x + 1) % 4]; g.quad(p, e, up(e), up(p)) })
  }
}
/**
 * Lead over a surface of revolution. prof(t) → [radius, height], t from the eave (0) to the crown (1); angles a0 to a1.
 * Towards the crown every second seam ends, so that the sheets never get too narrow. rib(a, t): height added over the curve.
 */
export function leadDome(g, L, prof, a0, a1, { x = 0, z = 0, n, rows, far, rib = null, crown = true }) {
  const P = (a, t) => { const [r, y] = prof(t), e = rib ? rib(a, t) : 0; return [x + (r + e) * sin(a), y + e * 0.6, z + (r + e) * cos(a)] }
  const full = abs(a1 - a0 - TAU) < 1e-6
  if (L) {
    const [nu, nv] = far[L - 1]
    g.use(...LEAD).surf(nu, nv, (u, v) => P(lerp(a0, a1, u), v), { uv: (u, v) => [u * n * SHEET, v * g.length((t) => [...prof(t), 0], 16)] })
    return
  }
  const r = g.rand, nrm = (a, t) => {
    const e = 2e-3, c = sub(P(a + e, t), P(a - e, t)), f = sub(P(a, min(1, t + e)), P(a, max(0, t - e)))
    return hypot(...cross(c, f)) < 1e-12 ? [0, 1, 0] : norm(cross(c, f))
  }
  let v0 = 0, tones = Array.from({ length: n }, () => ({ left: 0 }))
  const cols = (t) => { let k = n; while (k > 8 && k % 2 === 0 && (prof(t)[0] * (a1 - a0)) / k < 0.36) k /= 2; return k }
  for (let j = 0; j < rows; j++) {
    const t0 = j / rows, t1 = (j + 1) / rows, k = cols(lerp(t0, t1, 0.35)), p0 = prof(t0), p1 = prof(t1), dv = hypot(p1[0] - p0[0], p1[1] - p0[1]), last = j === rows - 1 && p1[0] < 0.01
    if (k !== tones.length) tones = Array.from({ length: k }, () => ({ left: 0 }))
    for (let i = 0; i < k; i++) {
      const q = tones[i], b0 = lerp(a0, a1, i / k), b1 = lerp(a0, a1, (i + 1) / k)
      if (q.left <= 0) { [q.col, q.shade] = tone(g); q.left = 1 + floor(r() * 2.6); q.bend = [0, 1, 2].map(() => (r() - 0.5) * 0.08) }
      q.left--
      const put = (a, t, u, v) => {
        const p = P(a, t)
        g.use(M.lead, q.col, q.shade)
        stained(g, { p, rgb: g.rgb }, t * 14, 99)
        return g.vertex(p, norm(nrm(a, min(t, 0.999)).map((c, m) => c + q.bend[m] + (r() - 0.5) * 0.035)), u, v)
      }
      const A = put(b0, t0, SHEET * i, v0), B = put(b1, t0, SHEET * (i + 1), v0), C = put(b1, t1, SHEET * (i + 1), v0 + dv)
      g.face(A, B, C)
      if (!last) g.face(A, C, put(b0, t1, SHEET * i, v0 + dv))
      const near = rib ? 0.5 + 0.5 * cos(((i / k) * n * TAU) / 4) : 0
      if (i || full) roll(g, P(b0, t0), P(b0, last ? 0.97 * t1 : t1), nrm(b0, lerp(t0, t1, 0.5)), rib && near > 0.99 ? 0.055 : 0.03 + 0.006 * r())
    }
    v0 += dv
  }
  if (crown && prof(1)[0] < 0.01) { const [, y] = prof(1), q = min(0.7, prof(0)[0] * 0.12); g.use(M.lead, 0xaab1b8).lathe([[q, y - q * 0.12], [q * 0.6, y + 0.03], [0, y + 0.06]], { x, z, seg: 16 }) }
}
/** Straight ridge or hip: a thicker roll along a line. */
export const ridge = (g, a, b, r = 0.075) => roll(g, a, b, [0, 1, 0], r)

/** Marble spout under the edge of the lead; the water it throws out has stained its lip. Place it with its foot at the face of the wall. */
export function spout(g, P, u, v) {
  const { m } = here
  if (!m.protos.has('spout')) m.proto('spout', [{ far: 300, build: (q) => {
    const w = 0.13, l = 0.92, t = 0.045, h = 0.17
    q.use(M.marble, 0xb9b3a6)
    // Trough: two cheeks and a bottom, tapering to the lip.
    for (const s of [-1, 1]) q.at(s * (w - t / 2), 0, 0, 0, () => q.box(0, 0, (0.2 + l) / 2, t, h - 0.02, l - 0.2, { bevel: 0.01 }))
    q.use(M.marble, 0x6f6c62).box(0, -0.03, (0.2 + l) / 2, w * 2 - t, 0.05, l - 0.2, { bevel: 0.008 })
    q.use(M.lead, 0xa8afb6).box(0, 0.02, (0.1 + l) / 2 - 0.02, w * 2 - t * 2.4, 0.012, l - 0.1)
  } }], { interior: false })
  const o = g.world(P(u, v)), q = g.world(P(u, v, 1))
  m.instance('spout', ...o, Math.atan2(q[0] - o[0], q[2] - o[2]), { pitch: 0.06, tint: [0xffffff, 0xe9e4da, 0xd8d2c6][floor(g.rand() * 3)] })
}

/** Strip of lead turned up against a wall and dressed over the sheets below it. pts: line on the wall at the height of the roof; out(p): its direction. */
export function flash(g, pts, out, h = 0.24) {
  const r = g.rand
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], q = (p, d, y) => { const o = out(p); return [p[0] + o[0] * d, p[1] + y, p[2] + o[2] * d] }
    const n = out(a), dir = [b[0] - a[0], 0, b[2] - a[2]], turned = n[0] * dir[2] - n[2] * dir[0] > 0
    const [s, e] = turned ? [b, a] : [a, b], l = hypot(b[0] - a[0], b[2] - a[2]), up = h * (0.85 + 0.3 * r())
    g.use(M.lead, TONES[floor(r() * TONES.length)], 0.84 + 0.12 * r())
    g.quad(q(s, 0.2, 0.035), q(e, 0.2, 0.035), q(e, 0.03, 0.05), q(s, 0.03, 0.05), [[0, 0.05], [l, 0.05], [l, 0.25], [0, 0.25]])
    g.quad(q(s, 0.03, 0.05), q(e, 0.03, 0.05), q(e, 0.016, up), q(s, 0.016, up), [[0, 0.3], [l, 0.3], [l, 0.55], [0, 0.55]])
    g.quad(q(s, 0.016, up), q(e, 0.016, up), q(e, -0.01, up), q(s, -0.01, up))
  }
}
