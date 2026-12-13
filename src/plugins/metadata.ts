import type { PluginFactory } from "../plugin.ts";
import { pageBaseUrl, webUrl } from "../utils.ts";

export const metadata: PluginFactory = ({ name = "metadata" } = {}) => ({
  name,
  execute({ document, url }) {
    const base = pageBaseUrl(document, url);
    const tags = new Map<string, string>();
    for (const element of document.querySelectorAll("meta[content]")) {
      const content = element.getAttribute("content")?.trim();
      if (!content) continue;
      for (const attribute of ["property", "name"]) {
        const key = element.getAttribute(attribute)?.trim().toLowerCase();
        if (key && !tags.has(key)) tags.set(key, content);
      }
    }

    function link(relation: string) {
      for (const element of document.querySelectorAll(
        `link[rel~="${relation}" i][href]`,
      )) {
        const href = webUrl(element.getAttribute("href"), base)?.href;
        if (href) return href;
      }
    }

    const title =
      tags.get("og:title") ||
      tags.get("twitter:title") ||
      document.title.trim();
    const description =
      tags.get("og:description") ??
      tags.get("twitter:description") ??
      tags.get("description");
    const canonicalUrl =
      link("canonical") ?? webUrl(tags.get("og:url"), base)?.href;
    const imageUrl =
      webUrl(tags.get("og:image"), base)?.href ??
      webUrl(tags.get("og:image:url"), base)?.href ??
      webUrl(tags.get("twitter:image"), base)?.href ??
      link("image_src");
    if (!title && !description && !canonicalUrl && !imageUrl) return [];

    return [
      {
        kind: "data",
        content: {
          ...(title && { title }),
          ...(description && { description }),
          ...(canonicalUrl && { canonicalUrl }),
          ...(imageUrl && { imageUrl }),
        },
      },
    ];
  },
});
