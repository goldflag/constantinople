// Clouds of a fine late-summer afternoon: heaps of cumulus some 1200 m up that drift with the north-easterly wind, and thin ice cloud far above them.
// How much of it there was on any day around 1000 nobody knows; this is the usual sky of the season, a little under a quarter of it covered.
//
// The air with its clouds is one piece that repeats every 24.6 km and moves as a whole. From it come two pictures:
//   shade: how much sunlight passes on the way to each spot of the ground, drawn once. shading.js looks it up shifted by the wind (cloudShade).
//   dome:  the clouds as seen by the visitor, premultiplied, a = how much of the sky they hide. It is marched ray by ray, a few tiles per frame, into the
//          layer that nobody looks at, and shown when it is complete, a little less than once a second. In between the shown one is shifted by what the wind and the
//          visitor have moved since (cloudsAt), so that nothing jumps.
// Plain WebGPU compute like waves.js, about 0.4 ms per frame (some 30 ms for a whole sky, spread over 80 frames).
import * as THREE from 'three/webgpu'
import { CLOUD_BASE, CLOUD_TILE, SUN, cloudMap, shadeMap, u } from '../engine/shading.js'

const SIZE = 1536, TILE = 128, FRAMES = 80, SLOTS = 40, SHADE = 1024, SHAPE = 128, MAP = 1024, TALL = 1500
const WIND = [-6.8, 4.2], HIGH_WIND = [15, 6] // metres per second, towards; higher up it blows from the west
/** Where the clouds stand at the start: the visitor's first minutes at the Augustaion are sunny. */
const START = [1584, 4752]

