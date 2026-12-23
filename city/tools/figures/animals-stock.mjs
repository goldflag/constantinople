// Surfaces that are not one animal's coat: eyes, horn, hair locks, harness, cloth, wood, baskets. All painted by rule, 1024 px, tiling unless noted.
import { PI, TAU, abs, min, max, sin, cos, hypot, sqrt, atan2, floor, clamp, mix, smooth, noise, fbm, rng } from './animals-core.mjs'
import { hex, mix3, scale3, save } from './animals-paint.mjs'

const N = 1024
/** fn(x, y in pixels, u, v) → { c, rough, h (metres), ao }; ppm: pixels per metre, for the slopes. wrap: the picture tiles. */
export async function paint(id, ppm, fn, { wrap = true, quality = 84 } = {}) {
  const col = new Float32Array(N * N * 3), rough = new Float32Array(N * N), ao = new Float32Array(N * N).fill(1), slope = new Float32Array(N * N * 2), h = new Float32Array(N * N)
  let cover = null
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, q = fn(x, y, (x + 0.5) / N, (y + 0.5) / N); col[i * 3] = q.c[0]; col[i * 3 + 1] = q.c[1]; col[i * 3 + 2] = q.c[2]; rough[i] = q.rough ?? 0.8; ao[i] = q.ao ?? 1; h[i] = q.h ?? 0; if (q.cover !== undefined) (cover ??= new Float32Array(N * N))[i] = (q.cover - 0.5) / 0.14 }
  let lo = 1e9, hi = -1e9
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, w = (a) => (wrap ? (a + N) % N : clamp(a, 0, N - 1))
    slope[i * 2] = clamp((h[y * N + w(x - 1)] - h[y * N + w(x + 1)]) * ppm * 0.5, -2, 2); slope[i * 2 + 1] = clamp((h[w(y - 1) * N + x] - h[w(y + 1) * N + x]) * ppm * 0.5, -2, 2)
    lo = min(lo, h[i]); hi = max(hi, h[i])
  }
  const height = cover ?? h.map((v) => ((v - lo) / (hi - lo || 1) - 0.5) / 0.28)
  return save(id, { N, col, rough, ao, slope, height }, { quality })
}
/** Tiling noise: a torus in the noise's space. */
export const tile = (u, v, fu, fv, seed = 0, oct = 3) => { // fu, fv whole cells across
  let s = 0, a = 0.5
  for (let o = 0; o < oct; o++) { s += a * per(u * fu, v * fv, fu, fv, seed + o * 17); fu *= 2; fv *= 2; a *= 0.5 }
  return s
}
const H = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 11, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const per = (x, y, w, h, k) => { const i = floor(x), j = floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), m = (p, n) => ((p % n) + n) % n, g = (p, q) => H(m(i + p, w), m(j + q, h), k); return mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v) * 2 - 1 }

