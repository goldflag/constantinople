// The material table. `id` is the layer in both texture arrays, `size` the width in metres covered by one tile.
// `metal` is a constant per material, roughness comes from the texture. `kind` switches special shading.
const table = [
  // name, size, options
  ['brick', 2.0], // 0  Byzantine brickwork: thin bricks, mortar beds as thick as the brick
  ['ashlar', 3.0], // 1  squared limestone blocks in courses
  ['rubble', 2.5], // 2  small rough stones in mortar
  ['plaster', 3.0], // 3  weathered lime plaster, near white so that it can be tinted
  ['plasterWorn', 3.0], // 4  plaster falling off brick and rubble
  ['bands', 3.2], // 5  recessed-brick / alternating ashlar and brick courses (about 5 brick courses per stone band)
  ['rooftile', 2.0], // 6  clay pan-and-cover roof tiles, courses run along +v
  ['lead', 2.4], // 7  weathered sheet lead with rolled seams along v
  ['marble', 2.4], // 8  white marble, fine grey veins
  ['proconnesian', 2.4], // 9  pale marble with parallel grey bands
  ['verde', 2.0], // 10 verde antico / Thessalian green breccia
  ['porphyry', 1.2], // 11 imperial porphyry
  ['giallo', 2.0], // 12 yellow Numidian marble
  ['rosso', 2.0], // 13 red-purple veined marble (pavonazzetto, Iasian)
  ['blackmarble', 2.0], // 14 black marble with white veins
  ['limestone', 2.5], // 15 smooth weathered limestone
  ['goldmosaic', 0.64, { metal: 0.85, kind: 'mosaic' }], // 16 gold glass tesserae
  ['mosaic', 0.64, { metal: 0, kind: 'mosaic' }], // 17 pale tesserae, colour from the vertex tint
  ['opus', 2.0], // 18 opus sectile geometric floor in coloured marbles
  ['marblefloor', 4.0], // 19 large worn marble floor slabs
  ['paving', 3.0], // 20 big irregular street slabs, polished by wear
  ['cobble', 2.0], // 21 rounded cobbles
  ['dirt', 3.0], // 22 trodden earth
  ['gravel', 2.5], // 23 earth with small stones
  ['grass', 2.5], // 24 short green grass
  ['drygrass', 2.5], // 25 straw-coloured late summer grass
  ['soil', 2.5], // 26 tilled garden soil
  ['planks', 2.0], // 27 weathered boards, grain along v
  ['timber', 1.6], // 28 dark hewn beams, grain along v
  ['bronze', 1.0, { metal: 0.9 }], // 29 bronze with green patina
  ['gilt', 1.0, { metal: 1 }], // 30 worn gilding
  ['iron', 1.0, { metal: 0.8 }], // 31 forged iron
  ['window', 1.0, { kind: 'window' }], // 32 small panes in a stone or plaster lattice
  ['carved', 1.2], // 33 shallow carved marble rinceau, relief in the normal map
  ['terracotta', 1.0], // 34 plain fired clay
  ['cloth', 0.8], // 35 woven linen, tintable
  ['reed', 1.5], // 36 thatch, reed screens
  ['sand', 3.0], // 37 beach sand
  ['cliff', 5.0], // 38 weathered rock
  ['wetstone', 2.5], // 39 algae-stained wet masonry for cisterns and quays
  ['flame', 1.0, { kind: 'emissive' }], // 40 no texture, vertex tint times 30
  ['fresco', 3.0], // 41 painted plaster, faded, tintable
  ['opusfloor', 4.0], // 42 pebble and tessera pavement for porticoes
  ['silver', 1.0, { metal: 1 }], // 43 polished silver plate, slightly tarnished in the hollows
  ['capitals', 0.37], // 44 carved capitals: an atlas, made by tools/carve. The size must stay 0.37: instances shift their texture by multiples of it (archmat.js), so an atlas does not move
  ['capitals2', 0.37], // 45 the second sheet of the same
]

export const materials = table.map(([name, size, o = {}], id) => ({ id, name, size, metal: 0, kind: 'solid', ...o }))
export const M = Object.fromEntries(materials.map((m) => [m.name, m.id]))
export const layerCount = materials.length