const common = /* wgsl */ `
const P = ${CLOUD_TILE}.0; const BASE = ${CLOUD_BASE}.0; const TALL = ${TALL}.0; const PI = 3.14159265;
struct Frame { eye: vec3f, haze: f32, drift: vec2f, high: vec2f, sun: vec3f, layer: u32, light: vec3f, turn: f32, tile: vec2u, size: f32, pad: f32 };
fn mix3(v: vec3u) -> vec3u {
  var q = v * 1664525u + 1013904223u;
  q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y;
  q = q ^ (q >> vec3u(16u));
  q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y;
  return q;
}
fn rnd(c: vec3i, period: vec3i, salt: u32) -> vec3f { return vec3f(mix3(vec3u(((c % period) + period) % period) + vec3u(salt, salt * 7u, salt * 13u)) & vec3u(0xffffffu)) / 16777215.0; }
fn fade(t: vec3f) -> vec3f { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// Gradient noise, about -1..1, repeats after "period" cells
fn soft(p: vec3f, period: vec3i, salt: u32) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p); let w = fade(f);
  var s = 0.0;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1); let g = rnd(i + o, period, salt) * 2.0 - 1.0; let q = vec3f(o);
    let m = mix(1.0 - w, w, q);
    s += dot(g, f - q) * m.x * m.y * m.z;
  }
  return s * 1.4;
}
// Distance to the nearest of the scattered points, turned round: 1 on a point, about 0 far from all. Round heads with creases between them.
fn heads(p: vec3f, period: i32, salt: u32) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p);
  var d = 9.0;
  for (var z = -1; z < 2; z++) { for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) {
    let o = vec3i(x, y, z); let q = vec3f(o) + rnd(i + o, vec3i(period), salt) - f;
    d = min(d, dot(q, q));
  } } }
  return max(1.0 - sqrt(d), 0.0);
}
`
/** The mass of the cumulus: r swellings of all sizes, b and a how the rising air leans to one side and the other. g: spare. */
const shapeCode = common + /* wgsl */ `
fn lean(p: vec3f, salt: u32) -> f32 { return clamp(0.5 + soft(p * 5.0, vec3i(5), salt) * 0.36 + soft(p * 11.0, vec3i(11), salt + 1u) * 0.2, 0.0, 1.0); }
@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / ${SHAPE}.0;
  let bend = vec3f(soft(p * 4.0, vec3i(4), 1u), soft(p * 4.0, vec3i(4), 2u), soft(p * 4.0, vec3i(4), 3u)) * 0.06;
  let q = p + bend;
  let big = heads(q * 5.0, 5, 11u) * 0.56 + heads(q * 11.0, 11, 12u) * 0.32 + heads(q * 23.0, 23, 13u) * 0.12;
  let loose = soft(p * 6.0, vec3i(6), 14u) * 0.5 + soft(p * 13.0, vec3i(13), 15u) * 0.3 + soft(p * 27.0, vec3i(27), 16u) * 0.2;
  textureStore(out, id, vec4f(clamp((big - 0.15) * 0.95 + loose * 0.55 + 0.17, 0.0, 1.0), 0.0, lean(p, 41u), lean(p, 43u)));
}`
/** What eats into the edge, 0 to 1: r between round billows, g between torn fibres. */
const frayCode = common + /* wgsl */ `
@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / ${SHAPE}.0;
  let bend = vec3f(soft(p * 4.0, vec3i(4), 1u), soft(p * 4.0, vec3i(4), 2u), soft(p * 4.0, vec3i(4), 3u));
  let whirl = vec3f(soft(p * 9.0, vec3i(9), 4u), soft(p * 9.0, vec3i(9), 5u), soft(p * 9.0, vec3i(9), 6u));
  let round = heads(p * 5.0 + bend * 0.3, 5, 21u) * 0.42 + heads(p * 11.0, 11, 22u) * 0.33 + heads(p * 24.0, 24, 23u) * 0.25;
  let q = p + bend * 0.11 + whirl * 0.05;
  var thread = 0.0; var a = 0.5;
  for (var k = 0; k < 4; k++) { let n = array<i32, 4>(4, 9, 19, 39)[k]; thread += a * abs(soft(q * f32(n), vec3i(n), 31u + u32(k))) * 2.1; a *= 0.62; }
  textureStore(out, id, vec4f(clamp(1.12 - round * 1.75, 0.0, 1.0), clamp(thread * 0.95, 0.0, 1.0), 0.0, 1.0));
}`
/** r: height of the cumulus over each spot as a share of TALL, below 0 between them. g: size of the cloud it belongs to. b: ice cloud. */
const mapCode = common + /* wgsl */ `
@group(0) @binding(0) var out: texture_storage_2d<rgba16float, write>;
fn flat(p: vec2f, period: i32, salt: u32) -> f32 { return soft(vec3f(p * f32(period), 0.5), vec3i(period), salt); }
fn join(a: vec2f, b: vec2f) -> vec2f { // the higher one, with a rounded valley between them
  let k = 0.09; let h = clamp(0.5 + 0.5 * (a.x - b.x) / k, 0.0, 1.0);
  return mix(b, a, h) + vec2f(k * h * (1.0 - h), 0.0);
}
/** Clouds stand in loose groups, drawn out along the wind, with wide clear air between them: 0 there, 1 in the middle of a group. */
fn group(p: vec2f) -> f32 {
  let n = 5; let cell = P / f32(n); let i = vec2i(floor(p / cell)); var g = 0.0;
  for (var y = -2; y < 3; y++) { for (var x = -2; x < 3; x++) {
    let c = i + vec2i(x, y); let a = rnd(vec3i(c, 0), vec3i(n), 77u); let b = rnd(vec3i(c, 1), vec3i(n), 78u);
    if (a.z > 0.7) { continue; }
    let o = p - (vec2f(c) + 0.1 + 0.8 * a.xy) * cell; let turn = 2.59 + (b.z - 0.5) * 1.1; let r = mix(1500.0, 4000.0, b.x);
    let w = vec2f(o.x * cos(turn) + o.y * sin(turn), (o.y * cos(turn) - o.x * sin(turn)) * 1.7) / r;
    g = max(g, exp(-dot(w, w) * 0.7) * mix(0.6, 1.0, b.y));
  } }
  return g;
}
fn herd(q: vec2f, cells: i32, salt: u32, share: f32, r0: f32, r1: f32, t0: f32, t1: f32, alone: f32) -> vec2f {
  let cell = P / f32(cells); let g = q / cell; let i = vec2i(floor(g));
  var best = vec2f(-0.5, 0.0);
  for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) {
    let c = i + vec2i(x, y); let a = rnd(vec3i(c, 0), vec3i(cells), salt); let b = rnd(vec3i(c, 1), vec3i(cells), salt + 40u);
    let at = (vec2f(c) + a.xy) * cell;
    let g = group(at);
    if (a.z > share * g + alone) { continue; }
    // Few are big, and the biggest stand in the middle of their group.
    let k = b.x * b.x * (0.35 + 0.65 * g); let r = mix(r0, r1, k); let t = mix(t0, t1, k * 0.65 + b.y * b.y * 0.35) / TALL;
    let turn = b.z * 6.283; let o = q - at; let w = vec2f(o.x * cos(turn) + o.y * sin(turn), (o.y * cos(turn) - o.x * sin(turn)) * 1.45);
    let d = dot(w, w) / (r * r);
    best = join(best, vec2f(max(t * (1.0 - d * mix(1.0, d, 0.65)), -0.5), t));
  } }
  return best;
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec2f(id.xy) + 0.5) / ${MAP}.0;
  let bend = vec2f(flat(p, 11, 31u), flat(p, 11, 32u)) * 420.0 + vec2f(flat(p, 34, 33u), flat(p, 34, 34u)) * 130.0;
  let q = p * P + bend;
  let c1 = herd(q, 13, 101u, 1.55, 620.0, 2000.0, 330.0, 700.0, 0.0);
  let c2 = herd(q, 25, 102u, 0.8, 320.0, 760.0, 210.0, 460.0, 0.012); let c3 = herd(q, 47, 103u, 0.3, 170.0, 330.0, 120.0, 220.0, 0.006);
  var c = join(c1, c2);
  // Towers grow where the cloud below them is widest.
  let tower = herd(q, 28, 104u, 1.2, 330.0, 700.0, 120.0, 820.0, 0.0);
  c.x += max(tower.x, 0.0) * smoothstep(0.1, 0.36, c.x) * 0.7;
  c = join(c, c3);
  // Ice cloud: long fibres that the wind has combed, in a few fields.
  let w = p + vec2f(flat(p, 3, 51u), flat(p, 3, 52u)) * 0.05 + vec2f(flat(p, 9, 53u), flat(p, 9, 54u)) * 0.012;
  var fibre = 0.0; var a = 0.5;
  for (var k = 0; k < 5; k++) { // stretched along the wind: whole numbers of cells keep it seamless
    let f = i32(1u << u32(k)); let s = soft(vec3f(w * vec2f(f32(3 * f), f32(10 * f)), 0.5), vec3i(3 * f, 10 * f, 99), 60u + u32(k));
    fibre += a * (1.0 - abs(s) * 1.7); a *= 0.52;
  }
  let field = smoothstep(0.05, 0.75, flat(p, 3, 71u) + flat(p, 7, 72u) * 0.5);
  let ice = field * smoothstep(0.5, 1.05, fibre);
  textureStore(out, id.xy, vec4f(c, ice, 1.0));
}`
/** How far it is from each spot to the nearest cloud, metres: r to any, g and b to those that reach above HIGH[0] and HIGH[1]. Rays leap over the clear air. */
const HIGH = [380, 760], GAPS = 256
const gapCode = common + /* wgsl */ `
@group(0) @binding(0) var map: texture_2d<f32>;
@group(0) @binding(1) var out: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  const N = 24; let step = ${MAP / 256}; let cell = P / ${GAPS}.0;
  var near = vec3f(f32(N) * cell);
  for (var y = -N; y <= N; y++) { for (var x = -N; x <= N; x++) {
    let d = length(vec2f(vec2i(x, y))) * cell;
    if (d >= near.z) { continue; }
    for (var k = 0; k < 4; k++) {
      let at = (vec2i(id.xy) + vec2i(x, y)) * step + vec2i(k & 1, k >> 1) * (step / 2);
      let c = textureLoad(map, (at + ${MAP * 4}) % ${MAP}, 0).rg; let top = (c.x + 0.2 + 0.25 * c.y) * TALL;
      if (top > 0.0) { near.x = min(near.x, d); }
      if (top > ${HIGH[0]}.0) { near.y = min(near.y, d); }
      if (top > ${HIGH[1]}.0) { near.z = min(near.z, d); }
    }
  } }
  textureStore(out, id.xy, vec4f(near - cell * 1.5, 0.0));
}`
const density = /* wgsl */ `
const LEAN = 130.0; const SHELL = 0.09;
/**
 * x: above 0 inside a cloud, down to -SHELL in the thin veils around it. y: light taken away per metre.
 * p: x and z in the frame of the drifting air, y above the base of the clouds. wide: metres that the sample stands for. far: 0 near by, 1 where only the largest are left, flat and hazy.
 */
fn body(p: vec3f, wide: f32, fine: bool, far: f32) -> vec2f {
  let n = textureSampleLevel(shape, rep, p / 3072.0, log2(max(wide / 24.0, 1.0)));
  let c = textureSampleLevel(map, rep, (p.xz + (n.ba - 0.5) * 2.0 * LEAN) / P, 0.0).rg;
  let h = p.y / TALL * (1.0 + far * 0.9);
  // Swellings only change a cloud that is there: outside its outline they add nothing, so that no crumbs float in the air.
  let swell = (n.r - 0.5) * (0.12 + 0.6 * c.y);
  var s = c.x - far * 0.1 - h + select(swell, swell * smoothstep(-0.03, 0.12, c.x), swell > 0.0);
  let top = smoothstep(0.35, 0.95, h / max(c.x, 0.06)) * smoothstep(0.1, 0.24, c.y); // 1 on the rising heads, 0 on the flanks, the floor and all that is small
  if (s < -SHELL) { return vec2f(s, 0.0); }
  var veil = 0.0;
  if (fine) {
    let f = textureSampleLevel(fray, rep, p * vec3f(1.0, 1.25, 1.0) / 940.0, log2(max(wide / 7.3, 1.0))).rg;
    // Thin veils trail off around the lower half
    veil = smoothstep(-SHELL, 0.05, s) * smoothstep(0.5, 0.12, f.g) * (1.0 - top) * 0.0022;
    s -= mix((f.g - 0.2) * (0.07 + 0.22 * c.y), (f.r - 0.25) * (0.05 + 0.1 * c.y), top) * smoothstep(0.3, 0.02, s);
  } else { s -= (0.015 + 0.04 * c.y) * smoothstep(0.3, 0.02, s); }
  // Crisp where warm air pushes up into the dry, soft and half transparent elsewhere. Small ones are never more than thin.
  let ramp = mix(0.16, 0.05, top); let q = clamp(s / ramp, 0.0, 1.0);
  let floor = smoothstep(0.0, 62.0, p.y - (n.b - 0.5) * 34.0);
  return vec2f(s, (q * q * (1.6 - 0.6 * q) * 0.045 * mix(0.13, 1.0, smoothstep(0.09, 0.27, c.y)) + veil) * floor);
}
`
/** Inside the clouds, once and for all: how much of the sun (r) and of the sky straight above (g) is left, as exp(-depth / 10). */
const LIGHT = [512, 20] // cells along and up
const lightCode = common + /* wgsl */ `
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var rep: sampler;
@group(0) @binding(2) var shape: texture_3d<f32>;
@group(0) @binding(3) var map: texture_2d<f32>;
@group(0) @binding(4) var fray: texture_3d<f32>;
@group(0) @binding(5) var out: texture_storage_3d<rgba8unorm, write>;
${density}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id.xzy) + 0.5) * vec3f(P / ${LIGHT[0]}.0, TALL / ${LIGHT[1]}.0, P / ${LIGHT[0]}.0);
  var sun = 0.0; var up = 0.0; var a = 0.0;
  for (var i = 0; i < 20; i++) {
    let b = a + 36.0 + f32(i) * 5.0; let m = (a + b) * 0.5;
    if (p.y + F.sun.y * m < TALL) { sun += body(p + F.sun * m, 40.0, false, 0.0).y * (b - a); }
    if (p.y + m < TALL) { up += body(p + vec3f(0.0, m, 0.0), 40.0, false, 0.0).y * (b - a); }
    a = b;
  }
  textureStore(out, id, vec4f(exp(-sun * 0.1), exp(-up * 0.1), 0.0, 1.0));
}`
/** Sunlight that arrives below the clouds, for the point of their base plane that the ray passes. */
const shadeCode = common + /* wgsl */ `
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var rep: sampler;
@group(0) @binding(2) var shape: texture_3d<f32>;
@group(0) @binding(3) var map: texture_2d<f32>;
@group(0) @binding(4) var fray: texture_3d<f32>;
@group(0) @binding(5) var out: texture_storage_2d<rgba8unorm, write>;
${density}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let q = (vec2f(id.xy) + 0.5) / ${SHADE}.0 * P; let n = 48; let dh = TALL / f32(n);
  var t = 0.0;
  for (var i = 0; i < n; i++) {
    let h = (f32(i) + 0.5) * dh; let p = vec3f(q.x + F.sun.x / F.sun.y * h, h, q.y + F.sun.z / F.sun.y * h);
    t += body(p, 24.0, true, 0.0).y * dh / F.sun.y;
  }
  // Light finds its way through thin cloud by being scattered forwards.
  textureStore(out, id.xy, vec4f(exp(-t * 0.5), 0.0, 0.0, 1.0));
}`
const domeCode = common + /* wgsl */ `
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var rep: sampler;
@group(0) @binding(2) var shape: texture_3d<f32>;
@group(0) @binding(3) var map: texture_2d<f32>;
@group(0) @binding(4) var out: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(5) var gaps: texture_2d<f32>;
@group(0) @binding(6) var lights: texture_3d<f32>;
@group(0) @binding(7) var fray: texture_3d<f32>;
${density}
fn lobe(g: f32, c: f32) -> f32 { return (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
fn clear(d: vec3f, dist: f32) -> f32 { // the haze of aerial() in shading.js, for one mean colour
  let rise = max(d.y * dist / 1200.0, 0.001);
  return exp(-dist * F.haze * (1.0 - exp(-rise)) / rise * exp(-F.eye.y / 1200.0));
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let cell = id.xy + F.tile; let v = (vec2f(cell) + 0.5) / F.size * 2.0 - 1.0; let r = length(v) / 0.995;
  if (r > 1.05) { textureStore(out, cell, F.layer, vec4f(0.0)); return; }
  let el = max((1.0 - r) * PI / 2.0, 0.006); let side = v / max(length(v), 1e-5) * cos(el); let d = vec3f(side.x, sin(el), side.y);
  let c = dot(d, F.sun);
  // Light that is scattered once goes forwards, what is scattered often goes everywhere (Wrenninge's octaves).
  let once = mix(lobe(-0.2, c), min(lobe(0.82, c), 1.6), 0.45); let twice = mix(lobe(-0.1, c), lobe(0.5, c), 0.5); let often = 1.0 / (4.0 * PI);
  let ahead = smoothstep(0.3, 0.97, c); // towards the sun a broad edge of the cloud shines through
  let above = vec3f(0.37, 0.44, 0.56); let below = vec3f(0.275, 0.285, 0.325);
  var L = vec3f(0.0); var T = 1.0; var way = 0.0; var mass = 0.0;
  let first = (BASE - F.eye.y) / d.y; let last = min((BASE + TALL - F.eye.y) / d.y, 64000.0);
  var t = first;
  let jitter = fract(52.9829189 * fract(dot(vec2f(cell) + F.turn * 5.588238, vec2f(0.06711056, 0.00583715))));
  t += jitter * (4.0 + t * 0.0004);
  for (var i = 0; i < 300 && t < last && T > 0.012; i++) {
    let p = vec3f(F.eye.x + d.x * t - F.drift.x, F.eye.y + d.y * t - BASE, F.eye.z + d.z * t - F.drift.y);
    let step = 12.0 + t * 0.002 + t * t * 5e-8; // inside a cloud
    let g = textureSampleLevel(gaps, rep, p.xz / P, 0.0); let air = select(select(g.r, g.g, p.y > ${HIGH[0]}.0), g.b, p.y > ${HIGH[1]}.0) - LEAN;
    if (air > step) { t += air; continue; }
    let far = smoothstep(9000.0, 30000.0, t); let b = body(p, step * 0.7, t < 20000.0, far);
    if (b.y <= 0.00002) { t += clamp((-b.x - SHELL) * 170.0, step, 80.0 + t * 0.004); continue; }
    // The light that was worked out before knows nothing of the small heads: look once more, close by.
    let q = p + F.sun * 55.0; let into = textureSampleLevel(lights, rep, vec3f(q.x / P, q.z / P, clamp(q.y / TALL, 0.03, 0.97)), 0.0).rg;
    let deep = -10.0 * log(max(into.r, 0.004)) + body(p + F.sun * 26.0, step * 0.7, t < 9000.0, far).y * 34.0;
    let sun = once * (1.0 + 0.5 * ahead) * exp(-deep) + twice * (0.6 + 0.75 * ahead) * exp(-deep * mix(0.35, 0.2, ahead)) + often * (0.42 + 0.3 * ahead) * exp(-deep * 0.1);
    let S = F.light * sun * 1.28 + below * (0.92 + 0.4 * far) * (0.6 + 0.4 * exp(-p.y / 300.0)) + above * (0.2 + 0.5 * pow(into.g, 3.0));
    let left = exp(-b.y * step);
    L += S * T * (1.0 - left);
    way += t * T * (1.0 - left); mass += T * (1.0 - left);
    T *= left;
    t += step;
  }
  let near = select(1.0, clear(d, way / max(mass, 1e-4) * 1.5), mass > 1e-4) * smoothstep(46000.0, 16000.0, first); // the air just below the clouds is moist
  T = max(T - 0.013, 0.0) / 0.987; // the march stops there: the sun must not shine through as a dot
  var hide = (1.0 - T) * near; L *= near;
  // Ice cloud, 8.5 km up
  let far = (8500.0 - F.eye.y) / d.y; let q = F.eye.xz + d.xz * far - F.high;
  let ice = textureSampleLevel(map, rep, q / (P * 1.7), 0.0).b * smoothstep(0.03, 0.3, d.y);
  let veil = (1.0 - exp(-ice * 0.3 / max(d.y, 0.3))) * clear(d, far);
  let glow = F.light * (mix(lobe(0.0, c), min(lobe(0.7, c), 0.9), 0.5) * 1.55) + above * 0.75;
  L += glow * veil * (1.0 - hide); hide = 1.0 - (1.0 - hide) * (1.0 - veil);
  textureStore(out, cell, F.layer, vec4f(L, hide));
}`
const halfShape = /* wgsl */ `
@group(0) @binding(0) var a: texture_3d<f32>;
@group(0) @binding(1) var b: texture_storage_3d<rgba8unorm, write>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  var s = vec4f(0.0);
  for (var k = 0u; k < 8u; k++) { s += textureLoad(a, id * 2u + vec3u(k & 1u, (k >> 1u) & 1u, k >> 2u), 0); }
  textureStore(b, id, s / 8.0);
}`
const mipCode = (format) => /* wgsl */ `
@group(0) @binding(0) var a: texture_2d_array<f32>;
@group(0) @binding(1) var b: texture_storage_2d_array<${format}, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= textureDimensions(b))) { return; }
  let p = vec2i(id.xy) * 2; let i = vec2i(1, 0);
  textureStore(b, id.xy, 0, 0.25 * (textureLoad(a, p, 0, 0) + textureLoad(a, p + i, 0, 0) + textureLoad(a, p + i.yx, 0, 0) + textureLoad(a, p + 1, 0, 0)));
}`

