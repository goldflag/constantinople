// An irregular cut from the source stone at each vertex of a triangular grid.
// The grid is fixed to the stone, so the grain stays still as the camera moves.
import { DataTexture, LinearFilter, RepeatWrapping } from 'three/webgpu'
import { attribute, float, texture, vec2, vec3 } from 'three/tsl'

// A small deterministic table avoids hashing with screen coordinates or
// relying on the precision of trigonometric functions on different GPUs.
export function randomTable(seed = 114243241) {
  const data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const map = new DataTexture(data, 256, 256)
  map.wrapS = map.wrapT = RepeatWrapping
  map.needsUpdate = true
  return map
}

const table = randomTable()
// Bilinear values for small, slowly changing departures from a straight
// course. Use the same numbers as the per-block lookup, without filtering it.
const field = table.clone()
field.magFilter = field.minFilter = LinearFilter
export function irregularity(coord) {
  return texture(field, coord.div(256)).level(0).sub(0.5)
}
export function variation(id) {
  return texture(table, id.add(0.5).div(256)).level(0)
}

// The texture and the grid must make the same number of complete turns
// around a column. A flat slab instead has the full range of the table.
export const mineralScale = { marble: 0.241, verde: 0.68, porphyry: 0.783 }
export function cutStone(map, coord, name, continuous = coord) {
  return stoneCuts(coord, name, continuous)(map)
}
export function stoneCuts(coord, name, continuous = coord) {
  const repeat = mineralScale[name] ? attribute('stonePeriod', 'float').round() : float(256)
  const grid = vec2(coord.x.mul(2).add(coord.y), coord.y.mul(1.73205081))
  const cell = grid.floor()
  const f = grid.fract()
  const far = f.x.add(f.y).greaterThan(1)
  const barycentric = vec3(
    f.x.add(f.y).sub(1).abs(),
    far.select(f.y.oneMinus(), f.x),
    far.select(f.x.oneMinus(), f.y),
  )
  const shape = barycentric.pow(2.35)
  const weights = shape.div(shape.dot(vec3(1)))
  // Derivatives are taken before the per-cut offset. Using implicit mip
  // levels after it would leave blurry lines along triangle boundaries.
  const dx = continuous.dFdx(),
    dy = continuous.dFdy()
  function cut(vertex) {
    const id = vec2(vertex.x.mod(repeat), vertex.y)
    const seed = variation(id)
    const flip = seed.zw.sub(0.5).sign()
    // Keep the direction of any long grey bands. The other stones can
    // also be reflected across either axis.
    const orient = name === 'marmara' || name === 'marble' ? flip.xx : flip
    const sample = coord.mul(orient).add(seed.xy)
    return (map, normal) => {
      const value = texture(map, sample).grad(dx.mul(orient), dy.mul(orient)).rgb
      // A mirrored colour patch also needs its tangent normal reflected.
      return normal ? vec3(value.xy.sub(0.5).mul(orient).add(0.5), value.z) : value
    }
  }
  const a = cut(cell.add(far.select(1, 0)))
  const b = cut(cell.add(vec2(1, 0)))
  const c = cut(cell.add(vec2(0, 1)))
  return (map, normal = false) =>
    a(map, normal).mul(weights.x).add(b(map, normal).mul(weights.y)).add(c(map, normal).mul(weights.z))
}
