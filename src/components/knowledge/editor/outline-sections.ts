import type { Node as ProseNode } from "@milkdown/kit/prose/model";
import { Plugin, PluginKey, TextSelection } from "@milkdown/kit/prose/state";
import { Decoration, DecorationSet, type EditorView } from "@milkdown/kit/prose/view";
import { $prose } from "@milkdown/kit/utils";
import { HeadingSlugger } from "@/shared/markdown/heading-slug";
import { OUTLINE_CHANGED, OUTLINE_COMMAND, type OutlineCommand, type Section } from "../outline-commands";
import { TASK_EDITABLE_CHANGED } from "./task-checkbox";
import { CARRIES_BLOCKS, dispatchBlockAction, headingText } from "./block-actions";

type Range = Section & { start: number; body: number; end: number; depth: number };

const folds = new PluginKey<readonly Range[]>("khOutlineFolds");

// A heading in a list, quote or toggle still participates in slug numbering.
// Moving it as a top-level section, however, would cut through its container.
export function sections(doc: ProseNode, folded: readonly Range[] = []): Range[] {
  const slugger = new HeadingSlugger();
  const result: Range[] = [];
  const ancestors: Range[] = [];
  doc.descendants((node, pos, parent) => {
    if (node.type.name !== "heading") return;
    const text = headingText(node);
    const slug = slugger.slug(text);
    if (parent !== doc) return;
    const depth = Number(node.attrs.level);
    while (ancestors.length && ancestors[ancestors.length - 1].depth >= depth) {
      ancestors.pop()!.end = pos;
    }
    const title = depth === 1 && pos === 0;
    const range = {
      slug, text, depth, start: pos, body: pos + node.nodeSize, end: doc.content.size,
      group: title ? null : JSON.stringify([depth, ancestors.at(-1)?.slug]),
      rename: node.childCount === 1 && node.firstChild!.isText && !node.firstChild!.marks.length,
      folded: folded.some(item => item.start === pos), canFold: false,
    };
    result.push(range);
    ancestors.push(range);
  });
  for (const range of result) range.canFold = range.body < range.end;
  return result;
}

function execute(view: EditorView, request: OutlineCommand) {
  if (!view.editable || view.composing) return;
  const { state } = view;
  const folded = folds.getState(state) ?? [];
  if (request.kind === "reveal") {
    if (!folded.length) return;
    const target = [...view.dom.querySelectorAll("[id]")].find(el => el.id === request.slug);
    if (target && target.closest(".kh-folded-body")) view.dispatch(state.tr.setMeta(folds, []));
    return;
  }
  const ranges = sections(state.doc, folded);
  if (request.kind === "inspect") {
    request.sections.push(...ranges);
    return;
  }
  // The editor can change between opening a menu and submitting a command.
  const locate = (item: Section) => ranges.find(r => r.slug === item.slug && r.text === item.text && r.group === item.group);
  if (request.kind === "move") {
    const source = locate(request.from);
    const target = locate(request.to);
    if (!source || !target || source === target || !source.group || source.group !== target.group) return;
    const { start, end } = source;
    const destination = start < target.start ? target.end - (end - start) : target.start;
    const tr = state.tr.delete(start, end).insert(destination, state.doc.content.cut(start, end));
    dispatchBlockAction(view, tr.setMeta(CARRIES_BLOCKS, true), destination + 1);
    return;
  }
  const range = locate(request.section);
  if (!range) return;
  if (request.kind === "rename") {
    const text = request.text.trim();
    if (!range.rename || !text || text === range.text || /[\r\n]/.test(text)) return;
    dispatchBlockAction(view, state.tr.insertText(text, range.start + 1, range.body - 1), range.start + 1 + text.length);
  } else if (range.canFold) {
    const next = range.folded ? folded.filter(item => item.start !== range.start) : [...folded, range];
    const tr = state.tr.setMeta(folds, next);
    if (!range.folded && state.selection.to >= range.body && state.selection.from < range.end) {
      tr.setSelection(TextSelection.create(state.doc, range.start + 1));
    }
    view.dispatch(tr);
  }
}

// A temporary reading aid. Editing or selecting into a hidden block reveals
// its contents. No fold marker enters Markdown or the undo history.
export const outlineSections = $prose(() => new Plugin<readonly Range[]>({
  key: folds,
  state: {
    init: () => [],
    apply(tr, previous) {
      if (tr.docChanged || tr.getMeta(TASK_EDITABLE_CHANGED) === false) return previous.length ? [] : previous;
      if (tr.getMeta(folds)) return tr.getMeta(folds);
      if (!previous.length || !tr.selectionSet) return previous;
      const next = previous.filter(r => tr.selection.to < r.body || tr.selection.from >= r.end);
      return next.length === previous.length ? previous : next;
    },
  },
  props: {
    decorations(state) {
      const folded = folds.getState(state);
      if (!folded?.length) return null;
      const hidden: Decoration[] = [];
      state.doc.forEach((node, pos) => {
        if (folded.some(r => pos >= r.body && pos < r.end)) {
          hidden.push(Decoration.node(pos, pos + node.nodeSize, { class: "kh-folded-body", style: "display:none" }));
        }
      });
      return DecorationSet.create(state.doc, hidden);
    },
  },
  view(view) {
    const command = (event: Event) => execute(view, (event as CustomEvent<OutlineCommand>).detail);
    const notify = () => document.dispatchEvent(new Event(OUTLINE_CHANGED));
    view.dom.addEventListener(OUTLINE_COMMAND, command);
    let editable = view.editable;
    notify();
    return {
      update(current, old) {
        if (editable !== current.editable || folds.getState(old) !== folds.getState(current.state)) {
          editable = current.editable;
          notify();
        }
      },
      destroy() {
        view.dom.removeEventListener(OUTLINE_COMMAND, command);
        notify();
      },
    };
  },
}));
