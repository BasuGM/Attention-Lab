import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ baseURL: "http://127.0.0.1:3000" });
  page.setDefaultTimeout(30000);
  let runs = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/analyze")) runs++;
  });
  page.on("pageerror", (e) => console.log(e.message.slice(0, 150)));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Connections");
  assert.equal(runs, 0);
  await page.goto("/heads");
  await click("Analyze ↗");
  await page.getByText(/Measured/).waitFor();
  console.log(await page.getByText(/Measured/).innerText());
  await page.locator("article").first().waitFor();
  await page.screenshot({ path: "/tmp/attdesktop.png" });
  await click("Discover more patterns");
  assert.equal(await page.locator("article").count(), 12);
  await page
    .getByRole("button", { name: "Save this discovery" })
    .first()
    .click();
  await click("Saved");
  await click("Remove discovery");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Theme").selectOption("dark");
  await click("All patterns");
  await page.screenshot({ path: "/tmp/attmobile.png" });
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("Diagonal");
  await click("All patterns");
  await click("Connections");
  await click("Inspect head 1");
  await click("Next head →");
  await click("Numbers");
  await page.locator("td button").first().click();
  assert.equal(runs, 1);
  await page.goto("/studio");
  await page.locator("input").first().fill("4");
  await page.getByRole("checkbox").click();
  await page.goto("/learn");
  await click("Heatmap");
  console.log("P0 browser passed");
} finally {
  await browser.close();
}
