import type { PluginFactory } from "../plugin.ts";
import { pageBaseUrl, webUrl } from "../utils.ts";

const discoveryTypes = ["application/json+oembed", "text/xml+oembed"] as const;

function parseXml(source: string) {
  const xml = new DOMParser().parseFromString(source, "application/xml");
  if (xml.documentElement.localName !== "oembed") return;
  return Object.fromEntries(
    Array.from(xml.documentElement.children, (field) => [
      field.localName,
      field.textContent,
    ]),
  );
}

function isOEmbed(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    "version" in value &&
    (value.version === "1.0" || value.version === 1) &&
    "type" in value &&
    typeof value.type === "string" &&
    ["link", "photo", "video", "rich"].includes(value.type)
  );
}

export const oEmbed: PluginFactory = ({ name = "oEmbed" } = {}) => ({
  name,
  async execute({ document, url }) {
    const base = pageBaseUrl(document, url);
    const seen = new Set<string>();
    for (const type of discoveryTypes) {
      const format = type === "application/json+oembed" ? "json" : "xml";
      for (const link of document.querySelectorAll(
        `head link[rel~="alternate" i][type="${type}" i][href]`,
      )) {
        const endpoint = webUrl(link.getAttribute("href"), base);
        if (!endpoint) continue;
        if (!endpoint.searchParams.has("url")) {
          const target = webUrl(url);
          if (!target) continue;
          endpoint.searchParams.set("url", target.href);
          if (!endpoint.searchParams.has("format"))
            endpoint.searchParams.set("format", format);
        }
        endpoint.hash = "";
        if (seen.has(endpoint.href)) continue;
        seen.add(endpoint.href);

        try {
          const response = await fetch(endpoint.href, { credentials: "omit" });
          if (!response.ok) continue;
          const content: unknown =
            format === "json"
              ? await response.json()
              : parseXml(await response.text());
          if (isOEmbed(content)) return [{ kind: "data", content }];
        } catch {
          // Try the next advertised endpoint if this one is unavailable.
        }
      }
    }
    return [];
  },
});
