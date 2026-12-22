# Hagia Sophia · Constantinople, AD 1050

Walk from the west atrium through the Imperial Gate, climb the ambo under the dome and follow the upper promenade around three sides of the nave. The entire route is one continuous, first-person 3D scene.

## Run locally

For the quickest start, open **`portable/Hagia Sophia.html`** directly in Chrome. This self-contained copy runs offline. To regenerate it from the source after installing dependencies, run `npm run standalone`.

Open **`portable/Stone and brick.html`** for eight close comparisons of the masonry, columns and paving. **`portable/Before and after.html`** covers the wider architectural changes. Drag the divider or focus the slider and use the arrow keys. These are snapshots. Rebuilding the tour leaves them unchanged.

### Edit and preview the project

From this directory, with Node.js 22.19 or a compatible newer version and npm installed, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite in a hardware-accelerated browser. Use localhost or 127.0.0.1 for local WebGPU access. On a remote host use HTTPS. The tour loads its models, materials, fonts and audio locally. Internet access is only needed for the initial package installation and the optional reading links.

To serve an optimized build, run `npm run build` and then `npm run preview`. The generated `dist/` directory can also be served from a subdirectory on a static web server.

## Explore

Hold **W** from the opening view to walk straight past the fountain into the nave. For a detour, turn right by the fountain and head through the openings in the colonnade to the market and sea overlook. To reach the west gallery on foot, turn left just inside the first set of church doors. Continue to the north end of the hall, then follow the ramp around five turns. At the top, turn through one of the outer arches into the north gallery. The west gallery links it to the south gallery on the other side of the nave. Each arm ends near the sanctuary. Look for the Zoe mosaic on the east wall of the south gallery.

| Action | Desktop |
| --- | --- |
| Walk or run | W A S D, hold Shift to run |
| Look around | Drag the view or use the arrow keys |
| Look without holding a mouse button | Click the scene, then use Esc to release |
| Open the plan and location notes | M or the location name at lower left |
| Jump to a stop | 1 atrium, 2 fountain, 3 terrace, 4 gate, 5 nave, 6 dome, 7 Omphalion, 8 sanctuary, 9 aisles, 0 west gallery |
| Jump to the side galleries | N north gallery, P south gallery |
| Toggle ambience and footsteps | V |
| Toggle fullscreen or hide the controls | F or H |
| Open walking controls | ? |

On a touchscreen, move with the left stick and drag elsewhere to turn. Push the stick to its edge to run. Tap the location name for the plan, notes and all twelve destinations. Sound starts muted. System reduced-motion preferences disable walking bob and animated screen transitions.

The controls panel reports the active renderer. The default uses Three.js WebGPU with reversed floating-point depth, dynamic resolution, ambient occlusion, soft light shafts and a restrained glow on bright highlights. Desktop WebGPU uses four samples per pixel, while touch devices use a single sample and FXAA. Carved leaves, scrolls, roundels and volutes are instanced geometry with two levels of detail. The marble, bronze and fountain sample local reflections captured from this model. Append `?basic` to the URL to skip post-processing, or `?gl` to request the WebGL 2 fallback.

## Interpretation

