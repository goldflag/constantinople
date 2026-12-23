# Constantinople around the year 1000

A walkable model of the whole city in WebGPU, built from scratch with three.js. It does not use the older Hagia Sophia
project one folder up.

## Run it

```sh
cd city
npm install
npm run dev
```

Then open the address it prints in a browser with WebGPU (a current Chrome works; it was developed on an Apple M5 Pro).
`npm run build` writes the version for a web server to `dist/`: a page of half a megabyte and, in `dist/city/`, about 1,400 small packed files with the city itself.
Visitors load about 70 MB before they can go in; the rest arrives as they walk. `npm run preview` shows it on port 5181.

To publish it, copy `dist/` to any static web server with HTTPS (WebGPU needs it). The files in `dist/city/` are packed already and never change their content, so
send them with `Cache-Control: public, max-age=31536000, immutable`, and `index.html` with `no-cache`. To keep the data elsewhere, for example in a storage bucket behind a CDN:
`CITY_DATA=https://files.example.org/city/ npm run build`, then upload `stream/` there and allow other origins to read it (CORS).
When updating, upload the data first and the page last, and leave the old data for a day: open pages still use it.

| Key | |
|---|---|
| W A S D, mouse | walk and look |
| Shift | run |
| M | map: search a place and jump there |
| F | fly and land (E up, Q down, Shift faster, wheel or + − speed) |
| N | read about the place |
| Enter, Backspace | go to the goal or next stop; remove the goal or go back a stop |
| H | hide the text |
| Esc | pause and settings |

## What is in it

- The peninsula with its hills, the Golden Horn, the Bosporus and the Sea of Marmara, on real terrain.
- Hagia Sophia with the palace of the patriarch and the hospital of Sampson beside it, Hagia Irene, the Holy Apostles, St Polyeuktos,
  Stoudios, Sergius and Bacchus and many smaller churches.
- The Great Palace from the Chalke to the Boukoleon, the Hippodrome, the Augustaion, the Milion and the Baths of Zeuxippos.
- The Mese with its porticoes and shops, the imperial forums, the aqueduct, open and covered cisterns.
- The land walls with their moat, the sea walls, the gates, the harbours and their ships, the wharf along the Golden Horn, the Strategion.
- The land around to the horizon: the Princes' Islands, the hills of Asia, the mountains in the south.
- About 52,000 houses along lanes and round courts, with yards, gardens and fields, and walled great houses and convents among them. Some taverns, bakeries, workshops and houses are open.

About 18,000 people and 2,500 animals live in the streets, squares, harbours and churches: porters, sellers, monks, soldiers, children,
donkeys with their loads, oxcarts, goats, dogs, cats and pigeons. `?no=life` in the address leaves them out.

## What is certain and what is not

Positions of the main buildings, the walls, the terrain and what survives are based on published plans and open geodata.
Much of the medieval city is lost, so a lot had to be invented in the manner of the time: nearly all houses and lanes, most
of the Great Palace, the insides of the lost churches, statues, colours and furniture. The notes at the individual places
say what is conjecture, and so do the comments at the top of the files in `monuments/`.

## How it is made

`ARCHITECTURE.md` describes the engine, the building kit and the data formats. In short:

| Folder | |
|---|---|
| `data/`, `tools/geo/` | streets, coast, walls, sites, ground heights |
| `monuments/`, `kit/` | the buildings as programs that produce geometry |
| `tools/layout/`, `tools/plants/` | placing of houses and plants |
| `tools/bake/` | path tracer for the light inside buildings |
| `src/engine/` | renderer, shadows, culling, materials, physics |
| `tools/figures/`, `tools/life/` | bodies, clothes and movements of people and animals; where they stand and walk |
| `src/world/`, `src/ui/` | sea, plants, ships, birds, people and animals; map, settings, sound |

After changing a building:

```sh
node tools/build.mjs <id>        # geometry
node tools/layers.mjs <id>       # keeps surfaces in one plane from flickering; after every build
node tools/bake/bake.mjs <id>    # light, only for buildings with interiors
```

After changing a footprint, a street or the ground, also run `node tools/layout/build.mjs` and `node tools/plants/scatter.mjs`.
After any change of a building or street, run `node tools/life/build.mjs` last: it lays the ways of the people around what is there.

Checks, with the development server running on port 5180:

```sh
node tools/stops.mjs             # visits every viewpoint, tests walking, writes contact sheets to .cache/stops
node tools/stops.mjs --check     # only the problems, no pictures
node tools/ui.mjs                # uses the interface with real keys, about 75 s
node tools/routes.mjs            # walks from the street into every open small church
node tools/roofs.mjs <id>        # looks for gaps in the roof of a building
node tools/layers.mjs --check    # surfaces that could still flicker, floors under the ground
node tools/floating.mjs          # columns and posts without support; --city for houses and street objects
node tools/afar.mjs              # the same for what is drawn from a distance
node tools/levels.mjs            # distant versions that are larger than the near one
node tools/life/check.mjs        # people and animals in walls, in the air, in water or in each other
node tools/behind.mjs            # viewpoints inside something that is only drawn from outside
node tools/downroofs.mjs         # looks for roofs whose tiles face down
node tools/joints.mjs            # level changes of the porticoes along the Mese
node tools/layout/walk.mjs 600 5 # random walks along the lanes
node tools/perf.mjs street,-600,g1.7,200,300,2
node tools/compare.mjs <folder with older public/data files> street,-600,g1.7,200,300,2 # old and new layout in turns
```

## Credits

Map data © OpenStreetMap contributors. Textures, plants, sky and the scanned statues are listed with their licences in
`data/credits.md`. The fonts are Alegreya and Alegreya Sans (SIL Open Font License).
