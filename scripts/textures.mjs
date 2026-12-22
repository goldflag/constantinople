// Procedural, tileable material maps, woven borders and leaf clusters.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import './masonry.mjs'
let seed = 234581
const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const { cos, sin, sqrt, PI, abs, floor } = Math
const T = PI * 2
let c, g
function start(w, h = w) {
  c = createCanvas(w, h)
  g = c.getContext('2d')
}
function save(name, q = 92) {
  writeFileSync('public/art/' + name + '.webp', c.toBuffer('image/webp', q))
}
function rect(x, y, w, h, color) {
  g.fillStyle = color
  g.fillRect(x, y, w, h)
}
function rgb(v) {
  return 'rgb(' + v.map((k) => Math.round(k)).join(',') + ')'
}
function ellipse(x, y, w, h, a, color, stroke, width) {
  g.beginPath()
  g.ellipse(x, y, w, h, a, 0, T)
  if (color) {
    g.fillStyle = color
    g.fill()
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke()
  }
}
function normal(name, amount) {
  const w = c.width,
    h = c.height,
    data = g.getImageData(0, 0, w, h),
    b = data.data
  const sample = (x, y) => b[4 * (((x + w) % w) + ((y + h) % h) * w) + 1]
  const raw = g.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (x + w * y) * 4,
        ax = (sample(x - 1, y) - sample(x + 1, y)) * amount,
        ay = (sample(x, y + 1) - sample(x, y - 1)) * amount,
        z = 1 / sqrt(ax * ax + ay * ay + 1)
      raw.data.set([128 * (1 + ax * z), 128 * (1 + ay * z), 128 * (1 + z), 255], i)
    }
  g.putImageData(raw, 0, 0)
  save(name + '_nor_gl')
  g.putImageData(data, 0, 0)
}
const noiseValues = Float32Array.from({ length: 512 * 512 }, () => rnd() * 2 - 1)
function noise(u, v, n) {
  const x = floor(u * n),
    y = floor(v * n)
  const f = (a, b) => noiseValues[((a + n * 100) % n) + 512 * ((b + n * 100) % n)]
  const a = u * n - x,
    b = v * n - y,
    fx = a * a * (3 - 2 * a),
    fy = b * b * (3 - 2 * b)
  return (
    (f(x, y) * (1 - fx) + f(x + 1, y) * fx) * (1 - fy) + (f(x, y + 1) * (1 - fx) + f(x + 1, y + 1) * fx) * fy
  )
}
function fbm(u, v) {
  let x = 0
  for (let n = 4, i = 0.55; n <= 512; n *= 2, i *= 0.56) x += i * noise(u, v, n)
  return x
}
// White calcite, verde antico and porphyry have distinct mineral structures.
// Generate all three from the same tileable noise field. The crystalline
// inclusions in the breccia are fragments rather than a dyed marble pattern.
function cell(u, v, n) {
  const x = u * n,
    y = v * n
  let d = 9,
    e = 9,
    tint = 0
  for (let i = floor(x) - 1; i <= floor(x) + 1; i++) {
    for (let j = floor(y) - 1; j <= floor(y) + 1; j++) {
      const q = ((i + 20 * n) % n) + 512 * ((j + 20 * n) % n)
      const dx = x - i - 0.5 - noiseValues[q] * 0.43
      const dy = y - j - 0.5 - noiseValues[q + 65536] * 0.43
      const k = dx * dx + dy * dy
      if (k < d) {
        e = d
        d = k
        tint = noiseValues[q + 131072]
      } else if (k < e) e = k
    }
  }
  return [sqrt(e) - sqrt(d), tint]
}
function clamp01(t) {
  return Math.max(0, Math.min(1, t))
}

