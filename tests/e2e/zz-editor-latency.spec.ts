import { expect, test } from "./fixtures/test";
import { personalWorkspaceId } from "./fixtures/my-space";

// EDITOR_BENCHMARK=1 npx playwright test tests/e2e/zz-editor-latency.spec.ts --workers=1
// Use a production build and the standard local E2E database. Disable tracing so that
// Playwright doesn't snapshot thousands of nodes on each keyboard action.
test.use({ trace: "off" });

for (const [paragraphs, budget] of [[1000, 50], [10000, 100]]) {
  test(`typing latency at ${paragraphs} paragraphs`, async ({ page }) => {
    test.skip(process.env.EDITOR_BENCHMARK !== "1", "Opt in on an idle machine");
    test.setTimeout(180_000);
    const workspace = await personalWorkspaceId(page);
    const markdown = Array.from({ length: paragraphs }, (_, i) => `Paragraph ${i} with some text.`).join("\n\n");
    const response = await page.request.post(`/api/workspaces/${workspace}/documents`, {
      data: { title: `Typing ${paragraphs} ${Date.now()}`, markdown },
    });
    expect(response.ok()).toBeTruthy();
    const { sourceId, documentId } = await response.json();
    await page.goto(`/w/${workspace}/knowledge/${sourceId}/${documentId}`);
    const editor = page.locator('main [contenteditable="true"]').first();
    await expect(editor).toBeEditable({ timeout: 60_000 });
    await editor.locator("p").first().click();
    await page.keyboard.press("Home");
    // Measure from keydown to the first animation-frame callback after input.
    // This includes synchronous editor work and microtasks, and excludes rasterization.
    await editor.evaluate(element => {
      let start = 0;
      element.addEventListener("keydown", event => { start = event.timeStamp; }, true);
      element.addEventListener("input", () => {
        const keydown = start;
        requestAnimationFrame(() => performance.measure("typing", { start: keydown }));
      }, true);
    });
    const keys = "abcdefghij".repeat(4);
    await page.keyboard.type(keys, { delay: 40 });
    await page.waitForFunction(count => performance.getEntriesByName("typing").length >= count, keys.length);
    const samples = await page.evaluate(() => performance.getEntriesByName("typing").map(e => e.duration).sort((a, b) => a - b));
    const percentile = (q: number) => samples[Math.ceil(samples.length * q) - 1];
    console.log(JSON.stringify({ paragraphs, samples: samples.length, p50ms: percentile(.50), p95ms: percentile(.95), maxMs: percentile(1) }));
    await expect(editor.locator("p").first()).toContainText(keys);
    await expect(page.locator('[data-autosave-status="saved"]')).toBeAttached({ timeout: 30_000 });
    expect(percentile(.95)).toBeLessThan(budget);
  });
}

test("outline scroll callbacks across 200 headings and 800 paragraphs", async ({ page }) => {
  test.skip(process.env.EDITOR_BENCHMARK !== "1", "Opt in on an idle machine");
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const workspace = await personalWorkspaceId(page);
  const markdown = Array.from({ length: 1000 }, (_, i) => i % 5 ? "Notes for item " + i : "## Section " + i).join("\n\n");
  const response = await page.request.post(`/api/workspaces/${workspace}/documents`, {
    data: { title: "Outline performance", markdown },
  });
  expect(response.ok()).toBeTruthy();
  const { sourceId, documentId } = await response.json();
  await page.goto(`/w/${workspace}/knowledge/${sourceId}/${documentId}`);
  const pane = page.getByRole("region", { name: "Document content" });
  await expect(pane.locator(".kh-editor h2")).toHaveCount(200, { timeout: 60_000 });
  const rail = page.getByRole("complementary", { name: "On this page" });
  await expect(rail.getByRole("link")).toHaveCount(200);
  // Time only frame callbacks requested synchronously by the pane's scroll listeners.
  const samples = await pane.evaluate(async element => {
    const raf = window.requestAnimationFrame.bind(window);
    const frame = () => new Promise(resolve => raf(resolve));
    const times: number[] = [];
    for (let i = 0; i <= 40; i++) {
      element.scrollTop = (element.scrollHeight - element.clientHeight) * i / 40;
      await frame();
      await frame();
      let elapsed = 0;
      let called = false;
      // A resize or mutation can already have a frame pending. Retry that
      // position when the scroll listeners coalesce with the pending frame.
      for (let attempt = 0; attempt < 3 && !called; attempt++) {
        window.requestAnimationFrame = callback => raf(time => {
          called = true;
          const start = performance.now();
          callback(time);
          elapsed += performance.now() - start;
        });
        try {
          element.dispatchEvent(new Event("scroll"));
        } finally {
          window.requestAnimationFrame = raf;
        }
        await frame();
      }
      if (called && i) times.push(elapsed);
    }
    return times.sort((a, b) => a - b);
  });
  console.log(JSON.stringify({ operation: "scroll", samples: samples.length, p50ms: samples[19], p95ms: samples[37], maxMs: samples.at(-1) }));
  expect(samples).toHaveLength(40);
  await expect(rail.getByRole("link").last()).toHaveAttribute("aria-current", "location");
});
