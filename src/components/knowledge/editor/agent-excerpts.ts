import type { Node as ProseNode } from "@milkdown/kit/prose/model";
import { closeHistory } from "@milkdown/kit/prose/history";
import { TextSelection, type EditorState } from "@milkdown/kit/prose/state";

type Range = { from: number; to: number };
export type Passage = Range & { text: string };

/** The nearest enclosing top-level heading includes all its subsections. */
export function sectionAt(doc: ProseNode, selection: Range): Range | null {
  let from = 0;
  let level = 0;
  let to = doc.content.size;
  doc.forEach((node, pos) => {
    if (node.type.name !== "heading") return;
    if (pos <= selection.from) {
      from = pos;
      level = node.attrs.level;
    } else if (level && node.attrs.level <= level && pos < to) to = pos;
  });
  return level && selection.to <= to ? { from, to } : null;
}

/** Reject mixed formatting, atoms, tables and code. A text-only suggestion
 * must never erase structure, links or text outside the original selection. */
export function plainPassages(state: EditorState): Passage[] {
  const { selection, doc } = state;
  if (!(selection instanceof TextSelection) || selection.empty) return [];
  const passages: Passage[] = [];
  let safe = true;
  doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (!node.isTextblock) {
      if (node.isAtom || node.type.spec.tableRole) safe = false;
      return;
    }
    const from = Math.max(pos + 1, selection.from);
    const to = Math.min(pos + 1 + node.content.size, selection.to);
    if (to <= from) return false;
    if (node.type.name !== "paragraph" && node.type.name !== "heading") safe = false;
    const slice = doc.slice(from, to);
    slice.content.forEach(child => {
      if (!child.isText || child.marks.length) safe = false;
    });
    passages.push({ from, to, text: doc.textBetween(from, to) });
    return false;
  });
  return safe ? passages : [];
}

export function suggestedLines(text: string) {
  return text.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

/** Apply accepted passages backwards in one undoable transaction. */
export function reviewedEdit(state: EditorState, original: ProseNode, passages: Passage[], lines: string[], accepted: boolean[]) {
  if (!state.doc.eq(original) || passages.length !== lines.length) return null;
  const tr = closeHistory(state.tr);
  for (let index = passages.length - 1; index >= 0; index--) {
    const { from, to, text } = passages[index];
    if (accepted[index] && lines[index] && text !== lines[index]) {
      tr.replaceWith(from, to, state.schema.text(lines[index]));
    }
  }
  return tr.docChanged ? tr : null;
}
