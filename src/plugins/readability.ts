import type { Extraction } from "../extraction.ts";
import type { PluginFactory } from "../plugin.ts";

export const readability: PluginFactory = ({ name = "readability" } = {}) => ({
  name,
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
      results.push({ kind: "data", content: { title: article.title } });
    return results;
  },
});
