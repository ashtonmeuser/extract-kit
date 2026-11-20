import { Readability } from "@mozilla/readability";
import type { Extraction, Plugin } from "../index.js";
import { sanitizeHtml } from "./sanitize-html.js";

export const readability: Plugin = {
  name: "readability",
  execute({ document }) {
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
