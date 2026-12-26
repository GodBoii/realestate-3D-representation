import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on("console", (msg) => {
  if (["warning", "error", "log"].includes(msg.type()))
    console.log(msg.text().slice(0, 180));
});
p.on("pageerror", console.error);
await p.goto(process.env.URL || "http://localhost:5188");
for (const step of process.argv.slice(2)) {
  if (step === "mobile") {
    await p.setViewportSize({ width: 390, height: 844 });
    continue;
  }
  if (step !== "home")
    await p
      .locator('[data-go="' + step + '"]:visible')
      .first()
      .click({ timeout: 5000 });
  await p.waitForTimeout(
    step === "map" ? 4400 : ["tower", "plan"].includes(step) ? 4900 : 2000,
  );
  await p.screenshot({
    path: "tools/" + step + p.viewportSize().width + ".jpg",
    quality: 88,
  });
}
await b.close();
