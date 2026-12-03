import type { MarkdownExtraction } from "../extraction.ts";
import {
  isPlugin,
  type Plugin,
  type PluginFactory,
  type PluginOptions,
} from "../plugin.ts";

type MarkdownOptions = PluginOptions & { source: Plugin };

export const markdown: PluginFactory<MarkdownOptions> = ({
  name = "markdown",
  source,
}) => {
  if (!isPlugin(source))
    throw new TypeError("Markdown requires an HTML source plugin");
  return {
    name,
    dependencies: [source],
    async execute(context) {
      const sources = (await context.extract(source)).filter(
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

      return sources.flatMap<MarkdownExtraction>(({ content: html }) => {
        const content = converter.turndown(html).trim();
        return content ? [{ kind: "markdown", content }] : [];
      });
    },
  };
};
