import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  await p.goto("http://localhost:5188");
  const snap = async (n) =>
    p.screenshot({ path: "tools/" + n + ".jpg", quality: 93 });
  await p.waitForTimeout(800);
  await snap("overview");
  await p.locator(".primary").tap();
  await p.locator("#model canvas").waitFor();
  await p.waitForTimeout(1750);
  await snap("residences");
  await p.locator(".primary").tap();
  for (let i = 1; i <= 3; i++) {
    await p.waitForTimeout(i === 3 ? 850 : 345);
    await snap("motion" + i);
  }
  await p.locator(".pin").first().tap();
  await p.waitForTimeout(1000);
  await snap("living");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".city").tap();
  await p.waitForTimeout(3900);
  await snap("city-mobile");
} finally {
  await b.close();
}
