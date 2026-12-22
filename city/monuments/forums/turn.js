// A view of a model turned about the vertical axis through its origin, so that a building can be drawn along the axis that suits it.
export function turned(m, b, dy = 0) { // dy lifts everything
  const c = Math.cos(b), s = Math.sin(b), near = (v) => (Math.abs(v - Math.round(v * 1e6) / 1e6) < 1e-9 ? Math.round(v * 1e6) / 1e6 : v)
  const p = (x, z) => [near(x * c + z * s), near(-x * s + z * c)]
  const spin = (f) => (g) => g.at(0, dy, 0, b, () => f(g))
  const t = {
    m, point: p,
    part: (n, o, f) => (typeof o === 'function' ? m.part(n, spin(o)) : m.part(n, o, spin(f)), t),
    collide: (f) => (m.collide(spin(f)), t),
    proto: (...a) => (m.proto(...a), t),
    instance: (n, x, y, z, yaw = 0, o) => { const [q, r] = p(x, z); m.instance(n, q, y + dy, r, yaw + b, o); return t },
    lamp: (x, y, z, ...a) => { const [q, r] = p(x, z); m.lamp(q, y + dy, r, ...a); return t },
    volume: (lo, hi, cell) => { const q = p(lo[0], lo[2]), r = p(hi[0], hi[2]); m.volume([Math.min(q[0], r[0]), lo[1] + dy, Math.min(q[1], r[1])], [Math.max(q[0], r[0]), hi[1] + dy, Math.max(q[1], r[1])], cell); return t },
    hole: (poly) => (m.hole(poly.map(([x, z]) => p(x, z))), t),
    stop: (id, o) => { const [x, z] = p(o.x, o.z); m.stop(id, { ...o, x, y: o.y + dy, z, yaw: (o.yaw ?? 0) - b }); return t },
    /** Raw data: turn coordinates with .point first. */
    extra: (k, v) => (m.extra(k, v), t),
    zone: (n, poly, y0 = -1e3, y1 = 1e3) => (m.zone(n, poly.map(([x, z]) => p(x, z)), y0 + dy, y1 + dy), t),
  }
  return t
}
