// Sets houses along both edges of every lane: rows with party walls where the town is dense, single houses with yards
// where it thins out, tall houses behind the porticoes, warehouses by the harbours, farms along country paths.
import { BIT, Hash, PI, abs, atan2, ceil, clamp, cos, floor, hash2, hypot, inside, lerp, max, min, noise, overlap, random, round, segment, sin, smooth, walkLine } from './lib.mjs'
import { SHOPS, table } from './lanes.mjs'

// Lime washes, sRGB. They only colour the plaster of a house (see src/world/fabric.js).
const WASH = [
  [0xf6f1e6, 20], [0xefe6d4, 18], [0xf2e4c4, 13], [0xe9d2a0, 10], [0xdfbf86, 6], [0xf0d3bd, 9], [0xe6bba2, 6], [0xd99f85, 2.5],
  [0xdde3e2, 7], [0xc9d3d6, 3.5], [0xd9d3c4, 8], [0xcdbfa6, 5], [0xe4dcc0, 6],
]
const washSum = WASH.reduce((s, w) => s + w[1], 0)
export const wash = (rnd) => {
  let r = rnd() * washSum
  const c = WASH.find((w) => (r -= w[1]) < 0)?.[0] ?? WASH[0][0], k = 0.88 + rnd() * 0.12
  return [16, 8, 0].reduce((o, b) => (o << 8) | clamp(round(((c >> b) & 255) * k * (0.985 + rnd() * 0.03)), 0, 255), 0)
}

export class Builder {
  constructor(region, height, protos, seed = 5) {
    Object.assign(this, { region, height, protos, rnd: random(seed), items: [], houses: [], hash: new Hash(24) })
    this.by = {}
    for (const p of protos) (this.by[p.kind] ??= []).push(p)
  }
  pick(list) {
    let s = 0
    for (const p of list) s += p.weight
    let r = this.rnd() * s
    return list.find((p) => (r -= p.weight) < 0) ?? list[0]
  }
  /** Adds an instance; tilt = rise of the ground per metre along the local x axis. */
  put(name, x, z, yaw, o = {}) {
    const it = { name, x, z, yaw, y: o.y ?? this.height(x, z), sx: o.sx ?? o.s ?? 1, sy: o.sy ?? o.s ?? 1, sz: o.sz ?? o.s ?? 1, tilt: o.tilt ?? 0, tint: o.tint ?? 0xffffff }
    this.items.push(it)
    return it
  }
  /** Tries to stand a house with the middle of its front at (x, z), its front looking along yaw. Returns the house or null. */
  place(p, x, z, yaw, { sx = 1, slack = 0.12, neighbour = null, tint, drop = 2.7, margin = 0, force = 0, flat = 0 } = {}) {
    const { region, height } = this, fx = sin(yaw), fz = cos(yaw), rx = cos(yaw), rz = -sin(yaw)
    const w = p.w * sx, a = w / 2, b = p.d / 2, cx = x + rx * p.cx - fx * b, cz = z + rz * p.cx - fz * b
    const box = { x: cx, z: cz, a: a + margin, b: b + margin, dx: rx, dz: rz }
    // A wide shop front does not go with a steep street: one end would hang above it or sink into it
    if (/shop|bakery|tenement/.test(p.kind) || p.name === 'row-12') {
      let a0 = 1e9, a1 = -1e9
      for (let i = 0; i <= 4; i++) { const u = (i / 4 - 0.5) * w * 0.94, h = height(x + rx * u + fx * 0.5, z + rz * u + fz * 0.5); a0 = min(a0, h), a1 = max(a1, h) }
      if (a1 - a0 > 0.55) return null
    }
    // The house with a second shop round the corner needs a street there
    if (p.name === 'corner-02' && region.street(x - rx * (w / 2 + 1) - fx * 3, z - rz * (w / 2 + 1) - fz * 3) < 0) return null
    // Ground bits under the body, the crisp street edge along its outline
    const nu = ceil(w * 1.5) * 2, nv = ceil(p.d * 1.5) * 2
    const stop = BIT.water | BIT.site | BIT.wall | BIT.forum | BIT.house
    let lo = 1e9, hi = -1e9
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = lerp(-a - margin + 0.15, a + margin - 0.15, i / nu), v = lerp(-b - margin + 0.15, b + margin - 0.15, j / nv), X = cx + rx * u + fx * v, Z = cz + rz * u + fz * v
      const m = region.bits(X, Z)
      if (m & (neighbour ? stop & ~BIT.house : stop)) return null
      if (region.street(X, Z) > (i === 0 || j === 0 || i === nu || j === nv ? 0.12 : 0)) return null
      if (i % 2 === 0 && j % 2 === 0) { const h = height(X, Z); lo = min(lo, h); hi = max(hi, h) }
    }
    const covers = (X, Z, m = 0.1) => abs((X - cx) * rx + (Z - cz) * rz) < a + m && abs((X - cx) * fx + (Z - cz) * fz) < b + m
    for (const o of this.hash.near(cx, cz, 34)) if (overlap(box, o.box, neighbour === o ? 1.1 : slack) || (o !== neighbour && covers(o.doorX + o.fx * 0.9, o.doorZ + o.fz * 0.9))) return null
    // The door needs room in front of it
    if (region.bits(x + rx * p.door + fx * 1.1, z + rz * p.door + fz * 1.1) & (BIT.house | BIT.water)) return null
    if (flat && hi - lo > flat) return null
    const dx = x + rx * p.door, dz = z + rz * p.door, sill = height(dx + fx * 0.6, dz + fz * 0.6)
    // Houses that can be entered must have all their floor above the ground, and a doorstep one can climb
    const y = p.open ? hi + 0.05 : max(sill, height(dx, dz)) + 0.07 + force
    if (p.open && y - sill > 0.34) return null
    if (y - lo > drop || hi - y > p.eave * 0.55) return null
    if (lo < 1) return null
    const it = this.put(p.name, x, z, yaw, { y, sx, tint: tint ?? wash(this.rnd) })
    const h = { ...it, p, box: { ...box, a, b }, fx, fz, rx, rz, item: it, doorX: dx, doorZ: dz, back: height(x - fx * (p.d + 1), z - fz * (p.d + 1)) }
    this.houses.push(h)
    this.hash.add(cx, cz, h)
    region.rect(cx, cz, a, b, rx, rz, (k) => (region.mask[k] |= BIT.house))
    return h
  }
}

