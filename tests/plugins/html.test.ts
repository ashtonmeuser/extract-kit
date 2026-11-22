import assert from "node:assert/strict";
import test from "node:test";
import { rawHtml } from "@ashtonmeuser/extract-kit/plugins/raw-html";
import { sanitizedHtml } from "@ashtonmeuser/extract-kit/plugins/sanitize-html";
import { semanticHtml } from "@ashtonmeuser/extract-kit/plugins/semantic-html";
import { createKit as create } from "../fixtures.ts";

test("raw and sanitized HTML are independently selectable", async () => {
  const html = "<script>hidden()</script><p>Visible.</p>";
  const [raw] = await create([rawHtml], html).extract("rawHtml");
  assert.equal(raw.kind, "html");
  assert.match(raw.content, /hidden\(\)/);
  const kit = create([sanitizedHtml], html);
  assert.deepEqual(await kit.extract("sanitizedHtml"), [
    { kind: "html", content: "<p>Visible.</p>" },
  ]);
  assert.deepEqual(await create([sanitizedHtml]).extract("sanitizedHtml"), []);
});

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
  assert.deepEqual(await kit.extract("semanticHtml"), [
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
  assert.equal(result.kind, "html");
  assert.match(result.content, /East entrance.*West entrance/);

  for (const html of [
    entries,
    "<main hidden><article>Hidden</article></main>",
    "<article><script>ignored()</script></article>",
  ]) {
    assert.deepEqual(
      await create([semanticHtml], html).extract("semanticHtml"),
      [],
    );
  }
});
