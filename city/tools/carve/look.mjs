// Draws the files of the carver with a plain renderer, with their sheets, sun, shadow and sky, to judge them without the app.
// node tools/carve/look.mjs out.jpg [--size 700] [--sun x,y,z] [--cols 4] [--plain 1] [--px 260] name|file.bin[@level][:yaw[:pitch]] …
// plain: grey stone without colour. px: height of the picture in pixels at which it is really seen (blurred like that, then enlarged). pitch > 0: from below.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { read } from '../../kit/carving.js'
const argv = process.argv.slice(2), out = argv.shift(), opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv.splice(i, 2)[1] }
const S = +opt('size', 700), px = +opt('px', 0), sunW = opt('sun', '-0.6,0.62,0.5').split(',').map(Number), cols = +opt('cols', 4), plain = opt('plain', ''), here = (p) => fileURLToPath(new URL('../../' + p, import.meta.url)), sheets = {}
for (const i of [0, 1]) if (existsSync(here(`public/tex/2k/${44 + i}_n.webp`))) sheets[i] = { a: await sharp(here(`public/tex/2k/${44 + i}_a.webp`)).ensureAlpha().raw().toBuffer(), n: await sharp(here(`public/tex/2k/${44 + i}_n.webp`)).ensureAlpha().raw().toBuffer() }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const sun = unit(sunW)
function raster(P, idx, W, fn, both) {
  const Z = new Float32Array(W * W).fill(-1e9)
  for (let t = 0; t < idx.length; t += 3) {
    const [A, B, C] = [P[idx[t]], P[idx[t + 1]], P[idx[t + 2]]], ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
    if (both ? !ar : ar >= 0) continue
    const x0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.floor(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), y1 = Math.min(W - 1, Math.floor(Math.max(A[1], B[1], C[1])))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / ar, v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / ar, w = 1 - u - v
      if (u < 0 || v < 0 || w < 0) continue
      const z = u * A[2] + v * B[2] + w * C[2], q = y * W + x
      if (z > Z[q]) Z[q] = z, fn?.(q, t, u, v, w)
    }
  }
  return Z
}
async function draw(spec) {
  const [f, yaw = '20', pitch = '18'] = spec.split(':'), [file, lv = '0'] = f.split('@'), s = read(file.includes('/') ? file : here(`kit/carved/${file}.bin`)), l = s.lods[Math.min(+lv, s.lods.length - 1)]
  const R = S * 2, a = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p)
  const mid = s.min.map((v, k) => (v + s.max[k]) / 2), size = Math.hypot(...s.max.map((v, k) => v - s.min[k])) * 0.82, k = R / size
  const rot = (x, y, z) => { const X = x * ca - z * sa, Z = x * sa + z * ca; return [X, y * cp + Z * sp, -y * sp + Z * cp] }
  const V = (i) => [l.pos[i * 3], l.pos[i * 3 + 1], l.pos[i * 3 + 2]], P = [], Q = [], M = 1400, sx = unit(cross([0, 1, 0], sun)), sy = cross(sun, sx), sk = M / (size * 1.25)
  for (let i = 0; i < l.n; i++) { const v = sub(V(i), mid), q = rot(...v); P.push([R / 2 + q[0] * k, R / 2 - q[1] * k, q[2]]); Q.push([M / 2 + dot(v, sx) * sk, M / 2 + dot(v, sy) * sk, dot(v, sun)]) }
  const SM = raster(Q, l.idx, M, null, true), G = new Float32Array(R * R * 4).fill(-1), Z = raster(P, l.idx, R, (q, t, u, v, w) => { G[q * 4] = t, G[q * 4 + 1] = u, G[q * 4 + 2] = v, G[q * 4 + 3] = w })
  const sheet = l.uv ? sheets[s.sheet] : null, b = Buffer.alloc(R * R * 3), tap = (B, u, v, c) => { const x = u * 2048 - 0.5, y = v * 2048 - 0.5, i = Math.floor(x), j = Math.floor(y), e = x - i, h = y - j, g = (a, b) => B[(((b + 2048) % 2048) * 2048 + ((a + 2048) % 2048)) * 4 + c]; return (g(i, j) * (1 - e) + g(i + 1, j) * e) * (1 - h) + (g(i, j + 1) * (1 - e) + g(i + 1, j + 1) * e) * h }
  for (let q = 0; q < R * R; q++) {
    if (Z[q] < -1e8) { b[q * 3] = 105, b[q * 3 + 1] = 116, b[q * 3 + 2] = 128; continue }
    const t = G[q * 4], w = [G[q * 4 + 1], G[q * 4 + 2], G[q * 4 + 3]], id = [0, 1, 2].map((c) => l.idx[t + c]), at = [0, 1, 2].map((c) => w[0] * l.pos[id[0] * 3 + c] + w[1] * l.pos[id[1] * 3 + c] + w[2] * l.pos[id[2] * 3 + c])
    const geo = unit([0, 1, 2].map((c) => w[0] * l.nor[id[0] * 4 + c] + w[1] * l.nor[id[1] * 4 + c] + w[2] * l.nor[id[2] * 4 + c]))
    let n = geo, ao = (w[0] * l.nor[id[0] * 4 + 3] + w[1] * l.nor[id[1] * 4 + 3] + w[2] * l.nor[id[2] * 4 + 3]) / 127, col = [0.67, 0.65, 0.6]
    if (sheet) {
      const U = id.map((i) => [l.uv[i * 2], l.uv[i * 2 + 1]]), u = w[0] * U[0][0] + w[1] * U[1][0] + w[2] * U[2][0], v = w[0] * U[0][1] + w[1] * U[1][1] + w[2] * U[2][1]
      const [A, B, C] = id.map(V), e1 = sub(B, A), e2 = sub(C, A), t1 = [U[1][0] - U[0][0], U[1][1] - U[0][1]], t2 = [U[2][0] - U[0][0], U[2][1] - U[0][1]], aa = cross(e2, geo), bb = cross(geo, e1)
      const T = aa.map((g, i) => g * t1[0] + bb[i] * t2[0]), N = aa.map((g, i) => g * t1[1] + bb[i] * t2[1]), kk = 1 / Math.sqrt(Math.max(dot(T, T), dot(N, N), 1e-24)), mx = tap(sheet.n, u, v, 0) / 127.5 - 1, my = tap(sheet.n, u, v, 1) / 127.5 - 1, mz = Math.sqrt(Math.max(1 - mx * mx - my * my, 0.04))
      n = unit(geo.map((g, i) => T[i] * kk * mx + N[i] * kk * my + g * mz)), ao *= tap(sheet.n, u, v, 2) / 255
      if (!plain) col = [0, 1, 2].map((c) => (tap(sheet.a, u, v, c) / 255) ** 2.2)
    }
    const d = sub(at, mid), X = Math.round(M / 2 + dot(d, sx) * sk), Y = Math.round(M / 2 + dot(d, sy) * sk), z = dot(d, sun)
    let lit = 0
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) lit += (SM[(Y + j) * M + X + i] ?? -1e9) < z + 0.035 ? 1 / 9 : 0
    const I = Math.max(0, dot(n, sun)) * lit * 2.1 * Math.min(1, Math.max(0, dot(geo, sun) * 6 + 0.6)), sky = ao * (0.62 + 0.28 * n[1])
    const c = [I * 1.05 + sky * 0.42 + 0.02, I + sky * 0.46 + 0.02, I * 0.9 + sky * 0.52 + 0.02].map((e, i) => { const h = e * col[i] * 0.95; return 255 * Math.min(1, (h * (2.51 * h + 0.03)) / (h * (2.43 * h + 0.59) + 0.14)) ** 0.4545 })
    b[q * 3] = c[0], b[q * 3 + 1] = c[1], b[q * 3 + 2] = c[2]
  }
  const pic = sharp(await sharp(b, { raw: { width: R, height: R, channels: 3 } }).resize(px || S).png().toBuffer())
  return (px ? pic.resize(S, S, { kernel: 'nearest' }) : pic).png().toBuffer()
}
const pics = []
for (const a of argv) pics.push(await draw(a))
const C = Math.min(cols, pics.length)
await sharp({ create: { width: S * C, height: S * Math.ceil(pics.length / C), channels: 3, background: '#222' } }).composite(pics.map((input, i) => ({ input, left: S * (i % C), top: S * Math.floor(i / C) }))).jpeg({ quality: 90 }).toFile(out)
