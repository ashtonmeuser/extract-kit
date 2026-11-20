import type { Plugin } from "../index.js";
import sanitizeHtmlLib from "sanitize-html";

export function sanitizeHtml(
  html: string | null | undefined,
): string | undefined {
  if (!html) return;
  let content = sanitizeHtmlLib(html, {
    allowedTags: [...sanitizeHtmlLib.defaults.allowedTags, "img", "picture"],
    allowedAttributes: {
      a: ["href", "name"],
      img: ["src", "srcset", "alt", "title"],
    },
    textFilter: (text) => text.replace(/\s+/g, " "),
  });
  // Removing empty children can leave their parent empty too.
  let previous;
  do {
    previous = content;
    content = content.replaceAll(/<(\w+)>\s*<\/\1>/g, " ");
  } while (content !== previous);
  return content.replace(/\s+/g, " ").trim() || undefined;
}

export const sanitizedHtml: Plugin = {
  name: "sanitized-html",
  async execute(scraper) {
    const raw = await scraper.scrape("raw-html");
    return raw.flatMap((item) => {
      const content = item.kind === "html" && sanitizeHtml(item.content);
      return content ? [{ kind: "html", content }] : [];
    });
  },
};
