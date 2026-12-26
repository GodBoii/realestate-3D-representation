import { strict as assert } from "node:assert";
import { fitOut, specials } from "../suites.js";
import { buildings } from "../buildings.js";
import { route } from "../property-tour.js";
let paths = 0;
for (const b of buildings.slice(1)) {
  for (const level of [2, ...Object.keys(specials[b.id]).map(Number)]) {
    const { rooms, clear } = fitOut(b, level, {});
    for (const start of rooms) {
      assert.ok(clear(start.x, start.z), b.id + " " + level + " " + start.name);
      for (const end of rooms) {
        if (end === start) continue;
        const path = route(clear, start, end);
        assert.ok(
          path.length,
          b.id + " " + level + " " + start.name + " to " + end.name,
        );
        let p = start;
        for (const q of path) {
          for (let n = 0; n <= 100; n++)
            assert.ok(
              clear(
                p.x + ((q.x - p.x) * n) / 100,
                p.z + ((q.z - p.z) * n) / 100,
              ),
              b.id + " " + level + " route " + start.name + " to " + end.name,
            );
          p = q;
        }
        paths++;
      }
    }
  }
}
console.log(paths + " interior routes passed");
