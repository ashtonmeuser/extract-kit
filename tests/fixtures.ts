import { expect } from "vitest";
import { ExtractKit, type Plugin } from "@ashtonmeuser/extract-kit";

export const url = document.URL;

export function createKit(plugins: readonly Plugin[], html = "") {
  return new ExtractKit({
    document: new DOMParser().parseFromString(html, "text/html"),
    url,
    plugins,
  });
}

export async function expectSanitizedArticle(plugin: Plugin) {
  const title = "Visiting the observatory";
  const image = "https://example.com/observatory.jpg";
  const paragraph =
    "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit.";
  const html = `<html><head><title>${title}</title>
        <meta property="og:image" content="${image}"></head>
        <body><article><h1>${title}</h1><p>${(paragraph + " ").repeat(10)}</p>
        <script>tracking()</script></article></body></html>`;
  const kit = createKit([plugin], html);

  const results = await kit.extract(plugin.name);
  expect(results[0]?.kind).toBe("html");
  expect(results[0].content).toContain(paragraph);
  expect(results[0].content).not.toMatch(/tracking\(\)/);
  expect(
    results.find((result) => result.kind === "json")?.content,
  ).toMatchObject({ title });
  return results;
}
