import type { Extraction, Plugin } from "../index.js";

export const extractus: Plugin = {
  name: "extractus",
  async execute({ document, url }) {
    const html = document.documentElement?.outerHTML;
    if (!html) return [];

    const [{ extractFromHtml }, { sanitizeHtml }] = await Promise.all([
      import("@extractus/article-extractor"),
      import("../utils.js"),
    ]);
    const article = await extractFromHtml(html, url);
    const body = sanitizeHtml(article?.content);
    if (!article || !body) return [];

    const results: Extraction[] = [{ kind: "html", content: body }];
    const { title, author, description, image } = article;
    if (title || author || description)
      results.push({ kind: "json", content: { title, author, description } });
    if (image) results.push({ kind: "image-url", content: image });
    return results;
  },
};
