import type {
  ConfigurablePlugin,
  MarkdownExtraction,
  PluginContext,
} from "../index.ts";

async function toMarkdown(
  context: PluginContext,
  method: string,
): Promise<MarkdownExtraction[]> {
  const sources = (await context.extract(method)).filter(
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
  execute: (context) => toMarkdown(context, "semanticHtml"),
  configure({ name = "markdown", source = "semanticHtml" }) {
    return {
      name,
      execute: (context) => toMarkdown(context, source),
    };
  },
};
