# Constantinople, c. AD 1000: build contract

First-person, walkable reconstruction of the whole city. WebGPU only, three.js 0.188 + TSL, Vite, plain ES modules.
Everything lives in `city/`. **Never touch anything outside `city/`** (the parent folder holds an older, unrelated project).

## World frame

- Metres. Origin = centre of Hagia Sophia's dome, 41.00855 N, 28.98005 E, at sea level (y = 0).
- **+X east, −Z north, +Z south, +Y up.** Right-handed.
- `x = (lon − 28.98005) · 84028`, `z = −(lat − 41.00855) · 111050`.
- Yaw `a` (radians) turns a model about +Y: local (x,z) → (x·cos a + z·sin a, −x·sin a + z·cos a).
  yaw 0 leaves local −Z pointing north.
- Model-local frame for churches: **−Z is liturgical east (the apse)**, entrance at +Z, origin at the centre of the
  dome / nave on floor level (local y = 0 is the finished floor). `data/sites.json` supplies the world position and yaw.

## Target

Year 1000, reign of Basil II. Clear, warm late afternoon in early autumn. The sun is fixed:
direction *towards* the sun = normalize(−0.62, 0.52, 0.59) (from the south-west, about 31° high).
The bar is a photograph: scanned materials, real mouldings, worn edges, irregularity, correct scale. No flat boxes.
No minarets, no Ottoman buttresses or later additions. Where evidence is thin, choose the best-supported option
and note it in the module header with its source.

## Folders

| Path | Purpose |
| --- | --- |
| `kit/` | Pure JS geometry kit (no DOM, no three renderer). Runs in Node. Shared: add new files, do not change existing signatures |
| `kit/materials.js` | The material table. Ids are layers in the texture arrays |
| `monuments/<id>.js` | One module per model, `export default function build(m, site)` |
| `tools/build.mjs` | `node tools/build.mjs <id…>` writes `public/models/<id>.bin` |
| `tools/shot.mjs` | Screenshots of the running app, written to `.cache/shots` |
| `tools/stops.mjs`, `tools/routes.mjs`, `tools/roofs.mjs`, `tools/perf.mjs`, `tools/compare.mjs` | Checks: viewpoints, ways into the small churches, gaps in roofs, frame times, frame times of two layouts |
| `tools/layers.mjs`, `tools/floating.mjs`, `tools/afar.mjs`, `tools/levels.mjs`, `tools/behind.mjs`, `tools/scene.mjs` | Surfaces in one plane, columns and posts without support, the same for what is drawn from afar, distant versions that are larger than the near one, viewpoints inside walls, and the offline city they all read |
| `tools/carve/`, `monuments/forums/carve.mjs` | Make sculpture once and for all: capitals, lions, reliefs, statues. Their results are committed, the models only read them |
| `tools/figures/`, `tools/life/` | People and animals: how they look, and who is where |
| `.cache/` | Downloads and pictures of the tools, not committed |
| `src/` | Browser runtime |
| `data/` | Hand-made and derived source data (committed) |
| `public/{tex,models,data}` | Generated runtime data |

The app loads monuments only from `public/models/*.bin`, so a half-edited module never breaks anyone else's page.

## Geodata (`data/`)

- `data/geo.json`: all in world metres `[x, z]`
  - `coast`: land polygons (outer ring first): the peninsula with its **c. AD 1000** shoreline (without modern landfill),
    Galata/Sykai, the Asian shore, Princes' Islands if in range
  - `walls`: `{ land: {inner:[…], outer:[…], moat:[…], towers:[{x,z,yaw,kind}], gates:[{name,x,z,yaw}]}, sea: {…}, constantinian: […] , galata: […] }`
  - `streets`: `[{ name, width, kind: 'mese'|'major'|'minor', porticoed, points:[…] }]`
  - `aqueduct`: centreline points; `harbours`, `cisterns`, `forums`: named polygons
  - `districts`: polygons with `density` 0..1 and `kind` ('dense'|'urban'|'suburban'|'garden'|'field'|'palace'|'monastic')
