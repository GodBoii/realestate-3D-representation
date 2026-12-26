import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 500));
  });
  p.setDefaultTimeout(6500);
  await p.goto("http://localhost:5188");
  const run = async (n) => {
    let t = Date.now();
    await p
      .locator('[data-go="' + n + '"]:visible')
      .first()
      .click();
    if (n === "tower") await p.locator("#model canvas").waitFor();
    if (n === "plan") await p.locator(".pin").first().waitFor();
    console.log(n, Date.now() - t);
    await p.waitForTimeout(n === "tower" ? 2100 : 1650);
    await p.screenshot({ path: "tools/bench" + n + ".jpg", quality: 92 });
  };
  await run("tower");
  await p.mouse.move(770, 385);
  await p.mouse.down();
  let t = Date.now();
  await p.mouse.move(680, 375, { steps: 24 });
  await p.mouse.up();
  console.log("24 drag events", Date.now() - t);
  await run("plan");
  await run("room");
  await run("walk");
} finally {
  await b.close();
}
