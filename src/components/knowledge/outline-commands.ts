// Keep the shared reader independent of the editor bundle. The request goes
// only to the editor of the document whose headings the outline displays.
export type Section = {
  slug: string;
  text: string;
  group: string | null;
  rename: boolean;
  folded: boolean;
  canFold: boolean;
};

export type OutlineCommand =
  | { kind: "inspect"; sections: Section[] }
  | { kind: "move"; from: Section; to: Section }
  | { kind: "rename"; section: Section; text: string }
  | { kind: "fold"; section: Section }
  | { kind: "reveal"; slug: string };

export const OUTLINE_COMMAND = "kh:outline-command";
export const OUTLINE_CHANGED = "kh:outline-changed";

export function sendOutlineCommand(command: OutlineCommand) {
  const editor = document.querySelector('[data-document-pane] .kh-editor[contenteditable="true"]');
  editor?.dispatchEvent(new CustomEvent(OUTLINE_COMMAND, { detail: command }));
}
