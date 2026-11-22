import type { Plugin } from "../index.ts";

export const rawHtml: Plugin = {
  name: "rawHtml",
  execute({ document }) {
    const content = document.documentElement?.outerHTML;
    return content ? [{ kind: "html", content }] : [];
  },
};
