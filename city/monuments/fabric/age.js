// What two hundred years and many owners do to a house: walls lean and belly, ridges and rafters sag, windows are walled up or
// broken through, the holes of the scaffold stay open, floor beams stick out of the gables, render is patched.
//
// Shape only, and marks that belong to a thing. Dirt, damp, runs, moss and the colours of single tiles come from weather() in src/engine/archmat.js.
//
// Known: putlog holes, timber lacing, reused doorways and patched render in standing 9th–11th c. masonry; beam ends and purlins as in
// every old house with wooden floors. Which house has what is made up. Every mark comes from random numbers of its own, so that the
// doors, and with them the whole layout, stay where they are.
import { M } from '../../kit/materials.js'
import { PI, abs, clamp, cos, floor, hypot, lerp, max, min, round, sin, smooth } from '../../kit/geom.js'
import * as F from './parts.js'

// ------------------------------------------------------------------ out of true

const WIDE = [M.plaster, M.plasterWorn, M.brick, M.rubble, M.bands, M.ashlar, M.rooftile, M.opusfloor]
/**
 * Splits triangles until no edge is longer than L (wood and tiles: twice that). Within a material only the length of an edge decides, so pieces
 * that share one stay together.
 */
export function split(b, L) {
  const { pos, nor, uv, col, mat } = b, cache = new Map(), work = [], out = []
  const long = (i, j) => (pos[i * 3] - pos[j * 3]) ** 2 + (pos[i * 3 + 1] - pos[j * 3 + 1]) ** 2 + (pos[i * 3 + 2] - pos[j * 3 + 2]) ** 2 > (WIDE.includes(mat[i] & 63) ? L * L : L * L * 4)
  const mid = (i, j) => {
    const key = i < j ? i * 67108864 + j : j * 67108864 + i, old = cache.get(key)
    if (old !== undefined) return old
    const k = pos.length / 3
    for (let c = 0; c < 3; c++) pos.push((pos[i * 3 + c] + pos[j * 3 + c]) / 2)
    const n = [0, 1, 2].map((c) => nor[i * 3 + c] + nor[j * 3 + c]), l = hypot(...n) || 1
    nor.push(n[0] / l, n[1] / l, n[2] / l)
    for (let c = 0; c < 2; c++) uv.push((uv[i * 2 + c] + uv[j * 2 + c]) / 2)
    for (let c = 0; c < 4; c++) col.push(round((col[i * 4 + c] + col[j * 4 + c]) / 2))
    mat.push(mat[i])
    cache.set(key, k)
    return k
  }
  for (let i = 0; i < b.idx.length; i += 3) work.push(b.idx[i], b.idx[i + 1], b.idx[i + 2])
  while (work.length) {
    const k = work.pop(), j = work.pop(), i = work.pop()
    // What lies in the ground stays as it is
    const deep = max(pos[i * 3 + 1], pos[j * 3 + 1], pos[k * 3 + 1]) < 0.02, a = !deep && long(i, j), c = !deep && long(j, k), d = !deep && long(k, i)
    if (a && c && d) { const p = mid(i, j), q = mid(j, k), r = mid(k, i); work.push(i, p, r, p, j, q, r, q, k, p, q, r) }
    else if (a && c) { const p = mid(i, j), q = mid(j, k); work.push(p, j, q, i, p, q, i, q, k) }
    else if (c && d) { const q = mid(j, k), r = mid(k, i); work.push(q, k, r, j, q, r, i, j, r) }
    else if (a && d) { const p = mid(i, j), r = mid(k, i); work.push(i, p, r, p, j, k, p, k, r) }
    else if (a) { const p = mid(i, j); work.push(i, p, k, p, j, k) }
    else if (c) { const q = mid(j, k); work.push(i, j, q, i, q, k) }
    else if (d) { const r = mid(k, i); work.push(i, j, r, r, j, k) }
    else out.push(i, j, k)
  }
  b.idx = out
  return b
}
/**
 * Turns the shared edge of two flat neighbours wherever that makes better triangles (Delaunay). A wall cut round its windows consists of long
 * splinters otherwise, and splitting those costs three times as much.
 */