- `data/sites.json`: `[{ id, name, x, z, yaw, y, footprint:[[x,z]…], pad:{poly,y,blend}|null, note, sources }]`
- `public/data/height.bin`: Float32 grid, `public/data/height.json`: `{ size, cell, x0, z0 }`.
  Row-major, `h[row*size+col]` at `x = x0 + col*cell`, `z = z0 + row*cell`. Sea floor is negative. Pads already flattened.
- `public/data/far.{bin,webp,json}` (`tools/geo/far.mjs`, `src/world/horizon.js`): the land from the edge of `height.bin` to 131 km, with the
  curve of the earth. After a change of `country()` in `tools/layout/ground.mjs`, of the ground colours or of `height.bin` run
  `node tools/geo/far.mjs --ring`. `?nofar` leaves it out.

## Material table

A vertex carries a material id, so one draw call can mix every material. Texture arrays, one layer per id:
- `albedo` array, sRGB: rgb = base colour, a = roughness (linear)
- `normal` array, linear: rg = OpenGL normal xy, b = AO, a = height

UVs are in **metres**. The shader divides them by the material's `size` (metres covered by one tile).
`g.lathe()` runs a whole number of tiles round a shaft of cut stone and marks those vertices with `id + SHAFT` (`kit/shaft.js`), so the
shader leaves their texture alone. Anything that reads ids from a model file must mask them with `& 63`.
`M.plasterWorn` shows brick, or rubble in some houses, where the plaster has come off. That happens in the shader; do not cut patches.

**Age.** Out of doors `weather()` in `src/engine/archmat.js` adds what decades do: mud and damp at the foot of walls, runs below roof edges, dust in hollows, lichen on
ledges and the shady side, silver-grey wood, tiles of different ages. How much each material takes is in the table `AGE`. Everything hangs on world positions and on the
map of openness (height of the ground in front of a wall, of the roof behind it), so models need nothing for it: do not paint dirt with tints. Rooms with baked light stay clean.
The scans themselves were made older by `tools/textures/age.mjs` (`aged` in `index.json`), which works on finished pictures and must get the ones from before (`--from`).
Mean colours of materials that also stand in rooms may not change by more than 5 %, or the baked light no longer fits.

## Model format

`Model` parts have a distance range `[near, far)` measured from the camera to the part's bounding box, so a builder supplies
its own LODs. Repeated pieces (columns, capitals, seats, lamps) go through `m.proto(name, lods)` + `m.instance(name, …)`.
Collision triangles are recorded separately from the visible ones (`g.solid`, `g.collider`).
See `kit/model.js` and `kit/geom.js` for the API.

## Making a monument

```js
// monuments/example.js
import { M } from '../kit/materials.js'
import { PI, sin, cos, random } from '../kit/geom.js'
import * as P from '../kit/parts.js'        // columns, capitals, cornices, glazing, doors, parapets, lamps, crosses
export default function build(m, site, sites) {
  m.part('walls-west', { solid: true }, (g) => { g.use(M.brick).wall(12, 0, 8, 1.1, [{ x: 6, y: 0, w: 2, h: 3, arch: 1 }]) })
  P.column(m, 'nave-column', { h: 8, r: 0.45, shaft: M.verde, kind: 'basket' })
  m.instance('nave-column', 0, 0, 5)
  m.hole([[-9, -9], [9, -9], [9, 9], [-9, 9]])   // rectangle; needed wherever the terrain would poke through a floor
  m.volume([-20, -1, -30], [20, 25, 30], 1)      // interior to be lit by the baked probe volume
  m.lamp(0, 4, 0, 12)
  m.stop('nave', { title: 'The nave', x: 0, y: 0, z: 10, yaw: 0, pitch: 0.2, note: 'One or two plain, factual sentences.' })
}
```

Read `kit/geom.js`, `kit/model.js` and `kit/parts.js` before starting. `monuments/test-parts.js` and `test-kit.js` show them in use.
Things that matter:
- `g.at(x, y, z, yaw, fn, { pitch, roll, scale })` nests frames. `g.warp(map, maxDx, fn)` bends anything. `g.collider(fn)` makes
  invisible colliders. `{ solid: true }` on a part makes everything in it collide: use it for walls and floors, not for ornament.
