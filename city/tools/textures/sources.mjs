// Every scan used by the texture build. Downloaded by fetch.mjs, read by build.mjs, listed in data/credits.md.
// `size` is the width in metres of one source tile. Poly Haven publishes it; ambientCG often does not, so those are
// judged from the features in the scan (veins, grass blades, grain). `polished` stones need no normal map. `high` asks for
// more than 2k where the scan is enlarged.
// Order is download priority.

export const polyhaven = {
  castle_brick_02_red: { size: 1.5 },
  large_red_bricks: { size: 2.0 },
  medieval_wall_01: { size: 2.0 },
  medieval_blocks_03: { size: 2.0 },
  old_stone_wall: { size: 2.0 },
  clay_roof_tiles_02: { size: 2.5, high: '4k' },
  dirt_floor: { size: 2.07 },
  old_planks_02: { size: 2.0 },
  cobblestone_floor_08: { size: 2.0 },
  wood_trunk_wall: { size: 1.25 },
  leafy_grass: { size: 2.0 },
  withered_grass: { size: 2.0 },
  farm_soil: { size: 2.0 },
  stone_brick_wall_001: { size: 2.5 },
  rough_linen: { size: 0.27 },
  dense_sand: { size: 1.8 },
  sandstone_blocks_08: { size: 3.0 },
  pebble_cemented_floor: { size: 1.56 },
  red_plaster_weathered: { size: 2.0 },
  plastered_wall_03: { size: 4.0 },
  large_sandstone_blocks_01: { size: 3.0 },
}

export const ambientcg = {
  Plaster007: { size: 3.0 },
  Marble021: { size: 2.4, polished: true },
  Onyx015: { size: 1.2, polished: true },
  Marble012: { size: 2.0, polished: true },
  Marble009: { size: 2.0, polished: true },
  Marble016: { size: 2.0, polished: true },
  Marble008: { size: 2.0, polished: true },
  Onyx010: { size: 1.2, polished: true },
  Granite006A: { size: 1.2, polished: true },
  Metal014: { size: 2.4 },
  Metal022: { size: 1.0 },
  Metal007: { size: 1.0 },
  Metal024: { size: 1.0 },
  Rock054: { size: 1.4 },
  Rock030: { size: 2.5 },
  Marble026: { size: 2.0, polished: true },
  ThatchedRoof001A: { size: 1.5 },
  Grass004: { size: 1.4 },
}

export const hdri = ['rustig_koppie_puresky']
