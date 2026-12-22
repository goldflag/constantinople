// Windows and doors shared by the inside and the outside. Side walls are listed by |z|, end walls by |x|.
export const WIN = {
  // aisles and galleries, long sides: z centre, width; sill, height to the springing
  side: [{ z: 0, w: 2.2 }, { z: 6.85, w: 5.2 }, { z: 20.4, w: 1.7 }, { z: 27.35, w: 5.2 }, { z: 34.5, w: 2.0 }],
  end: [{ x: 32, w: 2.0 }, { x: 25.4, w: 4.8 }, { x: 16.3, w: 3.0 }],
  tiers: [{ y: 2.7, h: 4.7 }, { y: 15.5, h: 2.4 }],
  // window walls under the north and south arches: z centres
  tymp: [
    { y: 28.0, h: 2.3, w: 1.75, n: 7, step: 2.62 },
    { y: 32.6, h: 2.1, w: 1.75, n: 5, step: 2.62 },
  ],
  semi: { angles: [-52, -26, 0, 26, 52], w: 2.1, y: 31.75, h: 1.55 },
  conch: { angles: [-60, -30, 0, 30, 60], w: 1.15, y: 25.0, h: 1.15 },
  apseDome: { angles: [-58, -29, 0, 29, 58], w: 1.25, y: 24.35, h: 1.25 },
  apse: { angles: [-55, 0, 55], w: 2.5, tiers: [{ y: 4.1, h: 5.0 }, { y: 14.7, h: 4.2 }] },
  dome: { n: 40, w: 1.45, y: 42.05, h: 2.55 },
  west: { w: 11.4, y: 24.75, h: 0.35 },
  narthex: { step: 6.75, n: 9, w: 3.7, gallery: { y: 15.6, h: 2.35 }, lower: { y: 9.35, h: 0.15, w: 3.4 } },
}
// Doors of the inner narthex: into the church (nine), from the outer narthex (five); of the west front (five).
export const DOORS = {
  church: [
    { x: 0, w: 3.5, h: 6.5 }, { x: -5.75, w: 2.4, h: 5.4 }, { x: 5.75, w: 2.4, h: 5.4 },
    ...[-1, 1].flatMap((s) => [{ x: s * 14.0, w: 2.3, h: 4.7 }, { x: s * 19.2, w: 2.3, h: 4.7 }, { x: s * 26.3, w: 2.5, h: 5.0 }]),
  ],
  inner: [{ x: 0, w: 3.0, h: 5.2 }, ...[-6.75, 6.75, -20.25, 20.25].map((x) => ({ x, w: 2.5, h: 4.6 }))],
  front: [{ x: 0, w: 3.0, h: 4.7 }, ...[-6.75, 6.75, -27, 27].map((x) => ({ x, w: 2.6, h: 4.3 }))],
  ends: { z: 42.3, w: 2.8, h: 4.8 },
}
// Small door from the south aisle to the patriarchal palace (its place is conjecture): z centre.
export const SOUTH = { z: 1.28, w: 1.5, h: 2.35 }
// Openings from the side galleries into the west gallery: x centre, width.
export const WEST_ARCHES = [{ x: 25.4, w: 5.6, arch: 0.66 }, { x: 16.4, w: 4.4, arch: 0.8 }]
