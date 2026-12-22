import {
  PI,
  abs,
  sin,
  cos,
  box,
  arch,
  patch,
  floor,
  place,
  cyl,
  ring,
  block,
  galleryObstacles,
  region,
} from './geometry'
import { marble, verde, pearl, porphyry, flooring, mosaic, braid, gold } from './materials'
import { galleryInlay } from './inlay'
import { revet } from './entrance'
import { cross, hanging } from './details'

// Same pitch as the five upper arches on each exedra. The deck follows
// their chords all the way to the end pier. UVs stay continuous round turns.
function deck(s) {
  function strip(x0, z0, x1, z1) {
    for (const [mat, y] of [
      [flooring, 11],
      [marble, 10.34],
    ]) {
      patch(mat, 1, 1, (u, v) => {
        const edge = x0 + v * (x1 - x0),
          x = s * (edge + u * (33.86 - edge)),
          z = z0 + v * (z1 - z0)
        return mat === flooring ? [x, y, z, x + y * 0.63, -z + y * 1.23] : [x, y, z, x, z]
      })
    }
    patch(marble, 1, 1, (u, v) => [
      s * (x0 + (x1 - x0) * u),
      10.34 + 0.66 * v,
      z0 + (z1 - z0) * u,
      u * 3.25,
      v * 0.66,
    ])
  }
  strip(15.71, -13.65, 15.71, 13.65)
  for (const end of [-1, 1]) {
    strip(18.15, end * 13.65, 18.15, end * 17.6)
    let x = 18.15,
      z = 17.6
    for (let j = 1; j <= 5; j++) {
      const a = (j * PI) / 10,
        u = 7.77 + 10.38 * cos(a),
        v = 17.6 + 10.38 * sin(a)
      strip(x, z * end, u, v * end)
      x = u
      z = v
    }
    strip(x, z * end, x, end === 1 ? 31.66 : -31.41)
  }

  // Inlaid stone bands carry through the side arcades. Small discs mark the
  // transverse axis where there is an unobstructed view into the nave.
  for (const [x, w] of [
    [20.77, 0.18],
    [24.58, 0.32],
    [32, 0.23],
  ]) {
    floor(verde, s * x, 11.009, 0, w, 62.55)
    floor(porphyry, s * (x + 0.21), 11.01, 0, 0.085, 62.55)
  }
  for (let j = -3; j <= 3; j++) {
    const z = 8.73 * j
    floor(verde, s * 28.33, 11.012, z - 4.364, 7.63, 0.169)
    if (j % 2 === 0) {
      place(s * 28.4, 11.016, z, 0, () => galleryInlay(z + s))
      hanging(s * 28.35, 14.9, z, 22.27, 0.67, 9)
    } else {
      hanging(s * 22.09, 15.09, z, 22.27, 0.51, 8)
    }
  }
  // Return walls at the two towers, beside the outermost open west bay.
  const x = s * 29.86
  block(s < 0 ? -30.76 : x, 34.63, 7.94, 7.93, galleryObstacles)
  block(x, 30.69, 7.98, 0.77, galleryObstacles)
  box(marble, x, 16.68, 30.69, 7.88, 11.34, 0.44)
  place(x, 11, 30.44, PI, () => {
    for (const dx of [-1.89, 1.89]) revet(dx, 0.14, 0, 3.71, 7, porphyry)
    box(braid, 0, 7.43, 0, 7.76, 0.42, 0.12)
  })
  for (let i = -5; i <= 5; i++)
    place(s * 32.62, 11, i * 5.71, (-s * PI) / 2, () => {
      for (const a of [-1, 1]) revet(a * 2.4, 0.08, 0, 0.899, 6.87, i % 2 ? porphyry : verde)
      box(verde, 0, 0.21, 0, 5.71, 0.42, 0.19)
      box(marble, 0, 0.84, 0, 5.71, 0.13, 0.16)
    })
}

// A web of a groin vault starts at a capital. Half-ellipses run from that
// springing point to the midpoint of each rib and to the central boss.
// This also works for the fan of short bays above a curved colonnade.
function groin(posts, x, z, top, upper) {
  const r = upper ? 0.616 : 0.45
  for (let i = 0; i < posts.length; i++) {
    const a = posts[i],
      b = posts[(i + 1) % posts.length]
    const mx = (a[0] + b[0]) / 2,
      mz = (a[2] + b[2]) / 2
    const width = Math.hypot(a[0] - mx, a[2] - mz)
    const d = Math.hypot(x - mx, z - mz)
    for (const [px, py, pz] of [a, b]) {
      patch(mosaic, 4, 16, (u, v) => {
        const angle = (v * PI) / 2,
          k = cos(angle),
          t = 1 - k
        const endX = x + (mx - x) * u,
          endZ = z + (mz - z) * u
        const y = py + (top - py - 0.09 * u) * sin(angle)
        return [px * k + endX * t, y, pz * k + endZ * t, (1 - v) * width * 1.49, d * t * u]
      })
    }
    const [ax, ay, az] = a,
      dx = ax - x,
      dz = az - z,
      l = Math.hypot(dx, dz)
    patch(braid, 16, 1, (u, v) => {
      const angle = 0.066 + u * (PI / 2 - 0.066),
        t = cos(angle),
        q = (v - 0.5) * 0.156
      return [
        x + dx * t + (q * dz) / l,
        ay + (top - ay) * sin(angle) - 0.068,
        z + dz * t - (q * dx) / l,
        u * l * 1.25,
        v * 0.156,
      ]
    })
  }
  ring(braid, x, top - 0.27, z, r + 0.13, 0.19, 0.31, 32)
  cyl(porphyry, x, top - 0.245, z, r - 0.05, 0.241, 32)
  ring(gold, x, top - 0.276, z, r - 0.084, 0.024, 0.045, 32)
}

