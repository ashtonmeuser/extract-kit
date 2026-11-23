import type { Plugin } from "../index.ts";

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

export const jsonLd: Plugin = {
  name: "jsonLd",
  execute({ document }) {
    return jsonRoots(document).map((content) => ({ kind: "json", content }));
  },
};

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
  try {
    // Opaque URLs such as about:blank cannot resolve relative paths.
    new URL(".", document.baseURI);
    return document.baseURI;
  } catch {
    const href = document.querySelector("base[href]")?.getAttribute("href");
    if (href) {
      try {
        return new URL(href, pageUrl).href;
      } catch {
        // Ignore an invalid base element.
      }
    }
    return pageUrl;
  }
}

export const microdata: Plugin = {
  name: "microdata",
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
    return Array.from(document.querySelectorAll("[itemscope]"))
      .filter(
        (el) =>
          !el.hasAttribute("itemprop") ||
          !el.parentElement?.closest("[itemscope]"),
      )
      .map((el) => ({ kind: "json", content: read(el, new Set()) }));
  },
};
