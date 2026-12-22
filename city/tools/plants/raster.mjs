// Small software rasteriser for baking plant textures in Node: orthographic, depth-tested, alpha-tested.
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
const sharp = createRequire(import.meta.url)('sharp')
sharp.cache(false)
export { sharp }
export const toLin = Float32Array.from({ length: 256 }, (_, i) => ((i / 255) <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
export const toByte = (x) => { const c = x <= 0 ? 0 : x >= 1 ? 1 : x; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)) }

/** Scan folder → { w, h, rgb linear, a, nx, ny } at `size` pixels across. */
export async function loadScan(dir, id, size = 1024) {
  const get = async (name, ch) => {
    const f = `${dir}/${id}/${id}_${name}.jpg`
    if (!existsSync(f)) return null
    const { data, info } = await sharp(f).resize(size, size, { fit: 'fill' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true })
    return { data, ch: info.channels }
  }
  const [c, o, n, r] = await Promise.all(['Color', 'Opacity', 'NormalGL', 'Roughness'].map((k) => get(k)))
  const N = size * size, rgb = new Float32Array(N * 3), a = new Float32Array(N).fill(1), nx = new Float32Array(N), ny = new Float32Array(N), rough = new Float32Array(N).fill(0.6)
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = toLin[c.data[i * c.ch + k]]
    if (o) a[i] = o.data[i * o.ch] / 255
    if (n) (nx[i] = n.data[i * n.ch] / 127.5 - 1), (ny[i] = n.data[i * n.ch + 1] / 127.5 - 1)
    if (r) rough[i] = r.data[i * r.ch] / 255
  }
  // Colour bleeds over the cut edge, so that filtering never picks up the backdrop.
  if (o) spread(rgb, a, size, size, 6)
  return { w: size, h: size, rgb, a, nx, ny, rough }
}
/** Grow colours into transparent pixels, ring by ring. */
export function spread(rgb, a, w, h, times, stride = 3) {
  const known = Uint8Array.from(a, (x) => (x > 0.6 ? 1 : 0)), queued = new Uint8Array(w * h)
  const touches = (i) => { const x = i % w; return (x && known[i - 1] === 1) || (x < w - 1 && known[i + 1] === 1) || (i >= w && known[i - w] === 1) || (i < w * (h - 1) && known[i + w] === 1) }
  let ring = []
  for (let i = 0; i < w * h; i++) if (!known[i] && touches(i)) ring.push(i), (queued[i] = 1)
  for (let t = 0; t < times && ring.length; t++) {
    for (const i of ring) {
      const x = i % w
      let n = 0
      for (let c = 0; c < stride; c++) rgb[i * stride + c] = 0
      const take = (j) => { n++; for (let c = 0; c < stride; c++) rgb[i * stride + c] += rgb[j * stride + c] }
      if (x && known[i - 1] === 1) take(i - 1)
      if (x < w - 1 && known[i + 1] === 1) take(i + 1)
      if (i >= w && known[i - w] === 1) take(i - w)
      if (i < w * (h - 1) && known[i + w] === 1) take(i + w)
      for (let c = 0; c < stride; c++) rgb[i * stride + c] /= n || 1
    }
    for (const i of ring) known[i] = 1
    const next = []
    const push = (j) => { if (!known[j] && !queued[j]) (queued[j] = 1), next.push(j) }
    for (const i of ring) { const x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w) }
    ring = next
  }
}

/** Separate leaves of a scan: boxes { x0, y0, x1, y1 } in pixels, reading order. */
export function pieces(scan, min = 0.002) {
  const { w, h, a } = scan, seen = new Uint8Array(w * h), out = []
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || a[s] < 0.5) continue
    const stack = [s], b = { x0: w, y0: h, x1: 0, y1: 0, n: 0 }
    seen[s] = 1
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0
      b.n++
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y)
      for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const X = x + p, Y = y + q
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue
        const j = Y * w + X
        if (!seen[j] && a[j] >= 0.5) (seen[j] = 1), stack.push(j)
      }
    }
    if (b.n > w * h * min) out.push(b)
  }
  return out.sort((p, q) => Math.round((p.y0 - q.y0) / (h / 5)) || p.x0 - q.x0)
}

