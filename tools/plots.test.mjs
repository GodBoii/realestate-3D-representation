import { test } from "node:test";
import { strict as assert } from "node:assert";
import { contextBuildings } from "../landmarks.js";
import { buildings } from "../buildings.js";

test("Clearing Lotus removes detached rooftop tiers and keeps the adjacent plot", () => {
  const { x, z } = buildings.find((b) => b.id === "lotus");
  const block = (base, top, near, far) => [
    base,
    top,
    [
      [
        [x, z + near],
        [x + 6, z + near],
        [x + 6, z + far],
        [x, z + far],
        [x, z + near],
      ],
    ],
  ];
  const shell = block(0, 37, 15, 42);
  const roof = block(37, 40, 31, 38);
  const vent = block(40, 41, 32, 34);
  const neighbour = block(0, 37, 44, 57);
  const otherRoof = block(37, 40, 46, 49);
  assert.deepEqual(
    contextBuildings([vent, roof, shell, neighbour, otherRoof]),
    [neighbour, otherRoof],
  );
});
