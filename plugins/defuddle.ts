import type { ConfigurablePlugin, Extraction, Scraper } from "../index.js";

async function executeDefuddle(
  { document, url }: Scraper,
  removeLowScoring: boolean,
) {
  const [{ default: Defuddle }, { sanitizeHtml }] = await Promise.all([
    import("defuddle"),
    import("../utils.js"),
  ]);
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
}

export const defuddle: ConfigurablePlugin<{
  name?: string;
  keepLowScoring?: boolean;
}> = {
  name: "defuddle",
  execute: (scraper) => executeDefuddle(scraper, true),
  configure({ name = "defuddle", keepLowScoring = false }) {
    return {
      name,
      execute: (scraper) => executeDefuddle(scraper, !keepLowScoring),
    };
  },
};