/** Output planes, y = 0 at the top. rgb linear, n = normal (x right, y up, z to the viewer), layers = how many surfaces a ray meets. */
export class Raster {
  constructor(w, h) {
    this.w = w
    this.h = h
    const n = w * h
    this.rgb = new Float32Array(n * 3)
    this.a = new Float32Array(n)
    this.n = new Float32Array(n * 3)
    this.z = new Float32Array(n).fill(-1e9)
    this.ao = new Float32Array(n).fill(1)
    this.rough = new Float32Array(n).fill(0.6)
    this.layers = new Uint8Array(n)
    this.kind = new Uint8Array(n)
  }
  /**
   * v: vertices { p:[x px, y px (down), z], uv:[u,v] (v up, 0..1 of the scan), n:[..], t:[..], ao }.
   * mat: scan, optional tint [r,g,b] multiplier, kind (free number), bump strength, wrap.
   */
  tri(a, b, c, mat, tint = null, kind = 1, bump = 1) {
    const { w, h } = this
    const [ax, ay] = a.p, [bx, by] = b.p, [cx, cy] = c.p
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (Math.abs(area) < 1e-6) return
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) - 0.5))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) - 0.5))
    const inv = 1 / area, W = mat.w, H = mat.h
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5
        const wb = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) * inv, wc = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) * inv, wa = 1 - wb - wc
        if (wa < -1e-5 || wb < -1e-5 || wc < -1e-5) continue
        let u = a.uv[0] * wa + b.uv[0] * wb + c.uv[0] * wc, v = a.uv[1] * wa + b.uv[1] * wb + c.uv[1] * wc
        if (mat.wrap) (u -= Math.floor(u)), (v -= Math.floor(v))
        const sx = Math.min(W - 1, Math.max(0, (u * W) | 0)), sy = Math.min(H - 1, Math.max(0, ((1 - v) * H) | 0)), s = sy * W + sx
        if (mat.a[s] < 0.5) continue
        const i = y * w + x, z = a.p[2] * wa + b.p[2] * wb + c.p[2] * wc
        this.layers[i]++
        if (z <= this.z[i]) continue
        this.z[i] = z
        this.a[i] = 1
        this.kind[i] = kind
        for (let k = 0; k < 3; k++) this.rgb[i * 3 + k] = mat.rgb[s * 3 + k] * (tint ? tint[k] : 1)
        this.rough[i] = mat.rough ? mat.rough[s] : 0.7
        this.ao[i] = (a.ao ?? 1) * wa + (b.ao ?? 1) * wb + (c.ao ?? 1) * wc
        let nx = a.n[0] * wa + b.n[0] * wb + c.n[0] * wc, ny = a.n[1] * wa + b.n[1] * wb + c.n[1] * wc, nz = a.n[2] * wa + b.n[2] * wb + c.n[2] * wc
        const m = mat.nx ? mat.nx[s] * bump : 0, q = mat.ny ? mat.ny[s] * bump : 0
        if (a.t && (m || q)) {
          const [tx, ty, tz] = a.t, X = ny * tz - nz * ty, Y = nz * tx - nx * tz, Z = nx * ty - ny * tx
          nx += tx * m + X * q
          ny += ty * m + Y * q
          nz += tz * m + Z * q
        }
        if (nz < 0 && !mat.keep) (nx = -nx), (ny = -ny), (nz = -nz)
        const l = Math.hypot(nx, ny, nz) || 1
        this.n[i * 3] = nx / l
        this.n[i * 3 + 1] = ny / l
        this.n[i * 3 + 2] = nz / l
      }
  }
  /** Darken what lies under other things: compares depth with a blurred ring of neighbours. */
  occlude(radius, depth, amount = 0.75) {
    const { w, h, z, a, ao } = this, out = new Float32Array(w * h).fill(1)
    const dirs = Array.from({ length: 12 }, (_, i) => [Math.cos(i * 2.399), Math.sin(i * 2.399), Math.sqrt((i + 0.5) / 12)])
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (!a[i]) continue
        let s = 0
        for (const [p, q, r] of dirs) {
          const X = Math.round(x + p * r * radius), Y = Math.round(y + q * r * radius)
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue
          const j = Y * w + X
          if (a[j]) s += Math.min(1, Math.max(0, (z[j] - z[i]) / depth))
        }
        out[i] = 1 - (amount * s) / 12
      }
    for (let i = 0; i < w * h; i++) ao[i] *= out[i]
  }
  /** Shrink by k with coverage-weighted colour. */
  down(k) {
    const w = this.w / k, h = this.h / k, o = new Raster(w, h)
    o.thin = new Float32Array(w * h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const j = y * w + x
        let n = 0, ao = 0, ro = 0, th = 0
        const c = [0, 0, 0], m = [0, 0, 0]
        for (let q = 0; q < k; q++)
          for (let p = 0; p < k; p++) {
            const i = (y * k + q) * this.w + x * k + p
            if (!this.a[i]) continue
            n++
            ao += this.ao[i]
            ro += this.rough[i]
            th += this.kind[i] === 1 ? 1 / this.layers[i] : 0
            for (let e = 0; e < 3; e++) (c[e] += this.rgb[i * 3 + e]), (m[e] += this.n[i * 3 + e])
          }
        o.a[j] = n / (k * k)
        if (!n) continue
        const l = Math.hypot(...m) || 1
        for (let e = 0; e < 3; e++) (o.rgb[j * 3 + e] = c[e] / n), (o.n[j * 3 + e] = m[e] / l)
        o.ao[j] = ao / n
        o.rough[j] = ro / n
        o.thin[j] = th / n
      }
    return o
  }
}