start(1024)
const white = g.createImageData(c.width, c.height)
const verde = g.createImageData(c.width, c.height)
const porphyry = g.createImageData(c.width, c.height)
for (let y = 0; y < c.height; y++)
  for (let x = 0; x < c.width; x++) {
    const u = x / c.width,
      v = y / c.height,
      index = (x + y * c.width) * 4
    const f = fbm(u + 0.181, v + 0.167),
      t = fbm(u * 2, v * 2)
    const s = fbm(u * 4 + 0.23, v * 4),
      grit = fbm(u * 11, v * 11 + 0.07)
    const fine = fbm(u * 21, v * 21)
    const grain = (rnd() - 0.5) * 18
    const lay = 2 * v + u + 0.23 * f + 0.079 * t + 0.028 * s
    const h = 0.49 * noise(u, lay * 2, 4) + 0.31 * noise(u, lay * 2, 16) + 0.2 * noise(u, lay * 3, 32)
    const thread = clamp01(0.7 + f * 3) * Math.exp(-abs(sin(T * (lay + 0.022 * grit))) * 51)
    const l = 209 + f * 26 + t * 9 + s * 11 + grain * 0.5 + grit * 8 + fine * 6
    const vein = Math.max(0, h + 0.13) ** 1.3 * 79 + thread * 38
    white.data.set([l + 4 - vein, l + 1 - vein * 0.96, l - 6 - vein * 0.83, 255], index)

    // Dark fragments in a paler green matrix, with small grains of calcite.
    // Keep the largest pieces fractured so there is no single bright landmark.
    const a = u + 0.071 * f + 0.009 * s + 0.003 * grit
    const b = v + 0.059 * t + 0.007 * grit + 0.002 * fine
    const [delta, shade] = cell(a, b, 10)
    const [small, tone] = cell(a + 0.004 * fine, b + 0.005 * grit, 32)
    const [chip, tint] = cell(a, b, 87)
    const cloud = 41 * f + 29 * t + 45 * s + 38 * grit + 36 * fine
    const pocket = clamp01(0.51 + 1.82 * t - 1.21 * s + 0.35 * grit)
    const fragment =
      clamp01((delta - 0.14 - 0.092 * shade + 0.113 * grit + 0.09 * s) * 27) *
      clamp01(0.42 - shade * 3.1) *
      (0.17 + 0.83 * pocket)
    const speck = clamp01((small - 0.123 + 0.079 * fine) * 27) * clamp01(-tone * 3.2 - 0.97)
    const dark = clamp01((chip - 0.14) * 42) * clamp01(-tint * 3.8 - 1.78)
    const quartz =
      clamp01((small - 0.186 + 0.073 * fine) * 42) * clamp01(5 * tone - 3.94) * (0.44 + 0.41 * s) +
      clamp01((chip - 0.13) * 39) * clamp01(7 * tint - 5.41) * 0.67
    const streak = abs(sin(T * (u - 2 * v + 0.32 * f + 0.077 * t + 0.035 * s + 0.008 * grit)))
    const veins =
      Math.exp(-delta * 68) * clamp01(f * 3 + 0.33) * 46 +
      Math.exp(-small * 42) * clamp01(3 * s) * 39 +
      Math.exp(-streak * 38) * clamp01(t * 1.84 + 0.39) * 127
    const value =
      (107 + cloud + 12 * shade + 11 * tint) * (1 - 0.52 * fragment - 0.47 * speck - 0.34 * dark) +
      grain +
      veins
    const green = 0.86 - 0.43 * fragment - 0.36 * speck - 0.28 * dark
    verde.data.set(
      [
        value * 0.88 - 11 * green + 119 * quartz,
        value + 21 * green + 106 * quartz,
        value * 0.96 + 6 * green + 116 * quartz,
        255,
      ],
      index,
    )

    const body = 113 + f * 24 + grit * 19 + s * 8 + t * 11 + fine * 18 + grain * 0.6
    const crystals =
      clamp01((noise(u, v, 321) - 0.29) * 6 + grit) * 67 + clamp01((noise(u, v, 512) - 0.52) * 5) * 54
    const feldspar = clamp01((fine + 0.4 * grit - 0.54) * 9) * 68
    const clast = crystals + feldspar - clamp01((-fine + 0.3 * grit - 0.39) * 17) * 38
    porphyry.data.set(
      [body + 13 + clast * 0.84, body * 0.587 + clast, body * 0.58 - 2 + clast * 0.967, 255],
      index,
    )
  }
for (const [name, data] of [
  ['vein', white],
  ['verde', verde],
  ['porphyry', porphyry],
]) {
  g.putImageData(data, 0, 0)
  save(name, 91)
}
start(1024)
rect(0, 0, 1024, 1024, '#643b1c')
for (let i = 0; i < 128; i++)
  for (let j = -1; j < 129; j++) {
    const a = 0.72 + rnd() * 0.34
    rect(j * 8 + 3 * sin(i * 0.19), i * 8, 7.7, 7.7, rgb([260 * a, 196 * a, 76 * a]))
  }
