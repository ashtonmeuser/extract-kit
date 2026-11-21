import type { Plugin } from "../index.js";

export const sanitizedHtml: Plugin = {
  name: "sanitizedHtml",
  async execute({ document }) {
    const html = document.documentElement?.outerHTML;
    if (!html) return [];

    const { sanitizeHtml } = await import("../utils.js");
    const content = sanitizeHtml(html);
    return content ? [{ kind: "html", content }] : [];
  },
};
