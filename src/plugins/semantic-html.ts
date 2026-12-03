import type { PluginFactory } from "../plugin.ts";

const hidden = "[hidden], [aria-hidden='true' i]";
const excluded = `aside, nav, footer, ${hidden}`;

export const semanticHtml: PluginFactory = ({
  name = "semanticHtml",
} = {}) => ({
  name,
  async execute({ document }) {
    const mains = Array.from(
      document.querySelectorAll("main, [role='main']"),
    ).filter((element) => !element.closest(excluded));
    const main = mains.length === 1 ? mains[0] : undefined;
    const articles = Array.from(
      (main ?? document).querySelectorAll("article"),
    ).filter(
      (element) =>
        !element.closest(excluded) &&
        !element.parentElement?.closest("article"),
    );

    const region = articles.length === 1 ? articles[0] : main;
    if (!region) return [];

    const { sanitizeHtml } = await import("../utils.ts");
    const visibleRegion = region.cloneNode(true) as Element;
    for (const element of visibleRegion.querySelectorAll(hidden))
      element.remove();
    const content = sanitizeHtml(visibleRegion.outerHTML);
    return content ? [{ kind: "html", content }] : [];
  },
});
