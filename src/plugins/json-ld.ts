import type { PluginFactory } from "../plugin.ts";

function jsonRoots(document: Document): unknown[] {
  const roots: unknown[] = [];
  for (const script of document.querySelectorAll("script[type]")) {
    if (
      script.getAttribute("type")?.split(";", 1)[0].trim().toLowerCase() !==
      "application/ld+json"
    )
      continue;
    try {
      roots.push(JSON.parse(script.textContent ?? ""));
    } catch {
      /* A malformed block does not invalidate its siblings. */
    }
  }
  return roots;
}

export const jsonLd: PluginFactory = ({ name = "jsonLd" } = {}) => ({
  name,
  execute({ document }) {
    return jsonRoots(document).map((content) => ({ kind: "data", content }));
  },
});
