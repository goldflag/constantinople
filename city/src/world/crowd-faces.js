// Corrections to the finished heads, made once while the figures load; the files stay as they are. No three.js here.
//  - Noses that stick out too far come back towards the face, bridge, tip and wings together, and the tip is rounded.
//  - Hair and beard: how far every point lies from the edge where hair begins, so that the shader can let it thin out there.
//  - Skin: how far it lies from the cloth or cap over it, for the shadow of a collar.
// All lengths in metres in the rest pose of a grown person, which looks towards −z. k: size of the rest pose beside that.
import { figureMaterials, F } from '../../kit/figures/materials.js'

const NOSE = 0.019, MORE = 0.3 // so far may the tip stand before the root; of what lies beyond this share is kept
export const THIN = 0.017, SHADE = 0.03 // hair is full this far from its edge; the shadow of a collar reaches this far
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const kind = (nor, i) => figureMaterials[nor[i * 4 + 3] & 63]?.kind

/** Where the nose of a head is, from its finest mesh: { root, tip, foot: [y, z], keep } or null for things without a face. */
export function nose({ pos, nor, n }, k) {
  const mid = []
  for (let i = 0; i < n; i++) if (kind(nor, i) === 'skin' && Math.abs(pos[i * 3]) < 0.006 * k && pos[i * 3 + 1] > 1.5 * k && pos[i * 3 + 1] < 1.63 * k && pos[i * 3 + 2] < -0.08 * k) mid.push([pos[i * 3 + 1] / k, pos[i * 3 + 2] / k])
  const most = (from, to, sign) => mid.filter(([y]) => y > from && y < to).reduce((a, q) => (!a || q[1] * sign < a[1] * sign ? q : a), null)
  const tip = most(1.543, 1.585, 1)
  if (!tip) return null
  const root = most(tip[0] + 0.03, tip[0] + 0.048, -1), foot = most(tip[0] - 0.024, tip[0] - 0.009, -1)
  if (!root || !foot) return null
  const out = root[1] - tip[1]
  return { root, tip, foot, k, out, keep: out > NOSE ? (NOSE + (out - NOSE) * MORE) / out : 1 }
}
/** How far a point of the nose goes back. */
function back({ root, foot, keep }, x, y, z) {
  if (y < foot[0] - 0.004 || y > root[0]) return 0
  const t = (y - foot[0]) / (root[0] - foot[0]), plane = foot[1] + (root[1] - foot[1]) * t
  return z > plane ? 0 : (plane - z) * (1 - keep) * ease(0.026, 0.012, Math.abs(x)) * ease(foot[0] - 0.004, foot[0] + 0.003, y)
}
/** Moves the nose in pos and turns the normals along. */
export function shorten(f, { pos, nor, idx, n }) {
  const { k, tip } = f, near = new Set(), e = 0.0008
  if (f.keep < 1) for (let i = 0; i < n; i++) {
    const x = pos[i * 3] / k, y = pos[i * 3 + 1] / k, z = pos[i * 3 + 2] / k
    if (z > -0.09 || Math.abs(x) > 0.03 || y < 1.5 || y > 1.64) continue
    const d = back(f, x, y, z)
    if (!d) continue
    pos[i * 3 + 2] += d * k
    const g = [back(f, x + e, y, z) - back(f, x - e, y, z), back(f, x, y + e, z) - back(f, x, y - e, z), back(f, x, y, z + e) - back(f, x, y, z - e)].map((v) => v / (2 * e)), nz = nor[i * 4 + 2] / Math.max(0.3, 1 + g[2])
    point(nor, i, nor[i * 4] - g[0] * nz, nor[i * 4 + 1] - g[1] * nz, nz)
  }
  // The tip: two rounds of drawing every point towards its neighbours, then new normals. Points that only differ in their texture coordinates stay together
  const tz = tip[1] + (f.keep < 1 ? f.out * (1 - f.keep) : 0), at = new Map(), one = new Int32Array(n)
  for (let i = 0; i < n; i++) { if (kind(nor, i) !== 'skin') { one[i] = -1; continue } const q = [0, 1, 2].map((c) => Math.round(pos[i * 3 + c] * 2e4)).join(); one[i] = at.get(q) ?? (at.set(q, i), i) }
  const soft = (i) => ease(0.017, 0.006, Math.hypot(pos[i * 3] / k, pos[i * 3 + 1] / k - tip[0], pos[i * 3 + 2] / k - tz)), next = new Map(), faces = []
  for (let t = 0; t < idx.length; t += 3) {
    const v = [one[idx[t]], one[idx[t + 1]], one[idx[t + 2]]]
    if (v.some((i) => i < 0) || !v.some((i) => soft(i) > 0)) continue
    faces.push(v)
    for (let c = 0; c < 3; c++) { near.add(v[c]); (next.get(v[c]) ?? next.set(v[c], new Set()).get(v[c])).add(v[(c + 1) % 3]).add(v[(c + 2) % 3]) }
  }
  const share = new Map([...near].map((i) => [i, soft(i)]))
  for (let round = 0; round < 2; round++) {
    const to = new Map()
    for (const [i, w] of share) if (w > 0) { const m = [0, 0, 0]; for (const j of next.get(i)) for (let c = 0; c < 3; c++) m[c] += pos[j * 3 + c] / next.get(i).size; to.set(i, m.map((v, c) => pos[i * 3 + c] + (v - pos[i * 3 + c]) * 0.42 * w)) }
    for (const [i, p] of to) pos.set(p, i * 3)
  }
  const sum = new Map()
  for (const [a, b, c] of faces) {
    const u = [0, 1, 2].map((q) => pos[b * 3 + q] - pos[a * 3 + q]), v = [0, 1, 2].map((q) => pos[c * 3 + q] - pos[a * 3 + q]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const i of [a, b, c]) { const s = sum.get(i) ?? sum.set(i, [0, 0, 0]).get(i); for (let q = 0; q < 3; q++) s[q] += m[q] }
  }
  for (const [i, w] of share) if (w > 0) { const s = sum.get(i), l = Math.hypot(...s) || 1, d = (s[0] * nor[i * 4] + s[1] * nor[i * 4 + 1] + s[2] * nor[i * 4 + 2] < 0 ? -1 : 1) / l, h = w * 0.7; point(nor, i, nor[i * 4] / 127 * (1 - h) + s[0] * d * h, nor[i * 4 + 1] / 127 * (1 - h) + s[1] * d * h, nor[i * 4 + 2] / 127 * (1 - h) + s[2] * d * h) }
  for (let i = 0; i < n; i++) if (one[i] >= 0 && one[i] !== i && share.get(one[i]) > 0) { pos.copyWithin(i * 3, one[i] * 3, one[i] * 3 + 3); for (let c = 0; c < 3; c++) nor[i * 4 + c] = nor[one[i] * 4 + c] }
}
const point = (nor, i, x, y, z) => { const l = 127 / (Math.hypot(x, y, z) || 1); nor[i * 4] = Math.round(x * l); nor[i * 4 + 1] = Math.round(y * l); nor[i * 4 + 2] = Math.round(z * l) }

