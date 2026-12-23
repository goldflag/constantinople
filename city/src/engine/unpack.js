// Compact form of the big number arrays, written by tools/stream.mjs and read by stream-worker.js.
// Every component of an array is stored on its own, as differences from the item before, split into byte planes: that deflates
// three to five times smaller than the plain arrays. A segment is [kind, place in the result, items, components, k]:
//   raw   bytes as they are, `items` of them
//   plane `items` single bytes, `components` apart, each compared with the one k items before (0: as they are)
//   fix   f32 rounded to whole multiples of 2^-k
//   grid  the same for a height field with `components` columns; each number is compared with left + above − above left
//   f32, u32, u16, u8   exact
const bytes = { fix: 4, grid: 4, f32: 4, u32: 4, u16: 2, u8: 1 }
const planes = ([kind, , n, c]) => (kind === 'raw' || kind === 'plane' ? n : n * c * bytes[kind])
const zig = (v) => (v << 1) ^ (v >> 31), zag = (v) => (v >>> 1) ^ -(v & 1)
const view = (buffer, [kind, at, n, c]) => new (kind === 'u8' ? Uint8Array : kind === 'u16' ? Uint16Array : Int32Array)(buffer, at, n * c)

/** buffer: ArrayBuffer that holds the arrays. Returns one Uint8Array, ready for deflate. */
export function shuffle(buffer, segments) {
  const out = new Uint8Array(segments.reduce((s, q) => s + planes(q), 0))
  let o = 0
  for (const q of segments) {
    const [kind, at, n, c, k] = q
    if (kind === 'raw') { out.set(new Uint8Array(buffer, at, n), o); o += n; continue }
    if (kind === 'plane') { const a = new Uint8Array(buffer, at); for (let i = 0; i < n; i++) out[o++] = a[i * c] - (k && i >= k ? a[(i - k) * c] : 0); continue }
    const B = bytes[kind]
    let v = view(buffer, q)
    if (kind === 'fix' || kind === 'grid') {
      const f = new Float32Array(buffer, at, n * c), m = 2 ** k
      v = Int32Array.from(f, (x) => { const w = Math.round(x * m); if (!(Math.abs(w) < 2 ** 30)) throw new Error('Does not fit fixed point: ' + x); return w })
    }
    if (kind === 'grid') {
      const d = new Int32Array(n * c)
      for (let j = 0, i = 0; j < n; j++) for (let x = 0; x < c; x++, i++) d[i] = zig((v[i] - (x ? v[i - 1] : 0) - (j ? v[i - c] : 0) + (x && j ? v[i - c - 1] : 0)) | 0)
      for (let b = 0; b < 4; b++) for (let i = 0; i < d.length; i++) out[o++] = d[i] >>> (b * 8)
      continue
    }
    for (let x = 0; x < c; x++, o += n * B)
      for (let i = 0, p = x, last = 0; i < n; i++, p += c) {
        let d = v[p] - last
        last = v[p]
        d = B === 4 ? zig(d | 0) : B === 2 ? zig((d << 16) >> 16) : d
        for (let b = 0; b < B; b++) out[o + b * n + i] = d >>> (b * 8)
      }
  }
  return out
}

/** The arrays again, in a new ArrayBuffer of `size` bytes. */
export function unshuffle(src, segments, size) {
  const buffer = new ArrayBuffer(size)
  let o = 0
  for (const q of segments) {
    const [kind, at, n, c, k] = q
    if (kind === 'raw') { new Uint8Array(buffer, at, n).set(src.subarray(o, o + n)); o += n; continue }
    if (kind === 'plane') { const a = new Uint8Array(buffer, at); for (let i = 0; i < n; i++) a[i * c] = src[o++] + (k && i >= k ? a[(i - k) * c] : 0); continue }
    const v = view(buffer, q)
    if (kind === 'grid') {
      const l = n * c, p1 = o + l, p2 = p1 + l, p3 = p2 + l
      for (let j = 0, i = 0; j < n; j++)
        for (let x = 0, left = 0; x < c; x++, i++) {
          left += zag(src[o + i] | (src[p1 + i] << 8) | (src[p2 + i] << 16) | (src[p3 + i] << 24)) // sum of the row so far
          v[i] = left + (j ? v[i - c] : 0)
        }
      o += l * 4
    } else
      for (let x = 0; x < c; x++) {
        const p1 = o + n, p2 = p1 + n, p3 = p2 + n
        let last = 0, p = x
        if (kind === 'u8') for (let i = 0; i < n; i++, p += c) v[p] = last = (last + src[o + i]) & 255
        else if (kind === 'u16') for (let i = 0; i < n; i++, p += c) v[p] = last = (last + zag(src[o + i] | (src[p1 + i] << 8))) & 65535
        else for (let i = 0; i < n; i++, p += c) v[p] = last = (last + zag(src[o + i] | (src[p1 + i] << 8) | (src[p2 + i] << 16) | (src[p3 + i] << 24))) | 0
        o += n * bytes[kind]
      }
    if (kind === 'fix' || kind === 'grid') { const f = new Float32Array(buffer, at, n * c), m = 2 ** -k; for (let i = 0; i < f.length; i++) f[i] = v[i] * m }
  }
  return buffer
}
