import { Schema } from "@milkdown/kit/prose/model";
import { EditorState, TextSelection } from "@milkdown/kit/prose/state";
import { describe, expect, it } from "vitest";
import { plainPassages, reviewedEdit, sectionAt, suggestedLines } from "@/components/knowledge/editor/agent-excerpts";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    heading: { group: "block", content: "inline*", attrs: { level: { default: 1 } } },
    paragraph: { group: "block", content: "inline*" },
  },
  marks: { strong: {} },
});
const heading = (level: number) => schema.node("heading", { level }, schema.text("Heading"));
const paragraph = (text: string) => schema.node("paragraph", null, schema.text(text));

describe("selection agent tools", () => {
  it("copies subsections up to the next peer and refuses selections spanning peers", () => {
    const doc = schema.node("doc", null, [heading(2), paragraph("one"), heading(3), paragraph("two"), heading(2)]);
    const end = doc.content.size - heading(2).nodeSize;
    expect(sectionAt(doc, { from: 10, to: 12 })).toEqual({ from: 0, to: end });
    expect(sectionAt(doc, { from: 10, to: end + 2 })).toBeNull();
    expect(sectionAt(schema.node("doc", null, [paragraph("plain")]), { from: 1, to: 2 })).toBeNull();
  });

  it("preserves unselected text, rejected lines and the paragraph boundaries", () => {
    const doc = schema.node("doc", null, [paragraph("abc"), paragraph("def"), paragraph("ghi")]);
    const state = EditorState.create({ doc, selection: TextSelection.create(doc, 2, 13) });
    const passages = plainPassages(state);
    expect(passages.map(p => p.text)).toEqual(["bc", "def", "gh"]);
    const lines = suggestedLines("first\r\n\nsecond\nthird");
    const change = reviewedEdit(state, doc, passages, lines, [true, false, true]);
    expect(change?.doc.textBetween(0, change.doc.content.size, "|")).toEqual("afirst|def|thirdi");
    expect(reviewedEdit(state, doc, passages, lines, [false, false, false])).toBeNull();
    expect(reviewedEdit(state, doc, passages, ["first"], [true])).toBeNull();
    expect(reviewedEdit(state.apply(change!), doc, passages, lines, [true])).toBeNull();
  });

  it("does not offer plain replacements for rich text", () => {
    const doc = schema.node("doc", null, [schema.node("paragraph", null, schema.text("abc", [schema.mark("strong")]))]);
    expect(plainPassages(EditorState.create({ doc, selection: TextSelection.create(doc, 1, 4) }))).toEqual([]);
  });
});
