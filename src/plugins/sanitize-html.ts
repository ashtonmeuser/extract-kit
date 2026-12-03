import type { PluginFactory } from "../plugin.ts";

export const sanitizedHtml: PluginFactory = ({
  name = "sanitizedHtml",
} = {}) => ({
  name,
  async execute({ document }) {
    const html = document.documentElement?.outerHTML;
    if (!html) return [];

    const { sanitizeHtml } = await import("../utils.ts");
    const content = sanitizeHtml(html);
    return content ? [{ kind: "html", content }] : [];
  },
});
