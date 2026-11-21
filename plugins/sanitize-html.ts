import type { Plugin } from "../index.js";

export const sanitizedHtml: Plugin = {
  name: "sanitizedHtml",
  async execute(scraper) {
    const raw = await scraper.scrape("rawHtml");
    const { sanitizeHtml } = await import("../utils.js");
    return raw.flatMap((item) => {
      const content = item.kind === "html" && sanitizeHtml(item.content);
      return content ? [{ kind: "html", content }] : [];
    });
  },
};
