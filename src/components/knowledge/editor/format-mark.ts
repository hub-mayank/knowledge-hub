import { remarkStringifyOptionsCtx } from "@milkdown/kit/core";
import type { Ctx } from "@milkdown/kit/ctx";
import { $markSchema } from "@milkdown/kit/utils";
import type { PhrasingContent, Paragraph } from "mdast";
import type { Info, State } from "mdast-util-to-markdown";
import { STYLE_ATTRIBUTE, validStyle } from "@/shared/markdown/inline-style";

export const formatMark = $markSchema("kh_format", () => ({
  attrs: { format: { validate: "string" } },
  parseDOM: [{
    tag: "span[data-kh-format]",
    getAttrs: dom => {
      const format = dom.getAttribute(STYLE_ATTRIBUTE);
      return validStyle(format) ? { format } : false;
    },
  }],
  toDOM: mark => ["span", validStyle(mark.attrs.format) ? { [STYLE_ATTRIBUTE]: mark.attrs.format } : {}, 0],
  parseMarkdown: {
    match: node => node.type === "khFormat",
    runner: (state, node, type) => {
      state.openMark(type, { format: node.format });
      state.next(node.children);
      state.closeMark(type);
    },
  },
  toMarkdown: {
    match: mark => mark.type.name === "kh_format",
    runner: (state, mark) => { state.withMark(mark, "khFormat", undefined, { format: mark.attrs.format }); },
  },
}));

export function configureFormatStringify(ctx: Ctx) {
  ctx.update(remarkStringifyOptionsCtx, previous => ({
    ...previous,
    handlers: {
      ...previous.handlers,
      khFormat(node: { format: string; children: PhrasingContent[] }, _parent: unknown, state: State, info: Info) {
        const paragraph: Paragraph = { type: "paragraph", children: node.children };
        const text = state.containerPhrasing(paragraph, { ...info, before: ">", after: "<" });
        return validStyle(node.format) ? `<mark data-kh-format="${node.format}">${text}</mark>` : text;
      },
    },
  }));
}
