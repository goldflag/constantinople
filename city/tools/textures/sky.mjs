// The sky panorama: node tools/textures/sky.mjs
// Reads a Poly Haven "pure sky", moves its sun to the elevation of the world sun, paints the disc out (the engine draws
// its own sun) and writes public/tex/sky.hdr and sky.json.
// Convention (three.js equirectUV): u = atan2(dir.z, dir.x) / 2π + 0.5, v = asin(dir.y) / π + 0.5, first row of the file = zenith.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hdri } from './sources.mjs'
import { SRC, clamp, smooth, mix } from './lib.mjs'

const id = hdri[0], OUT = process.env.TEX_OUT || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/tex')
const WORLD_SUN = [-0.62, 0.52, 0.59], deg = 180 / Math.PI

function readHdr(b) {
  let p = 0
  const line = () => { const e = b.indexOf(10, p), s = b.toString('latin1', p, e); p = e + 1; return s }
  while (line() !== '');
  const [, h, w] = line().match(/-Y (\d+) \+X (\d+)/).map(Number), out = new Float32Array(w * h * 3), row = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    if (b[p] !== 2 || b[p + 1] !== 2) throw new Error('old RGBE encoding')
    p += 4
    for (let c = 0; c < 4; c++) for (let x = 0; x < w;) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * w + x++] = v } else while (n--) row[c * w + x++] = b[p++] }
    for (let x = 0; x < w; x++) { const f = 2 ** (row[3 * w + x] - 136); for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = row[c * w + x] * f }
  }
  return { w, h, d: out }
}
function writeHdr({ w, h, d }) {
  const parts = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`)], row = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3, m = Math.max(d[i], d[i + 1], d[i + 2])
      if (m < 1e-32) { for (let c = 0; c < 4; c++) row[c * w + x] = 0; continue }
      const e = Math.ceil(Math.log2(m * 1.0000001)), f = 2 ** (8 - e)
      for (let c = 0; c < 3; c++) row[c * w + x] = Math.min(255, Math.floor(d[i + c] * f))
      row[3 * w + x] = e + 128
    }
    const o = [2, 2, w >> 8, w & 255]
    for (let c = 0; c < 4; c++) for (let x = 0; x < w;) {
      const at = (k) => row[c * w + k]
      let r = 1
      while (x + r < w && r < 127 && at(x + r) === at(x)) r++
      if (r >= 4) { o.push(128 + r, at(x)); x += r; continue }
      let n = 0
      while (x + n < w && n < 128 && !(x + n + 3 < w && at(x + n) === at(x + n + 1) && at(x + n) === at(x + n + 2) && at(x + n) === at(x + n + 3))) n++
      o.push(n)
      for (let k = 0; k < n; k++) o.push(at(x + k))
      x += n
    }
    parts.push(Buffer.from(o))
  }
  return Buffer.concat(parts)
}
const dir = (w, h, x, y) => { const a = ((x + 0.5) / w - 0.5) * 2 * Math.PI, e = (0.5 - (y + 0.5) / h) * Math.PI; return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)] }
const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l) }

const im = readHdr(await readFile(path.join(SRC, 'sky', id + '_4k.hdr'))), { w, h, d } = im
// The sun: centroid of everything within a tenth of the peak.
let peak = 0
for (let i = 0; i < d.length; i += 3) peak = Math.max(peak, lum(d, i))
const s = [0, 0, 0]
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = lum(d, (y * w + x) * 3); if (l > peak * 0.1) { const v = dir(w, h, x, y); for (let c = 0; c < 3; c++) s[c] += v[c] * l } }
const sun = norm(s), az = Math.atan2(sun[2], sun[0]), el = Math.asin(sun[1]), target = norm(WORLD_SUN), elW = Math.asin(target[1])

// Slide the picture up a little so that the glow sits round the engine's sun. Horizon and zenith stay where they are.
const shift = elW - el, bump = (e) => (e <= 0 ? 0 : (e / elW) * Math.exp(1 - e / elW) * smooth(Math.PI / 2, 0.9, e))
const warped = new Float32Array(d.length)
for (let y = 0; y < h; y++) {
  const e = (0.5 - (y + 0.5) / h) * Math.PI, src = clamp((0.5 - (e - shift * bump(e)) / Math.PI) * h - 0.5, 0, h - 1), a = Math.floor(src), b = Math.min(h - 1, a + 1), f = src - a
  for (let k = 0; k < w * 3; k++) warped[y * w * 3 + k] = mix(d[a * w * 3 + k], d[b * w * 3 + k], f)
}
const S = [Math.cos(elW) * Math.cos(az), Math.sin(elW), Math.cos(elW) * Math.sin(az)]

// Radial profile of the glare, then the disc and its bloom replaced by the glow found just outside.
const R0 = 3.2 / deg, R1 = 6 / deg // rebuilt inside R0, blended out to R1
const prof = Array.from({ length: 181 }, () => [0, 0, 0, 0])
const ang = (x, y) => { const v = dir(w, h, x, y); return Math.acos(clamp(v[0] * S[0] + v[1] * S[1] + v[2] * S[2], -1, 1)) }
for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) { const t = ang(x, y) * deg * 4; if (t < 180) { const q = prof[Math.round(t)], i = (y * w + x) * 3; for (let c = 0; c < 3; c++) q[c] += Math.log(warped[i + c] + 1e-6); q[3]++ } }
const P = prof.map((q) => q.slice(0, 3).map((c) => Math.exp(c / Math.max(1, q[3]))))
const at = (t) => { const k = clamp(t * deg * 4, 0, 179.99), i = Math.floor(k); return [0, 1, 2].map((c) => mix(P[i][c], P[i + 1][c], k - i)) }
const edge = at(R1), slope = [0, 1, 2].map((c) => clamp(Math.log(at(R1)[c] / at(R1 * 1.6)[c]) / Math.log(1.6), 0, 0.9))
const clean = warped.slice()
let sunE = [0, 0, 0], sunH = [0, 0, 0]
for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) {
  const t = ang(x, y)
  if (t >= R1) continue
  const i = (y * w + x) * 3, v = dir(w, h, x, y), dw = ((2 * Math.PI) / w) * (Math.PI / h) * Math.hypot(v[0], v[2]), k = smooth(R1, R0, t), rr = Math.max(t, R1 * 0.22) / R1
  for (let c = 0; c < 3; c++) {
    const g = edge[c] * rr ** -slope[c], n = mix(warped[i + c], Math.min(warped[i + c], g), k)
    sunE[c] += (warped[i + c] - n) * dw; sunH[c] += (warped[i + c] - n) * dw * v[1]
    clean[i + c] = n
  }
}
// Below the horizon the scan holds a mirrored sky with a second sun. Replace it by hazy ground, so that blurred
// reflections pick up earth instead.
const GROUND = [0.118, 0.1, 0.078]
// The haze just below the horizon continues the last rows of sky, smeared along the azimuth so that clouds leave no streaks.
const hor = new Float32Array(w * 3), soft = new Float32Array(w * 3), half = Math.round(w / 40)
for (let y = h / 2 - 12; y < h / 2; y++) for (let k = 0; k < w * 3; k++) hor[k] += clean[y * w * 3 + k] / 12
for (let pass = 0, src = hor.slice(); pass < 3; pass++) {
  for (let c = 0; c < 3; c++) { let q = 0; for (let x = -half; x <= half; x++) q += src[((x + w) % w) * 3 + c]; for (let x = 0; x < w; x++) { soft[x * 3 + c] = q / (2 * half + 1); q += src[((x + half + 1) % w) * 3 + c] - src[((x - half + w) % w) * 3 + c] } }
  src = soft.slice()
}
for (let y = h / 2; y < h; y++) {
  const down = ((y + 0.5) / h - 0.5) * 180, k = smooth(1.5, 14, down), j = smooth(0, 1.2, down)
  for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) clean[(y * w + x) * 3 + c] = mix(mix(clean[((h / 2 - 1) * w + x) * 3 + c], soft[x * 3 + c], j), GROUND[c], k)
}

// Yaw: turn(d) = (x cos + z sin, y, z cos − x sin) looks up the panorama for a world direction, so world azimuth = panorama azimuth + yaw.
const yaw = Math.atan2(target[2], target[0]) - az, cy = Math.cos(yaw), sy = Math.sin(yaw)
const L = Array.from({ length: 9 }, () => [0, 0, 0]), skyH = [0, 0, 0]
for (let y = 0; y < h / 2; y += 2) for (let x = 0; x < w; x += 2) {
  const p = dir(w, h, x, y), v = [p[0] * cy - p[2] * sy, p[1], p[2] * cy + p[0] * sy], i = (y * w + x) * 3, dw = ((8 * Math.PI) / w) * (Math.PI / h) * Math.hypot(p[0], p[2])
  const Y = [0.282095, 0.488603 * v[1], 0.488603 * v[2], 0.488603 * v[0], 1.092548 * v[0] * v[1], 1.092548 * v[1] * v[2], 0.315392 * (3 * v[2] ** 2 - 1), 1.092548 * v[0] * v[2], 0.546274 * (v[0] ** 2 - v[1] ** 2)]
  for (let c = 0; c < 3; c++) { skyH[c] += clean[i + c] * v[1] * dw; for (let k = 0; k < 9; k++) L[k][c] += Y[k] * clean[i + c] * dw }
}
const A = [Math.PI, ...Array(3).fill((2 * Math.PI) / 3), ...Array(5).fill(Math.PI / 4)], B = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274]
const y3 = (v) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], r = (v, n = 5) => +v.toFixed(n), mx = Math.max(...sunE)
const info = {
  source: `https://polyhaven.com/a/${id} (CC0)`,
  width: w, height: h,
  convention: 'three.js equirectUV: u = atan2(dir.z, dir.x) / (2 pi) + 0.5, v = asin(dir.y) / pi + 0.5; first row of the file is the zenith',
  originalSun: { azimuthDeg: r(az * deg, 2), elevationDeg: r(el * deg, 2), note: 'azimuth = atan2(z, x) in the panorama' },
  sun: { azimuthDeg: r(az * deg, 2), elevationDeg: r(elW * deg, 2), direction: S.map((v) => r(v)), note: 'after the panorama was slid up so that its glow is centred on the world sun; the disc is painted out' },
  yaw: r(Math.atan2(Math.sin(yaw), Math.cos(yaw)), 6),
  lowerHemisphere: 'replaced by hazy ground',
  yawNote: 'panorama lookup for a world direction d: (d.x cos yaw + d.z sin yaw, d.y, d.z cos yaw - d.x sin yaw); equivalently world azimuth = panorama azimuth + yaw',
  sunColor: sunE.map((v) => r(v / mx, 4)),
  skyColor: skyH.map((v) => r(v / Math.max(...skyH), 4)),
  sunToSkyHorizontal: r(y3(sunH) / y3(skyH), 3),
  sunIrradianceNormal: sunE.map((v) => r(v, 4)), skyIrradianceHorizontal: skyH.map((v) => r(v, 4)),
  shBasis: 'irradiance E(n) = c0 + c1 y + c2 z + c3 x + c4 xy + c5 yz + c6 (3z^2 - 1) + c7 xz + c8 (x^2 - y^2); world axes +X east, +Y up, -Z north; sky without sun, lower hemisphere black, in the units of sky.hdr',
  sh: L.map((l, k) => l.map((v) => r(v * A[k] * B[k]))),
}
const buf = writeHdr({ w, h, d: clean })
await writeFile(path.join(OUT, 'sky.hdr'), buf)
await writeFile(path.join(OUT, 'sky.json'), JSON.stringify(info, null, 2) + '\n')
console.log((buf.length / 1e6).toFixed(1) + ' MB', 'peak before', peak.toFixed(0), 'after', clean.reduce((a, b) => Math.max(a, b), 0).toFixed(2), 'edge', edge.map((v) => v.toFixed(2)), 'slope', slope.map((v) => v.toFixed(2)))
console.log(JSON.stringify(info, null, 1))
if (process.argv[2]) { // preview, tone mapped
  const { default: sharp } = await import('sharp'), pv = Buffer.alloc((w / 2) * (h / 2) * 3), e = 0.75 / y3(skyH)
  for (let y = 0; y < h / 2; y++) for (let x = 0; x < w / 2; x++) for (let c = 0; c < 3; c++) { const v = 1 - Math.exp(-clean[(2 * y * w + 2 * x) * 3 + c] * e * 2.2); pv[(y * (w / 2) + x) * 3 + c] = 255 * v ** (1 / 2.2) }
  await sharp(pv, { raw: { width: w / 2, height: h / 2, channels: 3 } }).jpeg({ quality: 90 }).toFile(process.argv[2])
}
