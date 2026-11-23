import { expect, test } from "vitest";
import { semanticHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("semantic HTML prefers the clear article in main and sanitizes the result", async () => {
  const kit = create(
    [semanticHtml],
    `
        <article>Related article</article>
        <main>
          <aside><article>Sidebar article</article></aside>
          <article><h1>Observatory</h1><ul><li>Bring a map</li></ul><script>tracking()</script></article>
        </main>`,
  );
  expect(await kit.extract("semanticHtml")).toStrictEqual([
    {
      kind: "html",
      content:
        "<article><h1>Observatory</h1><ul><li>Bring a map</li></ul></article>",
    },
  ]);
});

test("semantic HTML uses a single main region when article selection is ambiguous", async () => {
  const entries =
    "<article>East entrance</article><article>West entrance</article>";
  const main = create([semanticHtml], `<div role="main">${entries}</div>`);
  const [result] = await main.extract("semanticHtml");
  expect(result.kind).toBe("html");
  expect(result.content).toMatch(/East entrance.*West entrance/);

  for (const html of [
    entries,
    "<main hidden><article>Hidden</article></main>",
    "<article><script>ignored()</script></article>",
  ]) {
    expect(
      await create([semanticHtml], html).extract("semanticHtml"),
    ).toStrictEqual([]);
  }
});