- Vaults, domes and surfaces are single-sided. Build the inner surface and the outer shell separately, with real thickness between.
- Light and sun shadows come from real geometry, so interiors must be closed (roof, walls) except for windows and doors.
- Interiors need a floor collider, walls that stop people, and stairs with ramps (`g.stairs` does this). Doors that lead somewhere stand open.
- Give plain faces life: bevel edges people see up close, add string courses, repairs, slight irregularity, varied tints per block or bay.
- Anything repeated more than about 8 times goes through `m.proto` + `m.instance`.

Tools (all finish in seconds):
- `node tools/build.mjs <id>` builds and prints size and triangle counts per distance.
- **Surfaces in one plane.** After building, run `node tools/layers.mjs <id>`. It finds surfaces that lie on each other, at every level of detail
  and across models, and gives the one on top a higher layer. The layer is stored in the lower four bits of the vertex colour's fourth byte
  (`kit/layer.js`; the upper four are `wear`). The vertex shader then moves it towards the eye, in depth only, so nothing flickers. Do not
  shift faces by hand for this. A new build starts without layers. `--part p/9` splits a run over all models; `--check` lists what still
  flickers and which floors the ground covers. What remains is usually a hole that crosses the outline of its wall.
- **Nothing stands in the air.** `node tools/floating.mjs <id>` lists columns, posts and poles without support or hanging over the edge of their
  step; `--city` does it for houses and street objects on the real slopes. Posts on open ground run on at least 1 m below it. It follows only slender
  upright pieces: gaps between lying ones (a parapet over its cornice) have to be found by eye.
- `node tools/afar.mjs [id…]` asks the same of what is drawn 60 m and 200 m away: a coarser level may drop the posts only together with the roof on them.
- `node tools/levels.mjs` lists repeated pieces whose distant version reaches beyond the near one, for example a wall left standing beside its house.
- `node tools/behind.mjs` looks round from every stop: where many sight lines first meet the back of a wall, the visitor stands inside it.
- `node tools/shot.mjs --q "only=<id>" --out <your scratch dir> "view@<id>,dx,dy,dz,yaw,pitch" …` renders views in the site's own
  frame (dy = eye height above its floor, yaw in degrees with 0 = local −Z and 90 = local +X). Without `@id` coordinates are world ones.
  Several views in one call share one browser. Add `view=color|normal|ambient|depth|ao` to `--q` to inspect one stage.
  Load neighbours with `only=a,b`.
- `node tools/walk.mjs <id> "x,z,floorY" "x,z" …` walks a person along waypoints offline and reports where they get stuck.
  Every enterable building needs a passing walk: street → door → main room → galleries.

## The ordinary city (`tools/layout`)

`node tools/layout/build.mjs` places everything between the monuments, in this order:
0. `estates.mjs` keeps places free inside the dense quarters for walled great houses and convents, and builds them after the lanes.
1. Lanes between the streets of `geo.json` (`lanes.mjs`). `spacing` and `cross` set how far apart they lie at each density.
2. Churches, monasteries, open houses, then houses along every lane (`houses.mjs`).
3. `backs`: a court and a second house behind each house on the lane, repeated until the block is full. `infill`: wings, workshops
   and sheds in the gaps, square to their neighbours. `garden()` decides which whole plots stay open.
4. Yard walls, back doors, sheds, trees, goods (`yards.mjs`), fields outside and `cityPlots` between the houses (`plots.mjs`).
   House models have no doors at their backs and sides. `monuments/fabric/house.js` exports where one could be (`info.back`), and
   `backDoors()` hangs `p-backdoor-*` there at the height the ground really has. `ways` in `yards.mjs` lists the points in front of doors
   and gates that everything else must leave free, and `tidy()` moves trees that ended up in walls.
   `paved()` in `world.mjs` lists open paved ground (round Hagia Sophia, the great crossing, under the wharf). The layout reads the stops of
   all models and leaves 7 m in front of each one free, so build the models first. `flights()` lays steps along the contours wherever paved ground
   is steep; a model with steps of its own keeps them away with `m.extra('flights', [polygon, …])` (see `hagia-sophia/steps.js`). `alongWalls()` paints the road behind the land walls.
5. `lived.mjs`, last: lean-tos, buttresses, vines, scaffolds, stools, bricks … against the walls (`monuments/fabric/lanes.js`). It has random
   numbers of its own. Put new things there and not into the steps before it, and every house, lane and tree stays where it is.

