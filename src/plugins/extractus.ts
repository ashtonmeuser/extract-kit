import type { Extraction } from "../extraction.ts";
import type { PluginFactory } from "../plugin.ts";
import { sanitizeUrl } from "../utils.ts";

export const extractus: PluginFactory = ({ name = "extractus" } = {}) => ({
  name,
  async execute({ document, url }) {
    const html = document.documentElement?.outerHTML;
    if (!html) return [];

    const [{ extractFromHtml }, { sanitizeHtml }] = await Promise.all([
      import("@extractus/article-extractor"),
      import("../utils.ts"),
    ]);
    const article = await extractFromHtml(html, url);
    const body = sanitizeHtml(article?.content);
    if (!article || !body) return [];

    const { title, author, description, image } = article;
    const results: Extraction[] = [
      { kind: "html", content: body },
      { kind: "data", content: { title, author, description } },
    ];
    const imageUrl = sanitizeUrl(image, url);
    if (imageUrl)
      results.push({
        kind: "media",
        mediaKind: "image",
        content: imageUrl,
      });
    return results;
  },
});
