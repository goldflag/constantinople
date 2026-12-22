// Sky projection shared by the browser and the light baker, so both see exactly the same daylight. No DOM, no renderer.
export const SUN_DIR = (() => {
  const v = [-0.62, 0.52, 0.59], l = Math.hypot(...v)
  return v.map((c) => c / l)
})()
export const SUN_COLOR = [1, 0.87, 0.69].map((c) => c * 5.5) // irradiance on a surface facing the sun
export const SKY_LEVEL = 1.15 // luminance of the sky's irradiance on open ground
const NEUTRAL = 0.62
const GROUND = [0.25, 0.21, 0.165]

/** image: { width, height, get(i) → linear float, topDown }. Returns { gain, coefficients (9 × rgb, ready to evaluate), ground, small }. */
export function projectSky({ width, height, get, topDown }, yaw, smallWidth = 64) {
  const step = Math.max(1, Math.floor(width / 512)), c = Math.cos(yaw), s = Math.sin(yaw)
  const L = Array.from({ length: 9 }, () => [0, 0, 0]), rays = [], horizontal = [0, 0, 0]
  const w2 = smallWidth, h2 = smallWidth / 2, small = new Float32Array(w2 * h2 * 3), weight = new Float32Array(w2 * h2)
  const add = (x, y, z, w, rgb) => {
    const Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)]
    for (let k = 0; k < 9; k++) for (let q = 0; q < 3; q++) L[k][q] += Y[k] * rgb[q] * w
  }
  for (let j = 0; j < height; j += step)
    for (let i = 0; i < width; i += step) {
      const v = (j + 0.5) / height, up = (topDown ? 0.5 - v : v - 0.5) * Math.PI
      if (up <= 0) continue
      const a = ((i + 0.5) / width - 0.5) * 2 * Math.PI, r = Math.cos(up), X = r * Math.cos(a), Z = r * Math.sin(a), y = Math.sin(up)
      const o = (j * width + i) * 4, rgb = [get(o), get(o + 1), get(o + 2)]
      const w = ((2 * Math.PI) / width) * (Math.PI / height) * r * step * step
      // The shader looks up turn(world); this is the inverse, panorama → world.
      rays.push([X * c - Z * s, y, Z * c + X * s, w, rgb])
      for (let q = 0; q < 3; q++) horizontal[q] += rgb[q] * y * w
    }
  const gain = SKY_LEVEL / (horizontal[0] * 0.2126 + horizontal[1] * 0.7152 + horizontal[2] * 0.0722)
  for (const [x, y, z, w, rgb] of rays) {
    // Eyes and cameras largely cancel the blue cast of open shade, so the light (not the picture of the sky) is less saturated.
    const l = (rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722) * gain, e = rgb.map((q) => l + (q * gain - l) * NEUTRAL)
    add(x, y, z, w, e)
    const i = Math.min(w2 - 1, Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 0.5) * w2)), j = Math.min(h2 - 1, Math.floor((Math.asin(y) / Math.PI + 0.5) * h2)), k = j * w2 + i
    weight[k] += w
    for (let q = 0; q < 3; q++) small[k * 3 + q] += e[q] * w
  }
  const ground = GROUND.map((a, q) => (a * (SUN_COLOR[q] * SUN_DIR[1] * 0.55 + horizontal[q] * gain * 0.8)) / Math.PI)
  const n = 4000
  for (let i = 0; i < n; i++) {
    const y = -(i + 0.5) / n, a = i * 2.399963, r = Math.sqrt(1 - y * y)
    add(r * Math.cos(a), y, r * Math.sin(a), (2 * Math.PI) / n, ground)
  }
  for (let k = 0; k < w2 * h2; k++) for (let q = 0; q < 3; q++) small[k * 3 + q] = weight[k] ? small[k * 3 + q] / weight[k] : ground[q]
  const A = [Math.PI, 2.094395, 2.094395, 2.094395, 0.785398, 0.785398, 0.785398, 0.785398, 0.785398]
  const B = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274]
  return { gain, coefficients: L.map((l, k) => l.map((q) => q * A[k] * B[k])), ground, small, smallWidth: w2, smallHeight: h2 }
}
