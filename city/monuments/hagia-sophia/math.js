export const { sin, cos, asin, acos, tan, sqrt, abs, max, min, hypot, floor, ceil, round, atan2, sign, pow, PI } = Math
export const TAU = PI * 2
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
