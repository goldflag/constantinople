// Prototypes only: every ordinary house, workshop, shed and street prop. The layout generator reads catalog() for the
// footprints, src/world/fabric.js places them. Colliders of the enterable houses are stored as protos named "<name>#walls".
import { catalog } from './fabric/catalog.js'
import { open } from './fabric/rooms.js'
import { list as props } from './fabric/props.js'
export const list = [...catalog(), ...open()]
export default function build(m) {
  // Shadows: which LOD casts into which of the five sun maps
  for (const h of list) {
    m.proto(h.name, h.lods, { shadow: [1, 1, 2, 3, 3], solid: null })
    if (h.walls) m.proto(h.name + '#walls', [{ build: h.walls }], { shadow: false, solid: null })
  }
  for (const p of props) m.proto(p.name, p.lods, { shadow: p.shadow ?? (p.lods.length > 2 ? [1, 1, 2, 2, false] : [1, 1, 1, false, false]), solid: null })
}
