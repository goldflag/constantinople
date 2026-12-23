// Small helpers for meshes: normals, and the outlines for the far levels.
export function normals({ pos, idx }) {
  const n = new Float32Array(pos.length)
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const k of [a, b, c]) n[k] += x, n[k + 1] += y, n[k + 2] += z
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l, n[i + 1] /= l, n[i + 2] /= l }
  return n
}
/** Closed hull of rings: for the far levels. at(a, y) → distance from the axis; ys: heights, n: directions, the first one along +z. */
export function rings(mesh, ys, n, H) {
  const { pos } = mesh, far = ys.map(() => Array.from({ length: n }, () => [])), R = ys.map(() => new Float64Array(n))
  for (let i = 0; i < pos.length; i += 3) {
    const y = pos[i + 1], a = Math.atan2(pos[i], pos[i + 2])
    for (let r = 0; r < ys.length; r++) {
      const w = (Math.max(ys[r + 1] ?? H, ys[r]) - Math.min(ys[r - 1] ?? 0, ys[r])) * 0.25
      if (Math.abs(y - ys[r]) > Math.max(w, H * 0.02)) continue
      const f = ((a / (2 * Math.PI)) * n + n * 2) % n, k = Math.round(f) % n, off = (f - Math.round(f)) * ((2 * Math.PI) / n)
      far[r][k].push(Math.hypot(pos[i], pos[i + 2]) * Math.cos(off))
    }
  }
  far.forEach((l, r) => l.forEach((q, k) => { q.sort((a, b) => a - b); R[r][k] = q.length ? q[Math.floor(q.length * 0.93)] : 0 }))
  const P = [], I = []
  ys.forEach((y, r) => { for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI; P.push(R[r][k] * Math.sin(a), y, R[r][k] * Math.cos(a)) } })
  for (let r = 0; r + 1 < ys.length; r++) for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + ((k + 1) % n); I.push(a, b, b + n, a, b + n, a + n) }
  // Lid: the load stands on it, but from a gallery one looks down on capitals.
  const top = (ys.length - 1) * n
  for (let k = 1; k + 1 < n; k++) I.push(top, top + k, top + k + 1)
  for (let k = 1; k + 1 < n; k++) I.push(0, k + 1, k)
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I) }
}
