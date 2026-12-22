// Opus sectile. All the cut edges of a disc share a single set of angles.
// The cutout in the surrounding stone follows those same edges, so the
// pieces can lie in one plane. Veins cross each stone in a straight line.
import { ShapeUtils, Vector2 } from 'three/webgpu'
import { TAU, cos, patch, place, shade, sin, triangle } from './geometry'
import { black, marble, pearl, porphyry, red, verde } from './materials'

const grey = ['granite', 0xd2d1c9]
const rose = ['granite', 0xfcceb3]
const ochre = ['granite', 0xff995a]
const bed = ['breccia', 0xffffff]
const darkGreen = shade(verde, 0.69)
const tesserae = [verde, ochre, black, porphyry, darkGreen, red]

function roundel(x, z, n, seed) {
  const offsets = Array.from({ length: n }, (_, i) => {
    const a = (i * TAU) / n
    return [cos(a), sin(a)]
  })
  let radius = 0
  function point(i, r, phase) {
    const [c, s] = offsets[i % n]
    const dx = r * c,
      dz = r * s
    return [
      x + dx,
      0,
      z + dz,
      phase + dx * cos(phase) + dz * sin(phase),
      2 * phase + dz * cos(phase) - dx * sin(phase),
    ]
  }
  function band(r, material, pieces = 1, patterned = false) {
    for (let i = 0; i < n; i++) {
      const phase = seed + Math.floor((i * pieces) / n) * 4.23
      const a = point(i, radius, phase),
        b = point(i + 1, radius, phase)
      const c = point(i + 1, r, phase),
        d = point(i, r, phase)
      const mat = pieces === 1 ? material : shade(material, 0.96 + 0.112 * sin(phase * 5.66))
      if (radius) triangle(patterned ? tesserae[i % tesserae.length] : mat, a, b, c)
      triangle(mat, a, c, d)
    }
    radius = r
  }
  function edge() {
    return offsets.map(([c, s]) => new Vector2(x + radius * c, z + radius * s))
  }
  return { band, edge }
}
export function galleryInlay(seed) {
  const { band } = roundel(0, 0, 112, seed)
  band(1.19, verde)
  band(1.212, black)
  band(1.27, marble, 14)
  band(1.43, porphyry, 8)
  band(1.57, marble, 14)
  band(1.62, black)
}

export function omphalion() {
  const holes = []
  const center = roundel(0, 0, 192, 2.07)
  center.band(1.673, grey)
  center.band(1.685, black)
  center.band(1.852, marble, 16)
  center.band(1.86, black)
  holes.push(center.edge())

  // Rotate each quarter around the central stone. Change the mineral,
  // size and direction of the cuts from one quarter to the next.
  const corners = [porphyry, rose, shade(porphyry, 0.84), shade(red, 0.92)]
  const sides = [verde, ochre, porphyry, darkGreen, ochre, shade(verde, 1.24), red, porphyry]
  const small = [darkGreen, porphyry, grey, verde, black, rose, red]
  for (let j = 0; j < 4; j++) {
    const axis = (j * TAU) / 4
    let id = 0
    function gem(x, z, radius, stone, frame, patterned = false) {
      const n = radius > 0.7 ? 120 : radius > 0.3 ? 96 : 36
      const circle = roundel(
        x * cos(axis) + z * sin(axis),
        z * cos(axis) - x * sin(axis),
        n,
        1.61 * j + 6.02 * ++id,
      )
      const r = radius - frame
      circle.band(r, stone)
      if (patterned) circle.band(r + 0.031, pearl, n, true)
      circle.band(radius - 0.006, marble, radius > 0.4 ? 8 : 3)
      circle.band(radius, black)
      holes.push(circle.edge())
    }
    gem(2.04, 2.04, 0.852, corners[j], 0.153 + 0.02 * sin(j * 2))
    for (const k of [0, 1]) {
      const i = j * 2 + k
      gem(k ? 0.607 : -0.607, 2.354, 0.56, sides[i], 0.151 + 0.032 * cos(i * 3.13), i === 1 || i === 4)
    }
    gem(1.05, 1.748, 0.163, small[j], 0.015)
    gem(1.748, 1.05, 0.156, small[j + 1], 0.014)
    gem(0, 2.018, 0.121, small[j + 2], 0.014)
    gem(0, 2.73, 0.143, small[j + 3], 0.055, true)
    gem(2.774, 2.774, 0.151, darkGreen, 0.072, true)
    place(0, 0, 0, axis, () => {
      // Mitred strips around the edge made from individual green slabs.
      for (let k = 0; k < 9; k++) {
        const phase = j * 11 + k * 3.25
        patch(shade(verde, 0.93 + 0.17 * cos(phase)), 1, 1, (u, v) => {
          const z = 3.25 - 0.32 * v
          const x = (((k + u) / 9) * 2 - 1) * z
          return [x, 0, z, phase + x, z * 0.91 + phase]
        })
      }
    })
  }
  const frame = [
    new Vector2(-2.93, -2.93),
    new Vector2(-2.93, 2.93),
    new Vector2(2.93, 2.93),
    new Vector2(2.93, -2.93),
  ]
  const pts = [...frame, ...holes.flat()].map(({ x, y }) => [x, 0, y, x, y])
  for (const [a, b, c] of ShapeUtils.triangulateShape(frame, holes)) triangle(bed, pts[a], pts[c], pts[b])
}
