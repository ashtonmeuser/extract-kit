import type { Extraction } from "../extraction.ts";
import type { PluginFactory } from "../plugin.ts";

export const defuddle: PluginFactory<{ keepLowScoring?: boolean }> = ({
  name = "defuddle",
  keepLowScoring = false,
} = {}) => ({
  name,
  async execute({ document, url }) {
    const [{ default: Defuddle }, { sanitizeHtml }] = await Promise.all([
      import("defuddle"),
      import("../utils.ts"),
    ]);
    const article = new Defuddle(document, {
      url,
      removeLowScoring: !keepLowScoring,
      useAsync: false,
    }).parse();
    const content = sanitizeHtml(article.content);
    if (!content) return [];
    const results: Extraction[] = [{ kind: "html", content }];
    if (article.title)
      results.push({ kind: "data", content: { title: article.title } });
    return results;
  },
});
