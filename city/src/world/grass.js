// Grass, weeds and dry stalks around the eye. Three rings of tufts sit on grids fixed to the world, cut into blocks of 16 × 16;
// only the blocks in view are drawn. The vertex shader reads the ground map and the noise that ground.js paints with to decide
// what grows where, so nothing is stored and turf underfoot goes over into painted turf farther off.
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, attribute, cameraPosition, cameraViewMatrix, cos, dFdx, dFdy, cross, dot, float, floor, fract, instanceIndex, int, ivec2, max, mix, normalize, positionGeometry, positionWorld,
  sin, smoothstep, step, textureLoad, uint, uniform, uniformArray, vec2, vec3, vec4,
} from 'three/tsl'
import { ambientOut, bump, motion, noise, normalOut, openSky, restlessOut, shared, skyIrradiance, sunAt, u } from '../engine/shading.js'
import { noiseMap, velocityOut } from '../engine/archmat.js'
import { bareOf, fields, groveMap, meadow, rowOf, turfColor, wander } from './ground.js'
import { trail } from './soil.js'
import { PEOPLE } from '../engine/pipeline.js'
import { MAP } from './ground-kinds.js'

/**
 * How much the temporal filter should lean on the new picture where leaves and blades wave, see restlessOut. Read again every frame, the old picture
 * grows blurred: close to the eye, where one sees it, it is read with the sharper filter made for people (below 0, see taau.js).
 */
export const waving = (p) => PEOPLE ? cameraPosition.distance(p).lessThan(16).select(float(-0.42), float(0.2)) : float(0.3)

const SIDE = 16, MOST = 220 // cells along a block, blocks per ring
// 0–3 green, 4–7 dry, 8–15 weeds; what stands dry in early autumn comes from the last row of twigs.mjs too
const LOOKS = ['grass0', 'grass0', 'grass1', 'grass0', 'grass1', 'grass1', 'wisp', 'grass2', 'weeds', 'weeds', 'daisy', 'weeds', 'thistle', 'yellow', 'thistle', 'umbel', 'grass2', 'umbel', 'wisp', 'grass3']

export class Grass {
  constructor(world, maps, layers) {
    this.world = world
    this.time = shared(uniform(0))
    this.before = shared(uniform(0))
    this.kinds = shared(uniformArray(LOOKS.map((n) => layers[n]), 'float'))
    this.maps = maps
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.sphere = new THREE.Sphere()
    this.rings = [
      this.ring({ gap: 0.17, from: 0, to: 10, wide: 1.3, cards: 3, rows: 2, up: 11 }),
      this.ring({ gap: 0.29, from: 6.5, to: 27, wide: 1.6, cards: 3, rows: 1, up: 28 }),
      this.ring({ gap: 0.66, from: 18, to: 78, wide: 2.1, cards: 2, rows: 1, up: 70 }),
    ]
  }

