// Downloads the raw sources for tools/geo/build.mjs into the scratch cache (never into the project).
//   node tools/geo/fetch.mjs            (GEO_CACHE=/path to override the cache folder)
// Sources: Terrain Tiles on AWS (terrarium PNG, SRTM/EU-DEM derived) and OpenStreetMap via Overpass (ODbL).
import { mkdirSync, existsSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { CACHE, ZOOM, tileRange, OSM_QUERIES } from './config.mjs';
const run = promisify(execFile);
const UA = 'city-build';
mkdirSync(`${CACHE}/tiles`, { recursive: true });
mkdirSync(`${CACHE}/osm`, { recursive: true });

const ok = (f, min) => existsSync(f) && statSync(f).size > min;

async function tile(x, y) {
  const f = `${CACHE}/tiles/${ZOOM}_${x}_${y}.png`;
  if (ok(f, 200)) return;
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${x}/${y}.png`;
  await run('curl', ['-sSf', '--max-time', '30', '--retry', '2', '-A', UA, '-o', f + '.part', url]);
  renameSync(f + '.part', f);
}
async function overpass(name, q) {
  const f = `${CACHE}/osm/${name}.json`;
  if (ok(f, 400)) return console.log('cached', name);
  const mirrors = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  for (let k = 0; k < 6; k++) {
    try {
      const { stdout } = await run('curl', ['-sSf', '--max-time', '75', '-A', UA, '--data-urlencode', `data=[out:json][timeout:60];${q}`, mirrors[k % 3]], { maxBuffer: 1 << 28 });
      const j = JSON.parse(stdout);
      if (!j.elements?.length) throw new Error('empty answer');
      writeFileSync(f, stdout);
      return console.log('osm', name, j.elements.length, 'elements');
    } catch (e) { console.log('retry', name, String(e.message).slice(0, 160)); }
  }
  throw new Error('could not download ' + name);
}
const { x0, x1, y0, y1 } = tileRange();
const jobs = [];
for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push([x, y]);
const queue = [...jobs];
await Promise.all([
  ...Array.from({ length: 12 }, async () => { while (queue.length) { const [x, y] = queue.pop(); await tile(x, y); } }),
  (async () => { for (const [n, q] of Object.entries(OSM_QUERIES)) await overpass(n, q); })(),
]);
console.log('tiles', jobs.length, 'at z', ZOOM);
