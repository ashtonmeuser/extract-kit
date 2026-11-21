import type { Extraction, Plugin } from "../index.js";

export const postlight: Plugin = {
  name: "postlight",
  async execute({ document, url }) {
    // The browser entry accepts an already-loaded page.
    const [{ default: Parser }, { sanitizeHtml }] = await Promise.all([
      import("@postlight/parser/dist/mercury.esm.js"),
      import("../utils.js"),
    ]);
    const article = await Parser.parse(url, {
      html: document.documentElement.outerHTML,
      fetchAllPages: false,
    });
    if (article.error) throw new Error(article.message);
    const content = sanitizeHtml(article.content);
    if (!content) return [];
    const results: Extraction[] = [{ kind: "html", content }];
    if (article.title)
      results.push({ kind: "json", content: { title: article.title } });
    return results;
  },
};