How houses age is in `monuments/fabric/age.js`: they lean, belly and sag (`settling`, `bend`), and walls carry scaffold holes, beam ends, walled-up
windows and repairs (`marks`). It draws from a generator of its own (`own` in `house.js`): `rnd` decides on doors, and one more call to it would move the
city. Side and back walls only give way inwards below 2.4 m, because the layout hangs doors on them. Dirt is up to `weather()` in `archmat.js`.
To try something out: `node tools/layout/build.mjs --out <folder>` leaves `public/data` alone.

Every run prints the share of houses, streets, gardens and bare ground for each built-up district. **Bare** is ground more than
9 m from the next house or street that is no garden: it has to stay at 0–2 %. `--draft` prints the figures and draws a `--map` without
writing files. All instances together, models included, must fit into `CAPACITY` in `src/engine/instances.js`; models that come too late
for it are missing from the city. `base()` in `ground.mjs` runs last and must leave painted gardens alone. Crops grow only on ground that the map
calls `garden` or `ploughed`. Afterwards run `node tools/layout/walk.mjs 300 5`: nobody may get stuck.

## Water, plants, ships, birds (`src/world/nature.js`; `?no=water,plants,grass,ships,birds` leaves them out)

- Trees in courts and gardens: `m.extra('trees', [[kind, x, z, height, y?, yaw?], …])` in the model's frame. With `y` the plant stands at that height instead of on
  the floor below it. Garden beds: `bed` and `grow` in `monuments/churches/court.js`. Kinds: cypress, pine, stonepine, olive,
  plane, fig, fruit, pomegranate, orange, bay, poplar, oak (see `public/tex/plants/plants.json`). They stand on the terrain.
- Pools and cisterns: `m.extra('water', [{ poly: [[x, z], …], y, sky: true, tint: 0x9db8a4, ripple: 0.35, drips: false }])`. Parts of
  the model whose name starts with `water` are plain stand-ins; `world.js` drops them. At run time: `world.water.still({ … })` in world
  coordinates. A sunken basin under the open sky finds its walls in the height map, so they are reflected beyond the edge of the picture.
- Nothing wild grows on site footprints, paved squares, streets, houses, the `occupied` polygons of `monuments/forums/footprint.json` and
  `monuments/palace/footprint.json`, or where the collider of any model lies above the soil (`world.built.near(x, z, margin)`).
- Ships take the berths of `public/data/berths.json` that they fit into, by length, beam and depth.
- After `tools/layout` has changed the ground or the plots: `node tools/plants/scatter.mjs`. After changing a plant:
  `node tools/plants/build.mjs` (needs the scans of `fetch.mjs`). `plants.json` carries the stamp of its `plants.bin`.
  `build.mjs --woods` rewrites only the tree lists of the clumps. Nothing wild grows on earth, lane, gravel, cobble or paving.

## Soil and litter (`src/world/soil.js`, `litter.js`; `?no=litter` leaves the litter out)

- `soil.js` makes the relief of open earth when the page loads: lumps, trodden prints, clods, footpaths and cart tracks. It is shading only; ground and walking height stay as they
  are, so feet and houses need no change. `dressSoil` gives earth that belongs to a model (yards, the bank of the moat) the same relief in `archmat.js`.
- `litter.js` lays small things in squares of 4 m round the eye, always the same ones at the same place, up to 33 m: straw by hay and stalls, sherds by jars, leaves of the tree
  overhead, weeds at the foot of walls. Nothing lies under a roof. Pieces inside a low step or box are hidden by it and do no harm.

## People and animals (`src/world/crowd*.js`; `?no=life` or `?people=0` leaves them out, with `?only=…` add `&people=1`)

- **Files.** `kit/figure.js` describes the format: rigs (bones and clips), meshes (bodies, clothes, things carried) and dye slots, by which every person gets
  colours of their own. `node tools/figures/people-make.mjs [id…]` makes the people and what they carry, `node tools/figures/animals.mjs [id…]` the
  animals, loads and carts. Look at them with `people-check.mjs` and `animals-check.mjs`: feet, seams, clips, budgets.
