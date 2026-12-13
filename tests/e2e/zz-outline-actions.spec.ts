import { expect, test } from "./fixtures/test";
import { personalWorkspaceId } from "./fixtures/my-space";

test("the outline navigates, folds and edits complete sibling sections", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  const workspace = await personalWorkspaceId(page);
  const created = await page.request.post(`/api/workspaces/${workspace}/documents`, {
    data: { title: "Outline actions", markdown: "## Plan\n\nFirst part\n\n### Steps\n\nNested notes\n\n## Review\n\nFinal part" },
  });
  expect(created.ok()).toBeTruthy();
  const { sourceId, documentId } = await created.json();
  await page.goto(`/w/${workspace}/knowledge/${sourceId}/${documentId}`);
  const editor = page.getByRole("textbox", { name: "Content", exact: true });
  await expect(editor).toBeEditable({ timeout: 15_000 });
  const rail = page.getByRole("complementary", { name: "On this page" });
  const button = (name: string) => rail.getByRole("button", { name, exact: true });
  const headings = editor.locator("h2,h3");
  await button("Search headings").click();
  const search = rail.getByRole("searchbox", { name: "Find heading" });
  await search.fill("steps");
  await expect(rail.getByRole("link")).toHaveText(["Steps"]);
  await search.press("Enter");
  await expect(page).toHaveURL(/#steps$/);
  await button("Back to reading position").click();
  await expect(page).not.toHaveURL(/#steps$/);
  await button("Search headings").click();

  await button("Section actions for Plan").click();
  await button("Fold section").click();
  await expect(editor.getByText("Nested notes")).toBeHidden();
  await expect(editor.getByText("Final part")).toBeVisible();
  await rail.getByRole("link", { name: "Steps" }).click();
  await expect(editor.getByText("Nested notes")).toBeVisible();

  await button("Section actions for Plan").click();
  await button("Move section down").click();
  await expect(headings).toHaveText(["Review", "Plan", "Steps"]);
  await page.keyboard.press("Control+z");
  await expect(headings).toHaveText(["Plan", "Steps", "Review"]);

  await button("Section actions for Review").click();
  await button("Rename heading").click();
  const rename = rail.getByRole("textbox", { name: "Rename heading" });
  await rename.fill("Retrospective");
  await rename.press("Enter");
  await expect(headings).toHaveText(["Plan", "Steps", "Retrospective"]);
});
