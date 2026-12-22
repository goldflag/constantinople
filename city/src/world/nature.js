// Everything that grows, flows, floats or flies. One call from world.js: await addNature(world, report).
// ?no=water,plants,grass,ships,birds leaves parts out (for timing).
import { Water } from './water.js'
import { Built } from './built.js'
import { Plants } from './plants.js'
import { Grass } from './grass.js'
import { Ships } from './ships.js'
import { Birds } from './birds.js'

export async function addNature(world, report = () => {}) {
  const no = new Set((world.query.get('no') ?? '').split(','))
  if (!no.has('water')) {
    const water = (world.water = new Water(world))
    water.occlusion = () => world.occlusion
    world.updates.push((dt) => water.update(dt, world.camera))
  }
  if (!no.has('plants')) {
    world.built = await Built.load(world)
    const plants = (world.plants = await Plants.load(world, report).catch((e) => console.warn('No plants: ' + e.message)))
    if (plants) {
      plants.start()
      world.updates.push((dt) => plants.update(dt, world.camera))
      if (!no.has('grass')) {
        const grass = (world.grass = new Grass(world, plants.maps, plants.head.layers))
        world.updates.push((dt) => grass.update(dt))
      }
    }
  }
  if (!no.has('ships') && !world.query.has('basin')) {
    const ships = (world.ships = await Ships.load(world).catch((e) => console.warn('No ships: ' + e.message)))
    if (ships) world.updates.push((dt) => ships.update(dt, world.camera))
  }
  if (!no.has('birds')) {
    const birds = (world.birds = new Birds(world))
    world.updates.push((dt) => birds.update(dt))
  }
}
