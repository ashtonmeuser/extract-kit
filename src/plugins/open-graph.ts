import type { Extraction } from "../extraction.ts";
import type { PluginFactory } from "../plugin.ts";

export const openGraph: PluginFactory = ({ name = "openGraph" } = {}) => ({
  name,
  execute({ document }) {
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
        kind: "json",
        content: {
          ...(title && { title }),
          ...(siteName && { siteName }),
          ...(type && { type }),
        },
      });
    const image = property("image");
    if (image) results.push({ kind: "image-url", content: image });
    return results;
  },
});