// The underside of each transverse arch is a little narrower than its
// vault. Its feet bear on the two abaci, even when they differ in height.
function rib(a, b, top) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    length = Math.hypot(dx, dz)
  const nx = dz / length,
    nz = -dx / length
  const w = length / 2 - 0.437
  for (const sign of [-1, 1]) {
    const [x, y, z] = sign < 0 ? a : b
    function curve(u, h, off) {
      const t = (u * PI) / 2,
        s = sin(t)
      const delta = sign * ((w + 0.51 * h) * cos(t) - length / 2)
      return [
        x + (delta * dx) / length + off * nx,
        y + s * (top - y - 0.516 + 0.57 * h),
        z + (delta * dz) / length + off * nz,
        u * w * 1.512,
        off,
      ]
    }
    patch(braid, 16, 1, (u, v) => curve(u, 0, (v - 0.5) * 0.57))
    for (const side of [-1, 1]) {
      patch(marble, 16, 1, (u, v) => {
        const p = curve(u, v, side * 0.285)
        p[4] = 0.54 * v
        return p
      })
      patch(porphyry, 16, 1, (u, v) => {
        const p = curve(u, 0.122 + 0.177 * v, side * 0.297)
        p[4] = v * 0.09
        return p
      })
    }
  }
}

export function aisleVaults(y) {
  const upper = y > 11,
    top = y + 4.45
  const post = (i) => [8.73 * i, y, 24.59]
  const pitch = 27.5 / (upper ? 7 : 5)
  const shaft = (i) => [pitch * i, upper ? 18.09 : 7.32, 15.71]
  const wall = (i) => [Math.sign(i) * [2.855, 14.275, 19.985, 31.405][Math.floor(abs(i))], y, 32.61]
  for (let j = -3; j <= 3; j++) {
    const l = j - 0.5,
      r = j + 0.5
    groin([post(l), post(r), wall(r), wall(l)], (17.46 * j + wall(l)[0] + wall(r)[0]) / 4, 28.61, top, upper)
  }
  for (let i = -3.5; i <= 3.5; i++) {
    const w = wall(i)
    rib(post(i), w, top)
    box(marble, w[0], y - 0.099, 32.41, 1.15, 0.212, 0.9)
    box(braid, w[0], y - 0.297, 32.49, 0.976, 0.19, 0.737)
    box(verde, w[0], y - 0.502, 32.55, 0.882, 0.28, 0.58)
  }
  groin([shaft(-0.5), shaft(0.5), post(0.5), post(-0.5)], 0, 20.84, top, upper)
  for (const s of [-1, 1]) {
    const count = upper ? 5 : 3
    const curve = (i) => {
      const a = (i * PI) / 2 / count
      return [s * (17.6 + 10.38 * sin(a)), upper ? 18.16 : 7.38, 7.77 + 10.38 * cos(a)]
    }
    const arc = Array.from({ length: count + 1 }, (_, i) => curve(i))
    const supports = Array.from({ length: upper ? 4 : 3 }, (_, i) => shaft(s * (i + 0.5)))
    const [p0, p1, p2, p3] = [0.5, 1.5, 2.5, 3.5].map((i) => post(s * i))
    const split = upper ? 2 : 1
    groin([...supports, p1, p0], s * 8.73, 20.54, top, upper)
    groin([supports.at(-1), ...arc.slice(0, split + 1), p2, p1], s * 17.46, 21.32, top, upper)
    groin(
      [...arc.slice(split), [30.83 * s, upper ? 18.16 : 7.38, 8.55], p3, p2],
      s * 27.71,
      19.74,
      top,
      upper,
    )
    rib(p0, supports[0], top)
    rib(p1, supports.at(-1), top)
    rib(p2, arc[split], top)
  }
}

export function imperialMosaic(x) {
  // On the east wall of the south gallery. Myrabella's CC0 photograph
  // preserves the inscriptions and losses of the surviving mosaic.
  place(x, 11, -31.31, 0, () => {
    box(mosaic, 0, 5.53, 0, 5.31, 10.86, 0.122)
    box(verde, 0, 0.84, 0.069, 5.297, 1.68, 0.15)
    box(pearl, 0, 1.72, 0.14, 5.31, 0.22, 0.37)
    box(braid, 0, 3.64, 0.092, 4.62, 3.92, 0.12)
    patch(['zoe', 0xffffff], 1, 1, (u, v) => [4.08 * (u - 0.5), 1.94 + 3.4 * v, 0.169, u, v])
    for (const s of [-1, 1]) {
      box(gold, s * 2.07, 3.64, 0.171, 0.06, 3.49, 0.071)
      box(gold, 0, 3.64 + 1.725 * s, 0.171, 4.08, 0.05, 0.071)
    }
    arch(braid, 0, 5.67, 0.099, 2.21, 0.27, 0.13)
    cross(0, 5.83, 0.192, 1.64, porphyry)
  })
}

export function promenade() {
  region('promenade')
  for (const s of [-1, 1]) {
    deck(s)
    place(0, 0, 0, (s * PI) / 2, () => aisleVaults(17.76))
  }
}
