import type { Extraction, Plugin } from "../index.js";
import { sanitizeHtml } from "./sanitize-html.js";

function defuddlePlugin(name: string, removeLowScoring: boolean): Plugin {
  return {
    name,
    async execute({ document, url }) {
      const { default: Defuddle } = await import("defuddle");
      const article = new Defuddle(document, {
        url,
        removeLowScoring,
        useAsync: false,
      }).parse();
      const content = sanitizeHtml(article.content);
      if (!content) return [];
      const results: Extraction[] = [{ kind: "html", content }];
      if (article.title)
        results.push({ kind: "json", content: { title: article.title } });
      return results;
    },
  };
}

export const defuddle = defuddlePlugin("defuddle", true);
export const defuddleKeepLowScoring = defuddlePlugin(
  "defuddleKeepLowScoring",
  false,
);
