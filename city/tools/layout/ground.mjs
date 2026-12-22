// Ground map and its far pictures.
//
// public/data/ground.bin   gzip of size² × 2 bytes, row-major from (x0, z0), 1 m cells, see MAP in src/world/ground-kinds.js:
//   byte 0: bits 0–4 kind (KINDS), bits 5–7 distance to the nearest house or yard wall in steps of 0.4 m (7 = 2.8 m or more)
//   byte 1: signed distance to the nearest street edge, (value − 128) / 12 metres, positive inside the street
// public/data/ground-city.webp   the same square at 4 m, average colours
// public/data/ground-wide.webp   the whole world (height map extent) at 4 m
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { BIT, bounds, clamp, hash2, hypot, inside, json, lerp, max, min, noise, path, round, smooth } from './lib.mjs'
import { G, KINDS, MAP } from '../../src/world/ground-kinds.js'

/** Everything that is neither street nor plot: earth in the built-up quarters, grass where it thins out, beach by the sea. */
export function base(region, f, height) {
  const { x0, z0, size, mask, ground } = region, box = f.core && bounds(f.core)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = j * size + i
      if (region.sd[k] > 0) continue
      const x = x0 + i + 0.5, z = z0 + j + 0.5, m = mask[k]
      if (m & BIT.water) { ground[k] = height(x, z) < 1.6 ? G.sand : G.bank; continue }
      if (m & BIT.forum) { ground[k] = G.slabs; continue }
      if (m & BIT.site) { ground[k] = G.earth; continue }
      if (m & BIT.house) { ground[k] = G.house; continue }
      if (m & BIT.wall) { ground[k] = noise(x / 11, z / 11, 41) > 0.55 ? G.scrub : G.drygrass; continue }
      if (m & BIT.yard) continue
      // Gardens and beds are painted already
      if (ground[k] !== 0) continue
      const d = f.density(x, z), n = noise(x / 9, z / 9, 42) * 0.6 + noise(x / 31, z / 31, 43) * 0.5
      if (box && x > box[0] && x < box[2] && z > box[1] && z < box[3] && inside(f.core, x, z)) ground[k] = n > 0.66 ? G.gravel : n < 0.22 ? G.cobble : G.earth
      else if (d > 0.46) ground[k] = n > 0.72 ? G.scrub : n > 0.6 ? G.drygrass : n < 0.3 ? G.gravel : G.earth
      else if (d > 0.02) ground[k] = n > 0.6 ? G.grass : n > 0.35 ? G.drygrass : G.scrub
      else ground[k] = G.drygrass
    }
}

/** The road along the inner foot of the land walls and the bare earth outside the moat, after base(). run: wallRun() of monuments/walls/place.js. */
export function alongWalls(region, run) {
  const { x0, z0, size, mask, ground, sd } = region
  const paint = (s, d, kind) => {
    const [x, z] = run.point(s, d), i = Math.floor(x - x0), j = Math.floor(z - z0), k = j * size + i
    if (i < 0 || j < 0 || i >= size || j >= size || mask[k] & (BIT.house | BIT.site | BIT.forum | BIT.water) || sd[k] > 0) return
    ground[k] = kind
  }
  for (let s = 0; s <= run.length; s += 0.5) {
    for (let d = -8.6 + 0.8 * noise(s / 9, 0.5, 61); d <= -2.4; d += 0.5) paint(s, d, Math.abs(d + 5.5) < 1.9 + noise(s / 6, 1.5, 62) ? G.gravel : G.lane)
    if (run.dC) for (let d = run.dC(s), a = d, e = 11 + 8 * noise(s / 14, 2.5, 63); d - a < e; d += 0.5) if (noise(s / 3.1, d / 3.1, 64) > ((d - a) / e - 0.35) * 1.3) paint(s, d, G.bank)
  }
}

/** Distance to the nearest wall, in 1/32 m, by two sweeps over the map. */
export function distances(region) {
  const { size: n, mask, near } = region, W = BIT.house | BIT.fence | BIT.forum, D = 45
  for (let k = 0; k < n * n; k++) near[k] = mask[k] & W ? 0 : 255
  const relax = (k, o, w) => { const v = near[o] + w; if (v < near[k]) near[k] = v }
  for (let j = 1; j < n; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (near[k]) relax(k, k - 1, 32), relax(k, k - n, 32), relax(k, k - n - 1, D), relax(k, k - n + 1, D) }
  for (let j = n - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const k = j * n + i; if (near[k]) relax(k, k + 1, 32), relax(k, k + n, 32), relax(k, k + n + 1, D), relax(k, k + n - 1, D) }
}