save('tesserae')
normal('tesserae', 0.004)
start(512)
rect(0, 0, 512, 512, '#271e27')
const amber = '#dda95a',
  light = '#f9e6ab',
  rust = '#993c2b',
  dark = '#192431'
for (let i = 0; i < 4; i++) {
  const y = i * 128
  rect(0, y, 512, 128, amber)
  rect(0, y + 5, 512, 118, rust)
  rect(0, y + 12, 512, 104, light)
  rect(0, y + 17, 512, 94, dark)
  for (let j = -1; j <= 4; j++) {
    const x = j * 128
    const center = y + 64
    for (const a of [31, 40, 44])
      ellipse(x, center, a, a, 0, null, a === 40 ? amber : light, a === 40 ? 5 : 2)
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4
      ellipse(x + 17 * cos(a), center + 17 * sin(a), 10, 4, a, k % 2 ? rust : light, amber, 1)
    }
    ellipse(x, center, 7, 7, 0, light)
    g.save()
    g.translate(x + 64, center)
    g.rotate(PI / 4)
    rect(-17, -17, 34, 34, amber)
    rect(-13, -13, 26, 26, rust)
    ellipse(0, 0, 8, 8, 0, light)
    g.restore()
    for (const s of [-1, 1])
      for (const t of [-1, 1]) ellipse(x + s * 47, center + t * 32, 13, 4, s * t * 0.75, light)
  }
}
// The border motif is laid in small uneven tesserae rather than painted.
const braidPattern = g.getImageData(0, 0, 512, 512)
for (let j = 0; j < 512; j++)
  for (let i = 0; i < 512; i++) {
    const u = i / 512,
      v = j / 512
    const xx = i + noise(u, v, 11) * 1.81,
      yy = j + noise(u + 0.4, v, 9) * 1.85
    const tile = Math.abs(xx % 4) < 0.58 || Math.abs(yy % 4) < 0.58 ? 0.73 : 1
    const k =
      (0.924 + noise(Math.floor(xx / 4) / 128, Math.floor(yy / 4) / 128, 128) * 0.133 + 0.11 * fbm(u, v)) *
      tile
    for (let c = 0; c < 3; c++) {
      const p = 4 * (i + j * 512) + c
      braidPattern.data[p] = 16 + k * braidPattern.data[p] * 0.967
    }
  }
g.putImageData(braidPattern, 0, 0)
save('braid')
normal('braid', 0.003)
start(512)
rect(0, 0, 512, 512, '#4e463d')
for (let j = 0; j < 4; j++)
  for (let i = -1; i < 9; i++) {
    const x = i * 64 + (j % 2) * 32,
      y = j * 128
    for (let k = 0; k < 2; k++)
      for (let z = 0; z < 5; z++) {
        const s = k ? 1 : -1
        ellipse(x + s * 17, y + 42 + z * 15, 26 - z, 8, s * (-0.8 - z * 0.12), '#e0cfad', '#867658', 2)
        ellipse(x + s * 17, y + 42 + z * 15, 19 - z, 2, s * (-0.8 - z * 0.12), '#817662')
      }
    ellipse(x, y + 53, 7, 50, 0, '#ffe9bf', '#7e7664', 2)
    ellipse(x, y + 10, 8, 8, 0, light, '#81775f', 3)
  }
save('carve')
normal('carve', 0.013)
// Uneven, spun window glass. Keep opposing edges periodic.
start(512)
const pane = g.createImageData(512, 512)
for (let y = 0; y < 512; y++)
  for (let x = 0; x < 512; x++) {
    const u = x / 512,
      v = y / 512
    const d = fbm(u * 2, v * 2),
      e = fbm(v + 0.45, u + 0.69)
    const yy = y / 64 + 0.032 * d
    const xx = x / 64 + (floor(yy) % 2 ? 0.5 : 0) + 0.038 * e
    const gleam = noise(floor(xx) / 8, floor(yy) / 8, 8)
    const r = Math.hypot(xx - floor(xx) - 0.5, yy - floor(yy) - 0.5)
    const swirls = sin(92 * r + d * 2) * 7 + 4 * sin(244 * r + e * 1.9)
    const rim = clamp01((r - 0.401) * 22)
    const color =
      r > 0.464
        ? 59 + e * 19
        : 206 + gleam * 22 + swirls + d * 22 + e * 19 - rim * 64 - 47 * Math.exp(-r * 31)
    pane.data.set([color + 1 + 8 * gleam, color + 5, color + 4 - 13 * gleam, 255], (x + y * 512) * 4)
  }
