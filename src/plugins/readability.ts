import type { Extraction, Plugin } from "../index.ts";

export const readability: Plugin = {
  name: "readability",
  async execute({ document }) {
    const [
      {
        default: { Readability },
      },
      { sanitizeHtml },
    ] = await Promise.all([
      import("@mozilla/readability"),
      import("../utils.ts"),
    ]);
    const article = new Readability(
      document.cloneNode(true) as Document,
    ).parse();
    const content = sanitizeHtml(article?.content);
    if (!content) return [];
    const results: Extraction[] = [{ kind: "html", content }];
    if (article?.title)
      results.push({ kind: "json", content: { title: article.title } });
    return results;
  },
};