- **Plan of the day.** `node tools/life/build.mjs` tests every place and every route against the colliders of the finished city and writes
  `public/data/life.{json,bin}`. Run it **last**, after models, layout and plants; then `node tools/life/check.mjs`. Kinds of people and what they do:
  `src/world/crowd-kinds.js` (the order is a number in the file: only add at the end). Places: `places.mjs`. Routes: `guides.mjs`, `network.mjs`.
- **Running.** `crowd-sim.js` moves everybody and knows nothing of drawing. Far away a walker's place follows from the clock alone; only the few hundred
  round the visitor give way, wait, stop for a chat and turn their heads. `crowd-cast.js` chooses body, clothes and colours from a seed.
  `crowd-draw.js` draws them all with one call per layer: clips lie in a storage buffer, the vertex shader poses each figure.
  When somebody looks at the visitor, the shader turns every vertex of the bones `head` and `jaw`; a new bone in the face has to be added there.
- **Cloth.** The textures of wool and linen hold the thread only. Folds come from two shared layers, `drape` (what hangs) and `crumple` (what rests on the body);
  `material()` in `crowd-draw.js` weighs them by the place on the body and adds woven bands, fading and street dust. Patterns and wear of a person lie in the
  highest byte of the dyes, belly, stoop and shoulders in `form` (`crowd-cast.js`). u jumps at the armpits: what must not show a seam goes by the rest pose.
- **Faces.** `crowd-faces.js` corrects the finished heads once at load (the files stay as they are): long noses are shortened, and `zone.x` gets the distance of hair
  from its edge and of skin from the cloth over it, by which `material()` thins out beards and darkens the neck under a collar. The highest byte of the skin dye says how much
  of the old skin is mixed in (same layout, `aged` in the material table), that of the hair dye how many hairs are grey.
- A model keeps people off a place with a collider. A floor that is drawn but has no collider carries nobody.

## Interior light

`node tools/bake/bake.mjs <id>` path-traces the model inside its `m.volume` boxes (sky, bounced sun, lamps) and writes
`public/models/<id>.light`, which the app picks up by itself. It also writes up to 16 small panoramas of the rooms, which
gold, bronze, silver and polished stone reflect. It takes seconds: run it after `build.mjs` whenever an interior
changed, otherwise interiors are lit as if they stood in the open. Notes:
- One box per connected interior, reaching about 1 m into the walls. The box may include porches and courts. Cell 1 m for big spaces,
  0.6-0.8 for small rooms. Keep a model under about 700 k probes.
- Light only enters through real openings and `M.window` panes (62 % pass). A closed room without lamps is black.
- Geometry seen from behind counts as solid, so walls and vaults need both their inner and outer faces.
- `m.lamp(x, y, z, power)`: power is roughly the number of flames. Daylight is far stronger, so lamps only add a warm touch in rooms
  with windows. Windowless rooms (cisterns, crypts, vaulted substructures) need 5-8 times the power per lamp, and light openings help.
- Any gap between a vault and its wall shows as a bright sliver of sky. Look for them in the dark corners.

## Loading in stages (`tools/stream.mjs`, `src/engine/files.js`, `stream.js`)

While developing, everything is read from `public/` as the tools wrote it. The built page, and `?stream` on the development server, reads `stream/` instead:

- `node tools/stream.mjs` (part of `npm run build`, 20 s for everything, 1 s when nothing changed) packs every source and names the result after its content.
  Positions become multiples of half a millimetre, every number is stored as the difference from the one before and split into byte planes (`unpack.js`),
  then deflated: 635 MB with gzip become 334. `--check` unpacks all of it again and compares.
- **Stages.** Meshes drawn beyond 320 m, all colliders and placements, the terrain, half-size surfaces and what is in sight of the first stop come before one can go in
  (`boot` in the list, about 70 MB). Then, by rank: packs in sight, people, packs that will soon be in sight, sharp surfaces.
- **Packs** hold meshes of one model with like drawing distance and place, about 1.3 MB unpacked. `Stream.look` fetches one shortly before its first mesh comes into range.
- **Stand-ins.** A mesh that is still on its way has `geometry.pending`; its bounds and triangle count are known. The coarser level stands in: for repeated pieces the next level,
  for parts the one that begins where this one ends and fills the same space. So give every outer part a version for beyond 320 m.
