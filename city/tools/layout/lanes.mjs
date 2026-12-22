// The lane network. Main streets come from data/geo.json; between them lanes are traced through a field of directions that
// follows the main streets, the contours and the shore, at a spacing that depends on how densely a quarter is built.
import { BIT, Hash, PI, abs, atan2, bounds, clamp, cos, exp, floor, hash2, hypot, inside, lerp, max, min, noise, random, round, segment, sin, smooth, walkLine } from './lib.mjs'
import { G } from '../../src/world/ground-kinds.js'

const F = 16 // cell of the direction field
export const SHOPS = 4.8 // depth of the shops behind the porticoes, built by the forums agent

/** Average over 2r + 1 cells each way, taken only from cells of the same class. */
function thin(a, same, n, r) {
  const pass = (src, step, line) => {
    const out = new Float32Array(src.length)
    for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) {
      const k = q * line + p * step, c = same(k)
      let s = 0, m = 0
      for (let e = max(0, p - r); e <= min(n - 1, p + r); e++) { const o = q * line + e * step; if (same(o) === c) (s += src[o]), m++ }
      out[k] = s / m
    }
    return out
  }
  return pass(pass(a, 1, n), n, 1)
}

export function field(region, geo, height) {
  const n = region.size / F, c4 = new Float32Array(n * n), s4 = new Float32Array(n * n), c2 = new Float32Array(n * n), s2 = new Float32Array(n * n)
  const ribbon = new Float32Array(n * n), dens = new Float32Array(n * n), kind = new Uint8Array(n * n), kinds = ['none', 'dense', 'urban', 'suburban', 'garden', 'field', 'palace', 'monastic']
  const put = (k, a, w) => ((c4[k] += w * cos(4 * a)), (s4[k] += w * sin(4 * a)))
  const X = (i) => region.x0 + (i + 0.5) * F, Z = (j) => region.z0 + (j + 0.5) * F
  const boxes = geo.districts.map((d) => d.poly.reduce((b, [x, z]) => [min(b[0], x), min(b[1], z), max(b[2], x), max(b[3], z)], [1e9, 1e9, -1e9, -1e9]))
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = X(i), z = Z(j), k = j * n + i, gx = (height(x + 24, z) - height(x - 24, z)) / 48, gz = (height(x, z + 24) - height(x, z - 24)) / 48
      const g = hypot(gx, gz), a = atan2(gx, -gz) // along the contour
      put(k, a, smooth(0.07, 0.2, g) * 1.5)
      c2[k] = cos(2 * a) * smooth(0.015, 0.08, g) + cos(2 * PI * noise(x / 700, z / 700, 5)) * 0.35
      s2[k] = sin(2 * a) * smooth(0.015, 0.08, g) + sin(2 * PI * noise(x / 700, z / 700, 5)) * 0.35
      put(k, noise(x / 420, z / 420, 3) * PI, 0.2)
      const d = geo.districts.findIndex((d, q) => x >= boxes[q][0] && x <= boxes[q][2] && z >= boxes[q][1] && z <= boxes[q][3] && inside(d.poly, x, z))
      if (d >= 0) (dens[k] = geo.districts[d].density), (kind[k] = kinds.indexOf(geo.districts[d].kind))
    }
  const spread = (pts, w, r) => {
    for (const p of walkLine(pts, 12)) {
      const a = atan2(p.dz, p.dx), R = Math.ceil((r * 2.2) / F), ci = floor((p.x - region.x0) / F), cj = floor((p.z - region.z0) / F)
      for (let j = max(0, cj - R); j <= min(n - 1, cj + R); j++)
        for (let i = max(0, ci - R); i <= min(n - 1, ci + R); i++) put(j * n + i, a, w * exp(-hypot(X(i) - p.x, Z(j) - p.z) / r) * 0.25)
    }
  }
  // Main streets set the direction of whole quarters, as they had done since the city was laid out
  for (const s of geo.streets) spread(s.points, s.kind === 'mese' ? 3 : s.kind === 'major' ? 2 : 1.2, s.kind === 'mese' ? 150 : s.kind === 'major' ? 110 : 60)
  for (const w of [...Object.values(geo.walls.sea).map((w) => w.line), geo.walls.land.inner, geo.walls.galata]) spread(w, 1.5, 50)
  const blur = (a) => {
    const o = new Float32Array(a.length)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let s = 0, m = 0
      for (let q = max(0, j - 1); q <= min(n - 1, j + 1); q++) for (let p = max(0, i - 1); p <= min(n - 1, i + 1); p++) (s += a[q * n + p]), m++
      o[j * n + i] = s / m
    }
    return o
  }
  let C = c4, S = s4, D = dens
  for (let q = 0; q < 3; q++) (C = blur(C)), (S = blur(S))
  // Quarters thin out over some 200 m, but town and country stay apart at the walls
  const town = (k) => kinds[kind[k]] !== 'field' && kinds[kind[k]] !== 'none' && kinds[kind[k]] !== 'palace'
  for (let q = 0; q < 2; q++) D = thin(D, town, n, 4)
  // Along the streets out of town the houses go on for longer
  for (const s of geo.streets) for (const p of walkLine(s.points, 12)) {
    const ci = floor((p.x - region.x0) / F), cj = floor((p.z - region.z0) / F)
    for (let j = max(0, cj - 3); j <= min(n - 1, cj + 3); j++) for (let i = max(0, ci - 3); i <= min(n - 1, ci + 3); i++) {
      const k = j * n + i, e = hypot(X(i) - p.x, Z(j) - p.z)
      if (town(k) && D[k] > 0.12 && D[k] < 0.5) ribbon[k] = max(ribbon[k], 0.2 * smooth(58, 20, e))
    }
  }
  for (let k = 0; k < n * n; k++) D[k] = min(max(D[k], 0.5), D[k] + ribbon[k])
  const get = (a, x, z) => {
    const u = clamp((x - region.x0) / F - 0.5, 0, n - 1.001), v = clamp((z - region.z0) / F - 0.5, 0, n - 1.001), i = floor(u), j = floor(v), k = j * n + i
    return lerp(lerp(a[k], a[k + 1], u - i), lerp(a[k + n], a[k + n + 1], u - i), v - j)
  }
  const cell = (x, z) => clamp(floor((z - region.z0) / F), 0, n - 1) * n + clamp(floor((x - region.x0) / F), 0, n - 1)
  return {
    /** Angle of one of the two axes (the other is 90° off). */
    angle: (x, z) => atan2(get(S, x, z), get(C, x, z)) / 4 + (noise(x / 130, z / 130, 8) - 0.5) * 0.42 + (noise(x / 38, z / 38, 9) - 0.5) * 0.2,
    major: (x, z) => atan2(get(s2, x, z), get(c2, x, z)) / 2,
    /** The borders of the districts on the map are straight lines. In the city they were not. */
    density: (x, z) => {
      const a = x + (noise(x / 170, z / 170, 6) - 0.5) * 150, b = z + (noise(x / 170, z / 170, 7) - 0.5) * 150
      return town(cell(a, b)) === town(cell(x, z)) ? get(D, a, b) : get(D, x, z)
    },
    kind: (x, z) => kinds[kind[cell(x, z)]],
  }
}

