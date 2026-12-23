// Where the figural mosaics sit in the building. The drawings are in figures.js, the way they are laid in mosaic.js.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, sin } from './math.js'
import { D } from './dims.js'
import { alexander, apostle, archangel, bishop, bust, donors, imperial, theotokos } from './figures.js'
import { halo, plane, stone } from './lib.js'
import { border } from './mosaic.js'

export const art = {
  father: (g, P, h, i) => bishop(i).lay(g, P, h.x - 0.8, h.y, { d: 0.012, flat: true, least: 3 }),
  greatArch: (g, S, L, dp, east) => {
    // u along the arc seen from the nave side, v across the depth.
    if (east) return
    const b = bust(), A = L / 2
    // Upright for a viewer who looks at the west arch from the nave.
    b.lay(g, (u, v, d) => S(dp / 2 - (v - 1.35), A + (u - 1.35), d), 0, 0, { d: 0.02 })
    for (const s of [-1, 1]) {
      const c = apostle(s < 0)
      // Feet towards the springing on either side.
      const P = s < 0 ? (u, v, d) => S(dp / 2 - (u - 0.85), A + 10.7 - v, d) : (u, v, d) => S(dp / 2 + (u - 0.85), A - 10.7 + v, d)
      c.lay(g, P, 0, 0, { d: 0.02 })
    }
  },
  archangels: () => {},
  imperial: (g, P, u, y) => {
    const c = imperial()
    c.lay(g, P, u - c.w / 2, y, { d: 0.03, flat: true, least: 2, tol: 0.62 })
    halo(g, P, { x: u, y, w: c.w, h: 0, arch: 1 }, [['red', 0.05], ['white', 0.04], ['green', 0.13], ['white', 0.04], ['red', 0.05]], { d: 0.034, legs: false, seg: 36 })
  },
  donors: (g) => {
    const P = plane([31.65, 47.6], [31.65, 43.9]), c = donors()
    c.lay(g, P, P.len / 2 - c.w / 2, 5.02, { d: 0.03, flat: true, least: 2, tol: 0.62 })
  },
}
/** Theotokos in the conch, archangels on the bema vault, Alexander in the north gallery. */
export function mosaics(m) {
  const IN = { interior: true, shadow: false }
  m.part('m-theotokos', IN, (g) => {
    const r = D.AP
    // Oblique coordinates on the sphere keep the figure in proportion.
    const S = (u, v, d = 0) => { const b = u / r, e = v / r, k = r - d; return [k * sin(b), D.AY + k * cos(b) * sin(e), -D.AZ - k * cos(b) * cos(e)] }
    const c = theotokos()
    c.lay(g, S, -c.w / 2, 3.25, { d: 0.035, tol: 0.8, least: 3 })
    // Green ground and the band with the dedication along the front edge of the conch.
    border(g, (u, v, d) => { const t = u / r, q = v / r, k = r - d; return [-k * cos(t) * cos(q), D.AY + k * sin(t) * cos(q), -D.AZ - k * sin(q)] }, 0.05, PI * r - 0.05, 0.05, 0.5, { kind: 'lozenge', ground: 'blue', du: 0.5 })
  })
  m.part('m-archangels', IN, (g) => {
    const r = D.BR
    for (const s of [1, -1]) {
      const zc = -34.05, S = (u, v, d = 0) => { const a = v / r; return [s * (r - d) * cos(a), D.AY + (r - d) * sin(a), zc + s * u] }, c = archangel(s < 0)
      c.lay(g, S, -c.w / 2, 0.7, { d: 0.03, tol: 0.95, tileSize: 1.0 })
    }
  })
  m.part('m-alexander', IN, (g) => {
    // On the inner face of the north-west pier, seen from the gallery.
    const P = plane([-D.PX, 13.4], [-D.PX, 16.0]), c = alexander(), u = 1.3 - c.w / 2
    stone(g, 'white')
    g.at(0, 0, 0, 0, () => {
      for (const [a, b, y0, y1] of [[u - 0.12, u, 14.52, 17.32], [u + c.w, u + c.w + 0.12, 14.52, 17.32], [u - 0.12, u + c.w + 0.12, 14.52, 14.64], [u - 0.12, u + c.w + 0.12, 17.2, 17.32]]) g.surf(1, 1, (i, j) => P(lerp(a, b, i), lerp(y0, y1, j), 0.07))
    })
    c.lay(g, P, u, 14.64, { d: 0.055, flat: true, least: 2, tol: 0.62 })
  })
}
