import type { ConfigurablePlugin, Scraper, TextExtraction } from "../index.js";

async function toMarkdown(
  scraper: Scraper,
  method: string,
): Promise<TextExtraction[]> {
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
    return content ? [{ kind: "text", content }] : [];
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