export const table = (d, t) => {
  for (let i = 1; i < t.length; i++) if (d <= t[i][0]) return lerp(t[i - 1][1], t[i][1], (d - t[i - 1][0]) / (t[i][0] - t[i - 1][0]))
  return t[t.length - 1][1]
}
const spacing = (d) => table(d, [[0, 260], [0.03, 230], [0.1, 150], [0.15, 125], [0.3, 128], [0.4, 104], [0.5, 78], [0.6, 68], [0.75, 56], [0.85, 50], [1, 46]])
const cross = (d) => table(d, [[0, 320], [0.1, 230], [0.3, 170], [0.5, 112], [0.75, 90], [1, 76]])

/** passages: [{ x, z, dx, dz }…] gaps in the porticoes, pointing away from the street. */
export function lanes(region, geo, height, f, passages, seed = 11) {
  const rnd = random(seed), all = [], hash = new Hash(20)
  const blocked = (x, z) => {
    const b = region.bits(x, z)
    return b === 255 || (b & (BIT.water | BIT.site | BIT.wall | BIT.forum)) !== 0
  }
  const free = (x, z, dx, dz, r = 2.2) => !blocked(x, z) && !blocked(x - dz * r, z + dx * r) && !blocked(x + dz * r, z - dx * r)
  const push = (lane) => {
    lane.id = all.length
    all.push(lane)
    lane.samples = walkLine(lane.pts, 4)
    for (const p of lane.samples) hash.add(p.x, p.z, { ...p, lane })
    return lane
  }
  const [rx0, rz0, rx1, rz1] = [region.x0, region.z0, region.x0 + region.size, region.z0 + region.size]
  for (const s of geo.streets) {
    if (!s.points.some(([x, z]) => x > rx0 && x < rx1 && z > rz0 && z < rz1)) continue
    push({ pts: s.points, w: s.width, kind: s.kind, name: s.name, main: true, porticoed: !!s.porticoed })
  }
  const dirAt = (x, z, dx, dz) => {
    // Axis of the field closest to the current heading
    const a = f.angle(x, z)
    let best = null, m = -2
    for (let q = 0; q < 4; q++) {
      const c = cos(a + (q * PI) / 2), s = sin(a + (q * PI) / 2), d = c * dx + s * dz
      if (d > m) (m = d), (best = [c, s])
    }
    return best
  }
  const edge = (l) => l.w / 2 + (l.porticoed ? SHOPS : 0)
  const parallel = (x, z, dx, dz, r, own) => {
    // Nearest lane running the same way: distance to its edge
    let best = 1e9, who = null
    for (const p of hash.near(x, z, r + 18)) {
      if (p.lane === own || abs(p.dx * dx + p.dz * dz) < 0.72) continue
      const d = hypot(p.x - x, p.z - z) - edge(p.lane) + 1.6
      if (d < best) (best = d), (who = p)
    }
    return best < r ? { d: best, p: who } : null
  }
  // Lanes along the main axis of a quarter lie close together, those across it far apart: long narrow blocks.
  const room = (x, z, dx, dz, d) => {
    const m = f.major(x, z), c = abs(cos(m) * dx + sin(m) * dz)
    return lerp(cross(d), spacing(d), smooth(0.55, 0.85, c))
  }
  // Some quarters are laid out tightly, others generously
  const loose = (x, z) => 0.78 + 0.56 * noise(x / 330, z / 330, 12)
  const trace = (x, z, dx, dz, limit) => {
    const out = []
    let end = 'limit'
    for (let i = 0; i < limit / 3; i++) {
      const [c, s] = dirAt(x, z, dx, dz)
      dx = lerp(dx, c, 0.3)
      dz = lerp(dz, s, 0.3)
      const l = hypot(dx, dz)
      dx /= l
      dz /= l
      const nx = x + dx * 3, nz = z + dz * 3
      if (!free(nx + dx * 2, nz + dz * 2, dx, dz)) { end = 'blocked'; break }
      const d = f.density(nx, nz)
      if (d < 0.02) { end = 'edge'; break }
      const S = room(nx, nz, dx, dz, d) * loose(nx, nz), near = parallel(nx, nz, dx, dz, S * 0.6)
      if (near) { end = near.p; break }
      if (out.length > 24 && out.slice(0, -20).some((q) => hypot(q[0] - nx, q[1] - nz) < S * 0.6)) { end = 'self'; break }
      x = nx
      z = nz
      out.push([x, z])
    }
    return { pts: out, end }
  }
  const major = (x, z) => {
    const m = f.major(x, z)
    return dirAt(x, z, cos(m), sin(m))
  }
  const join = (t) => {
    // Bend a dead end into the lane it ran up against
    if (typeof t.end !== 'object' || !t.pts.length || t.end.lane.porticoed || rnd() > 0.7) return
    const [x, z] = t.pts[t.pts.length - 1], { x: a, z: b } = t.end, d = hypot(a - x, b - z), n = Math.ceil(d / 3)
    for (let i = 1; i <= n; i++) if (blocked(lerp(x, a, i / n), lerp(z, b, i / n))) return
    if (d < 45) t.pts.push([lerp(x, a, 0.5) + (rnd() - 0.5) * 3, lerp(z, b, 0.5) + (rnd() - 0.5) * 3], [a, b])
  }
  const start = (x, z) => {
    const d = f.density(x, z)
    if (d < 0.02 || blocked(x, z) || f.kind(x, z) === 'palace') return null
    const [dx, dz] = major(x, z), S = spacing(d) * loose(x, z)
    if (parallel(x, z, dx, dz, S * 0.86)) return null
    const a = trace(x, z, dx, dz, 700), b = trace(x, z, -dx, -dz, 700)
    join(a)
    join(b)
    const pts = [...b.pts.reverse(), [x, z], ...a.pts]
    if (pts.length < 14) return null
    return push({ pts, w: d > 0.6 ? 2.7 + rnd() * 1.3 : d > 0.3 ? 3 + rnd() * 1.2 : 3 + rnd() * 0.6, kind: d > 0.2 ? 'lane' : 'path', family: 'A' })
  }
  // Long lanes: grow outwards from the main streets, then fill what is left
  for (let q = 0; q < all.length; q++) {
    const l = all[q]
    for (const p of walkLine(l.pts, 14)) for (const s of rnd() < 0.5 ? [1, -1] : [-1, 1]) {
      const d = f.density(p.x, p.z), off = spacing(d) * loose(p.x, p.z) * (0.95 + rnd() * 0.3) + edge(l)
      start(p.x - p.dz * off * s, p.z + p.dx * off * s)
    }
    if (q === all.length - 1 && !l.late) for (let i = 0; i < 9000; i++) {
      const r = start(rx0 + rnd() * region.size, rz0 + rnd() * region.size)
      if (r) r.late = true
    }
  }
  /** Cross lane from a point on lane l (or a passage) heading dx,dz until it meets the next lane. */
  const shoot = (l, px, pz, dx, dz, skip, dead, sure = false) => {
    const d = f.density(px, pz), C = cross(d), limit = sure ? 160 : spacing(d) * (dead ? 0.35 + rnd() * 0.25 : 2.3), through = rnd() < 0.3
    let x = px + dx * skip, z = pz + dz * skip, hit = null, passed = 0, par = false
    const pts = [[px, pz], [x, z]]
    for (let i = 0; i < limit / 3; i++) {
      const [c, e] = dirAt(x, z, dx, dz)
      dx = lerp(dx, c, 0.22)
      dz = lerp(dz, e, 0.22)
      const m = hypot(dx, dz)
      dx /= m
      dz /= m
      x += dx * 3
      z += dz * 3
      if (!free(x + dx * 2, z + dz * 2, dx, dz)) break
      let stop = null
      for (const o of hash.near(x, z, 16)) {
        if (o.lane === l || (pts.length < 5 && hypot(o.x - px, o.z - pz) < l.w)) continue
        const e = hypot(o.x - x, o.z - z)
        if (!sure && abs(o.dx * dx + o.dz * dz) > 0.75 && e < o.lane.w / 2 + 13) { par = true; break }
        if (e < o.lane.w / 2 + 2.4 && (!stop || e < stop.e)) stop = { e, o }
      }
      if (par) break
      pts.push([x, z])
      if (stop && stop.o.lane !== hit) {
        hit = stop.o.lane
        if (!through || passed++) { pts.push([stop.o.x, stop.o.z]); break }
      }
    }
    if ((!hit && !dead && (par || rnd() < 0.5 || pts.length < 6)) || pts.length < 4) return null
    return push({ pts, w: d > 0.6 ? 2.3 + rnd() * 1 : 2.5 + rnd() * 0.9, kind: hit ? (d > 0.2 ? 'lane' : 'path') : d > 0.2 ? 'alley' : 'path', family: 'B', from: l.id })
  }
  // The gaps in the porticoes first, then cross lanes between the long ones
  for (const p of passages) {
    const l = all.filter((l) => l.porticoed).reduce((b, l) => { const e = min(...l.samples.map((q) => hypot(q.x - p.x, q.z - p.z))); return !b || e < b.e ? { l, e } : b }, null)?.l
    if (!l || all.some((o) => o.main && !o.porticoed && [o.samples[0], o.samples[o.samples.length - 1]].some((q) => hypot(q.x - p.x, q.z - p.z) < 16))) continue
    const c = l.samples.reduce((b, q) => (hypot(q.x - p.x, q.z - p.z) < hypot(b.x - p.x, b.z - p.z) ? q : b))
    const s = l.w / 2 + SHOPS + 2.5
    shoot(l, c.x + p.dx * 2, c.z + p.dz * 2, p.dx, p.dz, s, false, true)
  }
  const long = all.length
  for (let q = 0; q < long; q++) {
    const l = all[q], line = walkLine(l.pts, 3)
    if (l.porticoed || l.family === 'B') continue
    for (const side of [1, -1]) {
      let s = 8 + rnd() * 30
      while (s < line.length_ - 6) {
        const p = line[min(line.length - 1, round(s / 3))], d = f.density(p.x, p.z)
        s += cross(d) * (0.6 + rnd() * 0.9)
        if (d < 0.02 || f.kind(p.x, p.z) === 'palace' || parallel(p.x - p.dz * side * 9, p.z + p.dx * side * 9, -p.dz, p.dx, cross(d) * 0.5, l)) continue
        shoot(l, p.x, p.z, -p.dz * side, p.dx * side, l.w / 2 + 1, rnd() < 0.16)
      }
    }
  }
  // Keep what hangs together with the main streets
  const parent = all.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  for (const l of all) for (const p of walkLine(l.pts, 2)) for (const o of hash.near(p.x, p.z, 4 + l.w / 2)) {
    if (o.lane === l || hypot(o.x - p.x, o.z - p.z) > o.lane.w / 2 + l.w / 2 + 1.2) continue
    const a = find(l.id), b = find(o.lane.id)
    if (a !== b) parent[a] = b
  }
  const isMain = new Set(all.filter((l) => l.main).map((l) => find(l.id)))
  const kept = all.filter((l) => isMain.has(find(l.id)))
  // Widen a crossing here and there into a small square
  const squares = [], spots = new Hash(100)
  for (const l of kept) {
    if (l.family !== 'B') continue
    const [x, z] = l.pts[l.pts.length - 1], d = f.density(x, z)
    if (d < 0.38 || rnd() > 0.5) continue
    if ([...spots.near(x, z, 230)].some((q) => hypot(q.x - x, q.z - z) < 165 + 60 * hash2(round(x), round(z)))) continue
    let clear = true
    for (const o of hash.near(x, z, 40)) if (o.lane.kind === 'mese' || (o.lane.main && hypot(o.x - x, o.z - z) < 16)) clear = false
    for (let a = 0; a < 12 && clear; a++) if (blocked(x + 17 * cos(a), z + 17 * sin(a)) || abs(height(x + 13 * cos(a), z + 13 * sin(a)) - height(x, z)) > 1.6) clear = false
    if (!clear) continue
    const r = 7.5 + rnd() * 6.5, e = 0.65 + rnd() * 0.35, t = f.angle(x, z), ring = []
    for (const a of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      // Irregular quadrilateral, long side along the lanes
      const u = a[0] * r * (0.85 + rnd() * 0.3), v = a[1] * r * e * (0.85 + rnd() * 0.3)
      ring.push([x + u * cos(t) - v * sin(t), z + u * sin(t) + v * cos(t)])
    }
    const sq = { x, z, r, ring, t }
    squares.push(sq)
    spots.add(x, z, sq)
  }
  return { lanes: kept, squares }
}

