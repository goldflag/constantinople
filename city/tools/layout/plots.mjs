// Fields, gardens, vineyards and orchards: a patchwork of irregular plots, painted into the ground map and planted with trees and rows.
import { BIT, Hash, PI, abs, atan2, bounds, clamp, cos, floor, hash2, hypot, inside, lerp, max, min, noise, round, sin, walkLine } from './lib.mjs'
import { G } from '../../src/world/ground-kinds.js'
import { distances } from './ground.mjs'
import { garden } from './houses.mjs'

const clip = (poly, a, b, c) => {
  // Keep a·x + b·z ≤ c
  const out = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c
    if (u <= 0) out.push(p)
    if (u < 0 !== v < 0) out.push([lerp(p[0], q[0], u / (u - v)), lerp(p[1], q[1], u / (u - v))])
  }
  return out
}
export const area = (p) => abs(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2
export const shrink = (poly, d) => {
  const s = poly.reduce((t, a, i) => t + a[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * a[1], 0) > 0 ? 1 : -1
  let out = poly
  for (let i = 0; i < poly.length && out.length > 2; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], l = hypot(b[0] - a[0], b[1] - a[1])
    if (l < 1e-6) continue
    const nx = ((b[1] - a[1]) / l) * s, nz = (-(b[0] - a[0]) / l) * s
    out = clip(out, nx, nz, nx * a[0] + nz * a[1] - d)
  }
  return out
}

/**
 * Partition of all open country into plots: blocks of land with a common direction (that of the nearest road, on slopes the
 * contour), each divided into long strips as they were ploughed and inherited. Smaller plots and more gardens inside the walls.
 */
export function fields(region, f, height, wallsInside, streets = []) {
  const A = 260, B = 190, hash = new Hash(300), roads = new Hash(80), list = [], out = [], { x0, z0, size } = region
  for (const s of streets) for (const p of walkLine(s.points, 20)) roads.add(p.x, p.z, p)
  const bend = (a, b) => [a + (noise(a / 700, b / 700, 21) - 0.5) * 360, b + (noise(a / 700, b / 700, 23) - 0.5) * 360]
  for (let i = floor((x0 - 700) / A); i <= (x0 + size + 700) / A; i++)
    for (let j = floor((z0 - 700) / B); j <= (z0 + size + 700) / B; j++) {
      const [x, z] = bend((i + (j % 2 ? 0.45 : 0) + (hash2(i, j, 1) - 0.5) * 0.5) * A, (j + (hash2(i, j, 2) - 0.5) * 0.45) * B), s = { x, z, i, j }
      hash.add(x, z, s)
      if (x > x0 - 300 && z > z0 - 300 && x < x0 + size + 300 && z < z0 + size + 300) list.push(s)
    }
  const middle = (p) => [p.reduce((t, q) => t + q[0], 0) / p.length, p.reduce((t, q) => t + q[1], 0) / p.length]
  // Beaches stay empty; low ground away from the water, like the silted harbour of Theodosius, is the best garden land
  const beach = (x, z, r) => { for (let k = 0; k < 8; k++) if (height(x + r * cos(k * PI / 4), z + r * sin(k * PI / 4)) < 0.3) return true; return false }
  for (const s of list) {
    let block = [[s.x - 330, s.z - 330], [s.x + 330, s.z - 330], [s.x + 330, s.z + 330], [s.x - 330, s.z + 330]]
    for (const o of hash.near(s.x, s.z, 620)) {
      const a = o.x - s.x, b = o.z - s.z, l = hypot(a, b)
      if (o !== s && l < 620) block = clip(block, a / l, b / l, ((o.x * o.x + o.z * o.z - s.x * s.x - s.z * s.z) / 2) / l)
    }
    if (block.length < 3) continue
    const [cx, cz] = middle(block), inner = wallsInside(cx, cz)
    // Direction of the strips
    const gx = (height(cx + 30, cz) - height(cx - 30, cz)) / 60, gz = (height(cx, cz + 30) - height(cx, cz - 30)) / 60, steep = hypot(gx, gz)
    let road = null, best = 190
    for (const p of roads.near(cx, cz, 190)) { const e = hypot(p.x - cx, p.z - cz); if (e < best) (best = e), (road = p) }
    const along = steep > 0.1 ? atan2(gx, -gz) : road ? atan2(road.dz, road.dx) + (hash2(s.i, s.j, 5) < 0.6 ? PI / 2 : 0) : noise(cx / 900, cz / 900, 22) * PI * 2
    const tx = cos(along), tz = sin(along), across = block.map(([x, z]) => -x * tz + z * tx), end = max(...across)
    let v = min(...across), n = 0
    while (v < end) {
      const w = inner ? 19 + 15 * hash2(s.i * 31 + n, s.j, 41) : 24 + 20 * hash2(s.i * 31 + n, s.j, 41), strip = clip(clip(block, -tz, tx, v + w), tz, -tx, -v)
      v += w
      n++
      if (strip.length < 3) continue
      const ends = strip.map(([x, z]) => x * tx + z * tz), last = max(...ends)
      let u = min(...ends), m = 0
      while (u < last) {
        const l = (inner ? 44 : 84) * (0.75 + 0.8 * hash2(s.i * 17 + n, s.j * 13 + m, 42)), poly = clip(clip(strip, tx, tz, u + l), -tx, -tz, -u)
        u += l
        m++
        if (poly.length > 2 && area(poly) > 160) plot(poly, along, s.i * 1000 + n * 37 + m, s.j)
      }
    }
  }
  function plot(poly, along, i, j) {
    const [x, z] = middle(poly)
    if (x < x0 || z < z0 || x > x0 + size || z > z0 + size) return
    const s = { x, z, i, j }, d = f.density(x, z), h = height(x, z), kind = f.kind(x, z), low = h < 2.6 && h > 0.95 && !beach(x, z, 38)
    if ((h < 2.6 && !low) || d > 0.46 || kind === 'palace' || region.bits(x, z) & (BIT.water | BIT.site)) return
    const gx = (height(x + 12, z) - height(x - 12, z)) / 24, gz = (height(x, z + 12) - height(x, z - 12)) / 24, slope = hypot(gx, gz), row = slope > 0.12 ? atan2(gx, -gz) : along
    // Neighbours often grow the same thing
    const inner = wallsInside(x, z), r = hash2(i, j, 7), v = clamp(noise(x / 210, z / 210, 31) * 0.62 + r * 0.5 - 0.06, 0, 1)
    let use
    if (slope > 0.36) use = 'scrub'
    else if (low) use = r < 0.55 ? 'vegetables' : r < 0.8 ? 'orchard' : 'pasture'
    else if (kind === 'monastic') use = v < 0.3 ? 'vegetables' : v < 0.66 ? 'orchard' : v < 0.86 ? 'pasture' : 'olives'
    else if (inner) use = v < 0.33 ? 'vegetables' : v < 0.56 ? 'orchard' : v < 0.72 ? 'vineyard' : v < 0.82 ? 'pasture' : v < 0.91 ? 'olives' : v < 0.95 ? 'ploughed' : 'stubble'
    else use = slope > 0.2 && v < 0.5 ? (v < 0.3 ? 'vineyard' : 'olives') : v < 0.16 ? 'vegetables' : v < 0.34 ? 'vineyard' : v < 0.52 ? 'stubble' : v < 0.65 ? 'ploughed' : v < 0.76 ? 'olives' : v < 0.89 ? 'pasture' : v < 0.94 ? 'orchard' : 'scrub'
    // Leave out plots that are mostly built over, and any that reach into a churchyard or graveyard
    let all = 0, taken = 0, holy = 0
    region.fill(poly, (c) => { if ((c & 3) === 0) all++, (taken += region.mask[c] & (BIT.house | BIT.site | BIT.wall | BIT.water | BIT.forum) ? 1 : 0), (holy += region.mask[c] & BIT.yard ? 1 : 0) })
    if (!all || taken / all > 0.45 || holy / all > 0.08) return
    out.push({ ...s, poly, use, row, slope, inner, r, dry: low ? 1.05 : 1.9 })
  }
  // Paint
  for (const p of out) {
    const k = ((round(p.row / (PI / 8)) % 8) + 8) % 8
    const g = { vegetables: G.garden, orchard: G.scrub, vineyard: G.ploughed0 + k, stubble: G.stubble0 + k, ploughed: G.ploughed0 + k, olives: G.drygrass, pasture: p.r < (p.inner ? 0.85 : 0.5) ? G.grass : G.drygrass, scrub: G.scrub }[p.use]
    region.fill(p.poly, (c, x, z) => { if (!(region.mask[c] & 191) && height(x, z) > p.dry) region.ground[c] = G.drygrass })
    const inner = shrink(p.poly, 0.7)
    if (inner.length > 2) region.fill(inner, (c, x, z) => { if (!(region.mask[c] & 191) && height(x, z) > p.dry) region.ground[c] = g })
  }
  return out
}

/**
 * Gardens between the houses: everything a built-up quarter left open is divided into small walled plots with beds, fruit
 * trees, vines or grass. Returns plots in the form of fields(), so plant() can deal with both.
 */
export function cityPlots(dressing) {
  const { region, f, height, rnd } = dressing, { x0, z0, size, mask, near } = region, A = 31, B = 23, hash = new Hash(40), list = [], out = [], edges = new Set()
  distances(region)
  const open = (k) => !(mask[k] & 255) && near[k] > 45
  const bend = (a, b) => [a + (noise(a / 210, b / 210, 111) - 0.5) * 130, b + (noise(a / 210, b / 210, 112) - 0.5) * 130]
  for (let i = floor((x0 - 100) / A); i <= (x0 + size + 100) / A; i++)
    for (let j = floor((z0 - 100) / B); j <= (z0 + size + 100) / B; j++) {
      const [x, z] = bend((i + (j % 2 ? 0.4 : 0) + (hash2(i, j, 11) - 0.5) * 0.4) * A, (j + (hash2(i, j, 12) - 0.5) * 0.35) * B), s = { x, z, i, j }
      if (f.density(x, z) < 0.3) continue
      hash.add(x, z, s)
      list.push(s)
    }
  for (const s of list) {
    const d = f.density(s.x, s.z)
    if (d <= 0.46 || f.kind(s.x, s.z) === 'palace' || region.at(s.x, s.z) < 0 || height(s.x, s.z) < 1.6 || (f.core && inside(f.core, s.x, s.z))) continue
    let poly = [[s.x - 45, s.z - 45], [s.x + 45, s.z - 45], [s.x + 45, s.z + 45], [s.x - 45, s.z + 45]]
    for (const o of hash.near(s.x, s.z, 80)) {
      const a = o.x - s.x, b = o.z - s.z, l = hypot(a, b)
      if (o !== s && l < 80) poly = clip(poly, a / l, b / l, ((o.x * o.x + o.z * o.z - s.x * s.x - s.z * s.z) / 2) / l)
    }
    if (poly.length < 3) continue
    let room = 0
    region.fill(poly, (k) => { if (open(k)) room++ })
    const r = hash2(s.i, s.j, 17), planned = garden(f, s.x, s.z, d)
    // Small leftovers in crowded quarters are working yards
    if (room < (planned ? 60 : 120) || (!planned && r > 0.86 && room < 260)) continue
    let best = 0, row = 0
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], l = hypot(q[0] - p[0], q[1] - p[1]); if (l > best) (best = l), (row = atan2(q[1] - p[1], q[0] - p[0])) })
    const q = hash2(s.i, s.j, 18), use = q < 0.37 ? 'vegetables' : q < 0.7 ? 'orchard' : q < 0.8 ? 'vineyard' : 'pasture'
    const inner = shrink(poly, 0.9), kind = { vegetables: G.garden, orchard: G.grass, vineyard: G.ploughed0 + (((round(row / (PI / 8)) % 8) + 8) % 8), pasture: G.grass }[use]
    region.fill(poly, (k) => { if (open(k)) region.ground[k] = G.scrub })
    if (inner.length > 2) region.fill(inner, (k) => { if (open(k)) region.ground[k] = kind })
    // Low walls, wattle and hedges between the plots, wherever nothing stands in the way
    poly.forEach((p, i) => {
      const e = poly[(i + 1) % poly.length], L = hypot(e[0] - p[0], e[1] - p[1]), key = round((p[0] + e[0]) / 2) + ',' + round((p[1] + e[1]) / 2)
      if (edges.has(key) || L < 5) return
      edges.add(key)
      const t = rnd(), style = t < 0.34 ? 'wall-low' : t < 0.52 ? 'wall-b' : t < 0.66 ? 'wattle' : t < 0.86 ? 'hedge' : null
      if (!style) return
      const at = (v) => [lerp(p[0], e[0], v / L), lerp(p[1], e[1], v / L)]
      for (let v = 0, from = -1; v <= L + 1; v++) {
        const c = v <= L ? region.at(...at(v)) : -1, ok = c >= 0 && !(mask[c] & 191) && near[c] > 28
        if (ok && from < 0) from = v
        if (ok || from < 0) continue
        if (v - 1 - from > 4) dressing.fence(style, at(from), at(v - 1), { gate: rnd() < 0.35 ? (v - 1 - from) * (0.3 + rnd() * 0.4) : null })
        from = -1
      }
    })
    out.push({ ...s, poly, use, row, slope: 0, inner: true, city: true, r, room, dry: 1.6 })
  }
  return out
}

