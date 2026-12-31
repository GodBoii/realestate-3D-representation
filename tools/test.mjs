import { chromium } from "playwright";
import { preview } from "vite";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "aurelia-test-"));
process.env.AURELIA_STORE = dir;
const server = await preview({
  preview: { host: "127.0.0.1", port: 4198, open: false },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 800 },
    reducedMotion: "reduce",
    timezoneId: "Asia/Kolkata",
  });
  const errors = [];
  page.on("request", (request) => {
    if (/\/(?:t\d|r\d\d|view0)\.webp|\/locations\/\d+\.jpg/.test(request.url()))
      errors.push(request.url());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 150));
  });
  const click = async (id) =>
    page
      .locator('[data-go="' + id + '"]:visible')
      .first()
      .click();
  const snap = async (name) => {
    await page.waitForTimeout(550);
    await page.screenshot({ path: "tools/test-" + name + ".jpg" });
  };
  page.setDefaultTimeout(12000);
  const url = server.resolvedUrls.local[0];
  await page.clock.setFixedTime(new Date("2026-01-01T01:42:00Z"));
  await page.goto(url);
  assert.equal(await page.innerText("#clock"), "7:12 AM");
  await click("night");
  await click("live");
  assert.equal(await page.innerText("#clock"), "7:12 AM");
  await click("night");
  assert.equal(await page.locator("#clock").innerText(), "10:00 PM");
  await click("sunset");
  await click("film");
  const film = page.locator("#media video");
  await film.waitFor();
  assert.ok(await film.evaluate((v) => v.paused));
  await click("toggle");
  await page.waitForFunction(
    () => document.querySelector("#media video")?.currentTime > 0.18,
  );
  await click("toggle");
  assert.ok(await film.evaluate((v) => v.paused));
  assert.equal(await film.evaluate((v) => v.videoWidth), 1920);
  await click("interiors");
  await page.locator(".chapter").waitFor();
  assert.equal(await page.inputValue("#way"), "lobby");
  await click("chapter-next");
  assert.equal(await page.inputValue("#way"), "garden");
  await click("home");
  await click("slide-next");
  assert.equal(
    await page.innerText("[data-go=explore]"),
    "Explore Pearl Hotel",
  );
  await click("film");
  assert.match(await page.innerText(".chapter"), /Reception/);
  await click("chapter-next");
  assert.equal(await page.inputValue(".floor-list"), "11");
  await click("chapter-next");
  assert.equal(await page.inputValue(".room-list"), "1");
  await click("free");
  await click("tower");
  assert.equal(await page.inputValue("#building"), "pearl");
  await page.selectOption("#building", "canopy");
  assert.equal(await page.innerText(".property h2"), "Canopy");
  await page.selectOption("#building", "aurelia");
  await click("amenities");
  await page.locator("#way").waitFor();
  assert.equal(await page.inputValue("#way"), "pool");
  await page.selectOption("#way", "garden");
  await click("tower");
  await page.locator("#model canvas").waitFor({ state: "visible" });
  for (const [id, levels] of [
    ["pearl", 21],
    ["saffron", 7],
    ["canopy", 18],
    ["meridian", 36],
    ["haven", 25],
    ["indigo", 16],
    ["lotus", 6],
    ["sol", 12],
    ["folio", 5],
    ["aurelia", 30],
  ]) {
    await click("buildings");
    assert.equal(await page.locator(".directory > div").count(), 10);
    if (id !== "aurelia") {
      await click("suite-" + id);
      await page
        .locator(".room-list option")
        .first()
        .waitFor({ state: "attached" });
      assert.equal(await page.locator(".floor-list option").count(), levels);
      await page.locator(".plan-button").click();
      await page.locator(".suite-pins button").first().click();
      await page.selectOption(".floor-list", "2");
      await page.selectOption(".room-list", "1");
      await page.keyboard.press("w");
      await page.locator(".back").click();
    } else await click("visit-" + id);
    if (id === "aurelia") break;
    assert.equal(
      await page.locator("#property-floor option").count(),
      levels + 1,
    );
    await page.selectOption("#property-floor", String(levels));
    await click("street");
    assert.equal(await page.inputValue("#property-floor"), "");
    await click("reset");
  }
  await click("street");
  await snap("street");
  await click("reset");
  await click("higher");
  await page.selectOption("#level", "12");
  assert.equal(await page.locator("#unit").innerText(), "1201");
  await click("balcony");
  await page.getByText(/Estimated skyline/).waitFor();
  assert.equal(await page.inputValue("#viewLevel"), "12");
  assert.equal(await page.innerText("#height"), "48.7 m");
  await page.selectOption("#outlook", "link");
  assert.equal(await page.innerText("#bearing"), "002°");
  for (let n = 1; n <= 30; n++) {
    await page.selectOption("#viewLevel", String(n));
    assert.equal(
      await page.innerText("#height"),
      ((90.8 + 36 * (n - 1)) / 10).toFixed(1) + " m",
    );
    assert.equal(await page.innerText("#bearing"), "002°");
  }
  await page.selectOption("#outlook", "city");
  assert.equal(await page.innerText("#bearing"), "090°");
  await page.mouse.move(610, 400);
  await page.mouse.down();
  await page.mouse.move(700, 420);
  await page.mouse.up();
  const bearing = await page.innerText("#bearing");
  assert.notEqual(bearing, "090°");
  await page.selectOption("#viewLevel", "12");
  assert.equal(await page.innerText("#bearing"), bearing);
  await click("reset");
  assert.equal(await page.inputValue("#outlook"), "coast");
  await page.locator("#viewLevel").blur();
  await page.keyboard.press("Escape");
  await click("plan");
  await click("balcony");
  await page.selectOption("#viewLevel", "15");
  assert.equal(await page.innerText("#height"), "59.5 m");
  await page.locator("#viewLevel").blur();
  await page.keyboard.press("Escape");
  await page.locator(".pin").first().click();
  assert.equal(await page.inputValue("#way"), "0");
  await snap("walk");
  await click("curtain");
  await click("curtain");
  await page.keyboard.press("w");
  await page.selectOption("#way", "1");
  await snap("bed");
  await page.selectOption("#way", "0");
  await page.locator(".back").click();
  assert.equal(await page.inputValue("#level"), "12");
  await click("walk");
  assert.equal(await page.inputValue("#way"), "0");
  assert.equal(await page.locator("#media img, main img").count(), 0);
  await click("contact");
  await page.fill("[name=name]", "Test Guest");
  await page.fill("[name=email]", "test@example.com");
  await page.fill("[name=phone]", "9000000000");
  await page.locator("form .primary").click();
  await page.getByText("Enquiry saved locally.", { exact: false }).waitFor();
  assert.equal(
    JSON.parse(readFileSync(join(dir, "enquiries.jsonl"), "utf8")).floor,
    12,
  );
  assert.equal(
    (await page.request.post(url + "api/enquire", { data: {} })).status(),
    400,
  );
  await page.keyboard.press("Escape");
  await click("map");
  await page.waitForSelector(".site");
  await page.waitForTimeout(2400);
  await snap("map");
  assert.equal(await page.locator(".site:visible").count(), 10);
  const aurelia = page.locator('[data-building="aurelia"]');
  const marker = await aurelia.boundingBox();
  await page.mouse.move(marker.x + marker.width / 2, marker.y - 45);
  const preview = page.locator("#map .map-floor:visible");
  await preview.waitFor();
  assert.match(await preview.innerText(), /Aurelia .* Floor [0-9]+/);
  await page.selectOption("#place", "1");
  await page.waitForTimeout(1500);
  await snap("sea-link");
  assert.equal(await page.locator("#photo").count(), 0);
  const archive = page.waitForResponse(
    (response) =>
      response.url().endsWith("/navi.pmtiles") && response.status() === 206,
  );
  await page.selectOption("#place", { label: "Vashi" });
  await archive;
  assert.match(
    await page.locator(".places .over").textContent(),
    /Navi Mumbai/,
  );
  assert.equal(await page.locator("#photo").isVisible(), false);
  await page.waitForTimeout(1500);
  await snap("vashi");
  await page.selectOption("#place", "3");
  await click("pitch");
  await click("reset");
  await page.locator('[data-building="pearl"]').click();
  assert.equal(await page.innerText(".property h2"), "Pearl Hotel");
  await click("map");
  await aurelia.click();
  await page.locator("#level").waitFor();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("menu");
  await click("amenities");
  await page.selectOption("#way", "garden");
  await snap("mobile");
  await click("home");
  assert.equal(await page.locator("main h1").innerText(), "Aurelia");
  assert.deepEqual(errors, []);
  console.log(
    "Tour, 3D walkthrough, map, navigation, reduced motion and enquiry tests passed",
  );
} finally {
  await browser.close();
  await server.close();
  rmSync(dir, { recursive: true });
}
