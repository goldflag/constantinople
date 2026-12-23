// People and animals: file format shared by the tools that make them (tools/figures/*) and the runtime (src/world/crowd.js).
//
// Frame: metres, +Y up. A figure stands on y = 0 at the origin and faces −Z (yaw 0 = north), so its left hand is at −X.
//
// A RIG  (public/models/figures/rig-<name>.bin) has bones and clips. A clip stores, for every frame and bone, the 3×4 matrix (row-major,
// 12 floats) that takes a point of the rest pose to its posed place. Clips stay on the spot: `speed` says how many metres per second the ground
// passes at normal playback, 0 for standing. A looped clip does not repeat its first frame at the end.
// A MESH (public/models/figures/<id>.bin) belongs to one rig. Bodies, clothes and things carried are all meshes; a basket on the head is a mesh
// whose weights lie on the head bone, drawn with the same state as its bearer.
// Vertex: position f32×3 (rest pose), normal i8×4 (w = figure material id), uv f32×2, colour u8×4 (rgb = tint in sRGB, a = dye slot),
//         bones u8×4, weights u8×4 (sum 255).
// Dye slots: the runtime multiplies the tint by the colour the single person has for that slot.
export const DYE = { none: 0, skin: 1, hair: 2, main: 3, second: 4, cloak: 5, leather: 6, coat: 7 }

const align = (n) => (n + 3) & ~3
function pack(head, arrays) {
  // arrays: [[object, key, typed array]…]; object[key] becomes the byte offset behind the header.
  let size = 0
  for (const [o, k, a] of arrays) {
    o[k] = size
    size = align(size + a.byteLength)
  }
  const json = new TextEncoder().encode(JSON.stringify(head)), start = align(4 + json.length), out = new Uint8Array(start + size)
  out.fill(32, 4, start)
  new DataView(out.buffer).setUint32(0, start - 4, true)
  out.set(json, 4)
  for (const [o, k, a] of arrays) out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), start + o[k])
  return out
}

/** bones: [{ name, parent (index or −1), head: [x,y,z], tail: [x,y,z] }]; clips: [{ name, fps, loop, speed, frames, matrices: Float32Array(frames·bones·12), marks? }] */
export function packRig({ name, bones, clips, ...more }) {
  const arrays = [], list = clips.map(({ matrices, ...c }) => {
    if (matrices.length !== c.frames * bones.length * 12) throw new Error(`Clip ${c.name}: ${matrices.length} floats for ${c.frames} frames of ${bones.length} bones`)
    if (!matrices.every(Number.isFinite)) throw new Error('Bad number in clip ' + c.name)
    const o = { ...c }
    arrays.push([o, 'at', matrices])
    return o
  })
  return pack({ format: 1, type: 'rig', name, bones, clips: list, ...more }, arrays)
}

/**
 * lods: [{ far, pos, nor, mat, uv, col, dye, bone, weight, idx }] with plain or typed arrays: pos 3n, nor 3n, mat n, uv 2n, col 3n (0–255), dye n,
 * bone 4n, weight 4n (any scale), idx 3t. more: { kind, height, radius, roles: […], clips: […] or null for all, dyes: { slot: ['#rrggbb', …] }, … }
 */
export function packMesh({ id, rig, lods, ...more }) {
  const arrays = [], list = lods.map((l) => {
    const n = l.pos.length / 3, nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), w = new Uint8Array(n * 4), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
    for (let i = 0; i < n; i++) {
      const q = Math.hypot(l.nor[i * 3], l.nor[i * 3 + 1], l.nor[i * 3 + 2]) || 1
      for (let c = 0; c < 3; c++) {
        const p = l.pos[i * 3 + c]
        if (!Number.isFinite(p)) throw new Error('Bad coordinate in ' + id)
        min[c] = Math.min(min[c], p)
        max[c] = Math.max(max[c], p)
        nor[i * 4 + c] = Math.round((l.nor[i * 3 + c] / q) * 127)
        col[i * 4 + c] = l.col[i * 3 + c]
      }
      nor[i * 4 + 3] = l.mat[i]
      col[i * 4 + 3] = l.dye[i]
      let sum = 0
      for (let c = 0; c < 4; c++) sum += l.weight[i * 4 + c]
      if (!(sum > 0)) throw new Error('Vertex without bones in ' + id)
      let left = 255, top = 0
      for (let c = 0; c < 4; c++) {
        w[i * 4 + c] = Math.round((l.weight[i * 4 + c] / sum) * 255)
        left -= w[i * 4 + c]
        if (w[i * 4 + c] > w[i * 4 + top]) top = c
      }
      w[i * 4 + top] += left
    }
    const wide = n >= 65536, m = { n, tris: l.idx.length / 3, wide, min, max }
    arrays.push([m, 'pos', Float32Array.from(l.pos)], [m, 'nor', nor], [m, 'uv', Float32Array.from(l.uv)], [m, 'col', col], [m, 'bone', Uint8Array.from(l.bone)], [m, 'weight', w], [m, 'idx', wide ? Uint32Array.from(l.idx) : Uint16Array.from(l.idx)])
    return { far: l.far ?? 1e9, mesh: m }
  })
  return pack({ format: 1, type: 'mesh', id, rig, lods: list, ...more }, arrays)
}

/** Reads either file. Returns { head, array(Type, offset, length) }. */
export function unpack(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)))
  return { head, array: (Type, at, length) => new Type(buffer, 4 + n + at, length) }
}
