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
  });
  const errors = [];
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
  await page.goto(url);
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
  await click("next");
  await click("prev");
  await click("amenities");
  await click("pic2");
  assert.equal(await page.locator("main h1").innerText(), "Fitness studio");
  await click("tower");
  await page.locator("#model canvas").waitFor({ state: "visible" });
  for (const [id, levels] of [
    ["pearl", 21],
    ["saffron", 7],
    ["canopy", 18],
    ["meridian", 36],
    ["haven", 25],
    ["aurelia", 30],
  ]) {
    await click("buildings");
    assert.equal(await page.locator(".directory > div").count(), 6);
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
  await click("walk");
  await snap("walk");
  await click("curtain");
  await click("curtain");
  await page.keyboard.press("w");
  await page.selectOption("#way", "1");
  await snap("bed");
  await page.selectOption("#way", "0");
  await click("room");
  await click("pano");
  await click("tv");
  await click("channel");
  await click("room");
  await click("detail");
  await click("next");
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
  await page.selectOption("#place", "1");
  await page.waitForTimeout(1500);
  await snap("sea-link");
  assert.equal(
    await page.locator("#photo img").getAttribute("src"),
    "/locations/1.jpg",
  );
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
  await page.click("#photo");
  const shot = page.locator(".location-shot img");
  await shot.evaluate((image) => image.decode());
  assert.equal(await shot.getAttribute("alt"), "Marine Drive");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);
  await click("pitch");
  await click("reset");
  assert.equal(
    await page.locator("#photo img").getAttribute("src"),
    "/locations/0.jpg",
  );
  await page.locator(".site").click();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("menu");
  await click("amenities");
  await click("next");
  await snap("mobile");
  await click("home");
  assert.equal(await page.locator("main h1").innerText(), "Aurelia");
  assert.deepEqual(errors, []);
  console.log(
    "Tour, 3D, panorama, map, navigation, reduced motion and enquiry tests passed",
  );
} finally {
  await browser.close();
  await server.close();
  rmSync(dir, { recursive: true });
}
