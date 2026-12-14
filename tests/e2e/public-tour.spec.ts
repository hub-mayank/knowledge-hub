import { expect, test } from "./fixtures/test";

test("the public tour switches between sample screens without workspace requests", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const requests: string[] = [];
  page.on("request", request => requests.push(new URL(request.url()).pathname));
  try {
    await page.goto("/sample-wiki/tour.html");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("field notes");
    for (const label of ["Editor", "Focus", "Graph", "Dark mode", "Mobile"]) {
      await page.getByText(label, { exact: true }).click();
      await expect(page.getByRole("radio", { name: label })).toBeChecked();
      const image = page.locator("figure:visible img");
      await expect(image).toHaveCount(1);
      await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(requests.filter(path => path.startsWith("/api/") || path.startsWith("/w/"))).toEqual([]);
  } finally {
    await page.close();
  }
});
