// The terrain as the builder sees it, so that paths, hedges and garden walls can follow the ground. Node only.
import { readFileSync } from 'node:fs'
import { cos, floor, sin } from '../../kit/geom.js'

const file = (p) => readFileSync(new URL('../../' + p, import.meta.url))
const meta = JSON.parse(file('public/data/height.json')), raw = file('public/data/height.bin')
const grid = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
export const sites = JSON.parse(file('data/sites.json'))
/** Height above the sea at a world position. */
export function height(x, z) {
  const a = (x - meta.x0) / meta.cell, b = (z - meta.z0) / meta.cell, i = floor(a), k = floor(b), u = a - i, v = b - k, n = meta.size, j = k * n + i
  return (grid[j] * (1 - u) + grid[j + 1] * u) * (1 - v) + (grid[j + n] * (1 - u) + grid[j + n + 1] * u) * v
}
/** Ground height in the frame of a site: fn(x, z) → y relative to its floor. */
export function groundOf(id) {
  const s = sites.find((q) => q.id === id), c = cos(s.yaw), d = sin(s.yaw)
  return (x, z) => height(s.x + x * c + z * d, s.z - x * d + z * c) - s.y
}
/** Origin and heading of one site seen from another: [x, y, z, yaw]. */
export function relative(id, from) {
  const a = sites.find((q) => q.id === id), b = sites.find((q) => q.id === from), c = cos(b.yaw), d = sin(b.yaw), x = a.x - b.x, z = a.z - b.z
  return [x * c - z * d, a.y - b.y, x * d + z * c, a.yaw - b.yaw]
}
