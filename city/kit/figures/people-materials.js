// Surfaces of people, ids 0–31. Textures: public/tex/figures/<id two digits>_a.webp (sRGB colour, alpha = roughness) and _n.webp (normal xy, ao, height),
// 1024 px, first row of the file = v 0. size = metres covered by one tile, or 0 when the uv is a finished 0–1 layout (skin).
// kind: 'solid' | 'skin' | 'hair' | 'cloth' | 'metal' | 'eye'. The colour of most textures is a pale grey that the tint and the dye colour.
// cut: fragments whose height (alpha of _n) lies below this value are holes (hair, beards, straw); such surfaces are drawn from both sides.
export const people = [
  { name: 'skinMan', size: 0, kind: 'skin' }, // 0  face, hands, feet, legs and eyes of a grown man in one layout (tools/figures/people_body.py)
  { name: 'skinOld', size: 0, kind: 'skin' }, // 1  old man, same layout
  { name: 'skinWoman', size: 0, kind: 'skin' }, // 2
  { name: 'skinOldWoman', size: 0, kind: 'skin' }, // 3
  { name: 'skinChild', size: 0, kind: 'skin' }, // 4
  { name: 'hair', size: 0, kind: 'hair', cut: 0.42 }, // 5  locks, grain along v, ragged ends at v = 0
  { name: 'fuzz', size: 0.24, kind: 'hair' }, // 6  close hair without holes, grain along v
  { name: 'wool', size: 0.24, kind: 'cloth' }, // 7  fulled wool twill
  { name: 'linen', size: 0.2, kind: 'cloth' }, // 8  plain-woven linen
  { name: 'homespun', size: 0.4, kind: 'cloth' }, // 9  coarse uneven wool, worn and mended
  { name: 'silkRoundels', size: 0.5, kind: 'cloth' }, // 10 figured silk with roundels
  { name: 'silkLeaves', size: 0.25, kind: 'cloth' }, // 11 figured silk with small leaves in a lattice
  { name: 'braid', size: 0.12, kind: 'cloth' }, // 12 tablet-woven gold band, runs along u, one band = 0.04 high
  { name: 'leather', size: 0.4, kind: 'solid' }, // 13
  { name: 'quilt', size: 0.24, kind: 'cloth' }, // 14 padded cotton stitched in channels along v
  { name: 'lamellar', size: 0.24, kind: 'metal', metal: 0.85 }, // 15 iron scales laced in rows
  { name: 'steel', size: 0.3, kind: 'metal', metal: 0.9 }, // 16 forged iron: spearheads, axes, helmets
  { name: 'wicker', size: 0.2, kind: 'solid' }, // 17
  { name: 'wood', size: 0.5, kind: 'solid' }, // 18 worn wood, grain along v
  { name: 'clay', size: 0.5, kind: 'solid' }, // 19 fired clay with throwing marks round v
  { name: 'straw', size: 0.2, kind: 'solid', cut: 0.35 }, // 20 twigs, straw, bristles along v
  { name: 'fleece', size: 0.3, kind: 'hair' }, // 21 sheepskin
  { name: 'gold', size: 0.3, kind: 'metal', metal: 1 }, // 22 worn gilding
  { name: 'plain', size: 0.5, kind: 'solid' }, // 23 smooth and matt, colour from the tint: fruit, bread, paper
]
