import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planting } from "../planting.js";
import { bedding, welt } from "../textiles.js";
import { sharedFloor } from "../shared-floor.js";
import { fitOut } from "../suites.js";
import { buildings } from "../buildings.js";

test("Close-up foliage and textile geometry has finite positions and normals", () => {
  const plants = planting(47);
  plants.tree(0, 0, 0, 2.8, 1.4);
  plants.palm(1, 3, 1);
  plants.shrub(1, 0, 1, 1.5, 0.7, 62);
  for (const geometry of [
    plants.mesh().geometry,
    bedding(),
    welt(0.7, 0.6, 0.23),
    welt(1.055, 1.32, 0.062, true),
  ]) {
    for (const name of ["position", "normal"]) {
      const attribute = geometry.getAttribute(name);
      assert.ok(attribute.count > 0);
      assert.ok(attribute.array.every(Number.isFinite));
    }
    geometry.dispose();
  }
});

test("Both pool surfaces share their ripple clock with a single reflected view", () => {
  const pearl = buildings.find((b) => b.id === "pearl");
  const roof = sharedFloor("pool", {}, null);
  const hotel = fitOut(pearl, 21, {}, null);
  for (const [group, water] of [
    [roof.group, roof.water],
    [hotel.shell, hotel.water],
  ]) {
    const mirrors = group.children.filter((o) => o.isReflector);
    assert.equal(mirrors.length, 1);
    const [plane] = mirrors;
    assert.equal(plane.material.uniforms.phase, water.uniforms.time);
    assert.ok(!plane.layers.isEnabled(0));
    assert.ok(plane.layers.isEnabled(1));
    water.uniforms.time.refresh();
    assert.ok(plane.forceUpdate);
    plane.dispose();
  }
  assert.equal(roof.canWalk(0, 4.4), false);
  assert.equal(hotel.clear(0, -2.48), false);
});
