import type { Extraction } from "../extraction.ts";
import type { PluginFactory } from "../plugin.ts";
import { sanitizeUrl } from "../utils.ts";

export const openGraph: PluginFactory = ({ name = "openGraph" } = {}) => ({
  name,
  execute({ document, url }) {
    function property(name: string) {
      const meta = document.querySelector(
        `meta[property="og:${name}"], meta[name="og:${name}"]`,
      );
      return (
        meta?.getAttribute("content")?.replaceAll("\u00a0", " ").trim() ||
        undefined
      );
    }

    const description = property("description");
    const results: Extraction[] = [];
    if (description) results.push({ kind: "text", content: description });
    const title = property("title"),
      siteName = property("site_name"),
      type = property("type");
    if (title || siteName || type)
      results.push({
        kind: "data",
        content: {
          ...(title && { title }),
          ...(siteName && { siteName }),
          ...(type && { type }),
        },
      });
    const imageUrl = sanitizeUrl(property("image"), url);
    if (imageUrl)
      results.push({
        kind: "media",
        mediaKind: "image",
        content: imageUrl,
      });
    return results;
  },
});
