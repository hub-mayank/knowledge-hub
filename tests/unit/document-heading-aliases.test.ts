import { describe, expect, it, vi } from "vitest";
import { updateDocumentHeadingAliases } from "@/server/document-heading-aliases";
import * as parser from "@/shared/markdown/parse";

describe("document heading aliases across saves", () => {
  it("parses only the new text on consecutive edits and uses the supplied aliases", () => {
    const parse = vi.spyOn(parser, "parseMarkdown");
    const first = updateDocumentHeadingAliases("a", "# Start", "Middle\n======", []);
    expect(first).toEqual([["start", "middle"]]);
    updateDocumentHeadingAliases("b", "Middle\n======", "# Other", []);
    expect(parse).toHaveBeenCalledTimes(4);

    parse.mockClear();
    expect(updateDocumentHeadingAliases("a", "Middle\n======", "# End", first))
      .toEqual([["start", "end"], ["middle", "end"]]);
    expect(parse.mock.calls).toEqual([["# End"]]);
  });

  it("reparses the authorized revision when a competing save supplied different text", () => {
    updateDocumentHeadingAliases("race", "# Start", "# Lost", []);
    expect(updateDocumentHeadingAliases("race", "# Kept", "# Final", []))
      .toEqual([["kept", "final"]]);
  });

  it("evicts older documents and skips oversized records without truncating alias detection", () => {
    const parse = vi.spyOn(parser, "parseMarkdown");
    for (let i = 0; i < 33; i++) updateDocumentHeadingAliases(String(i), "# Start", "# Middle", []);
    parse.mockClear();
    updateDocumentHeadingAliases("0", "# Middle", "# End", []);
    expect(parse).toHaveBeenCalledTimes(2);

    const large = "# " + "a".repeat(65537) + "\n# Middle";
    updateDocumentHeadingAliases("large", "# Start", large, []);
    parse.mockClear();
    expect(updateDocumentHeadingAliases("large", large, large.replace("Middle", "End"), []))
      .toEqual([["middle", "end"]]);
    expect(parse).toHaveBeenCalledTimes(2);
  });
});
