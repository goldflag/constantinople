import { galleryHeight, rise } from './ramp'
import { obstacles, galleryObstacles } from './geometry'

// X, Z, yaw and elevation, in metres and radians. All views use the same
// pedestrian camera; a shortcut never changes the walkable scene.
export const places = [
  {
    name: 'West Atrium',
    at: [7.3, 87.8, -0.147, 0.218],
    note: 'The grey veins in the west front belong to marble from the island of Proconnesos. A few panels survive below the gallery windows. How much of the facing remained in 1050 is uncertain. Walk past the fountain to enter.',
  },
  {
    name: 'The Fountain',
    at: [5.2, 78.1, -0.713, 0.094],
    note: 'Visitors could wash at the fountain before entering the church. Written accounts tell us about the water in this lost courtyard. The shape of the basin, its ornament and the planting are conjectural.',
  },
  {
    name: 'South Terrace',
    at: [49, 81.7, -0.558, 0.272],
    note: 'Turn toward the parapet for a view of the Sea of Marmara. The precinct lay close to the imperial and patriarchal palaces. The market, chapel and skyline here imagine a street in the medieval capital.',
  },
  {
    name: 'Imperial Gate',
    at: [0, 37.27, 0, 0.64],
    note: 'Look above the central doorway for an emperor kneeling before Christ, often identified as Leo VI. The central entrance was reserved for imperial use. To reach the gallery, go to the north end of the outer hall.',
  },
  {
    name: 'The Nave',
    at: [4.1, 24.7, -0.157, 0.316],
    note: 'Green columns line the nave and red porphyry marks its curved corners. Climb the central steps to the ambo, a platform for readings. A passage called the solea connects it to the sanctuary.',
  },
  {
    name: 'Great Dome',
    at: [-3.3, 8.6, 0.31, 1.18],
    note: 'Forty windows circle the base of the dome, some 31 metres across. Follow the four great arches into the curved triangular pendentives that carry it. A mosaic from Daphni stands in for the lost image of Christ overhead.',
  },
  {
    name: 'Omphalion',
    at: [9.12, -3.34, 0.015, -0.51],
    note: 'The Omphalion is a pavement associated with imperial ceremony. Look at the small triangles between the coloured stones and the pale marble rings. This way of fitting cut stone together is called opus sectile.',
  },
  {
    name: 'Sanctuary',
    at: [-3.62, -10.9, 0.18, 0.482],
    note: 'Above the altar, the Virgin and Child look out from the apse. The mosaic was dedicated in 867. The open screen, curtains and altar canopy follow descriptions of Byzantine worship, with their details reconstructed.',
  },
  {
    name: 'Side Aisles',
    at: [-22.1, 8.8, 1.19, 0.2],
    note: 'Lower vaults and close-set columns make the side aisles feel more enclosed. Look between the columns to see how the side chapels and galleries connect visually with the great central space.',
  },
  {
    name: 'West Gallery',
    level: 'gallery',
    at: [0, 32.85, 0, 0.06],
    note: 'The upper promenade wraps around three sides of the nave. Facing the apse, walk left for the north gallery or right for the south. Turn through the outer arches at either end. The ramp at the northwest corner leads back down.',
  },
  {
    name: 'North Gallery',
    key: 'N',
    level: 'gallery',
    at: [-16.297, 7.87, 1.092, -0.18],
    note: 'Look down between the green columns to see the ambo and the pavement below. Follow the railing west to reach the ramp and the south gallery. Both arms of the promenade end beside the sanctuary.',
  },
  {
    name: 'South Gallery',
    key: 'P',
    level: 'gallery',
    at: [12.89, 27.45, -0.573, 0.005],
    note: 'The imperial family used the south gallery during services. Turn right into the aisle, then walk east past the great pier to find Christ flanked by Constantine IX and Zoe. The missing pieces at the foot of the mosaic reflect its condition today.',
  },
]
export function placeKey(index) {
  return places[index].key ?? String((index + 1) % 10)
}
export function shortcutIndex(code) {
  return places.findIndex((_, index) => code === (places[index].key ? 'Key' : 'Digit') + placeKey(index))
}
// The ramp has its own note but no jump target mid-slope.
export function locationInfo(zone, lane = 0) {
  if (zone !== -1) return places[zone]
  return {
    name: 'Gallery Ramp',
    note:
      'You’re on slope ' +
      (lane + 1) +
      ' of 6, counting from the ground floor. Follow the rising floor and turn at each landing to reach the west gallery. Follow the descent to return to the entrance hall.',
  }
}
export function locationAt(x, z, level) {
  if (level === 'ramp') return -1
  if (level === 'gallery') return z >= 31.53 ? 9 : x < 0 ? 10 : 11
  if (z > 45.7) {
    if (x > 30.1) return 2
    if (Math.hypot(x, z - 72.5) < 8.1) return 1
    return 0
  }
  if (z > 30.72) return 3
  if (Math.abs(x) > 15.35) return 8
  if (Math.hypot(x - 9.2, z + 8.3) < 5.21) return 6
  if (z < -10.1) return 7
  if (Math.hypot(x, z) < 11.7) return 5
  return 4
}
export function floorLevel(x, z, level, lane) {
  if (level === 'gallery') return galleryHeight
  if (level === 'ramp') {
    const t = Math.max(0, Math.min(1, (-x - 29.83) / 8.86))
    return rise * (lane + (lane % 2 ? 1 - t : t))
  }
  if (z > 49.63) return Math.max(-0.85, (49.63 - z) * 0.381)
  // Smooth the stair profiles at the camera rather than snapping to each tread.
  const ambo = Math.abs(z - 1.74)
  if (Math.abs(x) < 0.84 && ambo < 5.1) return Math.min(1.92, (5.1 - ambo) * 0.58)
  if (Math.abs(x) < 8.34 && z < -14.97) {
    if (z < -31.59) return 0.415 + Math.max(0, Math.min(1.44, (Math.hypot(x, z + 31.59) - 3.27) * 0.586))
    return Math.min(0.415, (-14.97 - z) * 0.61, (8.34 - Math.abs(x)) * 0.9)
  }
  return 0
}
const radius = 0.32
function onRamp(p) {
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
  const n = p.lane
  p.x = Math.max(-41.17, p.x)
  p.z = clamp(p.z, 33.44, 42.99)
  if (p.x < -39.05) {
    p.lane = n - (n % 2) + (p.z < 38.12 ? 1 : 0)
  } else if (p.x > -29.45 && n !== 0 && n !== 5) {
    p.lane = n + (n % 2 ? 1 : 0) - (p.z < 38.12 ? 1 : 0)
    p.x = Math.min(p.x, -27.75)
  } else {
    p.z = n % 2 ? Math.min(p.z, 36.37) : Math.max(p.z, 39.94)
    if (p.x > -27.5) {
      p.z = clamp(p.z, n === 5 ? 33.85 : 40.26, n === 5 ? 36.17 : 42.61)
      if (p.x > -26.45) p.level = n === 5 ? 'gallery' : 'ground'
    }
  }
}
export function collide(player) {
  if (player.level === 'ramp') return onRamp(player)
  if (
    player.x < -26.46 &&
    player.x > -28 &&
    ((player.level === 'ground' && player.z > 40.23 && player.z < 42.65) ||
      (player.level === 'gallery' && player.z > 33.8 && player.z < 36.2))
  ) {
    player.lane = player.level === 'gallery' ? 5 : 0
    player.level = 'ramp'
    return onRamp(player)
  }
  const gallery = player.level === 'gallery'
  const solids = gallery ? galleryObstacles : obstacles
  // Resolve a walking circle against cylinders and oriented boxes. Two passes
  // let the viewer slide at corners instead of sticking to an edge.
  for (let pass = 0; pass < 2; pass++) {
    for (const b of solids) {
      const x = player.x - b.x,
        z = player.z - b.z
      if (b.r !== undefined) {
        const r = radius + b.r
        if (x * x + z * z >= r * r) continue
        const m = r / Math.max(0.0001, Math.hypot(x, z))
        player.x = b.x + x * m
        player.z = b.z + z * m
      } else {
        if (Math.abs(x) > b.a + b.b + radius || Math.abs(z) > b.a + b.b + radius) continue
        const u = x * b.c - z * b.s,
          v = z * b.c + x * b.s
        const dx = b.a + radius - Math.abs(u),
          dz = b.b + radius - Math.abs(v)
        if (dx <= 0 || dz <= 0) continue
        if (dx < dz) {
          const m = u < 0 ? -dx : dx
          player.x += m * b.c
          player.z -= m * b.s
        } else {
          const m = v < 0 ? -dz : dz
          player.x += m * b.s
          player.z += m * b.c
        }
      }
    }
    if (gallery) {
      player.x = Math.max(-32.05, Math.min(32.05, player.x))
      player.z = Math.max(-30.68, Math.min(37.01, player.z))
      // Leave an opening at the north end of the west gallery for the ramp.
      if (player.z > 33.8 && player.z < 36.2) player.x = Math.max(-26.46, player.x)
      continue
    }
    // Keep the walker on the paved side of the enclosing walls.
    if (player.z > 45.5) {
      player.x = Math.max(
        -29.01,
        Math.min(player.x, (player.z > 69.83 && player.z < 79.7) || player.x > 30 ? 58.78 : 29.01),
      )
      if (player.x > 30) player.z = Math.max(51.94, Math.min(93.79, player.z))
      else player.z = Math.min(player.z, 105.65)
    } else {
      const w = player.z > 30.97 ? 26.46 : 32.15
      player.x = Math.min(w, Math.max(-w, player.x))
    }
    player.z = Math.max(player.z, -36.69)
  }
}
export function move(player, forward, right, dt, speed) {
  const norm = Math.max(1, Math.hypot(forward, right))
  const s = Math.sin(player.yaw),
    c = Math.cos(player.yaw)
  const dx = ((s * forward + c * right) * speed * dt) / norm,
    dz = ((-c * forward + s * right) * speed * dt) / norm
  const n = Math.ceil(Math.hypot(dx, dz) / 0.14)
  for (let k = 0; k < n; k++) {
    player.x += dx / n
    player.z += dz / n
    collide(player)
  }
}