// ---- eyes: 0 donkey/horse, 1 ox/camel, 2 goat/sheep, 3 dog, 4 cat, 5 hen, 6 goose, 7 pig, 8 pigeon ------------------------
const eyes = [
  { iris: '#2e1c10', rim: '#120b07', white: '#2a1c14', r: 0.96, pupil: [0.52, 0.27], p: '#0a0a10' }, { iris: '#2a180d', rim: '#100906', white: '#33241a', r: 0.95, pupil: [0.44, 0.22], p: '#0a0b12' },
  { iris: '#a8793a', rim: '#4a3015', white: '#4b3a28', r: 0.92, pupil: [0.5, 0.15], p: '#0b0b0e' }, { iris: '#6d4017', rim: '#1f110a', white: '#6a5a4c', r: 0.88, pupil: [0.33, 0.33], p: '#050506' },
  { iris: '#8c8450', rim: '#5a5434', white: '#8d8462', edge: 0.8, r: 0.95, pupil: [0.17, 0.5], p: '#050506' }, { iris: '#b8611c', rim: '#4a1d0a', white: '#6a3a22', r: 0.74, pupil: [0.3, 0.3], p: '#050506' },
  { iris: '#4a5a6a', rim: '#2a2018', white: '#6a5a48', r: 0.72, pupil: [0.32, 0.32], p: '#050506' }, { iris: '#5a3a22', rim: '#1f130c', white: '#a08a7c', r: 0.62, pupil: [0.26, 0.24], p: '#070709' },
  { iris: '#c0531c', rim: '#53200c', white: '#8a7a70', r: 0.76, pupil: [0.3, 0.3], p: '#050506' },
].map((e) => ({ ...e, iris: hex(e.iris), rim: hex(e.rim), white: hex(e.white), p: hex(e.p) }))
export const eyeSheet = (id) => paint(id, 1024 / 0.12, (x, y, u, v) => {
  const i = min(2, floor(u * 3)), j = min(2, floor(v * 3)), e = eyes[j * 3 + i], a = (u * 3 - i - 0.5) / 0.46, b = (v * 3 - j - 0.5) / 0.46, r = hypot(a, b), t = atan2(b, a), q = r / e.r
  const fib = 0.5 + 0.5 * noise(cos(t) * 9 + 20, sin(t) * 9, r * 2.2), fib2 = 0.5 + 0.5 * noise(cos(t) * 26, sin(t) * 26 + 9, r * 5)
  let c = scale3(mix3(scale3(e.iris, 1.25), e.rim, smooth(0.72, 1, q)), 0.65 + 0.45 * fib + 0.25 * fib2)
  const pr = hypot(a / e.pupil[0], b / e.pupil[1])
  c = mix3(c, e.p, smooth(1.12, 0.94, pr))
  c = mix3(c, scale3(e.white, 0.75 + 0.35 * noise(a * 7, b * 7, 4)), smooth(0.98, 1.05, q))
  // shade of the upper lid and the rim of the socket
  c = scale3(c, mix(0.5, 1, smooth(-0.75, -0.1, b)) * mix(e.edge ?? 0.45, 1, smooth(1.0, 0.8, r)))
  return { c, rough: 0.12, h: 0 }
}, { wrap: false, quality: 92 })
/** Long hair: roots at v = 0, tips at v = 1, repeats along u. Neutral grey, so that the tint decides; the height channel is the cover (material option cut). */
export const locks = (id) => {
  const r = rng(4), tufts = 26, S = [], Z = new Float32Array(N * N).fill(-1), T = new Float32Array(N * N).fill(0.5), C = new Float32Array(N * N)
  for (let k = 0; k < tufts; k++) { const x = ((k + r.range(-0.3, 0.3)) / tufts) * N, len = r.range(0.72, 1), a = r.range(-26, 26), tone = r.range(0.75, 1.15); for (let i = 0; i < 15; i++) { const o = r.range(-1, 1); S.push({ x, o: o * (N / tufts) * 0.95, len: len * r.range(0.8, 1.02) * (1 - 0.1 * o * o), a: a + r.range(-6, 6), w: r.range(1.6, 4.4), k: tone * r.range(0.72, 1.2), p: r() * TAU, z: r() }) } }
  for (const s of S.sort((a, b) => a.z - b.z)) for (let y = 0; y < N * s.len; y++) {
    const v = y / N, q = v / s.len, cx = s.x + s.o * mix(1, 0.32, q * q) + s.a * v * v + 5 * sin(v * 6 + s.p) * v, w = s.w * (q > 0.8 ? sqrt(max(0, (1 - q) / 0.2)) : 1)
    for (let d = -Math.ceil(w + 1); d <= w + 1; d++) { const i = y * N + (((Math.round(cx + d) % N) + N) % N), e = clamp(w + 0.5 - abs(d)), z = s.z * 0.6 + 0.4 * sqrt(max(0, 1 - (d / (w + 0.5)) ** 2)); if (e > C[i]) C[i] = e; if (e > 0.3 && z > Z[i]) { Z[i] = z; T[i] = s.k * (0.75 + 0.25 * (1 - abs(d) / (w + 0.5))) } }
  }
  return paint(id, 1024 / 0.25, (x, y) => { const i = y * N + x, k = T[i] * mix(0.8, 1.08, y / N); return { c: [0.6 * k, 0.585 * k, 0.56 * k], rough: 0.58 + 0.15 * (1 - k), h: max(Z[i], 0) * 0.0013, cover: max(C[i], smooth(0.1, 0.03, y / N)), ao: clamp(0.5 + max(Z[i], 0) * 0.55) } })
}
export const coatTile = (id) => paint(id, 1024 / 0.5, (x, y, u, v) => { const a = tile(u, v, 256, 26, 1, 2), b = tile(u, v, 64, 9, 5, 2), c = tile(u, v, 5, 5, 9, 3), k = 0.66 * (1 + 0.28 * a + 0.16 * b + 0.1 * c); return { c: [k, k * 0.98, k * 0.95], rough: 0.84 - a * 0.05, h: (a * 0.5 + b) * 0.0007, ao: clamp(0.92 + a * 0.12) } })
export const horn = (id) => paint(id, 1024 / 0.3, (x, y, u, v) => { const ring = tile(u, v, 3, 34, 2, 2), g = tile(u, v, 90, 3, 7, 2), k = 0.5 * (1 + 0.16 * ring + 0.13 * g); return { c: [k, k * 0.93, k * 0.83], rough: 0.46 + 0.1 * g, h: ring * 0.0008 + g * 0.0001 } })
/** One feather, quill in the middle, root at v = 0. Neutral grey, tinted per bird. */
export const feather = (id) => paint(id, 1024 / 0.12, (x, y, u, v) => {
  const m = (u - 0.5) * 2, a = abs(m), barb = sin((v * 150 - a * 26 + noise(a * 3, v * 20, 1) * 1.2) * TAU * 0.5), split = smooth(0.62, 0.8, noise(v * 26 - a * 5, m > 0 ? 3 : 8, 2)) * smooth(0.45, 1, a), shaft = smooth(0.05, 0.02, a * (1 + v)), fluff = smooth(0.18, 0.02, v)
  let k = 0.66 * (1 + 0.1 * barb + 0.1 * noise(u * 9, v * 14, 5)) * mix(1, 0.72, split) * mix(1.02, 0.86, smooth(0.6, 1, a)) * mix(1, 0.85, smooth(0.8, 1, v))
  k = mix(k, 0.85, shaft * 0.7) * mix(1, 1.12, fluff)
  return { c: [k, k * 0.98, k * 0.95], rough: 0.5 + 0.2 * fluff, h: 0.0006 * shaft + 0.00012 * barb - 0.0003 * split, ao: mix(1, 0.7, split) }
}, { wrap: false })

