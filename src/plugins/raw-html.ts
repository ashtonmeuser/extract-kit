import type { PluginFactory } from "../plugin.ts";

export const rawHtml: PluginFactory = ({ name = "rawHtml" } = {}) => ({
  name,
  execute({ document }) {
    const content = document.documentElement?.outerHTML;
    return content ? [{ kind: "html", content }] : [];
  },
});
