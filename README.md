# Aurelia · Worli, Mumbai

An interactive architectural concept. Aurelia, its inventory, areas and visualisations are fictional. The location is illustrative. No property is being offered for sale.

## Nine property studies

Open [the gallery](studies/index.html) locally in a browser or visit [the development gallery](http://localhost:5188/studies/index.html) while Vite is running. Pick a building and a room, then select a large image to inspect it. Use the arrow keys to move between images and Escape to close. The gallery and packed Blender files are separate from the production web build.

Each file opens with an exterior scene. In Blender 5.2, use the Scene selector to switch to a fitted floor and Numpad 0 to look through its camera. F12 renders the active view. For an alternate composition, select a camera named Study in the Outliner and use Ctrl Numpad 0. Camera names without the Study prefix also include the walking viewpoints. The sky, materials and textures are packed. A shared city collection provides the surrounding buildings. The furniture and facade mesh batches are grouped by material. The interiors use the live tour's representative layouts and elevations, with a separate scene for each special floor.

| Blender file | Furnished levels | PNGs including exterior |
| --- | --- | --- |
| [Indigo Hotel](studies/indigo/indigo.blend) | 1 art lobby, 10 guest suite, 16 sunset bar | 2 |
| [Lotus Galleria](studies/lotus/lotus.blend) | 1 pottery market, 3 ceramics hall, 6 garden café | 2 |
| [Sol House](studies/sol/sol.blend) | 1 palm lounge, 8 guest suite, 12 roof garden | 2 |
| [Folio Arcade](studies/folio/folio.blend) | 1 bookshop, 2 reading gallery, 5 reading café | 2 |
| [Pearl Hotel](studies/pearl/pearl.blend) | 1 reception, 14 ocean salon and king suite, 21 infinity pool | 5 |
| [Saffron House](studies/saffron/saffron.blend) | 1 courtyard and arcade, 4 salon and suite, 7 sunset bar | 6 |
| [Canopy](studies/canopy/canopy.blend) | 1 lobby, 12 living room and terrace, 18 roof garden | 5 |
| [Meridian](studies/meridian/meridian.blend) | 1 lobby, 34 boardroom and lounge, 36 directors' club | 5 |
| [Haven Suites](studies/haven/haven.blend) | 1 tea house, 12 tatami suite, 18 bridge and corner suite, 19 spa | 6 |

To regenerate from the repository root after installing the dependencies below, run `node tools/property-models.mjs` and then `python tools/property_studies.py --preview` using bpy 5.2.4 and NumPy. Preview renders go to tools/exterior-cache/properties/proofs. The builder uses tools/Worli.blend for the city and reads geometry from the same functions as the interactive tour. It replaces screen-based shading with Cycles lights and materials. The city and site are illustrative.

Remove `--preview` to write the nine Blender files and 35 full-size PNGs under studies. Use `--property haven --only bridge spa` to render selected images. A full-size run also rebuilds the selected property's blend file, even when limiting the image list. Save manual edits under a different name first.

## Run locally

Use Node.js 24 with npm. From the project root run `npm ci`, then `npm run dev -- --port 5188`. Open http://localhost:5188 in a WebGL 2 browser. The city map uses online Esri World Imagery for satellite views and OpenFreeMap for street geometry and labels. The tower, interiors, local geometry, fonts and exterior film are bundled.

`npm run build` creates dist. Use `npm start` to preview the build. `npm test` checks the build in installed Chrome via Playwright with reduced motion, an isolated temporary enquiry directory and a local preview server. `node tools/motion.mjs` captures touch navigation and normal-motion frames against the dev server at port 5188.

## Explore

Open **Buildings** and select a name to orbit its exterior. The footprints link below each new property opens its featured 3D space. From the exterior, choose a level and select **Walk in 3D** or **Floor plan**. The furnished cutaway and the walkthrough share geometry. Drag to rotate the plan, then select a room label to enter it. Drag to look, hold W/S to move and A/D to turn, or hold the on-screen arrows. The room selector follows a collision-checked route, and manual movement interrupts it. Reduced motion switches viewpoints immediately.

| Property | Typical floor | Special levels |
| --- | --- | --- |
| Indigo Hotel | Guest salon with pendant cluster, king suite and bath | Art lobby on 1, sunset bar on 16 |
| Lotus Galleria | Glazed vessels, central plinth and display islands | Pottery market on 1, garden café on 6 |
| Sol House | Guest salon, king suite, bath and breakfast room | Palm lounge on 1, roof garden on 12 |
| Folio Arcade | Bookshelves, book tables and a planted reading gallery | Bookshop on 1, reading café on 5 |
| Pearl Hotel | Ocean salon, king suite, bath and breakfast room | Reception on 1, pool deck on 21 |
| Saffron House | Guest salon, king suite, bath and breakfast room | Courtyard restaurant on 1, sunset bar on 7 |
| Canopy | Living room, kitchen, bedroom and terrace | Lobby on 1, roof garden on 18 |
| Meridian | Boardroom, lounge, studio and coffee bar | Lobby on 1, directors’ club on 36 |
| Haven Suites | Tatami suite, soaking room and tea table | Tea house on 1, skybridge on 18, spa on 19 |

Regular levels reuse a layout with the city camera at the selected elevation. Use the level menu for vertical travel. The new properties use live Three.js geometry with material textures. Run `node tools/test-interiors.mjs` to check room routes for the 16 layouts.

- Click a floor on the live tower in Overview or press Explore tower. Select a storey by clicking the model or using the level controls. Drag to orbit and scroll or pinch to zoom. The footprints control moves to the west entrance at a standing height of 1.6 m above the paving. Use Reset view to return to the aerial framing. Level 15 is the sky garden. Each of the other 29 levels uses the same illustrative 3 BHK layout.
- View from this floor opens a balcony camera on the selected level. Pick any of the 30 levels to compare views while holding the bearing, pitch and zoom. Level 15 is a garden viewpoint and leaves the last residential selection intact. Choose Worli coast, Sea Link, Arabian Sea, City skyline or South Mumbai to move to the corresponding facade. Drag to turn, use the wheel or zoom buttons to change field of view, and reset to return to the coast.
- The height is eye level above the model street plane. It includes the 7 m podium, 3.6 m per preceding storey, 0.48 m slab and a 1.6 m standing eye height. The compass reads clockwise from geographic north. The Sea Link preset uses a narrower field of view aimed at the center of the Bandra pylon from the north balcony. Closer structures may block distant landmarks.
- View floor plan separates the building and opens the furnished cutaway. Pick a room, change lighting or zoom. The sun, moon and clock choose morning, night and sunset.
- Selecting Enter residence or a room pin opens the numbered door to the selected Aurelia residence. Drag or walk to skip the opening. Reduced motion skips it automatically. The west-facing windows and terrace show the surrounding 3D city at the selected floor height. Drag to turn, W/S to walk, A/D to turn, or use the on-screen controls. Choose from seven viewpoints in the residence, including all three bedrooms and the wash area. The camera moves through the apartment until you drag, walk or select another room. Reduced motion goes straight to the destination. Curtains draws the linen panels and changes the room lighting. Collision checks cover the main walls and large furniture only.
- Amenities opens the rooftop pool in 3D. Select Ground · Entrance, 15 · Sky garden or Roof · Infinity pool from the tower level selector or the walkthrough picker. Residence returns to your apartment. The 29 residential levels share one layout. The shared spaces are separate walkable scenes at the corresponding heights.
- Watch tour opens a 15-second 1080p exterior film rendered from the 3D model. Reduced motion starts the film paused. The ocean sound is generated locally. Escape returns to the previous level of the tour.
- In Location choose a destination, rotate the map with right drag, tilt with two fingers or toggle 2D/3D. Zoom to level 14 or closer for building geometry. Hover over any of the ten featured buildings to see the floor under the pointer. Click or tap its model or gold label to open the exterior tour. Other buildings show their mapped or estimated height on hover. Switch to 2D to see satellite imagery without the extrusions. The Navi Mumbai group includes Vashi, Sanpada, Nerul, Seawoods, CBD Belapur, Kharghar, Kopar Khairane, Ghansoli, Airoli and New Panvel. Rail lines and station labels use OpenFreeMap data.

## Model and imagery

The editable Blender source is tools/Aurelia.blend. tools/model.py regenerates it and public/aurelia.glb from the project root with Python 3.13 and bpy 5.2.4. The procedure overwrites those two generated files. Three.js renders the model, cutaway, surroundings and walk. The time control adjusts the lights in WebGL. It does not calculate solar exposure. The balcony and orbit cameras share a single georeferenced scene. The origin is the illustrative site at 19.01062 N, 72.8163 E. The model assumes the long edges run east to west. Lighting, sea level and visibility are artistic choices.

## Data and attribution

The original western dataset contains 319,703 source polygons within the selected Mumbai-area extent (72.76–72.99 E, 18.88–19.28 N), tiled by tools/city.mjs. This includes areas outside municipal limits and gaps and mistakes in machine-detected footprints. It is not a registry of unique buildings. Fallback heights are synthetic, based on footprint size and a deterministic spatial variation. No survey measurements are implied. The local scene contains 7,007 building parts including roof details. Some are clipped at tile boundaries. The Location map combines these footprints with mapped buildings near the featured destinations.

- From zoom-14 column 11513 eastward (72.97119–73.1645 E), the map switches to public/navi.pmtiles. It uses 568,772 input polygons from Google Open Buildings v3 tile 3be7 above 0.65 confidence, refined with OpenFreeMap buildings, water and roads. This archive replaces overlapping western tiles. Estimated heights for footprints over 3,500 m² are capped at 24 m. The combined eastern data is available under ODbL. Serve the archive with HTTP byte range support.
- To regenerate the eastern archive, download the [3be7 source](https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_6_gzip_no_header/3be7_buildings.csv.gz) to tools/east.gz. Install the Python dependencies for refine.py below plus pmtiles and run `python tools/navi.py` from the project root after npm ci. This rebuilds the intermediate tiles and the archive without modifying the Worli scene.
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) under [CDLA Permissive 2.0](public/footprints-license.txt). The India tile 123300311 in the February 2026 release supplied 167,887 features. To regenerate, use the corresponding compressed file from [Microsoft's index](https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv) as tools/city.gz.
- [Google Research Open Buildings v3](https://sites.research.google/gr/open-buildings/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). tools/south.py filters tile 3be7 at confidence above 0.65 south of 19.04 N, contributing 151,816 features. Uses requests and shapely. Run before node tools/city.mjs to supply tools/south.gz. Both sources are filtered, tiled and assigned estimated heights.
- [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Local Worli vector tiles in public and derived public/site.json are provided under ODbL. node tools/worli.mjs downloads twelve tiles. tools/ground.py uses mapbox-vector-tile and shapely to extract the local shoreline and roads.
- After rebuilding the base tiles, run `python tools/refine.py` with requests, shapely 2 and mapbox-vector-tile. It merges OpenFreeMap building polygons with render heights above 5 m, filters footprints against roads and water, and adds bridge geometry, shadows and rooftop structures. The combined tiles in public/city are available under ODbL. OpenStreetMap render heights can be inferred from floor counts. Facades, roof details, road widths, lane markings, support positions and shadows are illustrative. Satellite and map surveys can differ in date and alignment.
- [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) streams online with provider credits displayed on the map. Confirm provider licensing for your deployment before publishing.
- The shared Bandra channel model in bandra.js uses the [published pylon height](https://www.gcet.ac.in/uploads/gcetbrochure/CE/brick_9.pdf#page=31) and the satellite alignment. Cables, anchor points, deck levels and piers are approximations. The model covers the central span.
- Run `python tools/neighbourhood.py` after the tile steps to produce public/worli.json under ODbL. It transforms the same zoom-14 city and OpenFreeMap tiles into local metres. Distant geometry is simplified and the renderer excludes extreme heights over 400 m in this dataset. The tower scene streams ground imagery at zooms 17 and 18, with local materials available if offline. Vehicles, roadside planting, facade details and the proposed entrance are illustrative. The street network and shoreline can differ from the photos where construction has changed.
- The entrance loop in `driveway.json` and three short approach links are illustrative. The 3D scene joins endpoints across tiles, grades ramps and models motorway tunnels with portals. Ordinary cul-de-sacs remain. After regenerating the street network run `python tools/groves.py` followed by `python tools/test_roads.py` to check elevations, access from the entrance and clearance. With Vite on port 5188, `node tools/check-roads.mjs` saves eight views in tools/exterior-cache/roads.
- Run `node tools/views.mjs` after the production build for visual checks. Set MOTION=1 for normal motion.
- The generated tiles, JSON and GLB files are included. Regeneration is optional.

## Enquiries

The Vite development and preview servers accept POST /api/enquire and append validated records to ~/.aurelia/enquiries.jsonl. AURELIA_STORE can override the directory. Stored fields are name, email, Indian mobile number, level, ID and timestamp. The confirmation means a local record was saved. There is no outbound messaging, scheduling, live availability feed or agent integration.

This build is intended for local demonstration. Use test data. Static hosting alone will not provide the endpoint. Before public launch, provide a production backend with restricted storage, retention controls, consent text, abuse protection and an approved sales destination. Replace concept content with verified property information.

## Live rendering update

The WebGL renderer captures the water, sky, terrain and surrounding buildings in a cube map when lighting changes. Glass samples this capture with height and viewing-angle corrections. The capture does not track individual passing vehicles. Directional shadows cover the tower and its immediate surroundings. Distant windows use a Cycles atlas of four facade types. Roof equipment and tree placements are illustrative.

### Rendering study

[Open the Cycles still](tools/Worli.png) or [download the editable scene](tools/Worli.blend). Keep the tools and public directories together. The Blender scene references eight images under public using relative paths. The original tools/Aurelia.blend remains the source for the GLB and apartment bake.

Run `python tools/cinema.py --preview` from the repository root with bpy 5.2.4. This produces a six-sample draft in tools/exterior-cache/study.png. Run without the flag to rebuild tools/Worli.blend and the 1920 by 2160 PNG at frame 60. The saved camera moves over 120 frames. Cycles uses OptiX when available. The study uses the original tower with added screens, fins and planting, simplified outer building rings, roads and curb lines. The other nine featured properties and live traffic belong to the web scene. Watch tour uses the WebGL film.

| Effect | Where to inspect it | Implementation and limits |
| --- | --- | --- |
| Procedural noise | Open water, stone and the 3D map | A smooth lattice of wear crosses the floor joints. Lotus uses a speckled glaze in Cycles. Ocean ripples fade below a pixel. Cycles varies polish across tile boundaries with object-space noise. Map walls use a deterministic mineral pattern and a continuous band of reflected buildings. |
| Normal maps | Canopy planks and Pearl stone | The live floor offsets diffuse, OpenGL normal and roughness samples together. Continuous UV gradients prevent seams from blurring. A bevel at the joint perturbs both the tangent normal and the reflected view. In Cycles the Courses UV layer adds a recessed joint over the scanned normal. |
| Roughness maps | Floor highlights | The green channel modulates live planar reflection spread. Cycles combines the scan with broad variations in wear and drives a smoother clear coat from the same signal. |
| Ambient occlusion | Balcony recesses and building bases | Four pairs of depth samples estimate exterior contact shading. Off-screen geometry is unavailable. MapLibre shades walls and ground. Room contact masks compound at corners with a cap to preserve detail. Cycles mixes short-range occlusion with indirect light. |
| HDRI sky | Rotate toward the sea and change the clock | The visible sun and ocean highlights follow the key light. Day and dusk share angular colour response in both the visible sky and filtered environment. Night reflections use a cool luminance remap of the dusk panorama. Environment filtering runs at presets and after slider movement settles. |
| Soft shadows | Street view and city map | PCF filter width follows the selected site's shadow camera and time of day. Room shadows use a 21–52 mm filter radius as the sun lowers. The map softens polygon edges with a zoom-dependent fringe. Cycles varies solar angle and lamp radius. |
| Planar reflection | Pearl pool, washroom mirrors and floors | Local reflection cameras exclude each other. Pool reflections and surface normals share seven waves. A nine-tap weighted filter spreads floor reflections with roughness and distance. Cycles traces glossy rays directly. |
| Subsurface scattering | Planting, linen and upholstery | Cycles uses short scattering distances for ceramic slip, property textiles and leaves, with a translucent lobe for open leaf meshes. WebGL approximates transmission with shadowed backlighting. |
| Particles | Entrances at standing height | Seeded motes brighten when viewed towards the sun, rise together in gusts and fade near the eye and beyond planting beds. Reduced motion freezes their clock. |
| Volumetric lighting | Orbit toward the setting sun | Twelve steps integrate shadowed light and extinction over the first 340 metres. Light fades at the shadow volume boundary. The marine layer thins with altitude in WebGL and Cycles. |
| Motion blur | Street approach and film | A depth-aware camera shutter spans up to 16 pixels, capped at half a frame and 1/48 second. Longer trails use up to eleven taps. Resizing and film cuts reset the shutter. Reduced motion disables live blur. The Cycles flyby uses a half-frame shutter. Property stills keep it off. |
| Colour grade | Exterior orbit and Watch tour | Chroma-sensitive saturation, cool shadows and warm highlights feed a peak-channel roll-off to preserve saturated lamps. Cycles uses AgX with medium-high contrast and separate exterior and room exposures. |

The exterior pass runs on the main orbit and street camera. Walkthroughs, balcony views, cutaways and cube probes retain their separate compositing paths. The time control changes the lighting.

### Rebuild the exterior

1. Run `python tools/exterior_assets.py` with requests installed. The CC0 source models and HDR panoramas are cached in tools/exterior-cache. They come from Poly Haven's [Island Tree 02](https://polyhaven.com/a/island_tree_02), [Shrub 02](https://polyhaven.com/a/shrub_02), [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky) and [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky).
2. Run `python tools/skies.py` with bpy and NumPy to rebuild public/day.hdr and public/sunset.hdr from the cached panoramas. Run `python tools/canopy.py` and `python tools/bays.py` using bpy. These render the canopy projections and window atlas in Cycles. The first script also exports the entrance shrubs and sky images. Run `python tools/groves.py` with Shapely 2 to regenerate the illustrative planting locations from public/worli.json.
3. Start Vite on port 5188. Run `node tools/film.mjs --preview` to inspect the shot endpoints or `node tools/film.mjs` for the complete 360-frame WebGL sequence. The film uses the same exterior model and baked assets as the interactive viewer. Install imageio-ffmpeg and run `python tools/encode_film.py` for the web version or add `--master` to save a higher bitrate copy in the project root.

### Apartment

The furnished model uses a second UV set and a 2048-pixel ambient occlusion bake. Run `python tools/bake.py` after regenerating the Blender file to refresh public/home.glb, public/ao.png and public/interior-light.png. It uses Blender Cycles via bpy to bake ambient occlusion and diffuse light from the interior fixtures. The time control varies the contribution of this fixed lighting alongside the live directional shadows. The lobby is modelled in 3D. Upper-storey glazing uses view-dependent room imagery. The surroundings use estimated facades and rooflines. The live furniture accents are generated by finish.js and tour.js. The included 1K [Poly Haven](https://polyhaven.com/license) surfaces are CC0. The source assets are [American walnut veneer](https://polyhaven.com/a/american_walnut_veneer), [Marble 01](https://polyhaven.com/a/marble_01), [Quatrefoil jacquard](https://polyhaven.com/a/quatrefoil_jacquard_fabric) and [Aerial grass rock](https://polyhaven.com/a/aerial_grass_rock). Additional CC0 surfaces include [Asphalt 02](https://polyhaven.com/a/asphalt_02), [White Plaster 02](https://polyhaven.com/a/white_plaster_02), [Rough Linen](https://polyhaven.com/a/rough_linen) and [Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004). tools/textures.py retrieves the diffuse, normal and roughness maps.

The tower uses a moving orbit camera. Choosing another level frames it automatically. The floor plan transition physically separates the building, tracks the selected slab and fades the surrounding scene. The overview uses the live tower and room pins open the walkthrough directly. Browsers supporting View Transitions blend between scenes. Reduced motion skips the camera paths and the moving water.
