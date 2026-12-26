import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Vector3 } from "three";
import { rooms, route, clearAt } from "../room-path.js";

test("Aurelia room glides stay clear of walls and furniture in both directions", () => {
  const stops = rooms.map(([x, y, z]) => new Vector3(x, y, z));
  for (const [i, from] of stops.entries()) {
    for (const [j, to] of stops.entries()) {
      if (i === j) continue;
      const path = route(from, j);
      const trip = "Room " + i + " to " + j;
      assert.ok(path, trip);
      assert.ok(path.getPointAt(0).distanceTo(from) < 1e-5, trip);
      assert.ok(path.getPointAt(1).distanceTo(to) < 1e-5, trip);
      for (const point of path.getSpacedPoints(500)) {
        assert.ok(
          clearAt(point.x, point.z),
          trip + " blocked at " + point.toArray(),
        );
        if (i !== 3 && j !== 3)
          assert.ok(point.z < 5.71, trip + " left the apartment");
      }
      assert.ok(route(path.getPointAt(0.5), i), trip + " cannot reverse");
    }
  }
});

test("Curtains close the terrace opening while leaving the corridor clear", () => {
  assert.ok(clearAt(0, 5.71, 0));
  assert.ok(!clearAt(0, 5.71, 1));
  assert.ok(clearAt(4.3, -3, 1));
  assert.ok(!clearAt(4.3, -1, 0));
});
