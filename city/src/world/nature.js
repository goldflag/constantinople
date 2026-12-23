// Everything that grows, flows, floats or flies. One call from world.js: await addNature(world, report).
// ?no=water,plants,grass,litter,ships,birds,life leaves parts out (for timing).
import { PEOPLE } from '../engine/pipeline.js'
import { forget, streamed } from '../engine/files.js'
import { Water } from './water.js'
import { Built } from './built.js'
import { Plants, sharpenPlants } from './plants.js'
import { Grass } from './grass.js'
import { Litter } from './litter.js'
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
    if (!no.has('litter')) {
      const litter = (world.litter = new Litter(world, plants))
      world.updates.push((dt, eye) => litter.update(eye))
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
  // The crowd must never keep the city from loading: whatever is missing or damaged, there are just no people (see PEOPLE in engine/pipeline.js)
  const people = async () => {
    const give = (e) => { console.warn('No people: ' + (e?.message ?? e)); world.life?.stop?.(); world.life = null }
    try {
      const { Life } = await import('./crowd.js'), life = (world.life = await Life.load(world))
      if (life) world.updates.push((dt) => { if (world.life) try { life.update(dt) } catch (e) { give(e) } })
      else give('figures or data are missing')
    } catch (e) { give(e) }
  }
  if (PEOPLE && !streamed()) await people()
  // The streamed city opens its gates before they are there; they come first of what follows.
  if (streamed()) world.later.push(async () => { if (PEOPLE) await people(); forget(); sharpenPlants(); await world.life?.figures.sharpen() })
}
