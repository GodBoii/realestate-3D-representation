# Aurelia rendering plan

The [reference walkthrough](https://www.instagram.com/siavash_ahmadi/reel/DhYzDo9ukRF/) shows a UE5 interior filmed on a display. The most useful comparisons are the lounge around 16 seconds, stair lighting around 50 seconds and the wide living area around 84 seconds. Look for soft gradients across pale surfaces, shadows under objects, irregular upholstery silhouettes and warm pools of light. The recording does not establish the underlying lighting algorithm or a target frame rate.

Keep the interactive browser tour as the delivery target for this pass. Use the Blender studies for controlled lighting comparisons. The rendered film and packed studies have their own pipelines.

## First pass in the live tour

- Restore planar captures in the HDR room pass. The walkthrough camera sees layer 1 while reflection cameras see only layer 0. Check the reception slats in the lobby floor and move past the vanity to check the mirror.
- Match stone joints, wear and reflected detail in the shared areas. Inspect the lamp fittings and reception counter at walking distance. Check the sofa throw against the rounded seat from both sides.
- Replace Aurelia's flat window imagery with view-dependent room intersections. Orbit a middle floor at sunset and inspect the recesses at oblique angles. These bays approximate depth and do not reproduce individual floor plans.
- Drive sea normals with directional waves and filter unresolved wavelengths. Check the horizon and bridge from a low floor and the tower overview. This models surface shading only.

## Next passes in priority order

1. **Light and exposure.** Match one living-room camera in Blender and Chrome. Render a daylight reference with curtains open and closed. Compare the ceiling, sofa underside and window reveals. Bake separate sky and lamp contributions into the existing secondary UVs, then mix them with the time and curtain controls. Exclude direct sunlight from the bake so moving shadows stay aligned.
2. **Furniture and materials.** Replace the remaining block-shaped seating, coarse table rims and flat rugs in that room. Use measured fabric scale, softened edges, stitched borders and contact deformation. Walk around the sofa and check at seat height before transferring the materials to other properties.
3. **Building and street.** Build a detailed entrance and one full balcony bay with actual reveals, door tracks, rail fixings and planted beds. Swap to simpler geometry at distance. Check the transition from street level, a neighbouring balcony and the tower orbit before repeating across buildings.
4. **Motion and performance.** Measure frame times for a fixed orbit and walk on a phone and desktop. Profile reflection captures separately. Budget resolution by projected surface area, then test curtain motion, foliage and water together. Verify that reduced motion still produces a complete static frame.

For every pass, preserve matched views at noon, sunset and night. Compare a moving camera as well as stills. Run `npm run build`, `npm test` and `node tools/test-interiors.mjs` before publishing.