export function relax(b, L) {
  const { pos, idx } = b, edges = new Map(), key = (i, j) => (i < j ? i * 67108864 + j : j * 67108864 + i), at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  const from = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const put = (t, on) => { for (let e = 0; e < 3; e++) { const k = key(idx[t * 3 + e], idx[t * 3 + ((e + 1) % 3)]), l = edges.get(k); if (on) l ? l.push(t) : edges.set(k, [t]); else l.splice(l.indexOf(t), 1) } }
  const queue = []
  for (let t = 0; t < idx.length / 3; t++) {
    const p = at(idx[t * 3]), q = at(idx[t * 3 + 1]), r = at(idx[t * 3 + 2])
    if (max(hypot(...from(p, q)), hypot(...from(q, r)), hypot(...from(r, p))) > L) put(t, true)
  }
  for (const [k, l] of edges) if (l.length === 2) queue.push(k)
  for (let n = 0; queue.length && n < 4e5; n++) {
    const k = queue.pop(), l = edges.get(k)
    if (l?.length !== 2) continue
    const i = floor(k / 67108864), j = k % 67108864, [s, t] = l, tip = (t) => [0, 1, 2].map((e) => idx[t * 3 + e]).find((v) => v !== i && v !== j)
    const u = tip(s), v = tip(t), A = at(i), B = at(j), C = at(u), E = at(v), e = [0, 1, 2].findIndex((e) => idx[s * 3 + e] === i), along = idx[s * 3 + ((e + 1) % 3)] === j
    const N = cross(from(B, A), from(C, A)), M2 = cross(from(E, A), from(B, A)), size = hypot(...N) * hypot(...M2)
    if (u === v || dot(N, M2) < 0.99999 * size || !size) continue
    const angle = (o, p, q) => { const x = from(p, o), y = from(q, o); return Math.atan2(hypot(...cross(x, y)), dot(x, y)) }
    if (angle(C, A, B) + angle(E, A, B) < PI + 1e-4) continue
    // Only if the two form a proper four-cornered piece
    const one = cross(from(E, A), from(C, A)), two = cross(from(C, B), from(E, B))
    if (dot(one, N) <= 1e-9 || dot(two, N) <= 1e-9) continue
    put(s, false), put(t, false)
    const set = (t, a, b, c) => { idx[t * 3] = a; idx[t * 3 + 1] = b; idx[t * 3 + 2] = c }
    along ? (set(s, i, v, u), set(t, j, u, v)) : (set(s, i, u, v), set(t, j, v, u))
    put(s, true), put(t, true)
    for (const [a, c] of [[i, u], [u, j], [j, v], [v, i]]) queue.push(key(a, c))
  }
  return b
}
/** Moves every point by D(x, y, z) → [dx, dy, dz] and turns the normals with it, so that a belly in a wall catches the light. */
export function bend(b, D) {
  const { pos, nor } = b, e = 0.02
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2], d = D(x, y, z), n = [nor[i], nor[i + 1], nor[i + 2]]
    const g = [D(x + e, y, z), D(x, y + e, z), D(x, y, z + e)].map((q) => ((q[0] - d[0]) * n[0] + (q[1] - d[1]) * n[1] + (q[2] - d[2]) * n[2]) / e)
    const t = [n[0] - g[0], n[1] - g[1], n[2] - g[2]], l = hypot(...t) || 1
    for (let c = 0; c < 3; c++) (pos[i + c] += d[c]), (nor[i + c] = t[c] / l)
  }
  return b
}
/** For things that stand or hang on a wall (z = 0): lets their backs run into it, because a wall that leans or bellies would leave a slit. */
export function tuck(g, depth = 0.07, back = 0.012) {
  const { pos } = g.b
  for (let i = 2; i < pos.length; i += 3) if (pos[i] < back) pos[i] -= depth
}
/**
 * The way a house has settled. own: its random numbers; amp, ph, sag: the old small waves; W, D: size on the ground.
 * Returns field(block) → D. Near the ground side and back walls only give way inwards: the layout hangs doors on them. The front leans from the foot.
 */
