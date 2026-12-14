import { expect, test } from "./fixtures/test";

test("the public tour switches between sample screens without workspace requests", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const requests: string[] = [];
  page.on("request", request => requests.push(new URL(request.url()).pathname));
  try {
    await page.goto("/sample-wiki/tour.html");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Three sources");
    const screens = {
      Overview: "sources", Knowledge: "editor", Agent: "agent", "Sync Folder": "folder",
      Focus: "focus", Graph: "graph", "Dark mode": "dark", Mobile: "phone",
    };
    for (const [label, file] of Object.entries(screens)) {
      await page.getByText(label, { exact: true }).click();
      await expect(page.getByRole("radio", { name: label })).toBeChecked();
      const image = page.locator("figure:visible img");
      await expect(image).toHaveAttribute("src", `tour/${file}.png`);
      await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(requests.filter(path => path.startsWith("/api/") || path.startsWith("/w/"))).toEqual([]);
  } finally {
    await page.close();
  }
});