/** The houses with open doors, spread over the old city, most of them near the main streets. */
export function openHouses(b, lanes, f, want) {
  const done = [], { rnd, region } = b, main = lanes.filter((l) => l.porticoed).flatMap((l) => walkLine(l.pts, 25))
  const pool = lanes.filter((l) => !l.porticoed && l.w < 9 && l.kind !== 'path')
  for (const [name, n] of Object.entries(want)) {
    const p = b.protos.find((q) => q.name === name)
    let left = n
    for (let t = 0; t < 40000 && left; t++) {
      const l = pool[floor(rnd() * pool.length)], line = walkLine(l.pts, 2), q = line[floor(rnd() * line.length)], side = rnd() < 0.5 ? 1 : -1
      const near = min(...main.map((m) => hypot(m.x - q.x, m.z - q.z)))
      if (f.density(q.x, q.z) < 0.5 || (left > n * 0.3 && (near > 130 || q.x < -1900)) || done.some((o) => hypot(o.x - q.x, o.z - q.z) < (o.name === name ? 230 : 45))) continue
      const nx = -q.dz * side, nz = q.dx * side, off = l.w / 2 + 0.2, X = q.x + nx * off, Z = q.z + nz * off, yaw = atan2(-nx, -nz)
      let push = 0
      for (let i = -1; i <= 1; i += 0.2) push = max(push, region.street(X + cos(yaw) * (p.w / 2) * i, Z - sin(yaw) * (p.w / 2) * i) + 0.05)
      if (push > 0.5) continue
      const h = b.place(p, X + nx * push, Z + nz * push, yaw, { flat: 0.6 })
      if (!h) continue
      h.lane = l
      h.mix = 'open'
      done.push({ name, room: p.room, x: h.doorX, z: h.doorZ, y: h.y, yaw, item: h })
      left--
    }
  }
  return done
}

