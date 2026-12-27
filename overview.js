import * as T from "three";
import { surroundings } from "./neighbourhood.js";
import { buildingDetails } from "./city-detail.js";

// Local metres for the overview only. Keep the survey coordinates for all tours.
const plots = {
  pearl: [-8, -97],
  canopy: [72, -78],
  meridian: [132, -117],
  haven: [113, 0],
  saffron: [47, 35],
};

export function splitPlots(footprints) {
  const sites = Object.values(plots).map(
    ([x, z]) =>
      new T.Box2(new T.Vector2(x - 19, z - 17), new T.Vector2(x + 19, z + 17)),
  );
  // Leave a clear approach to the low courtyard building from the waterfront.
  const [x, z] = plots.saffron;
  sites.push(
    new T.Box2(new T.Vector2(x - 43, z), new T.Vector2(x + 14, z + 57)),
  );
  const displaced = [],
    permanent = [];
  for (const feature of footprints) {
    const ring = feature[2][0];
    const bounds = new T.Box2();
    for (const [x, z] of ring) bounds.expandByPoint(new T.Vector2(x, z));
    const overlaps = sites.some((site) => bounds.intersectsBox(site));
    (overlaps ? displaced : permanent).push(feature);
  }
  return { permanent, displaced };
}

export function overviewLayout(base, blocks, displaced) {
  const models = Object.entries(plots).map(([id, [x, z]]) => {
    const model = base.getObjectByName(id);
    return {
      model,
      original: model.position.clone(),
      position: new T.Vector3(x, model.position.y, z),
    };
  });
  const context = surroundings(displaced);
  context.material = blocks.material;
  context.castShadow = context.receiveShadow = true;
  context.add(buildingDetails(displaced, { mapDriveway: false }));
  blocks.add(context);
  return (enabled) => {
    context.visible = !enabled;
    for (const { model, original, position } of models)
      model.position.copy(enabled ? position : original);
  };
}