- **Room light** (`.light`) comes with the first pack of a model's interior; until then its materials count as standing in the open. The shaders are the same before and after.
- New files need no list: whatever is in `public/data`, `models`, `tex` is packed. Read them with `read`, `json`, `picture` or `address` from `files.js`, never with `fetch`.
- `node tools/stages.mjs same` compares the built city with the whole one at 40 stops; `node tools/stages.mjs slow --mbit 50` shows what a visitor with such a line waits for.

## Air, exposure, print (`src/engine/shading.js`, `pipeline.js`)

- `aerial()` is the haze of clear air: thinner with height, red light passes farther than blue. Its colour is the mean of the lowest 8° of
  the sky, so land, sea and sky meet without a line.
- The clear sky is computed at the start from the scattering of sunlight in air and haze (`kit/air.js`), and its light follows from it. The photographed sky
  (`tex/sky.hdr`) now only serves `tools/bake`.
- **Clouds** (`src/world/clouds.js`) are painted a few tiles per frame into a round picture of the sky, one whole sky at the start and after a leap. The sky, water and
  polished stone look it up (`cloudsAt`, `skyRadiance`). Their shadow is a map of its own (`cloudShade`) that multiplies the sun in `sunAt`; the kept shadow maps of the
  buildings know nothing of it. `?no=clouds` leaves them out. One cannot fly above them: the sky is painted as seen from 950 m at most.
  In `body()` an edge is crisp only on the rising heads (`top`) and torn elsewhere, and small clouds stay thin; noise never adds anything outside the outline, or crumbs float in the air.
  After a change of the map look for a new `START`: the square in front of Hagia Sophia should lie in the sun for the first ten minutes.
- **Light from sunlit walls and paving** is measured once at the start (`bounce.js`, from the height map of `openness.js`) and added in `lit()` where no baked light is.
  It weakens towards the ground of a lane and under sills and beams, and a wall that looks across a lane sees less sky than its paving.
- The print lifts what is dark on the whole and holds back a little what is bright (`even` in `pipeline.js`); detail in both stays as it is. More than about 0.25 looks painted.
  Squares and views from above get all of it, lanes a tenth: there everything lies in the same shade and lifting it only makes it flat.
- The exposure follows the picture like an eye, and jumps after a leap to another place.
- Rooms (where `dust` > 0) are printed softer and lighter than the street: `inside` in `pipeline.js`. Judge colours in both.
- While the camera moves, `taau.js` reads the last picture with a sharp filter on figures and unbroken surfaces, with a soft one where depth jumps (leaves, railings).
- The picture is sharpened after upscaling. If edges get halos, lower the factor on `lobe`.

## TSL notes (three 0.188)

- Metal compiles shaders with fast maths: `x.add(n).sub(n)` with a large `n` is taken for `x`, or `x` is rounded to the grid of `n`. Hashes that shift
  texture coordinates must therefore return few digits (`hash2` in `src/engine/archmat.js` gives steps of 1/256), or every surface turns into squares.
- `If`/`Loop` callbacks need block bodies `{ … }`: an arrow that returns a node becomes a shader `return`.
- Inside a function with `setLayout`, pixel coordinates are unavailable; pass jitter in.
- Wrap every uniform that is the same for all objects of a picture in `shared()` from `src/engine/shading.js`. Otherwise three.js
  uploads it again for each object, thousands of writes per frame.
- Every opaque material must end in `lit()` from `src/engine/shading.js` and assign `velocityOut` with `motion(positionWorld)`.
- New files in `public/` are picked up by the running dev server. Source changes apply on the next page load.

## Budgets (Apple M5 Pro, 60 fps at about 1600 × 1000)

- ≤ 6 M triangles in view, ≤ 1 200 draw calls, shadow passes included.
- A hero monument: ≤ 1.5 M triangles at close range, ≤ 60 k beyond 300 m, ≤ 6 k beyond 1.5 km. Others a third of that.
- Model files: ≤ 40 MB for a hero, ≤ 10 MB for the rest.

## Working rules

- Only CC0 or public-domain assets. Record each one in `data/credits.md` (name, author, URL, licence).
- Look at your own screenshots critically. Fix what looks computer-generated.
- Say in the header of a module what is known and what is conjecture.