// ---- harness, loads, carts ----------------------------------------------------------------------------------------------------------------------------------
const wrap01 = (v) => v - floor(v), tri = (v) => 1 - abs(wrap01(v) * 2 - 1)
/** Harness leather: fine grain, creases, darker where it is greasy. */
export const tack = (id) => paint(id, N / 0.4, (x, y, u, v) => { const g = tile(u, v, 150, 150, 3, 2), b = tile(u, v, 6, 6, 8, 3), cr = smooth(0.42, 0.62, tile(u, v, 40, 9, 5, 2) + 0.35), k = 0.4 * (1 + 0.1 * g + 0.22 * b) * (1 - 0.14 * cr); return { c: [k * 1.02, k * 0.8, k * 0.6], rough: clamp(0.6 - 0.12 * b + 0.05 * g), h: g * 0.0001 - cr * 0.0003, ao: 1 - 0.3 * cr } })
/** Plain weave of thick uneven yarn. n: threads across the picture */
const weave = (u, v, n, seed) => { const a = u * n, b = v * n, i = floor(a), j = floor(b), over = (i + j) & 1, wu = tile(u, v, 3, n, seed, 1), wv = tile(u, v, n, 3, seed + 4, 1), cu = sin(PI * wrap01(b)), cv = sin(PI * wrap01(a)), lu = sin(PI * (a - i)), lv = sin(PI * (b - j)); return over ? { h: cu ** 0.6 * (0.55 + 0.45 * lu), t: wu, hole: smooth(0.3, 0.05, cu) } : { h: cv ** 0.6 * (0.55 + 0.45 * lv), t: wv, hole: smooth(0.3, 0.05, cv) } }
export const sackcloth = (id) => paint(id, N / 0.3, (x, y, u, v) => { const w = weave(u + 0.002 * tile(u, v, 8, 8, 2, 2), v + 0.002 * tile(u, v, 8, 8, 6, 2), 120, 11), b = tile(u, v, 4, 4, 1, 3), k = 0.5 * (0.7 + 0.42 * w.h) * (1 + 0.32 * w.t + 0.35 * b); return { c: [k * 1.02, k * 0.9, k * 0.72], rough: 0.95, h: w.h * 0.0006, ao: 0.6 + 0.4 * w.h } }, { quality: 66 })
/** Woollen cloth with bands across v; light, so that the dye decides. */
export const blanket = (id) => paint(id, N / 0.6, (x, y, u, v) => {
  const w = weave(u, v, 170, 21), b = tile(u, v, 4, 4, 1, 3), s = wrap01(v * 2), band = smooth(0.012, 0.004, abs(s - 0.2) - 0.05) , thin = smooth(0.006, 0.002, abs(abs(s - 0.2) - 0.075) - 0.008), zig = smooth(0.012, 0.002, abs(s - 0.62 - 0.045 * (tri(u * 12) - 0.5) * 2) - 0.011), edge = smooth(0.006, 0.002, abs(abs(s - 0.62) - 0.085) - 0.006)
  let c = [0.62, 0.6, 0.57]; c = mix3(c, [0.95, 0.9, 0.78], band * 0.0 + zig); c = mix3(c, [0.2, 0.17, 0.16], max(thin, edge) * 0.85); c = mix3(c, [0.9, 0.82, 0.66], band * 0.75)
  const k = (0.72 + 0.4 * w.h) * (1 + 0.22 * w.t + 0.22 * b); return { c: scale3(c, k), rough: 0.96, h: w.h * 0.0008 + b * 0.0004, ao: 0.65 + 0.35 * w.h }
}, { quality: 66 })
/** Basket: thin rods in and out of upright stakes. */
export const wicker = (id) => paint(id, N / 0.36, (x, y, u, v) => {
  const rowsN = 44, stakes = 10, r = v * rowsN, j = floor(r), a = r - j, s = u * stakes, phase = (j & 1) * 0.5, out = sin((s * 0.5 + phase) * TAU), prof = sqrt(max(0, 1 - (a * 2 - 1) ** 2)), t = tile(u, v, 6, rowsN, 3, 2), id2 = H(j, 3, 5), st = abs(wrap01(s) - 0.5) * 2, stake = sqrt(max(0, 1 - (st / 0.2) ** 2))
  const h1 = 0.0035 + 0.0032 * out + prof * 0.003, h2 = stake > 0 ? 0.0035 + 0.003 * stake : 0, top = h1 >= h2 || prof > 0.35 && out > -0.2
  const k = (0.34 + 0.12 * id2) * (1 + 0.35 * t) * (0.55 + 0.5 * prof) * (0.82 + 0.18 * out), q = 0.3 * (0.6 + 0.4 * stake)
  return top ? { c: [k * 1.1, k * 0.84, k * 0.52], rough: 0.72, h: h1 * (0.3 + 0.7 * prof), ao: clamp(0.35 + 0.5 * prof + 0.2 * out) } : { c: [q * 1.05, q * 0.78, q * 0.48], rough: 0.75, h: h2, ao: 0.6 }
})
/** Laid rope of three strands along v. */
export const rope = (id) => paint(id, N / 0.12, (x, y, u, v) => { const s = wrap01(u * 3 + v * 5) , p = sin(PI * s), yarn = sin((u * 3 * 6 - v * 5 * 4) * TAU), t = tile(u, v, 60, 40, 4, 2), k = 0.52 * (0.35 + 0.7 * p ** 0.7) * (1 + 0.14 * yarn + 0.3 * t); return { c: [k * 1.05, k * 0.88, k * 0.62], rough: 0.95, h: p ** 0.6 * 0.0032 + yarn * 0.0002, ao: 0.4 + 0.6 * p } })
/** Weathered timber, grain along v, cracks and worn edges. */
export const cartwood = (id) => paint(id, N / 0.8, (x, y, u, v) => { const w = 0.05 * tile(u, v, 3, 2, 9, 2), g = tile(u + w, v, 90, 3, 1, 3), g2 = tile(u + w, v, 24, 2, 5, 2), crack = smooth(0.06, 0.0, abs(tile(u + w, v, 14, 2, 12, 2))) * smooth(0.1, 0.35, tile(u, v, 6, 3, 2, 2)), b = tile(u, v, 3, 3, 4, 3), k = 0.36 * (1 + 0.35 * g + 0.25 * g2 + 0.35 * b) * (1 - 0.65 * crack), grey = clamp(0.45 + b); return { c: mix3([k * 1.12, k * 0.9, k * 0.68], [k, k * 0.96, k * 0.9], grey), rough: 0.85, h: g * 0.0004 + g2 * 0.0004 - crack * 0.0025, ao: 1 - 0.6 * crack } })
/** Bark of oak and pine branches, furrows along v. */
export const bark = (id) => paint(id, N / 0.5, (x, y, u, v) => { const w = 0.06 * tile(u, v, 4, 5, 2, 3), f = abs(tile(u + w, v, 15, 5, 7, 3)), pl = smooth(0.02, 0.2, f), t = tile(u, v, 60, 40, 3, 3), li = smooth(0.18, 0.4, tile(u, v, 8, 8, 13, 3)), k = 0.21 * (0.45 + 0.75 * pl) * (1 + 0.5 * t); return { c: mix3([k * 1.08, k * 0.92, k * 0.76], [k * 1.3, k * 1.35, k * 1.1], li * 0.6), rough: 0.95, h: pl * 0.004 + t * 0.0008, ao: 0.4 + 0.6 * pl } })
/** Cut end of a branch. */
export const endgrain = (id) => paint(id, N / 0.07, (x, y, u, v) => { const a = u - 0.5, b = v - 0.5, r = hypot(a, b) * 2, t = atan2(b, a), n = noise(cos(t) * 2 + 5, sin(t) * 2, r * 3), ring = 0.5 + 0.5 * sin((r + 0.05 * n) * 70), crack = smooth(0.035, 0.0, abs(Math.sin(t * 1.5 + 0.8 + 0.5 * n)) * r) * smooth(0.85, 0.3, r), bk = smooth(0.86, 0.9, r + 0.03 * n), saw = noise(u * 60 + v * 20, v * 220, 3), k = 0.52 * (1 - 0.25 * ring) * (1 + 0.12 * saw) * mix(1, 0.78, smooth(0.45, 0.1, r)) * (1 - 0.7 * crack); return { c: mix3([k * 1.1, k * 0.84, k * 0.56], [0.09, 0.075, 0.06], bk), rough: 0.9, h: 0.0003 * saw - 0.002 * crack + 0.0008 * bk, ao: 1 - 0.5 * crack } }, { wrap: false })
/** Buff to reddish pottery with wheel ridges along u and pale crust. */
export const clay = (id) => paint(id, N / 0.8, (x, y, u, v) => { const rid = sin(v * 58 * TAU + 1.2 * tile(u, v, 4, 6, 3, 2)), g = tile(u, v, 170, 170, 2, 2), b = tile(u, v, 4, 5, 5, 4), crust = smooth(0.1, 0.4, tile(u, v, 9, 9, 8, 4)), pit = smooth(0.52, 0.66, tile(u, v, 120, 120, 6, 1)), k = 0.42 * (1 + 0.05 * rid + 0.1 * g + 0.35 * b) * (1 - 0.4 * pit); return { c: mix3([k * 1.18, k * 0.74, k * 0.48], [0.56, 0.5, 0.4], crust * 0.45), rough: 0.88, h: rid * 0.0006 + g * 0.0001 - pit * 0.0006 + crust * 0.0002, ao: 1 - 0.4 * pit } })
/** Forged iron, polished by the road where it stands out, rust in the hollows. */
export const tyre = (id) => paint(id, N / 0.5, (x, y, u, v) => { const d = tile(u, v, 14, 14, 2, 3), g = tile(u, v, 110, 110, 5, 2), r = smooth(-0.1, 0.3, tile(u, v, 7, 7, 9, 4) - 0.25 * d), k = 0.36 * (1 + 0.25 * d + 0.12 * g); return { c: mix3([k, k * 0.97, k * 0.94], [0.21 * (1 + 0.5 * g), 0.14 * (1 + 0.5 * g), 0.09], r * 0.7), rough: mix(0.5, 0.85, r), h: d * 0.0005 + g * 0.00012, ao: 1 } })
/** Heap of dry stalks. */
export const hay = (id) => {
  const r = rng(12), Z = new Float32Array(N * N).fill(-1), C = new Float32Array(N * N * 3)
  for (let i = 0; i < 5200; i++) { const x0 = r() * N, y0 = r() * N, a = r.range(-0.75, 0.75) + (r() < 0.25 ? 1.2 : 0), L = r.range(60, 260), w = r.range(1.4, 4.2), z = i / 5200 + r() * 0.15, k = r.range(0.24, 0.6), g = r() < 0.12 ? 1 : 0, cv = r.range(-0.0016, 0.0016); let an = a, x = x0, y = y0; for (let s = 0; s < L; s++) { an += cv; x += sin(an); y += cos(an); for (let d = -Math.ceil(w); d <= w; d++) { const X = ((Math.round(x + d * cos(an)) % N) + N) % N, Y = ((Math.round(y - d * sin(an)) % N) + N) % N, q = Y * N + X, e = 1 - (d / (w + 0.5)) ** 2, zz = z + e * 0.05; if (e > 0 && zz > Z[q]) { Z[q] = zz; const t = k * (0.55 + 0.5 * e); C[q * 3] = t * (g ? 0.84 : 1.12); C[q * 3 + 1] = t * (g ? 0.84 : 0.91); C[q * 3 + 2] = t * 0.54 } } } }
  return paint(id, N / 0.5, (x, y) => { const q = y * N + x, z = max(Z[q], 0); return { c: Z[q] < 0 ? [0.06, 0.045, 0.02] : scale3([C[q * 3], C[q * 3 + 1], C[q * 3 + 2]], 0.6 + 0.4 * z), rough: 0.85, h: z * 0.004, ao: 0.35 + 0.65 * z } }, { quality: 62 })
}
