// Render deterministic frames against the local Vite server without shipping a capture API.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
const dir = "tools/exterior-cache/roads";
mkdirSync(dir, { recursive: true });

const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 810 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 800));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route(/\/world\.js(\?|$)/, async (route) => {
    const response = await route.fetch();
    const code = (await response.text()).replace(
      "function balconyWater(now)",
      `
   window.takeFrame=(frameIndex)=>{
     cancelAnimationFrame(frame);
     marker.visible=false;
     camera.clearViewOffset();
     camera.aspect=16/9;
     const [x,z,h,tx,tz]=[
       [-115,75,305,-115,74.9],[-180,218,45,-135,80],
       [-410,70,390,-410,69.9],[45,0,115,45,-.01],
       [-248,210,126,-233,152],[-35,-40,40,-32,-78],[75,-2810,430,75,-2811],[30.5,15,-5.18,27,-8],
     ][frameIndex];
     camera.fov=58;
     camera.position.set(x,h,z);
     camera.lookAt(tx,frameIndex===7?-5.25:-7,tz);
     camera.updateProjectionMatrix();
     const seconds=1;
     sea.phase.value=seconds;
     roads.update(seconds);
     render.render(scene,camera);
     return canvas.toDataURL('image/jpeg',.97).split(',')[1];
   };
   function balconyWater(now)`,
    );
    await route.fulfill({ response, body: code });
  });
  await p.goto("http://localhost:5188");
  await p.locator('[data-go="tower"]:visible').first().click();
  await p.waitForFunction(() => window.takeFrame !== undefined);
  await p.locator('[data-go="day"]:visible').first().click();
  await p.waitForTimeout(3700);
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) {
    if (errors.length) throw Error(errors[0]);
    const jpg = await p.evaluate((n) => window.takeFrame(n), i);
    writeFileSync(
      dir + "/" + String(i).padStart(4, "0") + ".jpg",
      Buffer.from(jpg, "base64"),
    );
  }
} finally {
  await b.close();
}
