# Aurelia · Worli, Mumbai

An interactive architectural concept. Aurelia, its inventory, areas and visualisations are fictional. The location is illustrative. No property is being offered for sale.

## Run locally

Use Node.js 24 with npm. From the project root run `npm ci`, then `npm run dev -- --port 5188`. Open http://localhost:5188 in a WebGL 2 browser. The city map uses online Esri World Imagery for satellite views and OpenFreeMap for street geometry and labels. The tower, interiors, panoramas, local geometry, fonts and photos are bundled.

`npm run build` creates dist. Use `npm start` to preview the build. `npm test` checks the build in installed Chrome via Playwright with reduced motion, an isolated temporary enquiry directory and a local preview server. `node tools/motion.mjs` captures touch navigation and normal-motion frames against the dev server at port 5188.

## Explore

- Hover over the tower in Overview or press Explore tower. Select a storey by clicking the model or using the level controls. Drag to orbit and scroll or pinch to zoom. Level 15 is the sky garden. Each of the other 29 levels uses the same illustrative 3 BHK layout.
- View from this floor opens a balcony camera on the selected level. Pick any of the 30 levels to compare views while holding the bearing, pitch and zoom. Level 15 is a garden viewpoint and leaves the last residential selection intact. Choose Worli coast, Sea Link, Arabian Sea, City skyline or South Mumbai to move to the corresponding facade. Drag to turn, use the wheel or zoom buttons to change field of view, and reset to return to the coast.
- The height is eye level above the model street plane. It includes the 7 m podium, 3.6 m per preceding storey, 0.48 m slab and a 1.6 m standing eye height. The compass reads clockwise from geographic north. The Sea Link preset uses a narrower field of view aimed at the center of the Bandra pylon from the north balcony. Closer structures may block distant landmarks.
- View floor plan separates the building and opens the furnished cutaway. Pick a room, change lighting or zoom. The sun, moon and clock choose morning, night and sunset.
- In Living room, select 360° for the spherical panorama. TV on / off turns toward the screen. Channel + switches architectural stills.
- Walk in 3D opens a separate first-person model. Drag to turn, W/S to walk, A/D to turn, or use the on-screen controls. The room picker moves between four viewpoints. Curtains operates the window covering across the apartment. Collision checks cover the main walls and large furniture only.
- The guided tour is a timed sequence of renderings. Use arrows or swipe to change scenes. The ocean sound is generated locally. Escape returns to the previous level of the tour.
- In Location choose a destination, rotate the map with right drag, tilt with two fingers or toggle 2D/3D. Zoom to level 14 or closer for building geometry. Click a building for its modeled height and source. Switch to 2D to see satellite imagery without the extrusions. View location photo opens a credited photograph of the selected area. The gold site marker opens the tower.

## Model and imagery

The editable Blender source is tools/Aurelia.blend. tools/model.py regenerates it and public/aurelia.glb from the project root with Python 3.13 and bpy 5.2.4. The procedure overwrites those two generated files. Three.js renders the model, cutaway, surroundings and walk. The original AI-assisted stills and panorama are art direction studies. They differ from the simplified real-time model. The time control blends three lighting studies on still images and adjusts the lights in WebGL. It does not calculate solar exposure. The balcony and orbit cameras share a single georeferenced scene. The origin is the illustrative site at 19.01062 N, 72.8163 E. The model assumes the long edges run east to west. Lighting, sea level and visibility are artistic choices.

## Data and attribution

319,703 source polygons within the selected Mumbai-area extent (72.76–72.99 E, 18.88–19.28 N), tiled by tools/city.mjs. This includes areas outside municipal limits and gaps and mistakes in machine-detected footprints. It is not a registry of unique buildings. Fallback heights are synthetic, based on footprint size and a deterministic spatial variation. No survey measurements are implied. The local scene contains 7,007 building parts including roof details. Some are clipped at tile boundaries. The Location map combines these footprints with mapped buildings near the featured destinations.

- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) under [CDLA Permissive 2.0](public/footprints-license.txt). The India tile 123300311 in the February 2026 release supplied 167,887 features. To regenerate, use the corresponding compressed file from [Microsoft's index](https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv) as tools/city.gz.
- [Google Research Open Buildings v3](https://sites.research.google/gr/open-buildings/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). tools/south.py filters tile 3be7 at confidence above 0.65 south of 19.04 N, contributing 151,816 features. Uses requests and shapely. Run before node tools/city.mjs to supply tools/south.gz. Both sources are filtered, tiled and assigned estimated heights.
- [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Local Worli vector tiles in public and derived public/site.json are provided under ODbL. node tools/worli.mjs downloads twelve tiles. tools/ground.py uses mapbox-vector-tile and shapely to extract the local shoreline and roads.
- After rebuilding the base tiles, run `python tools/refine.py` with requests, shapely 2 and mapbox-vector-tile. It merges OpenFreeMap building polygons with render heights above 5 m, filters footprints against roads and water, and adds bridge geometry, shadows and rooftop structures. The combined tiles in public/city are available under ODbL. OpenStreetMap render heights can be inferred from floor counts. Facades, roof details, road widths, lane markings, support positions and shadows are illustrative. Satellite and map surveys can differ in date and alignment.
- [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) streams online with provider credits displayed on the map. Confirm provider licensing for your deployment before publishing. The seven Wikimedia Commons photographs in public/locations are separate reference views. Each photo dialog links to the original file, creator credit and license as listed in photos.js.
- The shared Bandra channel model in bandra.js uses the [published pylon height](https://www.gcet.ac.in/uploads/gcetbrochure/CE/brick_9.pdf#page=31) and the satellite alignment. Cables, anchor points, deck levels and piers are approximations. The model covers the central span.
- Run `python tools/neighbourhood.py` after the tile steps to produce public/worli.json under ODbL. It transforms the same zoom-14 city and OpenFreeMap tiles into local metres. Distant geometry is simplified and the renderer excludes extreme heights over 400 m in this dataset. The tower scene streams ground imagery at zooms 17 and 18, with local materials available if offline. Vehicles, roadside planting, facade details and the proposed entrance are illustrative. The street network and shoreline can differ from the photos where construction has changed.
- Run `node tools/views.mjs` after the production build for visual checks. Set MOTION=1 for normal motion.
- The generated tiles, JSON and GLB files are included. Regeneration is optional.

## Enquiries

The Vite development and preview servers accept POST /api/enquire and append validated records to ~/.aurelia/enquiries.jsonl. AURELIA_STORE can override the directory. Stored fields are name, email, Indian mobile number, level, ID and timestamp. The confirmation means a local record was saved. There is no outbound messaging, scheduling, live availability feed or agent integration.

This build is intended for local demonstration. Use test data. Static hosting alone will not provide the endpoint. Before public launch, provide a production backend with restricted storage, retention controls, consent text, abuse protection and an approved sales destination. Replace concept content with verified property information.

## Live rendering update

The tower combines real-time WebGL geometry with procedural glass and sky shaders. Window interiors use the included room studies as textures. Neighbouring buildings use footprint geometry and simulated windows, with illustrative canopy and street lighting. Water reflections sample a sky texture. These are artistic approximations and are not ray-traced or surveyed views.

The furnished model uses a second UV set and a 2048-pixel ambient occlusion bake. Run `python tools/bake.py` after regenerating the Blender file to refresh public/home.glb and public/ao.png. It uses Blender Cycles via bpy. The live furniture accents are generated by finish.js and tour.js. The included 1K [Poly Haven](https://polyhaven.com/license) surfaces are CC0. The source assets are [American walnut veneer](https://polyhaven.com/a/american_walnut_veneer), [Marble 01](https://polyhaven.com/a/marble_01), [Quatrefoil jacquard](https://polyhaven.com/a/quatrefoil_jacquard_fabric) and [Aerial grass rock](https://polyhaven.com/a/aerial_grass_rock). tools/textures.py retrieves the diffuse, normal and roughness maps.

The tower uses a moving orbit camera. Choosing another level frames it automatically. The floor plan transition physically separates the building, tracks the selected slab and fades the surrounding scene. The room gallery and overview use separate art-directed images. Browsers supporting View Transitions blend between scenes. Reduced motion skips the camera paths and the moving water. The 360° lounge panorama remains a fixed sunset scene.
