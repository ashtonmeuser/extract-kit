import type { ConfigurablePlugin, MarkdownExtraction, Scraper } from "../index.js";

async function toMarkdown(
  scraper: Scraper,
  method: string,
): Promise<MarkdownExtraction[]> {
  const sources = (await scraper.scrape(method)).filter(
    (result) => result.kind === "html",
  );
  if (!sources.length) return [];

  const { default: TurndownService } = await import("turndown");
  const converter = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
  });
  converter.remove(["script", "style", "template", "noscript"]);

  return sources.flatMap(({ content: html }) => {
    const content = converter.turndown(html).trim();
    return content ? [{ kind: "markdown", content }] : [];
  });
}

export const markdown: ConfigurablePlugin<{
  name?: string;
  source?: string;
}> = {
  name: "markdown",
  execute: (scraper) => toMarkdown(scraper, "semanticHtml"),
  configure({ name = "markdown", source = "semanticHtml" }) {
    return {
      name,
      execute: (scraper) => toMarkdown(scraper, source),
    };
  },
};