export async function writeGround(region, f, height, info) {
  const { x0, z0, size, mask, ground, sd, near } = region, out = new Uint8Array(size * size * 2)
  for (let k = 0; k < size * size; k++) {
    out[k * 2] = ground[k] | (min(7, round(near[k] / 32 / MAP.near)) << 5)
    out[k * 2 + 1] = clamp(sd[k] + 128, 0, 255)
  }
  const packed = gzipSync(out, { level: 6 })
  writeFileSync(path('public/data/ground.bin'), packed)
  // Average colours
  const tex = json('public/tex/index.json').layers, albedo = Object.fromEntries(tex.map((l) => [l.name, l.albedo]))
  const color = KINDS.map((k) => k.far ?? [0, 1, 2].map((c) => lerp(albedo[k.layers[0]][c], albedo[k.layers[1]][c], k.mix * 0.8) * k.tint[c]))
  const srgb = (v) => round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1))
  const save = async (n, name, fn) => {
    const px = Buffer.alloc(n * n * 3)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) fn(i, j).forEach((v, c) => (px[(j * n + i) * 3 + c] = srgb(v)))
    await sharp(px, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: 88 }).toFile(path('public/data/' + name).pathname)
  }
  const city = (i, j) => {
    const c = [0, 0, 0]
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
      const q = color[ground[(j * 4 + b) * size + i * 4 + a]]
      for (let e = 0; e < 3; e++) c[e] += q[e] / 16
    }
    return c
  }
  await save(size / 4, 'ground-city.webp', city)
  // Four metres to the pixel on the map, and the same beyond it, so that hedges and tracks do not end at its edge
  const W = info.size * info.cell, n = 4096, s = W / n, land = country({ x0: info.x0, z0: info.z0, S: W }, height, color)
  const mean = new Float32Array((size / 4) ** 2 * 3)
  for (let j = 0, k = 0; j < size / 4; j++) for (let i = 0; i < size / 4; i++) for (const v of city(i, j)) mean[k++] = v
  await save(n, 'ground-wide.webp', (i, j) => {
    const x = info.x0 + (i + 0.5) * s, z = info.z0 + (j + 0.5) * s, e = min(x - x0, z - z0, x0 + size - x, z0 + size - z)
    if (e < 8) return land(x, z).slice(0, 3)
    const k = (min(size / 4 - 1, Math.floor((z - z0) / 4)) * (size / 4) + min(size / 4 - 1, Math.floor((x - x0) / 4))) * 3
    return [mean[k], mean[k + 1], mean[k + 2]]
  })
  return packed.length
}

/** Open country beyond the map, seen only from afar: blocks of strips as in fields(), hedges, tracks and woods, on a square of S metres.
    Returns (x, z, height) → [r, g, b linear, wood 0…1]. tools/geo/far.mjs continues it beyond the border: run that with --ring after a change. */
export function country({ x0, z0, S }, height, color) {
  const A = 260, B = 190, C = 300, N = Math.ceil(S / C) + 4, cells = Array.from({ length: N * N }, () => [])
  const bend = (a, b) => [a + (noise(a / 700, b / 700, 21) - 0.5) * 360, b + (noise(a / 700, b / 700, 23) - 0.5) * 360]
  for (let i = Math.floor((x0 - 700) / A); i <= (x0 + S + 700) / A; i++) for (let j = Math.floor((z0 - 700) / B); j <= (z0 + S + 700) / B; j++) {
    const [x, z] = bend((i + (j % 2 ? 0.45 : 0) + (hash2(i, j, 1) - 0.5) * 0.5) * A, (j + (hash2(i, j, 2) - 0.5) * 0.45) * B), a = Math.floor((x - x0) / C) + 2, b = Math.floor((z - z0) / C) + 2
    if (a < 0 || b < 0 || a >= N || b >= N) continue
    const gx = (height(x + 30, z) - height(x - 30, z)) / 60, gz = (height(x, z + 30) - height(x, z - 30)) / 60, steep = hypot(gx, gz), t = steep > 0.1 ? Math.atan2(gx, -gz) : noise(x / 900, z / 900, 22) * Math.PI * 2
    cells[b * N + a].push({ x, z, i, j, c: Math.cos(t), s: Math.sin(t), steep, w: 24 + 16 * hash2(i, j, 41), l: 70 + 50 * hash2(i, j, 42) })
  }
  const wood = [0.034, 0.043, 0.018], hedge = [0.05, 0.062, 0.026], track = color[G.lane], uses = [G.stubble0, G.stubble0, G.ploughed0, G.drygrass, G.drygrass, G.scrub, G.grass, G.garden].map((k) => color[k])
  return (x, z, h = height(x, z)) => {
    if (h < 1.5) return [...color[G.sand], 0]
    const a = Math.floor((x - x0) / C) + 2, b = Math.floor((z - z0) / C) + 2
    let p = null, d1 = 1e9, d2 = 1e9
    for (let j = max(0, b - 1); j <= min(N - 1, b + 1); j++) for (let i = max(0, a - 1); i <= min(N - 1, a + 1); i++) for (const q of cells[j * N + i]) {
      const d = (q.x - x) ** 2 + (q.z - z) ** 2
      if (d < d1) (d2 = d1), (d1 = d), (p = q)
      else if (d < d2) d2 = d
    }
    if (!p) return [...color[G.drygrass], 0]
    // Woods and scrub on the steeper land, with soft outlines
    const k = smooth(0.5, 0.62, noise(x / 420, z / 420, 52) * 0.62 + noise(x / 90, z / 90, 53) * 0.24 + p.steep * 1.5), edge = Math.sqrt(d2) - Math.sqrt(d1)
    const v = (z - p.z) * p.c - (x - p.x) * p.s, n = Math.floor(v / p.w), f = v / p.w - n, l = p.l * (0.8 + 0.5 * hash2(p.i * 31 + n, p.j, 43)), u = (x - p.x) * p.c + (z - p.z) * p.s, m = Math.floor(u / l)
    const r = hash2(p.i * 131 + n, p.j * 17 + m, 44), tone = 0.86 + 0.28 * hash2(p.i * 7 + n, p.j * 3 + m, 45)
    let c = uses[Math.floor(clamp(r * 0.7 + noise(x / 500, z / 500, 46) * 0.3, 0, 0.999) * 8)].map((q) => q * tone)
    if (edge < 7) c = hash2(p.i, p.j, 47) < 0.45 ? track : hedge
    else if (min(f, 1 - f) * p.w < 2.4 && hash2(p.i * 5 + n, p.j, 48) < 0.3) c = hedge
    return [...c.map((q, i) => lerp(q, wood[i] * (0.8 + 0.5 * noise(x / 9, z / 9, 54)), k * 0.94)), k]
  }
}
