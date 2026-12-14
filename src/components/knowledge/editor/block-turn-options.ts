import type { BlockKind } from "./block-actions";

/** Turn into's entries, in order: the grip menu's and the selection toolbar's (2026-11-21 list-commands spec, decision 5). */
export const TURN_OPTIONS = [
  ["paragraph", "Text"],
  ["h1", "Heading 1"],
  ["h2", "Heading 2"],
  ["h3", "Heading 3"],
  ["bullet", "Bulleted list"],
  ["ordered", "Numbered list"],
  ["task", "To-do list"],
  ["quote", "Quote"],
  ["code", "Code"],
  ["toggle", "Toggle"],
  ["toggleH1", "Toggle heading 1"],
  ["toggleH2", "Toggle heading 2"],
  ["toggleH3", "Toggle heading 3"],
  ["callout", "Callout"],
] as const satisfies readonly [BlockKind, string][];

/** Mod-Alt shortcuts shared by block selection and the slash menu. */
export const BLOCK_BY_ALT_DIGIT: Record<string, BlockKind> = { "0": "paragraph", "1": "h1", "2": "h2", "3": "h3", "4": "task", "5": "bullet", "6": "ordered", "7": "toggle", "8": "code" };
