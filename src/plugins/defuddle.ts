import type { Extraction } from "../extraction.ts";
import type { PluginFactory, PluginOptions } from "../plugin.ts";

type DefuddleOptions = PluginOptions & { keepLowScoring?: boolean };

export const defuddle: PluginFactory<DefuddleOptions> = ({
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
      results.push({ kind: "json", content: { title: article.title } });
    return results;
  },
});
