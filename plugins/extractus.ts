import type { Extraction, Plugin } from "../index.js";

export const extractus: Plugin = {
  name: "extractus",
  async execute(scraper) {
    const raw = await scraper.scrape("rawHtml");
    const [{ extractFromHtml }, { sanitizeHtml }] = await Promise.all([
      import("@extractus/article-extractor"),
      import("../utils.js"),
    ]);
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
