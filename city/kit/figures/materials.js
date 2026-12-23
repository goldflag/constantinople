// All surfaces of people (0–31) and animals (32–63) in one table. F.name is the id to write into a mesh.
import { people } from './people-materials.js'
import { animals } from './animal-materials.js'
const list = []
people.forEach((m, i) => (list[i] = { id: i, metal: 0, ...m }))
animals.forEach((m, i) => (list[32 + i] = { id: 32 + i, metal: 0, ...m }))
export const figureMaterials = list
export const F = Object.fromEntries(list.filter(Boolean).map((m) => [m.name, m.id]))
