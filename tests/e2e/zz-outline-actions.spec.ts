import { expect, test } from "./fixtures/test";
import { personalWorkspaceId } from "./fixtures/my-space";

test("the outline only navigates and highlights the current heading", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  const workspace = await personalWorkspaceId(page);
  const created = await page.request.post(`/api/workspaces/${workspace}/documents`, {
    data: { title: "Outline actions", markdown: "## Plan\n\nFirst part\n\n### Steps\n\nNested notes\n\n## Review\n\nFinal part" + "\n\nMore notes.".repeat(40) },
  });
  expect(created.ok()).toBeTruthy();
  const { sourceId, documentId } = await created.json();
  await page.goto(`/w/${workspace}/knowledge/${sourceId}/${documentId}`);
  const editor = page.getByRole("textbox", { name: "Content", exact: true });
  await expect(editor).toBeEditable({ timeout: 15_000 });
  const rail = page.getByRole("complementary", { name: "On this page" });
  const links = rail.getByRole("link");
  await expect(links).toHaveText(["Plan", "Steps", "Review"]);
  await expect(rail.getByRole("button")).toHaveCount(0);
  await expect(rail.getByRole("searchbox")).toHaveCount(0);
  await expect(rail.locator('li[draggable="true"]')).toHaveCount(0);
  await expect(links.first()).toHaveAttribute("aria-current", "location");
  await links.nth(1).click();
  await expect(page).toHaveURL(/#steps$/);
  await expect(links.nth(1)).toHaveAttribute("aria-current", "location");
  await expect(editor.getByText("Nested notes")).toBeInViewport();
  await links.first().click();
  await expect(page).toHaveURL(/#plan$/);
  await expect(links.first()).toHaveAttribute("aria-current", "location");
});
