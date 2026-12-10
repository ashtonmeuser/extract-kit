import type { PluginFactory } from "../plugin.ts";

export const microformats: PluginFactory = ({
  name = "microformats",
} = {}) => ({
  name,
  async execute({ document, url }) {
    const html = document.documentElement?.outerHTML;
    if (!html) return [];

    const { mf2 } = await import("microformats-parser");
    const parsed = mf2(html, { baseUrl: url });
    return parsed.items.length || Object.keys(parsed.rels).length
      ? [{ kind: "data", content: parsed }]
      : [];
  },
});
