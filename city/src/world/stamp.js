/** Fingerprint of a buffer (its length is a multiple of 4). Ties plants.json to the plants.bin it was written with. */
export function stamp(buffer) {
  const w = new Uint32Array(buffer, 0, buffer.byteLength >> 2)
  let h = 0x811c9dc5 ^ w.length
  for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w[i], 0x01000193)
  return (h >>> 0).toString(16) + '-' + buffer.byteLength
}
