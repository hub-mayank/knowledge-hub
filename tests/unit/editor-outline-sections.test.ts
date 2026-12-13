// @vitest-environment jsdom
import { editorViewCtx } from "@milkdown/kit/core";
import { undo } from "@milkdown/kit/prose/history";
import { TextSelection } from "@milkdown/kit/prose/state";
import { afterEach, expect, it } from "vitest";
import { createMarkdownEditor, type MarkdownEditor } from "@/components/knowledge/editor/editor-core";
import { slashCommands } from "@/components/knowledge/editor/slash-commands";
import { sendOutlineCommand, type Section } from "@/components/knowledge/outline-commands";

Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
let editor: MarkdownEditor;
afterEach(async () => {
  await editor?.destroy();
  document.body.innerHTML = "";
  localStorage.clear();
});

async function setup(markdown = "# Manual\n\n## A\n\nBody\n\n### Child\n\n- task\n\n## B\n\nLast") {
  const root = document.body.appendChild(document.createElement("div"));
  root.dataset.documentPane = "";
  const slash = slashCommands();
  editor = await createMarkdownEditor({ root, markdown, className: "kh-editor", ariaLabel: "Content", editable: true,
    onUserEdit: () => {}, onMarkdown: () => {}, allowImage: () => false, extraPlugins: slash.plugins, configure: slash.configure });
  const view = editor.action(ctx => ctx.get(editorViewCtx));
  view.focus();
  const sections: Section[] = [];
  sendOutlineCommand({ kind: "inspect", sections });
  return { view, sections };
}

it("moves a whole sibling section including nested headings and undoes it in one step", async () => {
  const { view, sections: [title, a, child, b] } = await setup();
  const doc = view.state.doc;
  sendOutlineCommand({ kind: "move", from: title, to: a });
  sendOutlineCommand({ kind: "move", from: child, to: b });
  expect(view.state.doc.eq(doc)).toBe(true);
  sendOutlineCommand({ kind: "move", from: a, to: b });
  expect(view.state.doc.textContent).toEqual("ManualBLastABodyChildtask");
  expect(undo(view.state, view.dispatch)).toBe(true);
  expect(view.state.doc.eq(doc)).toBe(true);
});

it("renames a plain heading but refuses formatted text, stale actions and read-only editors", async () => {
  const { view, sections: [a, b] } = await setup("## A\n\n## **B**");
  sendOutlineCommand({ kind: "rename", section: a, text: "New" });
  sendOutlineCommand({ kind: "rename", section: a, text: "Stale" });
  sendOutlineCommand({ kind: "rename", section: b, text: "Erase formatting" });
  expect(view.state.doc.textContent).toBe("NewB");
  undo(view.state, view.dispatch);
  editor.setEditable(false);
  sendOutlineCommand({ kind: "rename", section: a, text: "No" });
  expect(view.state.doc.textContent).toBe("AB");
});

it("folds only the requested body and reveals a nested anchor without changing Markdown", async () => {
  const { view, sections: [, a] } = await setup();
  const original = editor.getMarkdown();
  sendOutlineCommand({ kind: "fold", section: a });
  expect(view.dom.querySelectorAll(".kh-folded-body")).toHaveLength(3);
  expect(editor.getMarkdown()).toBe(original);
  sendOutlineCommand({ kind: "reveal", slug: "child" });
  expect(view.dom.querySelector(".kh-folded-body")).toBeNull();
});

it("inserts a portable /toc with disambiguated headings as one undoable change", async () => {
  const { view } = await setup("Intro\n\n## A\n\n## A");
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 6)).insertText("/toc"));
  view.dom.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  expect(editor.getMarkdown()).toContain("[A](#a-1)");
  undo(view.state, view.dispatch);
  expect(view.state.doc.textContent).toBe("/tocAA");
});