export function settling(own, { amp, ph, sag, W, D, party, calm = 1 }) {
  const q = Array.from({ length: 14 }, () => own() * 9), side = party ? 0.4 : 0.9, lean = [(own() - 0.5) * 0.03 * side * calm, (own() - 0.5) * 0.052 * calm]
  return ({ x: bx, z: bz, w, d, eave, top, kind }) => {
    const alongZ = kind === 'gz' || (kind === 'hip' && d > w), deep = sag && kind !== 'flat' ? min(0.24, sag * (0.75 + 0.07 * (alongZ ? d : w))) : 0, flat = kind === 'flat' ? 0.3 : 1
    return (x, y, z) => {
      const k = clamp(y / 6, 0, 1.5), up = max(0, y - 2.4), front = max(0, y - 0.3) * smooth(-D * 0.5, 0, z), high = smooth(2.1, 3.7, y), low = y > 0 && y < 2.3 ? sin((PI * y) / 2.3) : 0
      let dx = amp * k * 0.4 * sin(y * 0.55 + z * 0.3 + ph[0]) + lean[0] * up, dy = y > 0.5 ? 0.012 * sin(x * 1.3 + ph[2]) * k : 0, dz = amp * k * sin(x * 0.7 + y * 0.8 + ph[1]) + lean[1] * max(up, front)
      // Bellies a few metres wide on the upper floors, and the hand of the plasterer everywhere
      const c = calm * (high * 0.045 * sin(x * 1.12 + 0.5 * sin(y * 0.8) + q[0]) * sin(y * 0.95 + q[1]) + 0.0065 * sin(x * 3.9 + y * 1.1 + q[2]) * sin(y * 3.1 - x * 0.7 + q[3]))
      const s = calm * side * (high * 0.034 * sin(z * 1.05 + 0.5 * sin(y * 0.9) + q[4]) * sin(y * 0.9 + q[5]) + 0.0065 * sin(z * 3.7 - y * 1.2 + q[6]) * sin(y * 3.3 + z * 0.6 + q[7]))
      dz += c - low * calm * (0.011 + 0.011 * sin(x * 0.9 + q[8])) * clamp((z + D / 2) / (D / 2), -1, 1)
      dx += s - low * calm * side * (0.01 + 0.01 * sin(z * 0.8 + q[9])) * clamp(x / (W / 2), -1, 1)
      const r = clamp((y - eave * 0.93) / 1.2, 0, 1)
      if (y > 0.5 && r) {
        const u = alongZ ? (2 * (z - bz + d / 2)) / d : (2 * (x - bx)) / w, a = alongZ ? z : x, middle = 1 - min(1, u * u), t = clamp((y - eave) / max(0.3, top - eave), 0, 1)
        dy -= deep * middle * r
        if (sag) dy += flat * r * (0.018 * sin(x * 2.1 + z * 1.7 + ph[3]) + 0.026 * sin(a * 2.7 + q[10]) * (0.4 + 0.6 * t)) - flat * 0.07 * 4 * t * (1 - t) * (0.5 + 0.5 * middle)
      }
      return [dx, dy, dz]
    }
  }
}

// ------------------------------------------------------------------ marks of use

const MASONRY = [M.brick, M.rubble, M.bands, M.ashlar], RENDER = [M.plaster, M.plasterWorn]
/**
 * Marks on one storey of one wall. at: { key, len, y, h, line: roof line above it or null, skin, open, hung: x of doors that the layout may hang here,
 * front, party, floor: a floor of beams lies on top of it, gable }. Returns { holes, beams, patches }: holes for facade(), the rest for dress().
 */
