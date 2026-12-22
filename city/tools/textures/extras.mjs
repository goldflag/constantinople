// noise.png (512², four tiling octave-rich channels), bluenoise.png (128², void and cluster, three independent
// channels) and water_n.webp (1024², tiling ripples, rgb = normal, alpha = height).
import path from 'node:path'
import sharp from 'sharp'
import { fbm, rng, clamp } from './lib.mjs'

export async function extras(OUT) {
  // ---- noise: mean 0.5, standard deviation 0.17
  const n = 512, ch = [0, 1, 2, 3].map((k) => fbm(n, n, 4, { oct: 8, seed: 900 + k * 13, gain: [0.5, 0.55, 0.6, 0.5][k] })), N = Buffer.alloc(n * n * 4)
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) N[i * 4 + k] = 255 * clamp(0.5 + ch[k][i] * 0.17, 0.004, 1)
  await sharp(N, { raw: { width: n, height: n, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'noise.png'))

  // ---- blue noise
  const s = 128, B = Buffer.alloc(s * s * 3)
  for (let k = 0; k < 3; k++) { const r = voidAndCluster(s, 950 + k); for (let i = 0; i < s * s; i++) B[i * 3 + k] = Math.floor((r[i] / (s * s)) * 256) }
  await sharp(B, { raw: { width: s, height: s, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'bluenoise.png'))

  // ---- water: a random sea of ripples from a directional spectrum, crests sharpened. Meant for a tile of about 8 m.
  const w = 1024, R = rng(970), h = new Float32Array(w * w), waves = []
  for (let kx = -46; kx <= 46; kx++) for (let ky = 0; ky <= 46; ky++) {
    if (ky === 0 && kx <= 0) continue
    const k = Math.hypot(kx, ky)
    if (k < 2.5 || k > 46) continue
    const c = Math.cos(Math.atan2(ky, kx) - 0.62), a = k ** -2.25 * Math.exp(-((3.2 / k) ** 2)) * (0.16 + 0.84 * Math.abs(c) ** 3)
    waves.push([kx, ky, a * Math.hypot(R.gauss(), R.gauss()), R() * 6.2832])
  }
  waves.sort((a, b) => b[2] - a[2])
  const table = Float32Array.from({ length: 4096 }, (_, i) => Math.sin((i / 4096) * 2 * Math.PI))
  for (const [kx, ky, a, p] of waves.slice(0, 1500)) { const f = 4096 / w, o = (p / 6.2832) * 4096; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) h[y * w + x] += a * table[((kx * x + ky * y) * f + o) & 4095] }
  let sd = 0
  for (const v of h) sd += v * v
  sd = Math.sqrt(sd / h.length)
  for (let i = 0; i < h.length; i++) { const v = h[i] / sd; h[i] = v + 0.16 * (v * v - 1) } // sharper crests, flatter troughs
  const O = Buffer.alloc(w * w * 4), g = 9.5
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = (h[y * w + ((x + 1) % w)] - h[y * w + ((x + w - 1) % w)]) * g * 0.5, dy = (h[((y + 1) % w) * w + x] - h[((y + w - 1) % w) * w + x]) * g * 0.5, l = 1 / Math.hypot(dx, dy, 1)
    O[i * 4] = Math.round((-dx * l * 0.5 + 0.5) * 255); O[i * 4 + 1] = Math.round((-dy * l * 0.5 + 0.5) * 255) // row 0 is v = 0, so y grows with v
    O[i * 4 + 2] = Math.round((l * 0.5 + 0.5) * 255); O[i * 4 + 3] = clamp(Math.round((h[i] / 7 + 0.45) * 255), 1, 255)
  }
  await sharp(O, { raw: { width: w, height: w, channels: 4 } }).webp({ nearLossless: true, quality: 60, exact: true, effort: 5 }).toFile(path.join(OUT, 'water_n.webp'))
  console.log('extras written')
}

function voidAndCluster(s, seed) {
  const N = s * s, R = rng(seed), sig = 1.9, K = new Float32Array(N)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const dx = Math.min(x, s - x), dy = Math.min(y, s - y); K[y * s + x] = Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig)) }
  const E = new Float32Array(N), on = new Uint8Array(N), rad = 9
  const add = (i, q) => { const X = i % s, Y = (i / s) | 0; for (let v = -rad; v <= rad; v++) for (let u = -rad; u <= rad; u++) E[((Y + v + s) % s) * s + ((X + u + s) % s)] += q * K[((v + s) % s) * s + ((u + s) % s)] }
  const pick = (state, sign) => { let b = -1, e = -Infinity; for (let i = 0; i < N; i++) if (on[i] === state && E[i] * sign > e) { e = E[i] * sign; b = i } return b }
  const n0 = Math.floor(N / 10)
  for (let c = 0; c < n0;) { const i = R.int(N); if (!on[i]) { on[i] = 1; add(i, 1 + R() * 1e-4); c++ } }
  for (let t = 0; t < 20000; t++) { const a = pick(1, 1); on[a] = 0; add(a, -1); const b = pick(0, -1); on[b] = 1; add(b, 1); if (a === b) break }
  const rank = new Int32Array(N), on0 = on.slice(), E0 = E.slice()
  for (let r = n0 - 1; r >= 0; r--) { const a = pick(1, 1); on[a] = 0; add(a, -1); rank[a] = r }
  on.set(on0); E.set(E0)
  for (let r = n0; r < N; r++) { const b = pick(0, -1); on[b] = 1; add(b, 1); rank[b] = r }
  return rank
}
