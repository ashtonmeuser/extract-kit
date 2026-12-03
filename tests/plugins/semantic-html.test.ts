import { expect, test } from "vitest";
import { markdown, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

const plugin = semanticHtml();

test("semantic HTML prefers the clear article in main and sanitizes the result", async () => {
  const kit = create(
    [plugin],
    `
        <article>Related article</article>
        <main>
          <aside><article>Sidebar article</article></aside>
          <article><h1>Observatory</h1><ul><li>Bring a map</li></ul><script>tracking()</script></article>
        </main>`,
  );
  expect(await kit.extract(plugin)).toStrictEqual([
    {
      kind: "html",
      source: "semanticHtml",
      content:
        "<article><h1>Observatory</h1><ul><li>Bring a map</li></ul></article>",
    },
  ]);
});

test("semantic HTML and Markdown omit hidden descendants and preserve the source document", async () => {
  const page = markdown({ source: plugin });
  const kit = create(
    [plugin, page],
    `<article><p>Open</p><section hidden><p>Closed</p></section><span aria-hidden="true">Icon</span></article>`,
  );
  const original = kit.document.documentElement.outerHTML;
  expect(await kit.extract(plugin)).toEqual([
    {
      kind: "html",
      source: "semanticHtml",
      content: "<article><p>Open</p></article>",
    },
  ]);
  expect(await kit.extract(page)).toEqual([
    { kind: "markdown", source: "markdown", content: "Open" },
  ]);
  expect(kit.document.documentElement.outerHTML).toBe(original);
});

test("semantic HTML uses a single main region when article selection is ambiguous", async () => {
  const entries =
    "<article>East entrance</article><article>West entrance</article>";
  const main = create([plugin], `<div role="main">${entries}</div>`);
  const [result] = await main.extract(plugin);
  expect(result.kind).toBe("html");
  expect(result.content).toMatch(/East entrance.*West entrance/);

  for (const html of [
    entries,
    "<main hidden><article>Hidden</article></main>",
    "<article><script>ignored()</script></article>",
  ]) {
    expect(await create([plugin], html).extract(plugin)).toStrictEqual([]);
  }
});
