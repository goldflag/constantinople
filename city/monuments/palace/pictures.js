// Surfaces that carry pictures. Each returns map(x, y, lift) for icons.lay: x to the right, y up, seen by the viewer.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, cos, max, sin } from '../../kit/geom.js'
import { shade } from './lib.js'

/** Conch of radius R about [0, y, zc], opening towards −Z (viewer looks along +Z). x0,y0 shift the picture. */
export const conch = (R, y, zc, y0 = 0, x0 = 0) => (px, py, l) => {
  const e = (py + y0) / R, a = -(px + x0) / (R * max(0.3, cos(e))), r = R - l
  return [r * cos(e) * sin(a), y + r * sin(e), zc + r * cos(e) * cos(a)]
}
/** Inside of a cylinder of radius R, picture centred on angle a (0 = +Z). */
export const cylinder = (R, a, y0) => (px, py, l) => [(R - l) * sin(a - px / R), y0 + py, (R - l) * cos(a - px / R)]
/** Inside of a dome: polar picture, centre at the crown, radius measured along the surface. top = direction of "up" in the picture. */
export const crown = (R, y, rise = 1, top = 0) => (px, py, l) => {
  // Looking up while facing away from `top`, that direction is at the top of the view.
  const r = Math.hypot(px, py), t = r / R, a = Math.atan2(px, py)
  const b = top + a
  return [(R - l) * sin(t) * sin(b), y + (R - l) * rise * cos(t), (R - l) * sin(t) * cos(b)]
}
/** Flat wall in the plane z, facing −Z (viewer looks along +Z) or +Z when front is true. */
export const flat = (x0, y0, z, front = false) => (px, py, l) => (front ? [x0 + px, y0 + py, z + l] : [x0 - px, y0 + py, z - l])
/** Face of an arch in the plane z, seen looking along +Z: x runs along the arch from the left springing, y outwards. */
export const archFace = (r, cx, cy, z, rise = 1) => (px, py, l) => [cx + (r + py) * cos(px / r), cy + (r + py) * sin(px / r) * rise, z - l]
/** Horizontal floor: x to local +X, y to local −Z. */
export const floorMap = (x0, y, z0, yaw = 0) => {
  const c = cos(yaw), s = sin(yaw)
  return (px, py, l) => [x0 + px * c - py * s, y + l, z0 - px * s - py * c]
}

/** A silk curtain on a rod, tied to one side. Width w to the left (s = −1) or right of x = 0, hanging from y = h to the floor. */
export function curtain(g, s, w, h, { tint = 0x6a2348, hem = 0xd8ac5a, tie = 0.42, folds = 9 } = {}) {
  const pts = (u, v) => {
    // v 0 at the floor, 1 at the rod; gathered at the tie.
    const y = v * h, k = v < tie ? 0.62 + 0.38 * Math.pow(1 - v / tie, 1.6) * 0.75 : 0.62 + 0.38 * Math.pow((v - tie) / (1 - tie), 0.8)
    const gather = v < tie ? 0.34 + 0.2 * Math.pow(1 - v / tie, 1.2) : 0.34 + 0.66 * Math.pow((v - tie) / (1 - tie), 1.35)
    const x = -s * w * u * gather, f = sin(u * folds * TAU + v * 2) * (0.085 * k) + sin(u * folds * 0.5 * TAU) * 0.03
    return [x, y, f]
  }
  for (const flip of [false, true]) g.use(M.cloth, tint).surf(folds * 6, 14, pts, { flip: s > 0 ? flip : !flip, uv: (u, v) => [u * w, v * h] })
  for (const flip of [false, true]) g.use(M.cloth, hem).surf(folds * 6, 1, (u, v) => { const p = pts(u, v * 0.035); return [p[0], p[1], p[2] + (flip ? -0.006 : 0.006)] }, { flip: s > 0 ? flip : !flip })
  g.use(M.gilt, 0xf0d090).tube([[-s * 0.0, tie * h, -0.02], [-s * w * 0.17, tie * h - 0.05, -0.12], [-s * w * 0.35, tie * h, -0.02], [-s * w * 0.17, tie * h - 0.05, 0.12], [-s * 0.0, tie * h, -0.02]], 0.028, { seg: 6, caps: false })
}
/** Inlaid roundel: discs and rings laid in the floor. rings = [[r, mat, tint]…] from the outside in. */
export function roundel(g, x, z, rings, y = 0.004, seg = 48) {
  rings.forEach(([r, mat, tint], i) => {
    const inner = rings[i + 1]?.[0] ?? 0
    g.use(mat, tint ?? 0xffffff).lathe([[r, 0], [inner, 0]], { x, y, z, seg })
  })
}
/** Rectangular frame laid flat on the floor. */
export function frameFloor(g, x0, z0, x1, z1, w, mat, tint = 0xffffff, y = 0.004) {
  g.use(mat, tint)
  for (const [a, b, c, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]]) g.quad([a, y, d], [c, y, d], [c, y, b], [a, y, b])
}
export { shade, abs }