export function marks(own, at) {
  const { len, y, h, line, skin, open, hung, front, party, floor, gable } = at, holes = [], beams = [], patches = [], bare = MASONRY.includes(skin.mat), render = RENDER.includes(skin.mat)
  const topAt = (x) => { if (!line) return y + h; for (let i = 0; i + 1 < line.length; i++) if (x <= line[i + 1][0]) return lerp(line[i][1], line[i + 1][1], clamp((x - line[i][0]) / (line[i + 1][0] - line[i][0] || 1), 0, 1)); return line.at(-1)[1] }
  const free = (x, b, w, e, m) => x - w / 2 > 0.22 && x + w / 2 < len - 0.22 && b > y + 0.06 && b + e < min(topAt(x - w / 2), topAt(x + w / 2)) - 0.22 &&
    [...open, ...holes].every((o) => abs(o.x - x) > (o.w + w) / 2 + m || b > F.topOf(o) + m + (o.log || !o.w ? 0 : 0.14) || b + e < o.y - m) && hung.every((o) => abs(o - x) > w / 2 + 0.8 || b > 2.5)
  if (!bare && !render) return { holes, beams, patches }
  // A window or a door that nobody needs any more, filled with whatever was at hand
  if (!front && len > 3.6 && own() < (party ? 0.42 : 0.34)) for (let t = 0; t < 7; t++) {
    const door = y < 1 && own() < 0.4, w = door ? 0.95 + own() * 0.3 : 0.7 + own() * 0.35, e = door ? 1.95 : 0.95 + own() * 0.4, b = y + (door ? 0.07 : 0.95 + own() * 0.35), x = lerp(0.9, len - 0.9, own())
    if (!free(x, b, w, e, 0.35)) continue
    const fill = bare ? (skin.mat === M.brick ? [M.rubble, 0xe9dcc9] : [M.brick, 0xf0dccb]) : own() < 0.55 ? [M.rubble, 0xeadfce] : own() < 0.75 ? [M.brick, 0xe6cfbd] : [M.plaster, 0xd8ccb8]
    holes.push({ x, y: b, w, h: e, deep: 0.03 + own() * 0.05, room: [...fill, 0.95, 0.85], walled: true, lintel: own() < 0.75 })
    break
  }
  // Holes of the scaffold, in level rows. Render covers most of them.
  if (bare || !front) for (let b = Math.ceil((y + 0.55) / 1.32) * 1.32 + own() * 0.1; b < y + h + (line && !front ? 1.4 : -0.4); b += 1.32) {
    if (!bare && own() < 0.45) continue
    for (let x = 0.6 + own() * 1.1; x < len - 0.4; x += 1.8 + own() * 0.7) {
      const w = 0.095 + own() * 0.035, e = 0.11 + own() * 0.04
      if (own() < (bare ? 0.78 : 0.4) && free(x, b, w, e, 0.16)) holes.push({ x, y: b + (own() - 0.5) * 0.04, w, h: e, deep: 0.17, log: true })
    }
  }
  // Ends of the floor beams, and of the purlins under the gable
  const end = (x, b, out, w, e, purlin = false) => beams.push({ purlin, x, y: b, out, w, h: e, tint: F.BEAM[(own() * 4) | 0], shade: 0.7 + own() * 0.25 })
  if (!front && floor && own() < 0.6) for (let x = 0.5 + own() * 0.5; x < len - 0.35; x += 1.15 + own() * 0.75) if (own() < 0.86) if (free(x, y + h - 0.24, 0.15, 0.01, 0.05) || abs(topAt(x) - y - h) < 0.01) end(x, y + h - 0.2 - own() * 0.05, 0.025 + own() ** 1.7 * 0.13, 0.105 + own() * 0.035, 0.11 + own() * 0.045)
  if (gable) for (const t of [0.17, 0.5, 0.83]) { const x = len * t, w = 0.15; end(x, min(topAt(x - w / 2), topAt(x + w / 2)) - 0.27, front ? 0.3 : 0.1 + own() * 0.05, w, 0.17, true) }
  // Patches of newer render; on bare masonry the last pieces of old render
  for (let i = 0, n = render ? (own() < 0.7 ? 1 : 0) + (own() < 0.45 ? 1 : 0) : own() < 0.4 ? 2 : 0; i < n; i++) for (let t = 0; t < 5; t++) {
    const rx = 0.22 + own() * 0.5, ry = 0.2 + own() * 0.42, x = lerp(rx + 0.25, len - rx - 0.25, own()), c = y + (own() < 0.4 ? 0.1 + ry : lerp(ry + 0.1, h - ry - 0.2, own()))
    if (len < 2.4 || !free(x, c - ry, rx * 2, ry * 2, 0.12)) continue
    // Exactly these many random numbers, or all that follows would change: r = 40 for the outline
    const s = own() * 9, r = Array.from({ length: 40 }, own), shade = 0.86 + own() * 0.12, m = 30
    // A trowel leaves a rounded patch with a rough rim. The shader already marks the walls richly, so a third of them stay away.
    if (r[0] > 0.34) patches.push({ p: Array.from({ length: m }, (_, k) => { const a = ((k + 0.5 * r[k]) / m) * 2 * PI, q = 0.76 + 0.1 * sin(a * 2 + s) + 0.07 * sin(a * 3 - s) + 0.045 * sin(a * 7 + s * 3) + 0.07 * r[39 - k]; return [x + cos(a) * rx * q, c + sin(a) * ry * q] }), shade })
    break
  }
  return { holes, beams, patches }
}
/** Puts beams, lintels, patches (raw lime that nobody has washed over yet, so paler than the wall) on the wall, in the frame of facade(). From afar the filled openings are flat too. */
export function dress(g, level, { holes, beams, patches }) {
  if (level > 1) return g
  for (const { p, shade } of patches) {
    const q = level ? p.filter((_, i) => i % 4 === 0) : p
    g.use(M.limestone, 0xe9dcc4, shade, 0.95).shape(q, [], (a, b) => [a, b, 0.006])
  }
  for (const o of holes) {
    if (!o.walled) continue
    const X = o.w / 2
    if (level) g.use(...o.room).quad([o.x - X, o.y, 0.008], [o.x + X, o.y, 0.008], [o.x + X, o.y + o.h, 0.008], [o.x - X, o.y + o.h, 0.008])
    if (o.lintel) g.use(M.timber, F.BEAM[1], 0.85), F.beam(g, [o.x - X - 0.14, o.y + o.h + 0.06, -0.03], [o.x + X + 0.14, o.y + o.h + 0.05, -0.03], 0.09, 0.12, { ends: !level, skip: 'l' })
  }
  for (const b of beams) {
    if (level && (b.purlin || b.out < 0.1)) continue // in the shade of the verge, or too short
    const X = b.w / 2
    g.use(M.timber, b.tint, b.shade)
    if (level) g.box(b.x, b.y, b.out / 2, b.w, b.h, b.out, { skip: 'back top bottom' })
    else g.at(b.x, b.y, 0, () => g.box(0, 0, b.out / 2, b.w, b.h, b.out, { skip: 'back' }), { roll: (b.shade - 0.8) * 0.3 }), g.use(M.plaster, 0x8a7763, 0.7, 0.45).quad([b.x - X - 0.025, b.y - 0.02, 0.004], [b.x + X + 0.025, b.y - 0.02, 0.004], [b.x + X + 0.025, b.y + b.h + 0.025, 0.004], [b.x - X - 0.025, b.y + b.h + 0.025, 0.004])
  }
  return g
}
/** Clay pipe that brings the water of the roof down, in lengths pushed into each other. x along the wall, from y0 to y1. */
export function pipe(g, level, x, y0, y1) {
  const r = 0.062, n = level ? 1 : max(1, round((y1 - y0) / 0.46)), q = (y1 - y0) / n
  for (let i = 0; i < n; i++) {
    g.use(M.terracotta, [0xcf9474, 0xc58667, 0xd9a585][i % 3], 0.78 + g.rand() * 0.2, 0.95)
    const b = y0 + i * q, R = r + (level ? 0 : 0.012)
    if (level) g.surf(3, 1, (u, v) => [x - r * cos(PI * u), lerp(b, b + q, v), r * 1.2 * sin(PI * u)])
    else g.surf(6, 1, (u, v) => [x - lerp(r * 0.92, R, v) * cos(PI * u), lerp(b - 0.02, b + q, v), 0.012 + lerp(r * 0.92, R, v) * 1.2 * sin(PI * u)])
    if (!level && i % 3 === 1) g.use(M.iron, 0x7d6c5e).surf(6, 1, (u, v) => [x - (R + 0.006) * cos(PI * u), b + 0.2 + v * 0.03, 0.012 + (R + 0.008) * 1.2 * sin(PI * u)])
  }
  return g
}
/** Raised tiles over the hole that lets the smoke out: known from later village houses, a guess for this time. The roof lies at y, falling towards +Z by p. */
export function smokeHole(g, level, x, y, z, p) {
  g.at(x, y, z, () => {
    if (level) return g.use(M.terracotta, 0xb97f63, 0.8).quad([-0.3, 0.2, 0.34], [0.3, 0.2, 0.34], [0.3, 0.34, -0.3], [-0.3, 0.34, -0.3]).use(M.plaster, 0x1d1713, 1, 0.3).quad([-0.26, -0.12, 0.24], [0.26, -0.12, 0.24], [0.26, 0.22, 0.24], [-0.26, 0.22, 0.24])
    g.use(M.brick, 0xcdb5a2, 0.8)
    for (const s of [-1, 1]) g.box(s * 0.26, -0.3, 0, 0.1, 0.52, 0.5, { skip: 'bottom' })
    g.box(0, -0.3, -0.22, 0.5, 0.56, 0.08, { skip: 'bottom' })
    g.use(M.plaster, 0x1d1713, 1, 0.25).quad([-0.22, -0.3, -0.16], [0.22, -0.3, -0.16], [0.22, 0.25, -0.16], [-0.22, 0.25, -0.16])
    F.pantiles(g, [-0.4, 0.21, 0.42], [0.4, 0.21, 0.42], [0.4, 0.21 + 0.85 * p * 0.55, -0.38], [-0.4, 0.21 + 0.85 * p * 0.55, -0.38], { level: 0, pitch: 0.2, course: 0.4, top: true })
  })
  return g
}
/** Grass and houseleek that found some earth between the tiles. */
export function tuft(g, x, y, z, s) {
  const r = g.rand
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.283, l = s * (0.5 + r() * 0.7), o = 0.35 + r() * 0.5, c = cos(a), q = sin(a), w = 0.006 + r() * 0.004
    g.use(i % 3 ? M.drygrass : M.grass, i % 3 ? 0xe6d3a0 : 0xa9b07a, 0.8 + r() * 0.3)
    const tip = [x + q * l * o, y + l, z + c * l * o]
    g.tri([x - c * w, y, z + q * w], [x + c * w, y, z - q * w], tip).tri([x + c * w, y, z - q * w], [x - c * w, y, z + q * w], tip)
  }
  return g
}
