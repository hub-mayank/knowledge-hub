// @vitest-environment jsdom
import { editorViewCtx } from "@milkdown/kit/core";
import { afterEach, describe, expect, it } from "vitest";
import { createMarkdownEditor, type MarkdownEditor } from "@/components/knowledge/editor/editor-core";

const opened: MarkdownEditor[] = [];
afterEach(async () => {
  while (opened.length) await opened.pop()!.destroy();
  document.body.innerHTML = "";
});

async function open(markdown: string) {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const editor = await createMarkdownEditor({ root, markdown, className: "kh-editor", ariaLabel: "Content", editable: true, onUserEdit: () => {}, onMarkdown: () => {}, allowImage: () => true });
  opened.push(editor);
  return { root, editor };
}

import { MarkdownRenderer } from "@/components/knowledge/markdown-renderer";
import { renderToStaticMarkup } from "react-dom/server";
import { extractOutline } from "@/shared/markdown/outline";

describe("the palette has a single constrained storage format", () => {
  it("reads the same style in the editor and reader, keeping nested Markdown on save", async () => {
    const md = '## A <mark data-kh-format="underline ink-blue tint-yellow">hello **world**</mark>\n';
    const { root, editor } = await open(md);
    expect(root.querySelector("strong span[data-kh-format]")?.textContent).toBe("world");
    expect(editor.getMarkdown()).toBe(md);
    expect(renderToStaticMarkup(<MarkdownRenderer markdown={md} />)).toContain('data-kh-format="underline ink-blue tint-yellow"');
    expect(extractOutline(md + "\n## Next\n")[0].slug).toBe("a-hello-world");
  });

  it("rejects unknown colors and attributes", async () => {
    const md = '<mark data-kh-format="evil">a</mark> <mark data-kh-format="ink-red" onclick="x()">b</mark>\n';
    const { root } = await open(md);
    expect(root.querySelector("span[data-kh-format]")).toBeNull();
    expect(renderToStaticMarkup(<MarkdownRenderer markdown={md} />)).not.toContain("<span data-kh-format");
  });
});

import { TextSelection } from "@milkdown/kit/prose/state";
import { styleSelection } from "@/components/knowledge/editor/style-menu";

it("applies, combines and removes styles while preserving ordinary formatting", async () => {
  const { editor } = await open("Go **now**.\n");
  editor.action(ctx => {
    const view = ctx.get(editorViewCtx);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 7)));
    styleSelection(view, "ink-green");
    styleSelection(view, "underline");
    styleSelection(view, "ink-red");
  });
  const saved = editor.getMarkdown();
  expect(saved).toContain('data-kh-format="underline ink-red"');
  const { editor: reopened } = await open(saved);
  expect(reopened.getMarkdown()).toBe(saved);
  reopened.action(ctx => {
    const view = ctx.get(editorViewCtx);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 7)));
    styleSelection(view, "");
  });
  expect(reopened.getMarkdown()).toBe("Go **now**.\n");
});

it("does not turn a hidden callout marker into styled text", async () => {
  const { editor } = await open("> [!TIP]\n> body\n");
  editor.action(ctx => {
    const view = ctx.get(editorViewCtx);
    const end = TextSelection.atEnd(view.state.doc).from;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, end - 4, end)));
    styleSelection(view, "icon-star");
    styleSelection(view, "block-green");
  });
  const saved = editor.getMarkdown();
  const { root } = await open(saved);
  expect(root.querySelector("blockquote[data-callout=tip] [data-kh-format]")?.textContent).toBe("body");
});
