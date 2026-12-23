// Surfaces of animals, carts and loads, ids 32–63. Same format as people-materials.js; the order is fixed.
// size 0: the coat is painted for one animal, uv 0–1 is its atlas (image row 0 = v 0). For tiling surfaces the uv are metres, and the shader divides them by size.
// Normal maps: x along +u, y along +v, as bump() in src/engine/shading.js wants it. cut: texels whose height (alpha of the normal map) is lower are left out.
export const animals = [
  { name: 'coat', size: 0.5, kind: 'hair' }, // 32 plain short hair, along +v
  { name: 'donkey', size: 0, kind: 'hair' }, // 33
  { name: 'mule', size: 0, kind: 'hair' }, // 34
  { name: 'horse', size: 0, kind: 'hair' }, // 35 bay
  { name: 'ox', size: 0, kind: 'hair' }, // 36 grey steppe ox
  { name: 'dog', size: 0, kind: 'hair' }, // 37 sandy, dark mask
  { name: 'dog-pied', size: 0, kind: 'hair' }, // 38 black and white
  { name: 'cat', size: 0, kind: 'hair' }, // 39 mackerel tabby
  { name: 'goat', size: 0, kind: 'hair' }, // 40
  { name: 'sheep', size: 0, kind: 'hair' }, // 41 fleece
  { name: 'hen', size: 0, kind: 'hair' }, // 42
  { name: 'cock', size: 0, kind: 'hair' }, // 43
  { name: 'goose', size: 0, kind: 'hair' }, // 44
  { name: 'pigeon', size: 0, kind: 'hair' }, // 45
  { name: 'pig', size: 0, kind: 'hair' }, // 46
  { name: 'camel', size: 0, kind: 'hair' }, // 47
  { name: 'lock', size: 0, kind: 'hair', cut: 0.36 }, // 48 long hair, roots at v 0, tips at v 1, repeats along u: manes, tails, beards. Sheets, seen from both sides
  { name: 'tack', size: 0.4, kind: 'solid' }, // 49 harness leather
  { name: 'sackcloth', size: 0.3, kind: 'cloth', gloss: 0.14, fold: 0.5 }, // 50 coarse hemp or goat hair
  { name: 'blanket', size: 0.6, kind: 'cloth', gloss: 0.16, fold: 0.5 }, // 51 woven wool with stripes across +v
  { name: 'wicker', size: 0.36, kind: 'solid' }, // 52 basketwork, rods along +u
  { name: 'rope', size: 0.12, kind: 'solid' }, // 53 laid rope, along +v
  { name: 'cartwood', size: 0.8, kind: 'solid' }, // 54 worn oak, grain along +v
  { name: 'bark', size: 0.5, kind: 'solid' }, // 55 firewood, along +v
  { name: 'endgrain', size: 0, kind: 'solid' }, // 56 sawn or split end, rings round uv 0.5, 0.5
  { name: 'clay', size: 0.8, kind: 'solid' }, // 57 amphora
  { name: 'tyre', size: 0.5, kind: 'metal', metal: 0.7 }, // 58 forged iron
  { name: 'horn', size: 0.3, kind: 'solid' }, // 59 horn, hoof, beak; along +v
  { name: 'feather', size: 0, kind: 'hair' }, // 60 single feather, quill at u 0.5, tip at v 1
  { name: 'hay', size: 0.5, kind: 'hair' }, // 61
  { name: 'animal-eye', size: 0, kind: 'eye' }, // 62 nine eyes, 3 × 3
  { name: 'horse-grey', size: 0, kind: 'hair' }, // 63
]