AD 1050 is a reference point for this artistic reconstruction. Its approximate proportions, two entrance halls, great arches, galleries and forty-window dome draw on the [Archnet survey](https://www.archnet.org/sites/1989), the [Hagia Sophia Project](https://ukar.ff.cuni.cz/cs/veda-a-vyzkum/projekty/ukoncene/hagia-sophia-project/) and [Byzantium 1200](https://www.byzantium1200.com/hagia.html).

The west front is clad in grey-veined white marble, with panel joints and shallow carved crosses. [Buzlu and Binan](https://dergipark.org.tr/tr/pub/arkeolojiveetnografya/article/1057013) describe surviving exterior revetment. The panel groupings below the western windows draw on [Verhoeven’s illustrations of the façade, figures 3–4](https://srsb.ro/wp-content/uploads/2025/08/EBPB-n.s.-3-2021.pdf#page=194). How much was still in place around AD 1050 is uncertain. The reconstruction extends the surviving pattern across much of the west face.

The exposed masonry follows [the dimensions reported for Hagia Sophia in the International Hagia Sophia Symposium, page 74](https://openaccess.marmara.edu.tr/server/api/core/bitstreams/fc65de44-55dd-48d9-847e-5de3b43cb70d/content#page=74). The usual bricks were about 35–40 cm square and 4–5 cm thick, with 5–7 cm mortar beds. Larger bricks in the great arches could exceed 60 cm across. This model uses a typical exposed face of 37.4 × 4.5 cm and a 5.5 cm bed. The lateral great arches use a 62.5 cm face. These dimensions guide the visible pattern. The particular bond, colours, erosion, limewash and use of the same formats on nearby buildings are interpretive.

The [Imperial Gate mosaic photographed by Myrabella](https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Imperial_Gate_mosaic.jpg) and the [apse mosaic photographed by Gryffindor](https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Constantinople_Theotokos.JPG) are public-domain photographs of surviving works. A [CC0 photograph of the Pantokrator at Daphni by Papesse Hortense](https://commons.wikimedia.org/wiki/File:Coupole_de_l%27%C3%A9glise_du_monast%C3%A8re_de_Daphni.jpg) serves as a period comparison for the [lost dome image](https://www.ime.gr/chronos/09/en/pl/867/t/main/t10bm.html).

The [three-sided gallery](https://ayasofyaikebircamii.com/en/inside/) is open throughout the walk. The south gallery contains the [mosaic of Constantine IX and Zoe](https://smarthistory.org/middle-byzantine-mosaics-hagia-sophia/). The image uses [Myrabella’s CC0 photograph](https://commons.wikimedia.org/wiki/File:Empress_Zoe_mosaic_Hagia_Sophia.jpg), including the missing pieces visible today. A single surviving [seraph photographed by Remataklan](https://commons.wikimedia.org/wiki/File:Angel-in-hagia-sophia.jpg) in the public domain stands in for the four figures on the pendentives.

The [Omphalion pavement](https://whc.unesco.org/document/188386#page=10) is reconstructed from [photographs of its surviving stonework](https://commons.wikimedia.org/wiki/Category:Omphalion_in_Hagia_Sophia). Each disc and border fits into a cutout in the floor. The dimensions, stone colours and distribution of the smaller pieces are approximate.

The ramp layout, details of the conches and openings, fittings, lighting, colours, fountain, plantings, market, small chapel and views across the city are interpretive. The surrounding buildings and ships are scenery. Visitors can enter areas that would historically have been restricted. The soundscape is synthesized in the browser.

## Assets and maintenance

The sky, plaster and paving use CC0 sources from Poly Haven. Greg Zaal and Jarod Guest created [Kloofendal 48d](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). Rob Tuytel created [White Plaster](https://polyhaven.com/a/white_plaster_02) and [Marble](https://polyhaven.com/a/marble_01). The paving uses [Stone Pavers by Amal Kumar](https://polyhaven.com/a/stone_pavers) and [Stone Floor by Dimitrios Savva](https://polyhaven.com/a/stone_floor). Font and engine licences are in `public/licenses/`.

- `npm test` checks the walk from the court into the church, both flights of the ambo, the sanctuary and apse, the ramp in both directions, the upper promenade, the railings, the terrace and all twelve starting positions. It also traces the route at waist and eye height to catch decorative geometry that projects into the walking space.
- `npm run check` exercises WebGPU, navigation and controls in locally installed Chrome while the development server is running on port 5173.
- `npm run check:production` checks the production preview on port 4173, including emulated touch, fullscreen, WebGL 2 and operation with remote requests blocked. Both browser checks accept a `URL` environment variable and save captures under `.impeccable/review/`.
- `npm run check:standalone` opens the portable HTML directly in offline Chrome and checks movement, the guide, sound controls, the gallery and both rendering paths.
- `node scripts/textures.mjs` regenerates the procedural stone, brickwork, ornament, wood, leaves and other custom maps. Run `node scripts/masonry.mjs` for only the terracotta and mortar. All required assets are already included.

The masonry shader lays individual fired faces from 512 variations with matching relief maps. The mineral shader blends overlapping cuts from the source stone, closes the grain around each column and preserves the deliberate mirror patterns of paired wall panels. The paving shader reuses individual photographed stones and separates matching faces in nearby rows.

### Optional lighting bake and surface check

For changes to the architecture, the static volume in `public/art/ambient.webp` stores sky visibility, reflected sunlight and lamp illumination. The following commands rebuild it using a C++17 compiler, Embree 4 and ImageMagick 7. Use the appropriate include and library paths for your Embree installation.

```sh
mkdir -p .bake
node scripts/export.mjs .bake/scene.bin
c++ -std=c++17 -O3 -pthread scripts/irradiance.cpp -lembree4 -o .bake/irradiance
.bake/irradiance .bake/scene.bin .bake/volume.raw 512
magick -depth 8 -size 3328x1520 rgb:.bake/volume.raw -define webp:lossless=true public/art/ambient.webp
```

After regenerating the light volume, start the development server on port 5173 and run `node scripts/reflections.mjs` in another terminal. This uses local Chrome to capture the nave, aisle and atrium. The script disables the existing panoramas during capture to prevent feedback. Rebuild the Vite and portable copies after updating any maps.

The optional surface check looks for nearly coplanar faces at the same depth as the nearest visible surface. Use the same scene export as above, including the two sidecar files named `.meshes` and `.views`.

```sh
c++ -std=c++17 -O3 scripts/check-surfaces.cpp -lembree4 -o .bake/check-surfaces
.bake/check-surfaces .bake/scene.bin 180000
```

The last argument sets the number of rays per viewpoint. The checker samples the twelve visitor stops and 32 extra positions along the walk, reports the mesh names and coordinates of possible conflicts and returns a nonzero status if any are found. Shared triangle edges are excluded. This covers the static architecture exported for lighting. Moving objects still need a visual check in the browser.

To also test the 160 instanced capital carvings at full resolution from ten additional viewpoints, use the larger export.

```sh
node scripts/export.mjs .bake/detailed.bin --carvings
.bake/check-surfaces .bake/detailed.bin 200000
```
