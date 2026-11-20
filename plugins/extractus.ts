import type { Extraction, Plugin } from "../index.js";
import { sanitizeHtml } from "./sanitize-html.js";

export const extractus: Plugin = {
  name: "extractus",
  async execute(scraper) {
    const raw = await scraper.scrape("raw-html");
    const { extractFromHtml } = await import("@extractus/article-extractor");
    const results: Extraction[] = [];
    for (const item of raw) {
      if (item.kind !== "html") continue;
      const article = await extractFromHtml(item.content, scraper.url);
      if (!article) continue;
      const body = sanitizeHtml(article.content);
      if (!body) continue;
      results.push({ kind: "html", content: body });
      const { title, author, description, image } = article;
      if (title || author || description)
        results.push({ kind: "json", content: { title, author, description } });
      if (image) results.push({ kind: "image-url", content: image });
    }
    return results;
  },
};