  /** Close by many small tufts, farther off fewer and wider ones. from … to: distances where a ring takes over and where it ends. up: height of the eye from which it is no longer drawn. */
  ring({ gap, from, to, wide, cards, rows, up }) {
    const { terrain, ground, built, heights, scene } = this.world
    const g = new THREE.InstancedBufferGeometry(), pos = [], corner = [], idx = []
    for (let k = 0; k < cards; k++) {
      const a = (k / cards) * Math.PI + 0.3, c = Math.cos(a), s = Math.sin(a), o = pos.length / 3, off = (k - (cards - 1) / 2) * 0.16, tilt = [0.2, -0.17, 0.12][k]
      for (let j = 0; j <= rows; j++) for (const x of [-0.5, 0.5]) {
        const y = j / rows, z = off + tilt * y
        pos.push(x * c - z * s, y, x * s + z * c)
        corner.push(x + 0.5, y)
      }
      for (let j = 0; j < rows; j++) { const q = o + j * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2) }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2))
    g.setIndex(idx)
    g.instanceCount = 0
    const m = new THREE.NodeMaterial()
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    const blocks = uniformArray(Array.from({ length: MOST }, () => new THREE.Vector4())), cells = uint(SIDE * SIDE), sub = instanceIndex.mod(cells)
    // The cell of the world this tuft stands in, and random numbers that belong to it
    const w = blocks.element(int(instanceIndex.div(cells))).xy.add(vec2(float(sub.mod(uint(SIDE))), float(sub.div(uint(SIDE))))).toVar()
    const random = (cell, salt) => {
      const mixed = (x, k, f) => x.bitXor(x.shiftRight(uint(k))).mul(uint(f)).toVar()
      const a = uint(cell.x.add(65536)).mul(uint(73856093)).bitXor(uint(cell.y.add(65536)).mul(uint(19349663))).add(uint(salt)).toVar()
      const b = mixed(mixed(a, 15, 0x2c1b3c6d), 12, 0x297a2d39), c = b.bitXor(b.shiftRight(uint(15))).toVar(), byte = (k) => float(c.shiftRight(uint(k)).bitAnd(uint(255)))
      return vec4(byte(0), byte(8), byte(16), byte(24)).add(0.5).div(256).toVar()
    }
    const r = random(w, 0), q = random(w, 7919)
    // Tufts crowd round the middle of a tussock and leave the ground between them bare.
    const grid = 1.05, loose = w.add(r.xy).mul(gap), nest = floor(loose.div(grid)).toVar(), heart = nest.add(random(nest, 31).xy.mul(0.7).add(0.15)).mul(grid)
    const at = mix(loose, heart, q.x.mul(0.4)).toVar(), crowd = smoothstep(grid * 0.62, grid * 0.1, at.distance(heart)).toVar()
    const cellAt = at.sub(vec2(MAP.x0, MAP.z0)).toVar(), f = fields(at, 0)
    const inside = step(0, cellAt.x).mul(step(0, cellAt.y)).mul(step(cellAt.x, MAP.size - 1)).mul(step(cellAt.y, MAP.size - 1))
    const load = (v) => textureLoad(ground.map, ivec2(v.clamp(0, MAP.size - 1))).rg.mul(255).add(0.5), kindOf = (c) => mix(float(7), float(uint(c.x).bitAnd(uint(31))), inside)
    const code = ground ? load(cellAt).toVar() : vec2(7, 0), wall = float(uint(code.x).shiftRight(uint(5))).mul(MAP.near), street = code.y.sub(128).div(MAP.sd)
    // The border between two kinds wanders just as in ground.js, but what is trodden on the map stays bare.
    const kind = ground ? int(kindOf(load(cellAt.add(wander(f, smoothstep(0.7, 1.9, street.abs())))))) : int(7), bare = ground ? step(rowOf(int(kindOf(code))).x, 0.001) : float(0)
    const { x0, z0, size, cell } = heights, shade = groveMap.sample(at.sub(vec2(x0, z0)).div(size * cell)).level(0).r.toVar()
    const { g: grow, turf, color } = meadow(f, kind, shade)
    const open = ground ? mix(float(1), smoothstep(0, 0.5, wall).mul(smoothstep(-0.05, -0.6, street)), inside) : float(1)
    const way = bareOf(trail(at, 0), f)
    const density = turf.x.mul(open).mul(built.node(cellAt).oneMinus()).mul(bare.oneMinus()).mul(way.mul(-0.97).add(1)).mul(crowd.mul(0.9).add(0.95))
    const y = terrain.heightNode(at).toVar(), p0 = vec3(at.x, y, at.y).toVar(), d = p0.distance(cameraPosition).toVar()
    // Each tuft has its own distance at which it rises, so the edge of the ring is never seen.
    const edge = float(to).mul(r.z.mul(0.55).add(0.45)), rise = smoothstep(edge, edge.mul(0.8), d).mul(from ? smoothstep(float(from).mul(0.55), float(from), d.add(r.z.mul(from * 0.3))) : 1)
    const lives = step(max(r.w, 0.004), density).mul(rise).mul(smoothstep(0.75, 1.1, y))
    // Mostly low, now and then a dry stalk with its seeds, in loose companies
    const stalk = step(q.y, smoothstep(0.42, 0.75, f.mid.a).mul(0.13).add(0.012).mul(shade.oneMinus())).toVar(), weed = step(q.z, grow.w).mul(stalk.oneMinus()).toVar(), green = step(q.w, turf.y).toVar()
    // Between the tussocks only a low, thin turf
    const low = smoothstep(0.45, 0.2, crowd).mul(stalk.oneMinus()).toVar()
    // Grazed short in one place, left to stand in the next
    const grazed = smoothstep(0.36, 0.64, f.mid.b.mul(0.6).add(f.fine.a.mul(0.4))).mul(0.95).add(0.4)
    const h = lives.mul(grow.y).mul(r.x.mul(r.x).mul(0.95).add(0.4)).mul(grazed).mul(crowd.mul(0.4).add(0.8)).mul(stalk.mul(1.1).add(1)).mul(low.mul(-0.35).add(1)).mul(mix(float(1), smoothstep(0.7, 2, d), stalk)).toVar() // no stalk right before the eye
    const first = mix(mix(mix(float(4), float(0), green), float(8), weed), float(16), stalk), look = this.kinds.element(int(first.add(floor(fract(r.y.mul(7.31)).mul(mix(float(4), float(8), weed)).mul(0.999))))).toVar()
    const turn = r.y.mul(17).add(r.x.mul(5)), c = cos(turn), s = sin(turn), v = positionGeometry, t = attribute('corner', 'vec2').y
    const spread = h.mul(mix(float(wide), float(0.75), stalk).mul(low.mul(0.6).add(1)))
    // Leaning 10–25° at the tip, more often down the wind, and curved
    const lean = vec2(sin(q.x.mul(6.283)), cos(q.x.mul(6.283))).mul(q.z.mul(0.26).add(0.14)).add(vec2(-0.07, 0.09)).mul(h).mul(t.mul(t).mul(0.65).add(t.mul(0.35)))
    const local = vec3(v.x.mul(c).add(v.z.mul(s)).mul(spread).add(lean.x), v.y.mul(h).mul(t.mul(-0.1).add(1)).sub(h.mul(0.09).add(0.01)), v.z.mul(c).sub(v.x.mul(s)).mul(spread).add(lean.y))
    const wind = (time) => {
      const along = at.y.mul(0.78).sub(at.x.mul(0.62)), gust = sin(time.mul(0.9).sub(along.mul(0.19))).mul(0.5).add(sin(time.mul(0.37).sub(along.mul(0.05))).mul(0.5)).add(1.2), k = t.mul(t).mul(h).mul(gust)
      return vec3(-0.62, 0, 0.78).mul(k.mul(0.05)).add(vec3(sin(time.mul(3.1).add(turn)), 0, cos(time.mul(2.7).add(turn.mul(1.7)))).mul(k.mul(0.022)))
    }
    const now = wind(this.time).toVar(), place = p0.add(local).add(now).toVar()
    m.positionNode = place
    // The blades take their tone from the ground they stand on, their feet its colour.
    const tint = mix(vec3(0.94, 0.86, 0.68), vec3(0.74, 0.82, 0.62), turf.y).mul(color.dot(vec3(0.33)).div(0.24).clamp(0.72, 1.25)).mul(r.z.mul(0.34).add(0.83))
    m.colorNode = bladeColor(this.maps, { corner: attribute('corner', 'vec2'), look, place, foot: p0, tint, root: turfColor(color, turf, shade), shade, back: wind(this.before).sub(now), name: 'g' })
    const mesh = new THREE.Mesh(g, m)
    mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false
    mesh.renderOrder = 4
    mesh.name = 'grass'
    scene.add(mesh)
    return { mesh, g, blocks: blocks.array, size: gap * SIDE, to, up }
  }

  update(dt) {
    this.before.value = this.time.value
    this.time.value += Math.min(dt, 0.1)
    const { camera, heights } = this.world, { x, y, z } = camera.position, up = y - heights.at(x, z), { frustum, m4, sphere } = this
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    for (const { mesh, g, blocks, size, to, up: top } of this.rings) {
      let n = 0
      if (up < top)
        for (let j = Math.floor((z - to) / size); j <= Math.floor((z + to) / size); j++)
          for (let i = Math.floor((x - to) / size); i <= Math.floor((x + to) / size); i++) {
            const a = (i + 0.5) * size, b = (j + 0.5) * size
            if (n >= blocks.length || Math.hypot(a - x, b - z) > to + size * 0.71) continue
            sphere.center.set(a, heights.at(a, b) + 0.3, b)
            sphere.radius = size * 0.76 + 0.8
            if (frustum.intersectsSphere(sphere)) blocks[n++].set(i * SIDE, j * SIDE, 0, 0)
          }
      mesh.visible = n > 0
      g.instanceCount = n * SIDE * SIDE
    }
  }
}

