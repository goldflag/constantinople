// Texture arrays on disk: tiles side by side on one sheet per mip level. Alpha keeps its coverage down the chain, so that
// leaves do not thin out with distance.
import { sharp, toByte } from './raster.mjs'

const COLS = 8
/** tiles: [{ w, h, rgb, a, n:[x,y,z], b (third value of the second map), r (its alpha) }]. Adds <name>_a<level>.webp and <name>_n<level>.webp to files: [[path, data]]. */
export async function writeSheets(dir, name, tiles, { size, quality = 88, object = false, files }) {
  const rows = Math.ceil(tiles.length / COLS), levels = Math.log2(size) + 1
  let current = tiles.map((t) => {
    const n = size * size, d = { w: size, rgb: Float32Array.from(t.rgb), a: Float32Array.from(t.a), n: Float32Array.from(t.n), b: Float32Array.from(t.b), r: Float32Array.from(t.r), k: 1 }
    let c = 0
    for (let i = 0; i < n; i++) c += t.a[i] > 0.5 ? 1 : 0
    d.coverage = c / n
    return d
  })
  for (let l = 0; l < levels; l++) {
    const s = size >> l, W = s * COLS, H = s * rows, A = Buffer.alloc(W * H * 4), B = Buffer.alloc(W * H * 4)
    current.forEach((t, k) => {
      const X = (k % COLS) * s, Y = Math.floor(k / COLS) * s
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
          const i = y * s + x, o = ((Y + y) * W + X + x) * 4
          for (let c = 0; c < 3; c++) A[o + c] = toByte(t.rgb[i * 3 + c])
          // Never quite zero: encoders throw away the colour of fully transparent pixels.
          A[o + 3] = Math.max(1, Math.min(255, Math.round(t.a[i] * t.k * 255)))
          const q = Math.hypot(t.n[i * 3], t.n[i * 3 + 1], t.n[i * 3 + 2]) || 1
          B[o] = (t.n[i * 3] / q) * 127.5 + 127.5
          B[o + 1] = (t.n[i * 3 + 1] / q) * 127.5 + 127.5
          B[o + 2] = object ? (t.n[i * 3 + 2] / q) * 127.5 + 127.5 : t.b[i] * 255
          B[o + 3] = Math.max(1, Math.min(255, t.r[i] * 255))
        }
    })
    const save = async (buf, kind, q) => files.push([`${dir}/${name}_${kind}${l}.webp`, await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: q, alphaQuality: 100, smartSubsample: true, effort: 4 }).toBuffer()])
    await Promise.all([save(A, 'a', quality), save(B, 'n', quality + 2)])
    if (l === levels - 1) break
    current = current.map((t) => {
      const h = s / 2, o = { w: h, rgb: new Float32Array(h * h * 3), a: new Float32Array(h * h), n: new Float32Array(h * h * 3), b: new Float32Array(h * h), r: new Float32Array(h * h), coverage: t.coverage }
      for (let y = 0; y < h; y++)
        for (let x = 0; x < h; x++) {
          const j = y * h + x
          let w = 0
          for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const i = (y * 2 + q) * s + x * 2 + p, k = t.a[i] + 0.004
            w += k
            o.a[j] += t.a[i] / 4
            o.b[j] += t.b[i] * k
            o.r[j] += t.r[i] * k
            for (let c = 0; c < 3; c++) (o.rgb[j * 3 + c] += t.rgb[i * 3 + c] * k), (o.n[j * 3 + c] += t.n[i * 3 + c] * k)
          }
          o.b[j] /= w
          o.r[j] /= w
          for (let c = 0; c < 3; c++) (o.rgb[j * 3 + c] /= w), (o.n[j * 3 + c] /= w)
        }
      // Scale alpha until as much of the tile passes the test as at full size.
      if (t.coverage > 0 && t.coverage < 0.995) {
        let lo = 0.3, hi = 6
        for (let i = 0; i < 16; i++) {
          const k = (lo + hi) / 2
          let c = 0
          for (const v of o.a) c += v * k > 0.5 ? 1 : 0
          if (c / (h * h) < t.coverage) lo = k
          else hi = k
        }
        o.k = (lo + hi) / 2
      } else o.k = 1
      return o
    })
  }
  return { size, cols: COLS, layers: tiles.length, levels }
}
export async function preview(file, tiles, size, scale = 0.5, bg = [0.55, 0.6, 0.68]) {
  const s = Math.round(size), cols = 8, rows = Math.ceil(tiles.length / cols), W = s * cols, H = s * rows, d = Buffer.alloc(W * H * 3)
  tiles.forEach((t, k) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const i = y * s + x, o = ((Math.floor(k / cols) * s + y) * W + (k % cols) * s + x) * 3, a = t.a[i]
      for (let c = 0; c < 3; c++) d[o + c] = toByte(t.rgb[i * 3 + c] * 2.2 * a + bg[c] * (1 - a))
    }
  })
  await sharp(d, { raw: { width: W, height: H, channels: 3 } }).resize(Math.round(W * scale)).jpeg({ quality: 90 }).toFile(file)
}