/** Boxes of `size` with the points in them; near(x, y, z) → [nearest point, distance], or [-1, size] if there is none so close. */
function boxes(pos, list, size) {
  const at = new Map(), cell = (v) => Math.floor(v / size) + 512, key = (a, b, c) => (a * 1024 + b) * 1024 + c // a number: as text the same took five times as long
  for (const i of list) { const q = key(cell(pos[i * 3]), cell(pos[i * 3 + 1]), cell(pos[i * 3 + 2])), l = at.get(q); if (l) l.push(i); else at.set(q, [i]) }
  return (x, y, z) => {
    let best = -1, d = size * size
    const p = cell(x), q = cell(y), r = cell(z)
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const l = at.get(key(p + a, q + b, r + c))
      if (l) for (const i of l) { const u = pos[i * 3] - x, v = pos[i * 3 + 1] - y, w = pos[i * 3 + 2] - z, e = u * u + v * v + w * w; if (e < d) { d = e; best = i } }
    }
    return [best, Math.sqrt(d)]
  }
}
/** Writes into zone (four bytes a point, the first counts): hair: 0 at the edge where it begins, 255 where it is full; skin of head and neck: 0 under cloth, 255 free of it. */
export function margins({ pos, nor, idx, n }, zone, k) {
  const fuzz = [], locks = [], skin = [], cloth = []
  for (let i = 0; i < n; i++) { const m = nor[i * 4 + 3] & 63, q = figureMaterials[m]?.kind; if (m === F.fuzz) fuzz.push(i); else if (m === F.hair) locks.push(i); else if (pos[i * 3 + 1] > 1.36 * k) { if (q === 'skin') skin.push(i); else if (q === 'cloth') cloth.push(i) } }
  if (fuzz.length) {
    // One number for points in the same place, then the edges that belong to one triangle only, then the way from there over the surface
    const at = new Map(), one = new Map(), sides = new Map(), far = new Map(), next = new Map()
    for (const i of fuzz) { const q = ((Math.round(pos[i * 3] * 5e3) + 32768) * 65536 + Math.round(pos[i * 3 + 1] * 5e3) + 32768) * 65536 + Math.round(pos[i * 3 + 2] * 5e3) + 32768; one.set(i, at.get(q) ?? (at.set(q, i), i)) }
    for (let t = 0; t < idx.length; t += 3) { if (!one.has(idx[t])) continue; for (let c = 0; c < 3; c++) { const a = one.get(idx[t + c]), b = one.get(idx[t + ((c + 1) % 3)]), q = a < b ? a * n + b : b * n + a; if (a !== b) { sides.set(q, (sides.get(q) ?? 0) + 1); (next.get(a) ?? next.set(a, new Set()).get(a)).add(b); (next.get(b) ?? next.set(b, new Set()).get(b)).add(a) } } }
    let edge = new Set()
    for (const [q, times] of sides) if (times === 1) { edge.add(Math.floor(q / n)); edge.add(q % n) }
    for (const i of edge) far.set(i, 0)
    while (edge.size) { const more = new Set(); for (const i of edge) for (const j of next.get(i) ?? []) { const d = far.get(i) + Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]); if (d < (far.get(j) ?? THIN * k) - 1e-6) (far.set(j, d)), more.add(j) } edge = more }
    // The moustache is a strip one triangle wide, all its points lie on the edge: round the mouth hair stays dense
    const mouth = (i) => 0.72 * ease(0.044, 0.028, Math.abs(pos[i * 3]) / k) * ease(-0.1, -0.12, pos[i * 3 + 2] / k) * ease(1.5, 1.52, pos[i * 3 + 1] / k)
    for (const i of fuzz) zone[i * 4] = Math.round(Math.min(1, Math.max(mouth(i), (far.get(one.get(i)) ?? 1) / (THIN * k))) * 255)
    const near = boxes(pos, fuzz, 0.02 * k)
    for (const i of locks) { const [j] = near(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); zone[i * 4] = j < 0 ? 255 : zone[j * 4] }
  }
  if (cloth.length) { const near = boxes(pos, cloth, SHADE * k); for (const i of skin) { const [, d] = near(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); zone[i * 4] = Math.round((d / (SHADE * k)) * 255) } }
}
