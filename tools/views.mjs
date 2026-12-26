import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4211 } });
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1120, height: 690 },
    reducedMotion: process.env.MOTION ? "no-preference" : "reduce",
  });
  p.on("pageerror", console.log);
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 450));
  });
  p.setDefaultTimeout(12000);
  const click = (go) =>
    p
      .locator('[data-go="' + go + '"]:visible')
      .first()
      .click();
  let tiles = 0;
  p.on("response", (r) => {
    if (r.ok() && r.url().includes("MapServer")) tiles++;
  });
  const snap = async (name, time = 450) => {
    await p.waitForTimeout(time);
    await p.screenshot({ path: "tools/" + name + ".jpg" });
    console.log(name, tiles);
  };
  await p.goto(server.resolvedUrls.local[0]);
  await click("tower");
  await p.waitForSelector("#model canvas");
  await snap("street-tower", 3900);
  await click("balcony");
  await snap("coast", 900);
  await click("day");
  await snap("coast-day");
  await p.selectOption("#outlook", "link");
  await snap("from-link");
  await p.selectOption("#outlook", "city");
  await snap("east");
  await p.selectOption("#viewLevel", "1");
  await snap("street");
  await p.selectOption("#outlook", "link");
  await snap("low-link");
  await p.selectOption("#viewLevel", "15");
  await p.selectOption("#outlook", "sea");
  await snap("garden-sea");
  await p.selectOption("#viewLevel", "1");
  await p.selectOption("#outlook", "coast");
  await snap("low");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.selectOption("#viewLevel", "30");
  await click("reset");
  await snap("mobile-coast");
  await click("night");
  await snap("mobile-night");
  await p.setViewportSize({ width: 1240, height: 780 });
  await click("map");
  await p.waitForSelector(".site");
  await snap("new-map", 3500);
  await p.selectOption("#place", "1");
  await snap("new-link", 3300);
} finally {
  await b.close();
  await server.close();
}
