// The leaves of the capitals, drawn flat: x across, y from the root (0) to the tip (len).
import { PI, abs, lerp, max, min, sin, cos } from '../../kit/geom.js'
import { Relief, bez, lobe } from './relief.mjs'

const DEG = PI / 180
/**
 * "Mask" acanthus, the common leaf of the city from about 400 to 520: a slim fluted trunk whose lobes arch to both sides until their teeth
 * touch those of the next leaf, so that large dark holes of regular shape stay open between them; the tip is a broad heavy plate.
 * w: half the distance to the next leaf, arms: heights of the arching lobes, neck: height where the tip starts to spread, tip: half width of the plate.
 */
export function mask(w = 0.42, len = 1.5, { cell = 0.006, arms = [0.27, 0.6], neck = 0.84, tip = 0.34, trunk = 0.2 } = {}) {
  const R = new Relief(-w - 0.1, -0.05, w + 0.1, len + 0.1, cell), M = { sec: 'soft', amp: 0.5, base: 0.4, mirror: true }, T = { sec: 'ridge', amp: 0.55, base: 0.4, mirror: true }
  // plate of the tip with scalloped edge
  const e = len - 0.03, h = e - neck
  R.field([[-tip * 0.8, neck + h * 0.35], [-0.07, neck], [0.07, neck], [tip * 0.8, neck + h * 0.35], [tip * 0.92, neck + h * 0.6], [tip * 0.6, e - 0.07], [0, e - 0.02], [-tip * 0.6, e - 0.07], [-tip * 0.92, neck + h * 0.6]], 0.4, 0.03)
  for (const [x, y] of [[1.08, 0.28], [1.12, 0.62], [0.72, 0.95]]) R.stroke([[tip * x * 0.15, neck - 0.05], [tip * x * 0.62, neck + h * (y * 0.7)], [tip * x, neck + h * y]], [0.05, 0.1, 0.008], T)
  // arms: the outer flutes of the trunk bend outwards
  arms.forEach((y, i) => {
    const x = lerp(trunk, trunk * 0.72, arms.length > 1 ? i / (arms.length - 1) : 0.5)
    R.stroke(bez([[x * 1.12, -0.05], [x * 0.95, y * 0.45], [x * 0.9, y + 0.03], [w + 0.03, y + 0.06]], 14), [0.062, 0.058, 0.07, 0.03], M)
    R.stroke([[lerp(x, w, 0.45), y + 0.02], [lerp(x, w, 0.62), y + 0.1], [lerp(x, w, 0.72), y + 0.2]], [0.06, 0.055, 0.004], T)
    R.stroke([[lerp(x, w, 0.5), y + 0.02], [lerp(x, w, 0.72), y - 0.07], [lerp(x, w, 0.8), y - 0.16]], [0.06, 0.05, 0.004], T)
  })
  R.stroke(bez([[0.1, -0.05], [0.075, neck * 0.6], [0.06, neck], [tip * 0.75, neck + h * 0.4]], 14), [0.06, 0.055, 0.06, 0.04], M)
  R.stroke([[0, -0.05], [0, neck * 0.7], [0, neck + h * 0.4], [0, e]], [0.055, 0.045, 0.05, 0.02], { sec: 'soft', amp: 0.35, base: 0.75, cut: 0.02 })
  return R
}
/** Fine-toothed leaf of the Theodosian workshops: narrow lobes of many small sharp teeth, furrows drilled along the veins. */
export function fine(w = 0.42, len = 1.35, { cell = 0.005, lobes = 4 } = {}) {
  const R = new Relief(-w - 0.1, -0.05, w + 0.1, len + 0.2, cell), s = len / 1.35, k = w / 0.42
  for (let i = 0; i < lobes; i++) {
    const t = i / (lobes - 1), y = lerp(0.1, 0.92, t) * s, x = lerp(0.2, 0.09, t) * k, a = lerp(62, 26, t) * DEG, l = lerp(0.28, 0.3, t) * (1 - 0.1 * abs(t - 0.4)) * k
    R.stroke(bez([[lerp(0.36, 0.12, t) * k, -0.05], [lerp(0.33, 0.12, t) * k, y * 0.5], [x, y]], 8), [0.06 * k, 0.045 * k, 0.04 * k], { sec: 'soft', amp: 0.4, base: 0.35, mirror: true })
    lobe(R, x, y, a, l, { teeth: 5, spread: 2.0, w: 0.04 * k, back: 0.3, root: 0.6, sec: 'ridge', amp: 0.5, base: 0.4, bend: 0.5 })
  }
  lobe(R, 0, 1.05 * s, 0, 0.27 * s, { teeth: 7, spread: 2.3, w: 0.036 * k, back: 0.5, mirror: false, amp: 0.5, base: 0.4 })
  R.stroke([[0, -0.05], [0, 0.6 * s], [0, 1.15 * s]], [0.06 * k, 0.045 * k, 0.018 * k], { sec: 'soft', amp: 0.3, base: 0.75, cut: 0.024 })
  for (let i = 0; i + 1 < lobes; i++) { const t = (i + 0.8) / (lobes - 1), y = lerp(0.1, 0.92, t) * s, x = lerp(0.22, 0.09, t) * k, a = lerp(48, 14, t) * DEG; R.drill([[x, y], [x + 0.09 * k * sin(a), y + 0.09 * s * cos(a)]], [0.02 * k, 0.027 * k, 0.008], { mirror: true }) }
  return R
}
/** Small upright leaf with a folded tip, for wreaths at the neck and rows under the abacus. */
export function small(w = 0.13, len = 0.3, { cell = 0.004 } = {}) {
  const R = new Relief(-w - 0.05, -0.04, w + 0.05, len + 0.06, cell)
  for (const [a, l] of [[72, 0.5], [44, 0.78], [20, 0.95]]) R.stroke(bez([[0, 0], [w * 0.35 * sin(a * DEG), len * 0.45], [w * 0.98 * sin(a * DEG), len * l * lerp(1, cos(a * DEG), 0.35)]], 8), [w * 0.16, w * 0.24, w * 0.22, 0.003], { sec: 'ridge', amp: 0.5, base: 0.45, mirror: true })
  R.stroke([[0, -0.04], [0, len * 0.6], [0, len]], [w * 0.24, w * 0.2, 0.004], { sec: 'soft', amp: 0.4, base: 0.6, cut: 0.008 })
  return R
}
/** Spiral of a volute in the unit disc, with its outer band running off to (x, y) when given. */
export function spiral(turns = 2.4, { cell = 0.02, w = 0.13, from = null, start = 0, knob = 0.17, sec = 'round' } = {}) {
  const R = new Relief(-2.6, -1.4, 1.4, 1.6, cell), p = []
  for (let i = 0; i <= 90; i++) { const t = i / 90, a = start - t * turns * 2 * PI, q = lerp(0.9, 0.16, t ** 0.85); p.push([q * cos(a), q * sin(a)]) }
  if (from) p.unshift(...bez([from, [lerp(from[0], p[0][0], 0.5), lerp(from[1], p[0][1], 0.2) + 0.25], p[0]], 10).slice(0, -1))
  R.stroke(p, [w, w * 1.05, w * 0.95, w * 0.7], { sec, amp: 0.6, base: 0.4 })
  R.ball(0, 0, knob, knob, { base: 0.6, amp: 0.4 })
  return R
}
/** Unfinished leaf, only blocked out: smooth tongue with a low ridge, as on the capitals made for cisterns. */
export function plain(w = 0.4, len = 1.5, { cell = 0.008 } = {}) {
  const R = new Relief(-w - 0.08, -0.05, w + 0.08, len + 0.08, cell)
  R.field([[-w * 0.78, -0.04], [w * 0.78, -0.04], [w * 0.84, len * 0.4], [w * 0.9, len * 0.66], [w * 0.62, len * 0.9], [0, len], [-w * 0.62, len * 0.9], [-w * 0.9, len * 0.66], [-w * 0.84, len * 0.4]], 0.45, 0.05)
  R.stroke([[0, -0.05], [0, len * 0.5], [0, len * 0.95]], [0.12, 0.09, 0.03], { sec: 'soft', amp: 0.35, base: 0.45 })
  return R
}
/** Leaf bent aside by the wind: a curved stem, all lobes blown the same way (+x), the tip rolled over. */
export function blown(w = 0.42, len = 1.5, { cell = 0.006 } = {}) {
  const R = new Relief(-w - 0.16, -0.05, w + 0.3, len + 0.16, cell), s = len / 1.5, path = bez([[0, -0.05], [-0.3, 0.45 * s], [-0.24, 1.05 * s], [0.12, 1.42 * s]], 24)
  R.field([[-0.12, -0.05], [0.14, -0.05], [0.1, 0.5 * s], [0.16, 1.0 * s], [0.12, 1.36 * s], [-0.1, 1.1 * s], [-0.2, 0.6 * s]], 0.36, 0.03)
  frond(R, path, { n: 5, from: 0.12, to: 0.92, size: [0.44, 0.5], side: 1, angle: 48, teeth: 4, w: 0.075, spread: 1.2 })
  frond(R, path, { n: 4, from: 0.2, to: 0.9, size: [0.18, 0.28], side: -1, angle: 20, teeth: 3, w: 0.06, spread: 1.1 })
  R.stroke(path, [0.085, 0.07, 0.06, 0.02], { sec: 'soft', amp: 0.35, base: 0.7, cut: 0.02 })
  return R
}
/** Stem with acanthus lobes along it. side: 1 right, -1 left, 0 both. angle: of the lobes against the stem, size: their length from first to last. */
export function frond(R, path, { n = 6, from = 0.12, to = 0.95, size = [0.3, 0.3], side = 0, angle = 55, teeth = 4, w = 0.05, spread = 1.35, mirror = false, bend = 0.5, stem = null, back = 0.25, amp = 0.5, base = 0.42 } = {}) {
  for (let i = 0; i < n; i++) for (const s of side ? [side] : [1, -1]) {
    const t = lerp(from, to, n > 1 ? i / (n - 1) : 0.5) + (side || s > 0 ? 0 : 0.4 / n) * (to - from), k = min(path.length - 2, Math.floor(t * (path.length - 1))), [ax, ay] = path[k], [bx, by] = path[k + 1], f = t * (path.length - 1) - k, dir = Math.atan2(bx - ax, by - ay)
    lobe(R, lerp(ax, bx, f), lerp(ay, by, f), dir + (s * angle * PI) / 180, lerp(size[0], size[1], t), { teeth, spread, w: w * lerp(size[0], size[1], t) / max(...size), back, bend, sec: 'ridge', amp, base, mirror })
  }
  if (stem) R.stroke(path, stem, { sec: 'soft', amp: 0.3, base: 0.7, cut: 0.018, mirror })
  return R
}
