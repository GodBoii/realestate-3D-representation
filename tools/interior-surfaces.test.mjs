import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planting } from "../planting.js";
import { bedding, welt } from "../textiles.js";
import { sharedFloor } from "../shared-floor.js";
import { fitOut } from "../suites.js";
import { buildings } from "../buildings.js";
import { Texture, ShaderLib } from "three";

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

test("Floor finish and planar reflection share the tile, normal and roughness samples", () => {
  for (const [id, kind] of [
    ["canopy", "oak"],
    ["pearl", "stone"],
    ["lotus", "stone"],
    ["folio", "stone"],
  ]) {
    const maps = {
      map: new Texture(),
      normalMap: new Texture(),
      roughnessMap: new Texture(),
    };
    const { shell, scene } = fitOut(
      buildings.find((b) => b.id === id),
      2,
      { [kind]: maps },
    );
    const plane = shell.children.find(
      (o) => o.isReflector && o.material.defines.INLAID,
    );
    assert.equal(plane.material.uniforms.grainMap.value, maps.normalMap);
    assert.equal(plane.material.uniforms.finishMap.value, maps.roughnessMap);
    const floor = scene.children.find((o) =>
      ["oak-board", "stone-slab"].includes(o.material?.customProgramCacheKey()),
    );
    const shader = { ...ShaderLib.standard };
    floor.material.onBeforeCompile(shader);
    assert.match(
      shader.fragmentShader,
      /mapN.xy = mapN.xy \* normalScale \+ bevel/,
    );
    assert.match(shader.fragmentShader, /roughnessFactor\+\.13\*polish/);
    assert.match(plane.material.fragmentShader, /tilt\*\.32\+bevel/);
    assert.match(plane.material.fragmentShader, /wear\+\.24\*polish/);
    for (const name of Object.keys(maps)) {
      assert.match(
        shader.fragmentShader,
        new RegExp(`textureGrad\\(${name},\\w+\\+offsetUV`),
      );
    }
    plane.dispose();
  }
});