const mixes = {
  main: { shop: 55, tenement: 18, row: 22, mansion: 2, bakery: 1 },
  tall: { tenement: 46, high: 54 },
  dense: { row: 70, shop: 9, tenement: 6, court: 3, free: 4, bath: 0.35, bakery: 1, mansion: 0.7 },
  urban: { row: 52, free: 14, court: 13, shop: 4, bath: 0.3, bakery: 0.7, mansion: 1.2, farm: 2 },
  suburban: { free: 38, court: 20, row: 18, farm: 18, mansion: 1 },
  country: { farm: 62, barn: 14, free: 24 },
  harbour: { warehouse: 34, row: 34, shop: 18, tenement: 8, court: 3 },
}

/**
 * Is this spot one of the gardens of a built-up quarter? Whole plots, not crumbs: hardly any by the Mese, about a third of
 * the ground on the outer hills. The middle of the oldest quarter (f.core) has none.
 */
export const garden = (f, x, z, d = f.density(x, z)) =>
  !(f.core && inside(f.core, x, z)) && noise(x / 52, z / 52, 101) * 0.72 + noise(x / 21, z / 21, 102) * 0.28 < table(d, [[0.4, 0.6], [0.5, 0.54], [0.6, 0.48], [0.75, 0.39], [0.85, 0.3], [1, 0.24]])

/**
 * What stands behind the houses on the lane: a court, then a second house that looks back at the first, and so on until the
 * block is full. This is how the quarters were built up, and it keeps the blocks from being empty in the middle.
 */
export function backs(b, f, { harbours = [] } = {}) {
  const { region, rnd, by } = b, stop = BIT.water | BIT.site | BIT.wall | BIT.forum | BIT.house | BIT.yard
  const rows = by.row.filter((p) => p.storeys < 3), low = [...by.free, ...rows.filter((p) => p.w < 7.6 && p.d < 9.6)], stores = by.warehouse.filter((p) => p.w * p.d < 230)
  const harbour = (x, z) => harbours.some((h) => h.some((p, i) => segment(x, z, p, h[(i + 1) % h.length]) < 150))
  const queue = b.houses.filter((h) => h.lane && h.mix !== 'open' && !/church|cells|bath/.test(h.p.kind))
  let n = 0
  for (let i = 0; i < queue.length; i++) {
    const h = queue[i], d = f.density(h.x, h.z)
    if (d < 0.4 || f.kind(h.x, h.z) === 'palace' || rnd() > lerp(0.3, 0.96, smooth(0.42, 0.92, d))) continue
    // Houses behind a portico have their court in front
    const w = h.p.w * h.sx, e = h.turned ? -1 : 1, start = h.turned ? 0 : h.p.d, B = (u, v) => [h.x + h.rx * u - h.fx * v * e, h.z + h.rz * u - h.fz * v * e]
    let depth = 1
    while (depth < 40) { const [X, Z] = B(0, start + depth); if (region.bits(X, Z) & stop || region.street(X, Z) > -0.4) break; depth += 0.7 }
    if (depth < 9.5) continue
    const quay = harbour(h.x, h.z)
    for (let t = 0; t < 5; t++) {
      const p = b.pick(quay && rnd() < 0.4 ? stores : d > 0.7 && rnd() < 0.6 ? rows : t > 2 ? low.filter((q) => q.d < 9) : low)
      const spare = depth - p.d - 0.8, court = min(spare, 3.2 + rnd() * lerp(7, 3.4, d))
      if (spare < 2.6) continue
      const [x, z] = B((rnd() - 0.5) * max(1, w - p.w), start + court), cx = x - (h.fx * p.d * e) / 2, cz = z - (h.fz * p.d * e) / 2
      if (garden(f, cx, cz, d)) break
      const o = b.place(p, x, z, h.yaw + (h.turned ? PI : 0) + (rnd() - 0.5) * 0.07, { margin: 0.3, drop: 2.5, slack: 0.02 })
      if (!o) continue
      Object.assign(o, { lane: h.lane, mix: h.mix, side: h.side, behind: h })
      queue.push(o)
      n++
      break
    }
  }
  return n
}