g.putImageData(pane, 0, 0)
save('glass')
start(512)
rect(0, 0, 512, 512, '#363432')
for (let i = 0; i < 8; i++) {
  const v = rnd() * 20
  rect(i * 64 + 1, 0, 62, 512, rgb([91 + v, 100 + v, 103 + v]))
  rect(i * 64 + 2, 0, 5, 512, '#9e9f94')
  for (let j = 0; j < 500; j++)
    rect(i * 64 + 6 + 56 * rnd(), 512 * rnd(), 2, 50, rnd() < 0.5 ? '#00000007' : '#ffffff08')
}
save('seam')
normal('seam', 0.008)
start(512)
for (let i = 0; i < 16; i++) {
  const v = rnd() * 23
  rect(i * 32, 0, 32, 512, rgb([98 + v, 56 + v, 33 + v]))
  for (let j = 0; j < 300; j++)
    rect(i * 32 + 32 * rnd(), 512 * rnd(), 1, 114, rnd() < 0.5 ? '#1f0b020c' : '#f6be9409')
  rect(i * 32, 0, 1, 512, '#341a0d')
}
save('cedar')
normal('cedar', 0.009)
// Gnarled bark with lighter ridges and deep vertical fissures.
start(512)
const bark = g.createImageData(512, 512)
for (let y = 0; y < 512; y++)
  for (let x = 0; x < 512; x++) {
    const u = x / 512,
      v = y / 512
    const f = fbm(u, v),
      d = fbm(u * 3, v * 2)
    const t = u + 0.07 * f + 0.014 * d
    const ridge = noise(t * 9, v, 8) * 0.61 + noise(t * 9, v, 16) * 0.31 + noise(t * 9, v, 32) * 0.22
    const k =
      108 +
      ridge * 57 +
      f * 26 +
      d * 27 +
      24 * fbm(u * 12, v * 5) -
      52 * Math.exp(-Math.abs(ridge) * 18) +
      rnd() * 17
    bark.data.set([k + 7, k, k - 15, 255], (x + 512 * y) * 4)
  }
g.putImageData(bark, 0, 0)
save('bark')
normal('bark', 0.017)

function twig(x, y, a, l, n, kind) {
  const X = x + cos(a) * l,
    Y = y + sin(a) * l
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(X, Y)
  g.strokeStyle = '#483c23'
  g.lineWidth = n * 0.75 + 0.79
  g.stroke()
  if (n > 0) {
    for (let i = 0; i < 4; i++) {
      const f = 0.23 + i * 0.25
      twig(
        x * (1 - f) + X * f,
        y * (1 - f) + Y * f,
        a + (i % 2 ? 1 : -1) * (0.23 + rnd() * 0.7),
        l * (0.58 + 0.17 * rnd()),
        n - 1,
        kind,
      )
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const t = i / 10,
        b = a + (i % 2 ? 1 : -1) * (0.3 + rnd() * 0.65),
        d = kind === 1 ? 11 : 6.5
      const px = x * (1 - t) + X * t + cos(b) * d,
        py = y * (1 - t) + Y * t + sin(b) * d
      const v = rnd() * 62 + 7
      ellipse(
        px,
        py,
        d + rnd() * 6,
        kind === 1 ? 1.39 + rnd() * 1.92 : 1.66,
        b,
        kind === 1 ? rgb([62 + v, 77 + v, 34 + v]) : rgb([28 + v * 0.61, 43 + v * 0.75, 23 + v * 0.45]),
      )
    }
  }
}
for (let i = 0; i <= 1; i++) {
  start(512)
  for (let j = 0; j < (i ? 2 : 4); j++)
    twig(256, 490, -PI / 2 + (j % 2 ? -1 : 1) * (0.23 + 0.38 * rnd()), 133 + 29 * rnd(), 3, i)
  save(i ? 'olive' : 'fir')
}