/** Draw streets into the region: signed distance and surface. */
export function paintStreets(region, lanes, squares, surfaceOf, paved = []) {
  const put = (k, d, g) => {
    const v = clamp(round(d * 12), -127, 127)
    if (v > region.sd[k]) {
      region.sd[k] = v
      if (d > 0) region.ground[k] = g
    }
    if (d > 0) region.mask[k] |= BIT.street
  }
  const order = { path: 0, alley: 1, lane: 2, minor: 3, major: 4, mese: 5 }
  for (const l of [...lanes].sort((a, b) => order[a.kind] - order[b.kind])) {
    const h = l.w / 2, r = h + 10.6
    l.surface = surfaceOf(l)
    const line = walkLine(l.pts, 5)
    for (let i = 1; i < line.length; i++) {
      const a = [line[i - 1].x, line[i - 1].z], b = [line[i].x, line[i].z]
      region.box(min(a[0], b[0]) - r, min(a[1], b[1]) - r, max(a[0], b[0]) + r, max(a[1], b[1]) + r, (k, x, z) => {
        const d = h - segment(x, z, a, b)
        if (d > -10.6) put(k, d, l.surface)
      })
    }
  }
  for (const q of squares) region.box(q.x - q.r * 2 - 10, q.z - q.r * 2 - 10, q.x + q.r * 2 + 10, q.z + q.r * 2 + 10, (k, x, z) => {
    let e = 1e9
    for (let i = 0; i < 4; i++) e = min(e, segment(x, z, q.ring[i], q.ring[(i + 1) % 4]))
    put(k, inside(q.ring, x, z) ? e : -e, q.surface)
  })
  for (const ring of paved) {
    const [x0, z0, x1, z1] = bounds(ring)
    region.box(x0 - 10, z0 - 10, x1 + 10, z1 + 10, (k, x, z) => {
      let e = 1e9
      for (let i = 0; i < ring.length; i++) e = min(e, segment(x, z, ring[i], ring[(i + 1) % ring.length]))
      const d = inside(ring, x, z) ? e : -e
      if (d > 0) region.sd[k] = max(region.sd[k], 0), (region.ground[k] = G.slabs)
      if (d > -10.6) put(k, d, G.slabs)
    })
  }
}
