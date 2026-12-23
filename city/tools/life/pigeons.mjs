// Where flocks of pigeons sit: open paving on forums, before churches and at the wharf. [x, y, z, radius, how many]
export default function pigeons(city, nav) {
  const out = [], places = [[-735, 30, 50.6, 30], [-705, -30, 50.6, 26], [-1390, -110, 54.4, 34], [-1450, -160, 54.4, 30], [-90, 62, 32.4, 20], [-50, 70, 32.4, 16], [-370, -545, 15.5, 24], [-2420, -10, 10.2, 34], [-2440, 25, 10.2, 26], [-3100, 100, 42.1, 28], [-1905, -160, 36.3, 18], [-66, -40, 33, 14], [-2592, -1296, 60.9, 12], [-1098, -1171, 1.6, 9], [-690, -1003, 1.6, 9], [-947, 46, 46, 9], [-1219, -270, 50, 9], [-2239, 19, 14, 10], [-300, 180, 31, 16], [-160, 54, 32.3, 12]]
  let s = 7
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (const [x, z, y0, r] of places) {
    let best = null
    for (let t = 0; t < 60; t++) {
      const a = rnd() * 6.283, d = r * rnd(), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, y = city.physics.floor(X, Z, Math.max(y0, city.height(X, Z)) + 1)
      let free = 0
      for (let k = 0; k < 12; k++) for (const e of [1, 2, 3]) { const v = nav.stand(X + Math.cos(k * 0.524) * e, Z + Math.sin(k * 0.524) * e, y, 0.2); if (Math.abs(v - y) < 0.12) free++ }
      if (!best || free > best[0]) best = [free, X, y, Z]
    }
    if (best[0] > 20) out.push([+best[1].toFixed(2), +best[2].toFixed(3), +best[3].toFixed(2), best[0] > 32 ? 2.6 : 1.8, 9 + Math.floor(rnd() * 16)])
  }
  return out
}

/** Hearths that smoke: some chimneys behind the shops, bakehouses, ovens in yards. [x, y of the mouth, z, strength] */
export function smoke(city) {
  const out = []
  let s = 3
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (const [name, share, u, h, v, k] of [['rear-chimney', 0.3, 0, 3.4, 0, 0.8], ['bakehouse-01', 0.7, -2.61, 10.2, -6.98, 1], ['p-oven', 0.09, 0, 1.15, 0, 0.6], ['bath-02', 1, 0, 6.05, -3.58, 1], ['bath-03', 1, 0, 5, -3, 0.9]])
    for (const o of city.places.get(name) ?? []) {
      if (rnd() > share) continue
      const c = Math.cos(o.yaw), q = Math.sin(o.yaw)
      out.push([+(o.x + u * o.sx * c + v * o.sz * q).toFixed(2), +(o.y + h * o.sy).toFixed(2), +(o.z - u * o.sx * q + v * o.sz * c).toFixed(2), +(k * (0.6 + rnd() * 0.5)).toFixed(2)])
    }
  return out
}