/** Trees of the orchards and olive groves, and the areas other plants need. */
export function plant(d, plots, walls) {
  const { region } = d
  for (const p of plots) {
    const far = hypot(p.x + 2400, p.z + 400), inner = shrink(p.poly, 2)
    if (inner.length < 3) continue
    if (/orchard|olives/.test(p.use)) {
      const gap = p.use === 'olives' ? 8.4 : p.city ? 5.6 : 6.4, c = cos(p.row), s = sin(p.row), [a, b, e, g] = bounds(inner), R = hypot(e - a, g - b) / 2, mx = (a + e) / 2, mz = (b + g) / 2
      if (far > 4300 && p.r < 0.6) continue
      const main = p.use === 'olives' ? 'olive' : p.r < 0.8 ? 'fruit' : 'fig'
      for (let u = -R; u <= R; u += gap) for (let v = -R; v <= R; v += gap) {
        const x = mx + u * c - v * s + (d.rnd() - 0.5) * 1.6, z = mz + u * s + v * c + (d.rnd() - 0.5) * 1.6
        if (!inside(inner, x, z) || d.rnd() < 0.09 || !d.free(x, z, 1.6, 0.8) || (p.city && d.near(x, z, 3.4))) continue
        d.tree(d.rnd() < 0.05 ? 'fig' : main, x, z, p.city ? 0.86 : 1)
      }
    } else {
      // Single trees along the field edges
      const n = p.city ? 1.7 : p.inner ? 0.9 : 0.45
      for (let i = 0; i < p.poly.length; i++) {
        if (d.rnd() > n * 0.34) continue
        const q = p.poly[i], o = p.poly[(i + 1) % p.poly.length], t = d.rnd(), x = lerp(q[0], o[0], t), z = lerp(q[1], o[1], t), r = d.rnd()
        if (d.free(x, z, 1.8, 0.8) && !(p.city && d.near(x, z, 4))) d.tree(r < 0.24 ? 'cypress' : r < 0.44 ? 'pine' : r < 0.62 ? 'olive' : r < 0.78 ? 'fig' : r < 0.9 ? 'plane' : 'fruit', x, z)
      }
      if (p.use === 'scrub') for (let k = 0; k < 5; k++) { const x = p.x + (d.rnd() - 0.5) * 44, z = p.z + (d.rnd() - 0.5) * 34; if (d.free(x, z, 1.8, 0.8)) d.tree(d.rnd() < 0.55 ? 'pine' : d.rnd() < 0.5 ? 'cypress' : 'olive', x, z) }
    }
    // Hedges and low walls along some of the long sides, for the most part inside the walls
    if (!p.city && p.slope < 0.3 && far < 3600 && hash2(p.i, p.j, 43) < (p.inner ? 0.3 : 0.07)) {
      const c = cos(p.row), q = sin(p.row), side = p.poly.map((a, i) => [a, p.poly[(i + 1) % p.poly.length]]).map(([a, b]) => ({ a, b, l: abs((b[0] - a[0]) * c + (b[1] - a[1]) * q) })).sort((a, b) => b.l - a.l)[0]
      if (side.l > 15 && [0.02, 0.25, 0.5, 0.75, 0.98].every((t) => d.free(lerp(side.a[0], side.b[0], t), lerp(side.a[1], side.b[1], t), 0.7, 0.8))) d.fence(p.r < 0.6 ? 'hedge' : p.r < 0.85 ? 'wall-low' : 'wattle', side.a, side.b, { gate: side.l * (0.3 + 0.4 * p.r) })
    }
    const kind = { vegetables: 'vegetables', vineyard: 'vines', stubble: 'stubble', ploughed: 'ploughed', pasture: 'grass', scrub: 'scrub', olives: 'drygrass', orchard: 'grass' }[p.use]
    d.areas.push({ kind, row: p.row, poly: inner })
  }
}