// Proconnesian marble. The broad grey layers are cut across by finer mineral
// threads. A periodic warp keeps the sheet seamless when a long course wraps.
start(1024)
const bands = g.createImageData(c.width, c.height)
for (let y = 0; y < c.height; y++) {
  for (let x = 0; x < c.width; x++) {
    const u = x / c.width,
      v = y / c.height
    const cloud = fbm(u + 0.42, v)
    const t = v + 0.021 * cloud + 0.008 * noise(u, v, 2) + 0.005 * sin(T * (u + v))
    const stratum = noise(u, t * 6, 4) * 0.57 + noise(u, t * 7, 8) * 0.3 + noise(u, t * 9, 16) * 0.13
    const ribbons = Math.max(0, 0.24 + stratum) ** 1.7
    const fine = noise(u * 2, t * 4, 64)
    const thread = Math.exp(-abs(sin(T * (t * 12 + 0.072 * fine + 0.18 * cloud))) * 15)
    const mineral = ribbons * (62 + 12 * fine) + thread * (12 + 17 * ribbons)
    const base = 221 + cloud * 17 + 6 * fine + (rnd() - 0.5) * 18
    const weather = Math.max(0, fbm(u * 3 + 0.6, v * 2) - 0.22) * 14
    bands.data.set(
      [
        base + 2 - mineral - weather * 0.4,
        base + 1 - mineral * 0.93 - weather,
        base - mineral * 0.78 - weather * 2,
        255,
      ],
      (x + y * c.width) * 4,
    )
  }
}
g.putImageData(bands, 0, 0)
save('marmara', 93)

// Shallow curved pan tiles interleaved with rounded covers. Give the
// weathered clay and the geometric profile separate albedo and height maps.
start(768)
const fired = g.createImageData(c.width, c.height),
  roofs = g.createImageData(c.width, c.height)
for (let y = 0; y < c.height; y++)
  for (let x = 0; x < c.width; x++) {
    const u = x / c.width,
      v = y / c.height
    const stain = fbm(u * 3, v * 3),
      mineral = fbm(u * 8, v * 8)
    const s = u * 8 + noise(u, v, 8) * 0.024 + stain * 0.013
    const tileIndex = floor(s + 0.5),
      delta = abs(s - tileIndex)
    const t = v * 6 + noise(u, v, 8) * 0.04 + mineral * 0.012
    const joint = t - floor(t)
    const cap = delta < 0.183 + 0.037 * joint
    const q = cap ? sqrt(clamp01(1 - (delta / (0.183 + 0.037 * joint)) ** 2)) : 0
    const pan = (0.5 - delta) ** 2
    const variation = noiseValues[((cap ? tileIndex : floor(s)) % 8) + 32 * floor(t) + 174]
    const seam = clamp01(0.24 + joint * 9)
    const edge = clamp01((delta - 0.2) * 6 + 0.46)
    const shade = (0.79 + seam * 0.21) * (cap ? 0.84 + 0.16 * q : 0.65 + edge * 0.35)
    const value = shade * (171 + variation * 23 + 14 * stain + 19 * mineral + (rnd() - 0.5) * 28)
    const h = 66 + pan * 284 + 29 * joint + q * 106 + stain * 8 + mineral * 4
    const i = 4 * (x + y * c.width)
    fired.data.set([value + 6, value * 0.665 + variation * 12, value * 0.481 + variation * 15, 255], i)
    roofs.data.set([h, h, h, 255], i)
  }
g.putImageData(fired, 0, 0)
save('clay')
g.putImageData(roofs, 0, 0)
normal('clay', 0.041)

start(384)
const linen = g.createImageData(c.width, c.height)
for (let y = 0; y < c.height; y++)
  for (let x = 0; x < c.width; x++) {
    const u = x / c.width,
      v = y / c.height
    const warp = cos((x * T) / 4 + noise(u, v, 8) * 0.8),
      weft = sin((y * T) / 4)
    const thread = 18 * (warp + weft) + 12 * sin((x * T) / 8) * cos((y * T) / 8)
    const l = 198 + noise(u, v, 8) * 6 + thread + fbm(u * 3, v * 2) * 16 + (rnd() - 0.5) * 16
    linen.data.set([l + 4, l + 1, l - 4, 255], 4 * (x + y * c.width))
  }
g.putImageData(linen, 0, 0)
save('linen')
normal('linen', 0.008)
