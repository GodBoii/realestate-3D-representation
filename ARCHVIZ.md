# Aurelia rendering plan

The [reference walkthrough](https://www.instagram.com/siavash_ahmadi/reel/DhYzDo9ukRF/) shows a UE5 interior filmed on a display. The most useful comparisons are the lounge around 16 seconds, stair lighting around 50 seconds and the wide living area around 84 seconds. Look for soft gradients across pale surfaces, shadows under objects, irregular upholstery silhouettes and warm pools of light. The recording does not establish the underlying lighting algorithm or a target frame rate.

Keep the interactive browser tour as the delivery target for this pass. Use the Blender studies for controlled lighting comparisons. The rendered film and packed studies have their own pipelines.

## First pass in the live tour

- Restore planar captures in the HDR room pass. The walkthrough camera sees layer 1 while reflection cameras see only layer 0. Check the reception slats in the lobby floor and move past the vanity to check the mirror.
- Match stone joints, wear and reflected detail in the shared areas. Inspect the lamp fittings and reception counter at walking distance. Check the sofa throw against the rounded seat from both sides.
- Replace Aurelia's flat window imagery with view-dependent room intersections. Orbit a middle floor at sunset and inspect the recesses at oblique angles. These bays approximate depth and do not reproduce individual floor plans.
- Drive sea normals with directional waves and filter unresolved wavelengths. Check the horizon and bridge from a low floor and the tower overview. This models surface shading only.

## Second pass in the live tour

- Run `python tools/sky_bounce.py` from the repository root with bpy 5.2 to regenerate `public/sky-bounce.png` after changing `public/home.glb`. The new atlas uses the existing UVs and includes only indirect diffuse light from the balcony. The fixture atlas stays separate. Direct sun and the window area light still run in Three.js. The curtain control attenuates the whole sky contribution, so partly drawn panels do not cast individually baked gradients.
- The room pass gathers nearby reflected colour from visible surfaces and reconstructs depth at texel centres. This supplements the bake for procedural furniture. Off-camera objects cannot contribute through this pass.
- The main apartment now uses shaped cushions, bordered rugs, sheers, a rolled oak tabletop, opal pendant lights, pleated shades and continuous bedding. Curtain motion uses precomputed mesh poses. Tower planting follows the water clock, and the entrance has runners, tread inserts and a slatted soffit. Balcony fittings disappear beyond 48 metres. Mirror captures shrink at low projected coverage.
- Compare the level 24 living room and primary suite at noon and sunset, plus closed curtains, night and the tower overview. Check the camera presets at 1440 × 900 before moving the camera. A browser viewport at phone width tests layout and capture sizing but cannot measure thermal or GPU limits on a handset.

## Remaining validation and expansion

1. Match the furnished apartment camera in Cycles, including the geometry added in the browser. Compare illumination with partially drawn curtains and check off-screen colour transfer.
2. Bake the other properties on their own UV layouts. Check individual furniture dimensions and seating contact for each floor.
3. Inspect the entrance and balcony hardware at walking distance. Profile individual reflection passes and sustained navigation on physical phones.

For every pass, preserve matched views at noon, sunset and night. Compare a moving camera as well as stills. Run `npm run build`, `npm test` and `node tools/test-interiors.mjs` before publishing.
