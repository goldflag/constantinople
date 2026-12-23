// What a .light file says about itself (tools/bake writes them), and what the shaders must know before the light is there.
const half = (h) => { const e = (h >> 10) & 31, m = h & 1023, s = h & 32768 ? -1 : 1; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)) }
export function headOf(buffer) {
  const n = new DataView(buffer).getUint32(0, true)
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base: 4 + n }
}
/** { volumes, mirrors: { …, count, at: four numbers per panorama, mean: light at its place } } */
export function lightHead(buffer) {
  const { head, base } = headOf(buffer), { mirrors, volumes } = head
  if (!mirrors) return head
  const o = base + mirrors.offset, count = new DataView(buffer).getUint32(o, true), at = Array.from(new Float32Array(buffer, o + 4, count * 4), (v) => +v.toFixed(4))
  const mean = Array.from({ length: count }, (_, k) => {
    const v = volumes[at[k * 4 + 3]], [X, Y, Z] = v.n, [x, y, z] = v.min.map((q, c) => Math.round((at[k * 4 + c] - q) / v.cell)), i = (z * Y + y) * X + x, n = X * Y * Z
    return +[0.2126, 0.7152, 0.0722].reduce((s, l, q) => s + l * half(new Uint16Array(buffer, base + v.offset + q * n * 8, n * 4)[i * 4]), 0).toPrecision(5)
  })
  return { ...head, mirrors: { ...mirrors, count, at, mean } }
}
