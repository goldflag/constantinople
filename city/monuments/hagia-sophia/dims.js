// Master dimensions in metres, local frame: −Z apse (east), +Z west, +X south, −X north, y = 0 nave floor.
// From Salzenberg's survey as quoted in Lethaby & Swainson, "The Church of Sancta Sophia" (1894), chapters VIII–XI,
// with the dome crown (55.6 m) and overall lengths from Mainstone / Van Nice.
import { asin, cos, sin, sqrt, PI } from './math.js'

export const D = {
  // levels
  F2: 13.4, // gallery floor = top of the first cornice (44 ft)
  C1: 12.62, // underside of the first cornice
  C2: 22.55, // underside of the second cornice
  S2: 23.3, // top of the second cornice (73–76 ft)
  AY: 24.05, // centres of the great arches and semidomes, 2½ ft above their springing
  RING: 40.45, // underside of the dome cornice
  DC: 41.35, // gangway at the foot of the dome
  CROWN: 55.6,
  // nave
  CR: 15.25, // great arches: 100 ft span
  AX: 16.15, // plane of the side arcades and window walls
  AT: 1.25, // thickness of the arcades
  PZ: 10.97, // main piers start: 72 ft apart
  PE: 18.45, // main piers end
  PX: 20.93, // back of the main piers
  BX: 29.9, // inner face of the buttress piers
  WX: 34.15, // inner face of the outer walls
  OX: 35.2, // outer face
  SD: 14.8, // radius of the east and west semidomes, centred on z = ±PE
  BR: 7.15, // half width of the bema and of the western bay
  EZ: 36.7, // inner face of the east and west walls
  AP: 6.7, // apse radius, centred on z = −AZ
  AZ: 36.9,
  DR: 15.85, // dome: springing radius between the ribs
  // west end
  NZ0: 38.2, // inner narthex, east face
  NZ1: 46.4, // inner narthex, west face
  NX: 30.4, // half length
  XZ0: 48.3, // outer narthex
  XZ1: 53.6,
  FZ: 55.6, // west front
  XF: 0, // floor of the outer narthex
  AF: -0.06, // floor of the atrium
}
// Sphere of the dome: rise 14.25 m over a half span of 15.85 m.
export const DOME = (() => {
  const h = D.CROWN - D.DC, R = (D.DR * D.DR + h * h) / (2 * h)
  return { R, y: D.CROWN - R, e0: asin((D.DC - (D.CROWN - R)) / R) }
})()
// Exedrae: chords subtend 50° of the semidome circle, axes 30° off the cross axis.
const phi = (d) => (d * PI) / 180
export const EXEDRA = { x: D.SD * cos(phi(25)) * cos(phi(30)), z: D.PE + D.SD * cos(phi(25)) * sin(phi(30)), yaw: phi(60), r: D.SD * sin(phi(25)) }
export const semi = (deg) => [D.SD * cos(phi(deg)), D.PE + D.SD * sin(phi(deg))]
export const BEMA = { z: D.PE + sqrt(D.SD ** 2 - D.BR ** 2), half: asin(D.BR / D.SD) }
/** Point of an exedra: angle t from 0 (corner at the main pier) to π (corner at the lesser pier), radius r. */
export const exedra = (t, r = EXEDRA.r) => {
  const c = [0.5, -0.8660254], n = [0.8660254, 0.5]
  return [EXEDRA.x + r * (cos(t) * c[0] + sin(t) * n[0]), EXEDRA.z + r * (cos(t) * c[1] + sin(t) * n[1])]
}
// Column positions
export const NAVE_COLS = [-6.6, -2.25, 2.25, 6.6]
export const GAL_COLS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => k * 3.135)
export const EX_COLS = [PI / 3, (2 * PI) / 3]
export const EX_GAL = [1, 2, 3, 4, 5, 6].map((k) => 0.09 + ((PI - 0.18) * k) / 7)
// Aisle supports: x lines and z lines (mirrored to all four quarters)
export const AI = { x1: 21.35, x2: 29.45, z0: 2.25, z1: 22.8, z2: 31.9 }
// Ramps at the four corners: square stair round a solid core.
export const RAMP = { x: 40.75, z: 37.7, half: 3.2, w: 2.2, out: 5.5, flights: 15, rise: 13.4 / 15 }