/**
 * Colour and light of blades on cards, for grass and for the weeds of litter.js. corner: place on the card, 0..1; look: layer of the picture;
 * place, foot: the corner and the foot of the plant in the world; tint: tone; root: what the foot fades into; shade: how much of the sky trees hide;
 * back: metres from here to where the corner was in the last frame.
 */
export function bladeColor({ twigA, twigN }, { corner, look, place, foot, tint, root, shade = float(0), back = null, name }) {
  // Light is worked out at the corners: tufts are small, and thousands of them lie over each other.
  const sky = openSky(foot).mul(shade.mul(-0.5).add(1)).toVar(), sunV = sunAt(place.add(u.sunDir.mul(0.12)))
  const uvV = corner.toVarying(name + 'C'), info = vec3(look, sunV, sky).toVarying(name + 'I'), backV = back?.toVarying(name + 'B')
  const ambientV = skyIrradiance(vec3(0, 1, 0)).mul(sky).add(u.sunColor.mul(0.075).add(0.1).mul(sky.oneMinus())).toVarying(name + 'E')
  const tintV = vec4(tint, fract(foot.x.mul(0.731).add(foot.z.mul(0.417)))).toVarying(name + 'T'), rootV = root.toVarying(name + 'R')
  return Fn(() => {
    const L = int(info.x.add(0.5)), tex = vec2(uvV.x, uvV.y.oneMinus()), A = twigA.sample(tex).depth(L).toVar()
    Discard(A.a.lessThan(noise(5).sub(0.5).mul(0.5).add(0.5)))
    const B = twigN.sample(tex).depth(L), p = positionWorld, view = normalize(cameraPosition.sub(p)), face = normalize(cross(dFdx(p), dFdy(p))).toVar()
    face.mulAssign(dot(face, view).lessThan(0).select(float(-1), float(1)))
    // Blades stand in all directions, so a meadow is lit almost like the ground beneath it.
    const n = normalize(mix(bump(face, p, uvV, B.rg, 1), vec3(0, 1, 0), 0.62)).toVar(), deep = smoothstep(0, 0.6, uvV.y).toVar()
    velocityOut.assign(backV ? motion(p, backV) : motion(p))
    restlessOut.assign(waving(p))
    // In one tuft some blades are still green, some dry, some grey from last year.
    const blade = noiseMap.sample(vec2(uvV.x.mul(0.23).add(tintV.w.mul(5.3)), tintV.w.mul(3.7).add(uvV.y.mul(0.012)))).level(0)
    const own = mix(vec3(0.7, 0.8, 0.62), vec3(1.2, 1.1, 0.98), smoothstep(0.34, 0.66, blade.r)).mul(blade.g.mul(0.5).add(0.75))
    const albedo = mix(rootV, A.rgb.mul(tintV.rgb).mul(own), smoothstep(0, 0.42, uvV.y).mul(0.85).add(0.15)).toVar()
    // Sun on the blades, and through them when one looks towards it
    const facing = dot(n, u.sunDir).max(0), through = dot(view, u.sunDir).negate().max(0).pow(3).mul(0.6).add(0.14).mul(B.b)
    const sun = albedo.mul(u.sunColor).mul(facing.add(vec3(0.95, 1, 0.55).mul(through))).mul(info.y).mul(deep.mul(0.6).add(0.4)).div(Math.PI)
    const ambient = albedo.mul(ambientV).mul(deep.mul(0.62).add(0.38)).div(Math.PI).toVar()
    ambientOut.assign(ambient)
    normalOut.assign(vec4(cameraViewMatrix.mul(vec4(n, 0)).xyz.mul(0.5).add(0.5), 0.9))
    return vec4(sun.add(ambient), 1)
  })()
}
