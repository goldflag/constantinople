// Terracotta and crushed-brick lime mortar. Generate a set of individual
// brick faces in metres. See the measurements and interpretation in README.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { masonry } from '../src/masonry.js'

const { length, course, columns, rows } = masonry
const density = 400
const blockWidth = Math.round(length * density),
  blockHeight = Math.round(course * density)
const w = columns * blockWidth,
  h = rows * blockHeight
const canvas = createCanvas(w, h)
const ctx = canvas.getContext('2d')
const pixels = ctx.createImageData(w, h)
const relief = new Float32Array(w * h)
let state = 134904
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const rand = () => random() * 2 - 1
const field = Float32Array.from({ length: 1024 * 1024 }, rand)
const ease = (t) => t * t * (3 - 2 * t)
const clamp = (v) => Math.min(1, Math.max(0, v))
const mix = (a, b, t) => a + (b - a) * t
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y)
  const a = ease(x - i),
    b = ease(y - j)
  const p = i & 1023,
    q = (i + 1) & 1023,
    r = (j & 1023) * 1024,
    s = ((j + 1) & 1023) * 1024
  return mix(mix(field[p + r], field[q + r], a), mix(field[p + s], field[q + s], a), b)
}

for (let by = 0; by < rows; by++) {
  for (let bx = 0; bx < columns; bx++) {
    const halfWidth = masonry.face / 2 + rand() * 0.008
    const halfHeight = masonry.thickness / 2 + rand() * 0.0022
    const shiftX = rand() * 0.0025,
      shiftY = rand() * 0.0028
    const tilt = rand() * 0.012
    const rounding = 0.003 + random() * 0.005
    const raised = 0.0028 + random() * 0.005
    const baked = 15 * rand() + 11 * rand(),
      oxide = 13 * rand()
    const clay = [
      159 + baked + oxide * 0.39,
      85 + baked * 0.89 - oxide * 0.4,
      55 + baked * 0.83 - oxide * 0.4,
    ]
    const damaged = random() ** 1.63
    const fade = 0.31 * random() ** 2
    for (let iy = 0; iy < blockHeight; iy++) {
      for (let ix = 0; ix < blockWidth; ix++) {
        const px = ix + bx * blockWidth,
          py = iy + by * blockHeight
        const index = px + py * w
        const x = (ix + 0.5) / density - length / 2,
          y = (iy + 0.5) / density - course / 2
        const cloud = noise(px * 0.038, py * 0.046),
          medium = noise(px * 0.19, py * 0.24)
        const crumb = noise(px * 0.47, py * 0.47),
          grain = rand()
        const layer = noise(px * 0.056, py * 0.56)
        const erosion = clamp((medium + 0.52 * crumb - 0.37) * 1.35) * damaged
        // Erode a rounded rectangular edge. Broken sections expose the bed.
        const dx = Math.abs(x - shiftX) - halfWidth + rounding
        const dy = Math.abs(y - shiftY - tilt * x) - halfHeight + rounding
        const distance =
          Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(0, Math.max(dx, dy)) - rounding
        const edge =
          distance + 0.0026 * cloud + 0.0019 * medium + 0.0013 * crumb + 0.001 * grain + erosion * 0.012
        const face = ease(clamp(0.48 - edge * 260))
        const bevel = ease(clamp(0.5 - edge * 96))
        const seam = clamp(1 - Math.abs(edge + 0.0007) * 129)
        // Tumbled fragments in the mortar, pockmarks in the fired clay.
        const chip = clamp((crumb + 0.41 * grain - 0.64) * 4.1)
        const pore = clamp((-crumb - 0.56 * grain - 0.69) * 4)
        const grit = noise(px * 1.77, py * 1.77)
        const grainTone = 8 * grain + 9 * grit + 10 * crumb + 8 * medium
        const earth = 13 * cloud + grainTone + 10 * layer + 15 * chip - 26 * pore - 23 * erosion
        const chalk = 10 * cloud + grainTone * 1.17 - 23 * pore + 16 * chip
        const grey = fade + clamp(layer * 0.21 + cloud * 0.31 + grain * 0.11 + 0.12 + erosion * 0.93) * 0.46
        const grog = clamp((grit + 0.29 * grain - 0.56) * 4.5)
        const mortar = [151 + chalk - 10 * grog, 126 + chalk - 33 * grog, 105 + chalk - 29 * grog]
        for (let i = 0; i < 3; i++) {
          const t = mix(clay[i] + earth, mortar[i], grey)
          pixels.data[4 * index + i] = mix(mortar[i], t, face) - seam * 27 - (1 - bevel) * seam * 11
        }
        pixels.data[4 * index + 3] = 255
        relief[index] =
          raised * bevel -
          0.0011 * seam +
          0.0011 * cloud +
          0.00046 * layer +
          (0.0012 * medium + 0.00063 * crumb + 0.00027 * grain + 0.00048 * chip - 0.00125 * pore) *
            (1 - 0.49 * face)
      }
    }
  }
}
function save(suffix, quality) {
  for (let i = 3; i < pixels.data.length; i += 4)
    if (pixels.data[i] !== 255) throw Error('Incomplete masonry atlas')
  ctx.putImageData(pixels, 0, 0)
  writeFileSync('public/art/byzantine' + suffix + '.webp', canvas.toBuffer('image/webp', quality))
}
save('', 91)
// Centred differences of the surface in metres. The image's Y direction
// is opposite the V coordinate used by the OpenGL normal map.
const sample = (x, y) => relief[((x + w) % w) + ((y + h) % h) * w]
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const dx = (sample(x - 1, y) - sample(x + 1, y)) * density * 0.5
    const dy = (sample(x, y + 1) - sample(x, y - 1)) * density * 0.5
    const scale = 127 / Math.hypot(dx, dy, 1)
    pixels.data.set([128 + dx * scale, 128 + dy * scale, 128 + scale, 255], 4 * (x + y * w))
  }
}
save('_nor_gl', 89)
