// Disassemble the paving photographs at the centres of their grout lines.
// Each row starts with the top edge and lists the left edge of each stone,
// in pixels. The photographs are seamless, so the final stone wraps.
import { DataTexture } from 'three/webgpu'
import { normalMap, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl'
import { cutStone, variation, randomTable } from './minerals'

function faces(rows, inset = 0) {
  const bounds = []
  rows.forEach(([top, ...xs], i) => {
    const bottom = rows[i + 1]?.[0] ?? rows[0][0] + 1024
    xs.forEach((left, j) => {
      const right = xs[j + 1] ?? xs[0] + 1024
      bounds.push(
        (left + inset) % 1024,
        (2048 - bottom + inset) % 1024,
        right - left - 2 * inset,
        bottom - top - 2 * inset,
      )
    })
  })
  const data = Uint8Array.from(bounds, (v) => Math.round((v * 255) / 1024))
  const atlas = new DataTexture(data, data.length / 4, 1)
  atlas.needsUpdate = true
  return atlas
}
const courtyard = faces([
  [254, 130, 471, 811],
  [517, 291, 630, 966],
  [774, 111, 450, 794],
  [1018, 45, 389, 729],
])
// The sawn marble needs narrower joints than those in the source. Cut just
// inside the old seams and lay the slabs with a fine hairline between them.
const marble = faces(
  [
    [212, 61, 475, 710],
    [455, 314, 605, 936],
    [698, 67, 321, 580, 836],
    [1020, 20, 350, 663],
  ],
  8,
)
const cobbles = faces(
  [22, 80, 137, 193, 250, 306, 364, 421, 478, 535, 593, 649, 704, 760, 818, 876, 934, 990].map((y) => [y, 0]),
)

function piece(atlas, index) {
  return texture(atlas, vec2(index, 0.5)).level(0)
}

function lay(mat, maps, file, coord, scale, orient, strength) {
  // The two maps must share a face and reflection, including the handedness
  // of the normals. Choose mip levels from the unbroken surface.
  const dx = uv().dFdx().mul(scale).mul(orient)
  const dy = uv().dFdy().mul(scale).mul(orient)
  const sample = (map) => texture(map, coord).grad(dx, dy)
  mat.colorNode = sample(maps[file]).rgb
  mat.normalNode = normalMap(sample(maps[file + 'N']), orient.mul(strength))
}

// Store a per-row offset and width in the first texel, followed by the
// stones. Keep a cracked face away from its last use, taking account of
// different slab widths in neighbouring rows.
function slabLayout(count, base, spread) {
  if (count <= 10) throw new Error('A paving atlas needs more faces than the ten excluded neighbours.')
  const map = randomTable(count * 124627)
  const bytes = map.image.data
  const rows = []
  for (let j = 0; j < 256; j++) {
    const start = 4 * j * 256
    bytes[start] = (bytes[start] % 78) + 128 * (j % 2) + 24
    const shift = bytes[start] / 255
    const width = base + (spread * bytes[start + 1]) / 255
    const stones = []
    for (let i = 1; i < 256; i++) {
      const x = (i - 128 + 0.5 - shift) * width
      let used = (stones[i - 1] ?? 0) | (stones[i - 2] ?? 0)
      for (let d = 1; d <= 2 && j >= d; d++) {
        const other = rows[j - d]
        const k = Math.floor(x / other.width + other.shift) + 128
        const radius = 3 - d
        for (let n = k - radius; n <= k + radius; n++) used |= other.stones[n] ?? 0
      }
      // At most ten neighbours are excluded for either photograph.
      const idx = start + 4 * i
      let chosen = bytes[idx] % count
      while (used & (1 << chosen)) chosen = (chosen + 1) % count
      stones[i] = 1 << chosen
      bytes[idx] = Math.round(((chosen + 0.5) * 255) / count)
    }
    rows.push({ width, shift, stones })
  }
  return (id) => texture(map, id.add(vec2(128.5, 48.5)).div(256)).level(0)
}

export function slabs(mat, maps, inside, wear) {
  const source = inside ? marble : courtyard
  const base = inside ? 1.96 : 1.11,
    spread = inside ? 0.69 : 0.38
  const layout = slabLayout(source.image.width, base, spread)
  const y = uv().y.div(inside ? 1.88 : 0.99)
  const row = layout(vec2(-128, y.floor()))
  const width = row.g.mul(spread).add(base)
  const pitch = vec2(width, inside ? 1.88 : 0.99)
  const cell = vec2(uv().x.div(width).add(row.r), y)
  const seed = layout(cell.floor())
  const rect = piece(source, seed.r)
  const orient = seed.gb.sub(0.5).sign()
  const local = cell.fract().sub(0.5)
  const coord = local.mul(orient).add(0.5).mul(rect.zw).add(rect.xy)
  lay(
    mat,
    maps,
    inside ? 'marble_01' : 'stone_pavers',
    coord,
    rect.zw.div(pitch),
    orient,
    inside ? 0.32 : 0.63,
  )
  if (inside) {
    const grainUV = uv().mul(vec2(0.169, 0.298))
    const grain = cutStone(maps.marmara, grainUV.add(seed.zw.mul(14)), 'marmara', grainUV)
    const border = local.abs().negate().add(0.5).mul(pitch)
    const edge = border.x.min(border.y)
    const filter = uv().fwidth().max(0.0001)
    const width = filter.x.max(filter.y).mul(0.46).add(0.008)
    const joint = smoothstep(0, width, edge).oneMinus().mul(0.0041).div(width)
    mat.colorNode = mat.colorNode
      .mul(grain.mul(0.81).add(0.525))
      .mul(seed.a.mul(0.12).add(1.38))
      .mul(vec3(0.94, 1.12, 1.38))
      .mul(joint.oneMinus())
  } else {
    mat.colorNode = mat.colorNode.mul(wear.mul(1.32).add(0.64)).mul(seed.w.mul(0.51).add(3.045))
  }
}

// Small cobbles on the inclined runs. Keep the irregular cuts and joints
// within each photographed course. Change the course, length and starting
// point on every row.
export function rampPaving(mat, maps) {
  const y = uv().y.mul(2.7)
  const seed = variation(vec2(y.floor(), 37))
  const band = piece(cobbles, seed.x)
  const scale = seed.z.mul(0.046).add(0.127)
  const coord = vec2(uv().x.mul(scale).add(seed.y), band.y.add(y.fract().mul(band.w)))
  lay(mat, maps, 'stone_floor', coord, vec2(scale, band.w.mul(2.7)), vec2(1), 0.7)
  mat.colorNode = mat.colorNode.mul(1.25)
}
