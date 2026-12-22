// Pictures of the layout for checking by eye (written to a scratch folder, never into the project).
import sharp from 'sharp'
import { BIT, bounds, clamp, inside } from './lib.mjs'
import { G as KIND } from '../../src/world/ground-kinds.js'
const G = [[176, 160, 134], [150, 140, 128], [188, 184, 174], [186, 166, 132], [170, 158, 140], [120, 96, 68], [122, 142, 78], [186, 172, 112], [214, 200, 160], [140, 134, 124], [200, 190, 176], [160, 156, 148], [110, 130, 120], [150, 130, 110], [172, 164, 152], [130, 132, 84]]
export async function picture(region, file, [x0, z0, x1, z1], scale = 1, { trees = [], props = [], rows = [], points = [] } = {}) {
  const W = Math.round((x1 - x0) * scale), H = Math.round((z1 - z0) * scale), px = Buffer.alloc(W * H * 3)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + (i + 0.5) / scale, z = z0 + (j + 0.5) / scale, k = region.at(x, z), o = (j * W + i) * 3
    if (k < 0) continue
    const m = region.mask[k], g = region.ground[k]
    let c = g >= 24 ? [198, 178, 118] : g >= 16 ? [146, 116, 80] : G[g] ?? [255, 0, 255]
    if (m & BIT.water) c = [120, 160, 190]
    else if (m & BIT.house) c = region.tone?.[k] ? [166, 84, 60] : [178, 96, 70]
    else if (m & BIT.fence) c = [90, 74, 60]
    else if (m & BIT.forum) c = [150, 110, 160]
    else if (region.street(x, z) > 0) c = G[g] ?? c
    else if (m & BIT.site) c = [150, 130, 175]
    else if (m & BIT.wall) c = [120, 120, 120]
    px[o] = c[0]
    px[o + 1] = c[1]
    px[o + 2] = c[2]
  }
  const dot = (l, c, r) => { for (const p of l) { const i = (p.x - x0) * scale, j = (p.z - z0) * scale, q = Math.max(1, r * scale); if (i < 0 || j < 0 || i >= W || j >= H) continue; for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { const u = Math.floor(i + a), v = Math.floor(j + b); if (a * a + b * b <= q * q && u >= 0 && v >= 0 && u < W && v < H) c.forEach((n, k) => (px[(v * W + u) * 3 + k] = clamp(n, 0, 255))) } } }
  dot(trees, [52, 84, 40], 1.7)
  dot(props, [230, 220, 90], 0.5)
  dot(points, [255, 0, 0], 1)
  for (const r of rows) { const n = Math.ceil(Math.hypot(r.x1 - r.x0, r.z1 - r.z0)); dot(Array.from({ length: n }, (_, i) => ({ x: r.x0 + ((r.x1 - r.x0) * i) / n, z: r.z0 + ((r.z1 - r.z0) * i) / n })), [88, 116, 52], 0.2) }
  await sharp(px, { raw: { width: W, height: H, channels: 3 } }).png().toFile(file)
}

/**
 * How full are the blocks? For every built-up district the share of houses, streets and gardens, and what is neither of
 * them and more than 9 m from the next house or street: bare ground in the middle of blocks. That share has to stay small.
 */
export function coverage(region, f, districts) {
  const { x0, z0, size: n, mask, ground } = region, far = new Uint8Array(n * n).fill(255), FREE = BIT.water | BIT.site | BIT.wall | BIT.forum
  for (let k = 0; k < n * n; k++) if (mask[k] & (BIT.house | BIT.street | FREE)) far[k] = 0
  const relax = (k, o, w) => { if (far[o] + w < far[k]) far[k] = far[o] + w }
  for (let j = 1; j < n; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (far[k]) relax(k, k - 1, 10), relax(k, k - n, 10), relax(k, k - n - 1, 14), relax(k, k - n + 1, 14) }
  for (let j = n - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const k = j * n + i; if (far[k]) relax(k, k + 1, 10), relax(k, k + n, 10), relax(k, k + n + 1, 14), relax(k, k + n - 1, 14) }
  const green = new Set([KIND.garden, KIND.grass, KIND.scrub]), rows = districts.map((d) => ({ d, box: bounds(d.poly), all: 0, house: 0, street: 0, green: 0, bare: 0 }))
  for (let j = 1; j < n; j += 3) for (let i = 1; i < n; i += 3) {
    const k = j * n + i, x = x0 + i + 0.5, z = z0 + j + 0.5
    if (f.density(x, z) < 0.4) continue
    const r = rows.find((q) => x >= q.box[0] && x <= q.box[2] && z >= q.box[1] && z <= q.box[3] && inside(q.d.poly, x, z))
    if (!r || r.d.density < 0.42 || (mask[k] & FREE && !(mask[k] & BIT.house))) continue
    r.all++
    if (mask[k] & BIT.house) r.house++
    else if (mask[k] & BIT.street) r.street++
    else if (green.has(ground[k]) || ground[k] >= 16) r.green++
    else if (far[k] > 90) r.bare++
  }
  const share = (a, r) => String(Math.round((100 * a) / r.all)).padStart(3) + ' %'
  return rows.filter((r) => r.all > 500).map((r) => `${r.d.name.padEnd(38)}${r.d.density.toFixed(2)}  houses${share(r.house, r)}  streets${share(r.street, r)}  gardens${share(r.green, r)}  bare${share(r.bare, r)}`)
}
