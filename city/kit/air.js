// The clear sky over the Marmara on a late-summer afternoon, worked out from the air itself: light scattered by air (Rayleigh), by haze near the ground (Mie)
// and swallowed by ozone, with the light that is scattered more than once added as in Hillaire, "A Scalable and Production Ready Sky and Atmosphere
// Rendering Technique" (2020). No DOM, no renderer. The amount of haze is a guess for a dry north-easterly wind over the sea; the coefficients are the usual ones.
const R = 6360, TOP = 6460 // kilometres
const RAYLEIGH = [5.802e-3, 13.558e-3, 33.1e-3], OZONE = [0.65e-3, 1.881e-3, 0.085e-3] // per kilometre
const MIE = 25e-3, MIE_OUT = 28e-3, MIE_H = 1.2, G = 0.77

const at = (h) => { const r = Math.exp(-h / 8), m = Math.exp(-h / MIE_H), o = Math.max(0, 1 - Math.abs(h - 25) / 15); return [r, m, o] }
const out = ([r, m, o], q) => RAYLEIGH[q] * r + MIE_OUT * m + OZONE[q] * o
/** Way from height h (km) along a line that rises by `up` (sine) to the edge of the air; Infinity if it meets the ground. */
const reach = (h, up) => {
  const r = R + h, b = r * up, d = b * b - r * r + TOP * TOP, g = b * b - r * r + R * R
  return g > 0 && b < 0 ? -b - Math.sqrt(g) : -b + Math.sqrt(d)
}
const height = (h, up, t) => Math.sqrt((R + h) ** 2 + t * t + 2 * (R + h) * t * up) - R
const blocked = (h, up) => up < 0 && (R + h) ** 2 * (1 - up * up) < R * R

/** Light left after passing from height h towards the sun, per colour. */
function through(h, up) {
  if (blocked(h, up)) return [0, 0, 0]
  const n = 40, far = reach(h, up), sum = [0, 0, 0]
  for (let i = 0, a = 0; i < n; i++) {
    const b = far * ((i + 1) / n) ** 2, k = at(height(h, up, (a + b) / 2))
    for (let q = 0; q < 3; q++) sum[q] += out(k, q) * (b - a)
    a = b
  }
  return sum.map((s) => Math.exp(-s))
}

/** Radiance of the sky for sunlight of strength 1 above the air: (x, y, z) → [r, g, b]. `sun` is a unit vector, `eye` metres above the sea. */
export function clearSky(sun, eye = 60) {
  const LEVELS = 24, H = Array.from({ length: LEVELS }, (_, i) => 100 * (i / (LEVELS - 1)) ** 2.4)
  const light = H.map((h) => through(h, sun[1]))
  const pick = (table, h) => {
    let i = Math.min(LEVELS - 2, Math.floor((LEVELS - 1) * (Math.max(h, 0) / 100) ** (1 / 2.4)))
    const k = Math.min(1, Math.max(0, (h - H[i]) / (H[i + 1] - H[i])))
    return table[i].map((v, q) => v + (table[i + 1][q] - v) * k)
  }
  // Light that has been scattered twice and more, the same in all directions.
  const many = H.map((h) => {
    const second = [0, 0, 0], share = [0, 0, 0], N = 96
    for (let k = 0; k < N; k++) {
      const up = 1 - (2 * (k + 0.5)) / N, far = reach(h, up), n = 20, T = [1, 1, 1]
      for (let i = 0, a = 0; i < n; i++) {
        const b = far * ((i + 1) / n) ** 1.6, y = height(h, up, (a + b) / 2), m = at(Math.max(y, 0)), S = pick(light, y)
        for (let q = 0; q < 3; q++) {
          const e = out(m, q), s = RAYLEIGH[q] * m[0] + MIE * m[1], t = Math.exp(-e * (b - a)), w = (T[q] * (1 - t)) / Math.max(e, 1e-9)
          second[q] += (S[q] * s * w) / (4 * Math.PI) / N
          share[q] += (s * w) / N
          T[q] *= t
        }
        a = b
      }
      if (blocked(h, up)) { const S = light[0]; for (let q = 0; q < 3; q++) second[q] += (T[q] * S[q] * sun[1] * 0.2) / Math.PI / N }
    }
    return second.map((s, q) => s / (1 - share[q]))
  })
  const h = eye / 1000
  return (x, y, z) => {
    const c = x * sun[0] + y * sun[1] + z * sun[2], far = reach(h, y), n = 26, T = [1, 1, 1], L = [0, 0, 0]
    const ray = (3 / (16 * Math.PI)) * (1 + c * c), mie = ((3 / (8 * Math.PI)) * (1 - G * G) * (1 + c * c)) / ((2 + G * G) * (1 + G * G - 2 * G * c) ** 1.5)
    for (let i = 0, a = 0; i < n; i++) {
      const b = far * ((i + 1) / n) ** 2, v = Math.max(0, height(h, y, (a + b) / 2)), m = at(v), S = pick(light, v), M = pick(many, v)
      for (let q = 0; q < 3; q++) {
        const e = out(m, q), r = RAYLEIGH[q] * m[0], p = MIE * m[1], t = Math.exp(-e * (b - a))
        L[q] += ((T[q] * (1 - t)) / Math.max(e, 1e-9)) * (S[q] * (r * ray + p * mie) + M[q] * (r + p))
        T[q] *= t
      }
      a = b
    }
    return L
  }
}
