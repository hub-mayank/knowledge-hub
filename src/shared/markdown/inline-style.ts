export const COLORS = ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"] as const;
export const SYMBOLS = { idea: "💡", pin: "📌", star: "⭐", check: "✅", bell: "🔔" } as const;
export const STYLE_ATTRIBUTE = "data-kh-format";

// An allowlist shared by the reader, editor, clipboard and Markdown writer.
// Never interpolate author-supplied HTML, CSS or class names.
const tokens = new Set(["underline", ...Object.keys(SYMBOLS).map(name => "icon-" + name),
  ...COLORS.flatMap(color => ["ink-", "tint-", "block-"].map(prefix => prefix + color))]);
export function validStyle(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 80) return false;
  const parts = value.split(" ");
  return parts.every(part => tokens.has(part)) && new Set(parts.map(part => part.split("-")[0])).size === parts.length;
}

export function styleFromHtml(value: string) {
  const token = /^<mark data-kh-format="([a-z -]{1,80})">$/.exec(value)?.[1];
  return validStyle(token) ? token : null;
}
