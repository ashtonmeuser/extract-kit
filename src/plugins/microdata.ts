import type { PluginFactory } from "../plugin.ts";

function propertyValue(el: Element, url: string) {
  const attr = valueAttributes[el.localName];
  const value = attr ? el.getAttribute(attr) : null;
  if (value === null) return el.textContent ?? "";
  if (attr === "href" || attr === "src" || attr === "data") {
    try {
      return new URL(value, url).href;
    } catch {
      return value;
    }
  }
  return value;
}

const valueAttributes: Readonly<Record<string, string>> = {
  meta: "content",
  audio: "src",
  embed: "src",
  iframe: "src",
  img: "src",
  source: "src",
  track: "src",
  video: "src",
  a: "href",
  area: "href",
  link: "href",
  object: "data",
  data: "value",
  meter: "value",
  time: "datetime",
};

function microdataBase(document: Document, pageUrl: string) {
  for (const base of document.querySelectorAll("base[href]")) {
    try {
      return new URL(base.getAttribute("href")!, pageUrl).href;
    } catch {
      // Skip malformed base URLs.
    }
  }
  return pageUrl;
}

export const microdata: PluginFactory = ({ name = "microdata" } = {}) => ({
  name,
  execute({ document, url }) {
    const base = microdataBase(document, url);
    function read(scope: Element, ancestors: Set<Element>) {
      const item: Record<string, unknown> = Object.create(null);
      if (scope.hasAttribute("itemtype"))
        item["@type"] = scope.getAttribute("itemtype")!.match(/\S+/g) ?? [];
      if (scope.hasAttribute("itemid"))
        item["@id"] = scope.getAttribute("itemid");
      const path = new Set(ancestors).add(scope);
      const visited = new Set<Element>();
      function visit(el: Element) {
        if (visited.has(el) || path.has(el)) return;
        visited.add(el);
        const keys = el.getAttribute("itemprop")?.match(/\S+/g) ?? [];
        const nested = el.hasAttribute("itemscope");
        if (keys.length) {
          const value = nested ? read(el, path) : propertyValue(el, base);
          for (const key of keys) {
            if (!Object.hasOwn(item, key)) item[key] = value;
            else if (Array.isArray(item[key])) item[key].push(value);
            else item[key] = [item[key], value];
          }
        }
        if (!nested) for (const child of el.children) visit(child);
      }
      for (const child of scope.children) visit(child);
      for (const id of scope.getAttribute("itemref")?.match(/\S+/g) ?? []) {
        const referenced = document.getElementById(id);
        if (referenced) visit(referenced);
      }
      return item;
    }
    const roots = document.querySelectorAll("[itemscope]:not([itemprop])");
    return Array.from(roots, (el) => ({
      kind: "json",
      content: read(el, new Set()),
    }));
  },
});
