// Shared frame and source list for the geodata scripts.
import { homedir } from 'node:os';
export const LON0 = 28.98005, LAT0 = 41.00855, KX = 84028, KZ = 111050;
export const toXZ = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const toLL = (x, z) => [LON0 + x / KX, LAT0 - z / KZ];
export const CACHE = process.env.GEO_CACHE || new URL('../../.cache/geo', import.meta.url).pathname;
export const ZOOM = 14;
export const GRID = { size: 4096, cell: 4, x0: -8192, z0: -8192 };
export const mercX = (lon, z) => (lon + 180) / 360 * 2 ** z;
export const mercY = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
export function tileRange(z = ZOOM) {
  const m = 400, a = toLL(GRID.x0 - m, GRID.z0 - m), b = toLL(GRID.x0 + GRID.size * GRID.cell + m, GRID.z0 + GRID.size * GRID.cell + m);
  return { x0: Math.floor(mercX(a[0], z)), x1: Math.floor(mercX(b[0], z)), y0: Math.floor(mercY(a[1], z)), y1: Math.floor(mercY(b[1], z)) };
}
const BB = '40.925,28.870,41.095,29.090', OLD = '40.985,28.905,41.050,28.995';
export const OSM_QUERIES = {
  coast: `(way["natural"="coastline"](${BB});way["natural"="water"](${BB});relation["natural"="water"](${BB}););out geom;`,
  walls: `(way["historic"~"citywalls|city_wall|city_gate"](${BB});way["barrier"="city_wall"](${BB});relation["historic"="citywalls"](${BB});nwr["historic"~"city_gate|tower|castle|ruins|archaeological_site"](${OLD});way["man_made"="tower"](${OLD});way["building"="tower"](${OLD});nwr["tower:type"="defensive"](${OLD}););out geom;`,
  places: `(nwr["amenity"="place_of_worship"]["name"](${OLD});nwr["historic"]["name"](${OLD});nwr["tourism"~"museum|attraction"]["name"](${OLD});nwr["man_made"~"obelisk|aqueduct"](${OLD});way["bridge"="aqueduct"](${OLD});nwr["leisure"="stadium"]["name"](${OLD}););out geom;`,
  roads: `way["highway"~"^(primary|secondary|tertiary)$"](41.000,28.915,41.040,28.985);out geom;`,
};