export class Clouds {
  constructor(renderer) {
    this.start = START
    const device = (this.device = renderer.backend.device), S = GPUBufferUsage, K = GPUTextureUsage
    const ours = (t, name) => {
      t.name = name
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.generateMipmaps = true
      renderer.initTexture(t)
      return renderer.backend.get(t).texture
    }
    const dome = new THREE.StorageArrayTexture(SIZE, SIZE, 2)
    dome.type = THREE.HalfFloatType
    const shade = new THREE.StorageTexture(SHADE, SHADE)
    shade.wrapS = shade.wrapT = THREE.RepeatWrapping
    this.dome = ours(dome, 'Clouds')
    this.shade = ours(shade, 'Cloud shade')
    const shape = device.createTexture({ size: [SHAPE, SHAPE, SHAPE], dimension: '3d', format: 'rgba8unorm', mipLevelCount: 6, usage: K.STORAGE_BINDING | K.TEXTURE_BINDING })
    const fray = device.createTexture({ size: [SHAPE, SHAPE, SHAPE], dimension: '3d', format: 'rgba8unorm', mipLevelCount: 6, usage: K.STORAGE_BINDING | K.TEXTURE_BINDING })
    const map = device.createTexture({ size: [MAP, MAP], format: 'rgba16float', usage: K.STORAGE_BINDING | K.TEXTURE_BINDING })
    const gaps = device.createTexture({ size: [GAPS, GAPS], format: 'rgba16float', usage: K.STORAGE_BINDING | K.TEXTURE_BINDING })
    const lights = device.createTexture({ size: [LIGHT[0], LIGHT[0], LIGHT[1]], dimension: '3d', format: 'rgba8unorm', usage: K.STORAGE_BINDING | K.TEXTURE_BINDING })
    const sampler = device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
    this.frame = device.createBuffer({ size: SLOTS * 256, usage: S.UNIFORM | S.COPY_DST }) // one slot for each tile of a frame
    this.data = new ArrayBuffer(80)
    const pipe = (code) => device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } })
    const bind = (p, list) => device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: list.map((resource, binding) => ({ binding, resource })) })
    const one = (t, level = 0, layer = 0) => t.createView({ dimension: '2d-array', baseMipLevel: level, mipLevelCount: 1, baseArrayLayer: layer, arrayLayerCount: 1 })
    const all = [{ buffer: this.frame, size: 80 }, sampler, shape.createView(), map.createView()], edge = fray.createView()
    const C = GPUShaderStage.COMPUTE, look = (viewDimension) => ({ visibility: C, texture: { viewDimension } })
    const layout = device.createBindGroupLayout({ entries: [
      { visibility: C, buffer: { hasDynamicOffset: true } }, { visibility: C, sampler: {} }, look('3d'), look('2d'), { visibility: C, storageTexture: { format: 'rgba16float', viewDimension: '2d-array' } }, look('2d'), look('3d'), look('3d'),
    ].map((e, binding) => ({ binding, ...e })) })
    this.paint = device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), compute: { module: device.createShaderModule({ code: domeCode }), entryPoint: 'main' } })
    this.group = bind({ getBindGroupLayout: () => layout }, [...all, this.dome.createView({ dimension: '2d-array', baseMipLevel: 0, mipLevelCount: 1 }), gaps.createView(), lights.createView(), edge])
    const mips = (p, t, size, layer) => Array.from({ length: Math.floor(Math.log2(size)) }, (_, l) => [bind(p, [one(t, l, layer), one(t, l + 1, layer)]), Math.ceil(size / 2 ** (l + 1) / 8)])
    this.halve = pipe(mipCode('rgba16float'))
    this.mips = [0, 1].map((layer) => mips(this.halve, this.dome, SIZE, layer))
    // Once and for all: shapes, map, shade
    this.write(new THREE.Vector3(), [0, 0], 0, 0, 0)
    const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass()
    const run = (p, list, ...n) => { pass.setPipeline(p); pass.setBindGroup(0, bind(p, list)); pass.dispatchWorkgroups(...n) }
    const smaller = pipe(halfShape)
    for (const [t, code] of [[shape, shapeCode], [fray, frayCode]]) {
      const step = (l) => t.createView({ baseMipLevel: l, mipLevelCount: 1 })
      run(pipe(code), [step(0)], SHAPE / 4, SHAPE / 4, SHAPE / 4)
      for (let l = 1; l < 6; l++) run(smaller, [step(l - 1), step(l)], ...Array(3).fill(Math.ceil(SHAPE / 2 ** l / 4)))
    }
    run(pipe(mapCode), [map.createView()], MAP / 8, MAP / 8)
    run(pipe(gapCode), [map.createView(), gaps.createView()], GAPS / 8, GAPS / 8)
    run(pipe(lightCode), [...all, edge, lights.createView()], LIGHT[0] / 4, LIGHT[0] / 4, LIGHT[1] / 4)
    run(pipe(shadeCode), [...all, edge, this.shade.createView({ baseMipLevel: 0, mipLevelCount: 1 })], SHADE / 8, SHADE / 8)
    const half = pipe(mipCode('rgba8unorm'))
    pass.setPipeline(half)
    for (const [g, n] of mips(half, this.shade, SHADE, 0)) { pass.setBindGroup(0, g); pass.dispatchWorkgroups(n, n) }
    pass.end()
    device.queue.submit([encoder.finish()])
    cloudMap.value = dome
    shadeMap.value = shade
    // Tiles that lie wholly outside the round picture stay empty.
    this.tiles = []
    for (let y = 0; y < SIZE; y += TILE) for (let x = 0; x < SIZE; x += TILE) {
      const near = [x, y].map((a) => Math.max(0, a - SIZE / 2, SIZE / 2 - a - TILE))
      // Low over the horizon the way through the clouds is long and the work eight times that of the zenith.
      const low = Math.min(1, Math.max(0, (Math.hypot(x + TILE / 2 - SIZE / 2, y + TILE / 2 - SIZE / 2) / (SIZE / 2) - 0.6) / 0.3))
      if (Math.hypot(...near) < SIZE / 2) this.tiles.push([x, y, 0.12 + 0.88 * low * low])
    }
    this.share = this.tiles.reduce((s, t) => s + t[2], 0) / FRAMES // how much of the work falls on one frame
    this.shown = 0
    this.next = this.debt = 0
    this.turns = 0
    this.from = [null, null] // where the eye and the air stood when each layer was begun
    this.last = new THREE.Vector3(1e9)
  }
  /** Where the air stands at a time, metres. */
  air(time, wind = WIND, at = this.start) { return wind.map((w, i) => at[i] + w * time) }
  write(eye, tile, layer, time, slot) {
    const f = new Float32Array(this.data), n = new Uint32Array(this.data), [r, g, b] = u.sunColor.value.toArray()
    f.set([eye.x, Math.min(Math.max(eye.y, 0), CLOUD_BASE - 250), eye.z, u.haze.value], 0)
    f.set([...this.air(time), ...this.air(time, HIGH_WIND, [0, 0])], 4)
    f.set(SUN.toArray(), 8)
    n[11] = layer
    f.set([r * 1.05, g * 1.1, b * 1.17, this.turns % 64], 12) // less air above the clouds, whiter light
    n.set([tile[0], tile[1]], 16)
    f[18] = SIZE
    this.device.queue.writeBuffer(this.frame, slot * 256, this.data)
  }
  /** Paints the next tiles, or as many as fit in one go. */
  work(eye, time, whole) {
    const { device, tiles, from } = this
    const layer = this.shown ^ 1
    if (this.next === 0) from[layer] = { eye: eye.clone(), time, air: this.air(time) }
    const start = from[layer], encoder = device.createCommandEncoder(), pass = encoder.beginComputePass()
    pass.setPipeline(this.paint)
    this.debt = whole ? Infinity : this.debt + this.share
    for (let slot = 0; this.debt > 0 && this.next < tiles.length && slot < SLOTS; slot++) {
      const tile = tiles[this.next++]
      this.debt -= tile[2]
      this.write(start.eye, tile, layer, start.time, slot)
      pass.setBindGroup(0, this.group, [slot * 256])
      pass.dispatchWorkgroups(TILE / 8, TILE / 8)
    }
    if (this.next === tiles.length) {
      pass.setPipeline(this.halve)
      for (const [g, n] of this.mips[layer]) { pass.setBindGroup(0, g); pass.dispatchWorkgroups(n, n) }
      this.shown = layer
      this.next = this.debt = 0
      this.turns++
    }
    pass.end()
    device.queue.submit([encoder.finish()])
  }
  update(eye) {
    const time = u.time.value, leap = this.last.distanceTo(eye) > 300, turn = this.turns
    this.last.copy(eye)
    // At the start and after a leap the whole sky at once, about 30 ms: otherwise a visitor sees an empty or a wrong sky first and then clouds springing up.
    if (leap) this.next = this.debt = 0
    do this.work(eye, time, leap)
    while (leap && this.turns === turn)
    const air = this.air(time), seen = this.from[this.shown]
    u.cloudDrift.value.set(...air)
    const H = CLOUD_BASE + 250, up = (e) => H - Math.min(Math.max(e.y, 0), CLOUD_BASE - 250), h = up(eye)
    u.cloudLayer.value = this.shown
    u.cloudShift.value.set((eye.x - seen.eye.x - air[0] + seen.air[0]) / h, up(seen.eye) / h, (eye.z - seen.eye.z - air[1] + seen.air[1]) / h)
  }
}