/** Wings, workshops and sheds in what is still open. They stand square to their nearest neighbour; ways are left between them. */
export function infill(b, f) {
  const { region, rnd, by } = b, { x0, z0, size } = region
  const small = [...by.free, ...by.row.filter((p) => p.w < 7.6 && p.d < 9.5 && p.storeys < 3), ...by.warehouse.filter((p) => p.w * p.d < 150), ...by.shed]
  let n = 0
  for (const step of [9, 6]) for (let x = x0; x < x0 + size; x += step) for (let z = z0; z < z0 + size; z += step) {
    const X = x + (rnd() - 0.5) * step * 0.6, Z = z + (rnd() - 0.5) * step * 0.6
    if (region.bits(X, Z) & 191 || region.street(X, Z) > -6) continue
    const d = f.density(X, Z)
    if (d < 0.42 || f.kind(X, Z) === 'palace' || garden(f, X, Z, d) || rnd() > lerp(0.12, step === 6 ? 0.55 : 0.9, smooth(0.42, 0.92, d))) continue
    let near = null, best = 24
    for (const h of b.hash.near(X, Z, 24)) { const e = hypot(h.box.x - X, h.box.z - Z); if (e < best) (best = e), (near = h) }
    // Far from any house there is no way in either
    if (!near) continue
    const p = b.pick(step === 6 ? by.shed : small), a = near.yaw + floor(rnd() * 4) * (PI / 2)
    const o = b.place(p, X, Z, a, { margin: 0.7, drop: 1.8, slack: 0.02 })
    if (o) n++
  }
  return n
}
export function houses(b, lanes, f, { harbours = [], salt = 0 } = {}) {
  const { region, rnd, by } = b
  by.high = by.row.concat(by.shop).filter((p) => p.storeys > 2)
  const rows = by.row.concat(by.corner)
  const harbour = (x, z) => harbours.some((h) => h.some((p, i) => segment(x, z, p, h[(i + 1) % h.length]) < 150))
  const choose = (mix, wmax) => {
    const e = Object.entries(mixes[mix]).filter(([k]) => by[k]?.length)
    for (let t = 0; t < 6; t++) {
      let r = rnd() * e.reduce((s, q) => s + q[1], 0)
      const k = e.find((q) => (r -= q[1]) < 0)?.[0] ?? e[0][0], p = b.pick(by[k])
      if (p.w <= wmax) return p
    }
    return b.pick(rows.filter((p) => p.w < 7))
  }
  const rank = { square: 0.5, mese: 0, major: 1, minor: 2, lane: 3, path: 5, alley: 4 }
  const order = [...lanes].sort((p, q) => rank[p.kind] - rank[q.kind] || (p.family ?? '').localeCompare(q.family ?? '') || p.id - q.id)
  for (const lane of order) {
    const line = walkLine(lane.pts, lane.edge ? 0.7 : 1)
    if (line.length < 4) continue
    for (const side of lane.edge ? [lane.edge] : [1, -1]) {
      // The building line, one metre apart, without the folds on the inside of bends
      const off = lane.porticoed ? lane.w / 2 + SHOPS + 0.85 : lane.w / 2 + 0.12 + hash2(lane.id, side, 1) * 0.12, pts = []
      for (const q of line) {
        const x = q.x - q.dz * side * off, z = q.z + q.dx * side * off, l = pts.at(-1)
        if (l && (x - l.x) * q.dx + (z - l.z) * q.dz < 0.25) continue
        pts.push({ x, z, dx: q.dx, dz: q.dz })
      }
      let i = 0, run = 0, last = null, misses = 0
      while (i < pts.length - 3) {
        const q = pts[i], d = f.density(q.x, q.z), kind = f.kind(q.x, q.z)
        if (kind === 'palace' || (d < 0.02 && lane.kind !== 'path')) { i += 12; last = null; continue }
        const mix = lane.porticoed ? (d > 0.4 ? 'tall' : 'suburban') : harbour(q.x, q.z) && d > 0.3 ? 'harbour' : d > 0.45 && (lane.kind === 'major' || lane.kind === 'mese') ? 'main' : d > 0.68 ? 'dense' : d > 0.42 ? 'urban' : d > 0.19 ? 'suburban' : 'country'
        const loose = mix === 'suburban' || mix === 'country'
        if (run <= 0) {
          // A new run of houses, after a passage, a yard or open land
          run = mix === 'dense' || mix === 'main' || mix === 'tall' ? 4 + rnd() * 7 : mix === 'urban' || mix === 'harbour' ? 1.5 + rnd() * 4 : mix === 'suburban' ? 1 + rnd() * 1.8 : 1 + rnd() * 0.5
          if (last) {
            const gap = mix === 'tall' ? 0.5 + rnd() * 2.5 : mix === 'main' || mix === 'dense' ? (rnd() < 0.4 ? 1.2 + rnd() * 1.8 : 3 + rnd() * 8) : mix === 'urban' || mix === 'harbour' ? 3.9 + rnd() * 13 : mix === 'suburban' ? 10 + rnd() * 26 : 70 + rnd() * 240
            i += max(1, round(gap))
            last = null
            continue
          }
        }
        // The front is a chord of the building line
        const fit = (p, sx) => {
          const w = p.w * sx
          let j = i + 1
          while (j < pts.length - 1 && hypot(pts[j].x - q.x, pts[j].z - q.z) < w) j++
          const e = pts[j], l = hypot(e.x - q.x, e.z - q.z)
          if (l < w * 0.86 && l < w - 1) return null
          const dx = (e.x - q.x) / l, dz = (e.z - q.z) / l, nx = -dz * side, nz = dx * side
          // Do not let the front stand in the lane where the building line bulges
          let push = 0
          for (let t = 0; t <= 6; t++) {
            const X = q.x + (dx * w * t) / 6, Z = q.z + (dz * w * t) / 6
            push = max(push, region.street(X, Z) + 0.04)
          }
          if (lane.porticoed) push = max(0, min(push, 0))
          if (push > 1.3) return null
          push += loose ? 1.2 + rnd() * (mix === 'country' ? 9 : 4.5) : p.kind === 'tenement' ? 0 : rnd() < 0.12 ? rnd() * 0.5 : 0
          push += p.jut > 0 && lane.w < 2.7 ? 0.15 : 0
          // Behind the porticoes the houses lean on the back wall of the shops and look the other way
          if (lane.porticoed) push = p.d
          const mx = q.x + (dx * w) / 2 + nx * push, mz = q.z + (dz * w) / 2 + nz * push
          return { mx, mz, yaw: atan2(-nx, -nz) + (lane.porticoed ? PI : loose ? (rnd() - 0.5) * 0.16 : 0), j, l, w }
        }
        let done = null, left = 40
        for (let t = 0; t < (loose ? 3 : 5) && !done; t++) {
          const p = run < 1.5 && by.corner && !loose && rnd() < 0.35 ? b.pick(by.corner) : t > 2 ? b.pick(rows.filter((o) => o.w < 6.3)) : choose(mix, left)
          const sx = /row|shop|corner/.test(p.kind) ? 0.94 + rnd() * 0.12 : 1, g = fit(p, sx)
          left = p.w - 0.5
          if (!g) continue
          const near = last && /row|shop|corner|bakery|tenement/.test(p.kind) ? last : null
          done = b.place(p, g.mx, g.mz, g.yaw, { sx, neighbour: near, drop: 2.75, margin: loose ? 0.8 : 0 })
          if (done) {
            done.lane = lane
            done.mix = mix
            done.side = side
            done.turned = !!lane.porticoed
            i = g.j
            // Free-standing houses keep a gutter between them
            if (!/row|shop|corner|bakery/.test(p.kind)) i += p.kind === 'tenement' ? 0 : 1
          }
        }
        if (done) {
          last = done
          run--
          misses = 0
        } else {
          i += 2
          last = null
          if (++misses > 2) run = max(run, 2)
        }
      }
    }
  }
}
