// Render deterministic frames against the local Vite server without shipping a capture API.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
const dir = process.argv.includes("--preview")
  ? "tools/exterior-cache/preview"
  : "tools/exterior-cache/frames";
mkdirSync(dir, { recursive: true });
const preview = process.argv.includes("--preview");
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 2304, height: 1296 },
    reducedMotion: "reduce",
  });
  // Do not let a Vite hot reload replace the scene during a frame sequence.
  await p.routeWebSocket(/^ws:\/\/localhost:5188\//, () => {});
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
     const shot=Math.floor(frameIndex/120);
     const t=(frameIndex%120)/119;
     const a=1.225+.235*t, d=248-14*t;
     if(shot===0){
       camera.fov=34;
       camera.position.set(d*Math.sin(a),78-16*t,d*Math.cos(a));
       camera.lookAt(0,53,12);
     }else if(shot===2){
       camera.fov=34;
       camera.position.set(-43+3*t,-5.14+.42*t,24-11*t);
       camera.lookAt(-16,1.1+2*t,3);
     }else{
       camera.fov=33;
       const az=-.85+.29*t;
       camera.position.set(49*Math.sin(az),72+11*t,49*Math.cos(az));
       camera.lookAt(0,74+8*t,0);
     }
     camera.updateProjectionMatrix();
     const seconds=frameIndex/24;
     sea.phase.value=seconds;
     roads.update(seconds);
     exteriorFrame(seconds*1000,frameIndex%120!==0);
     return canvas.toDataURL('image/jpeg',.97).split(',')[1];
   };
   function balconyWater(now)`,
    );
    await route.fulfill({ response, body: code });
  });
  await p.goto("http://localhost:5188");
  await p.locator('[data-go="tower"]:visible').first().click();
  await p.waitForFunction(() => window.takeFrame !== undefined);
  await p.waitForTimeout(5600);
  for (const i of preview
    ? [0, 119, 120, 239, 240, 359]
    : Array.from({ length: 360 }, (_, j) => j)) {
    if (errors.length) throw Error(errors[0]);
    const jpg = await p.evaluate((n) => window.takeFrame(n), i);
    if (errors.length) throw Error(errors[0]);
    writeFileSync(
      dir + "/" + String(i).padStart(4, "0") + ".jpg",
      Buffer.from(jpg, "base64"),
    );
    if (preview || i % 24 === 0) console.log(i, new Date().toISOString());
  }
} finally {
  await b.close();
}
