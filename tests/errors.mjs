import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 375, height: 800 },
  });
  page.setDefaultTimeout(10000);
  let calls = 0;
  await page.route("**/api/**", (route) => {
    const url = route.request().url();
    if (url.endsWith("health"))
      return route.fulfill({
        status: 503,
        json: { code: "BACKEND_UNREACHABLE" },
      });
    if (url.endsWith("analyze")) {
      calls++;
      if (calls === 1)
        return route.fulfill({
          status: 503,
          json: { code: "BACKEND_UNREACHABLE" },
        });
      return route.fulfill({
        json: {
          id: "a".repeat(32),
          text: "x",
          tokens: [{ raw: "x", pos: 0, id: 1 }],
          heads: 1,
          layers: 1,
          width: 1,
          model: "distilbert/distilgpt2",
          cached: false,
          ms: 1,
          summary: [[{ tags: [], scores: null }]],
        },
      });
    }
    return route.fulfill({ status: 410, json: { code: "ANALYSIS_EXPIRED" } });
  });
  for (const path of ["/", "/studio", "/learn", "/explore"]) {
    await page.goto(path);
    await page
      .getByText(/Offline/)
      .first()
      .waitFor({ state: "attached" });
    assert(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      path,
    );
  }
  assert.equal(calls, 0);
  await page.getByLabel("Input text").fill("x");
  for (const code of ["BACKEND_UNREACHABLE", "ANALYSIS_EXPIRED"]) {
    await page.getByText("Analyze ↗").click();
    await page.getByRole("alert").filter({ hasText: code }).waitFor();
  }
  console.log("Mocked offline and expired passed");
} finally {
  await browser.close();
}
