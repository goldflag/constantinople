// What the ground map says about each square metre. The number is stored in the low 5 bits of the first channel of
// public/data/ground.bin (see tools/layout/ground.mjs for the format).
// layers: [main texture, second texture], mix: how much of the second one, tint: linear multiplier.
// far: linear colour from a distance, where it differs: the crops on the beds are only planted near the eye.
export const KINDS = [
  { name: 'earth', layers: ['dirt', 'gravel'], mix: 0.35, tint: [1, 1, 1] }, // 0 yards, open ground in the city
  { name: 'cobble', layers: ['cobble', 'dirt'], mix: 0.34, tint: [1.12, 1.02, 0.88] }, // 1 lanes
  { name: 'slabs', layers: ['paving', 'dirt'], mix: 0.16, tint: [1.06, 1.04, 1.02] }, // 2 the Mese and other great streets
  { name: 'lane', layers: ['dirt', 'gravel'], mix: 0.5, tint: [1.04, 1, 0.95] }, // 3 unpaved lanes and country roads
  { name: 'gravel', layers: ['gravel', 'dirt'], mix: 0.4, tint: [1.2, 1.1, 0.96] }, // 4
  { name: 'garden', layers: ['soil', 'grass'], mix: 0.26, tint: [1.2, 1.12, 1], far: [0.125, 0.142, 0.058] }, // 5 beds
  { name: 'grass', layers: ['grass', 'drygrass'], mix: 0.42, tint: [1.15, 1.1, 1] }, // 6
  { name: 'drygrass', layers: ['drygrass', 'dirt'], mix: 0.3, tint: [1, 1, 1] }, // 7
  { name: 'sand', layers: ['sand', 'gravel'], mix: 0.25, tint: [1, 1, 1] }, // 8
  { name: 'rock', layers: ['cliff', 'dirt'], mix: 0.4, tint: [1.15, 1.1, 1.05] }, // 9
  { name: 'opus', layers: ['opusfloor', 'dirt'], mix: 0.1, tint: [1, 1, 1] }, // 10 pebble floors
  { name: 'quay', layers: ['ashlar', 'dirt'], mix: 0.2, tint: [0.85, 0.86, 0.88] }, // 11 harbour paving
  { name: 'bank', layers: ['dirt', 'sand'], mix: 0.5, tint: [0.72, 0.7, 0.66] }, // 12 stream banks
  { name: 'house', layers: ['dirt', 'gravel'], mix: 0.3, tint: [0.9, 0.88, 0.85] }, // 13 under buildings
  { name: 'square', layers: ['paving', 'cobble'], mix: 0.5, tint: [1.08, 1.01, 0.9] }, // 14 small squares
  { name: 'scrub', layers: ['drygrass', 'grass'], mix: 0.45, tint: [0.92, 0.95, 0.9] }, // 15
  // 16–23 ploughed soil, 24–31 stubble. The rows run along (cos a, sin a) in (x, z) with a = (n % 8) · π / 8.
  ...Array.from({ length: 8 }, (_, i) => ({ name: 'ploughed' + i, layers: ['soil', 'dirt'], mix: 0.3, tint: [1.55, 1.42, 1.25], rows: i })),
  ...Array.from({ length: 8 }, (_, i) => ({ name: 'stubble' + i, layers: ['drygrass', 'dirt'], mix: 0.35, tint: [1.12, 1.08, 0.98], rows: i })),
]
export const G = Object.fromEntries(KINDS.map((k, i) => [k.name, i]))
/** The map covers a square of 8192 m at 1 m, the far picture of the city the same square at 4 m, the wide one the whole world. */
export const MAP = { x0: -6600, z0: -5000, size: 8192, sd: 12, near: 0.4 }
