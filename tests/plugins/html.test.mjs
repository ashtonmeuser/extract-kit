import assert from "node:assert/strict";
import test from "node:test";
import { rawHtml } from "page-extract/plugins/raw-html";
import { sanitizedHtml } from "page-extract/plugins/sanitize-html";
import { semanticHtml } from "page-extract/plugins/semantic-html";
import { createScraper as create } from "../fixtures.mjs";

test("raw and sanitized HTML are independently selectable", async () => {
    const html = "<script>hidden()</script><p>Visible.</p>";
    assert.match((await create([rawHtml], html).scrape("rawHtml"))[0].content, /hidden\(\)/);
    const scraper = create([sanitizedHtml], html);
    assert.deepEqual(await scraper.scrape("sanitizedHtml"), [{ kind: "html", content: "<p>Visible.</p>" }]);
    assert.deepEqual(await create([sanitizedHtml]).scrape("sanitizedHtml"), []);
});

test("semantic HTML prefers the clear article in main and sanitizes the result", async () => {
    const scraper = create([semanticHtml], `
        <article>Related article</article>
        <main>
          <aside><article>Sidebar article</article></aside>
          <article><h1>Observatory</h1><ul><li>Bring a map</li></ul><script>tracking()</script></article>
        </main>`);
    assert.deepEqual(await scraper.scrape("semanticHtml"), [
        { kind: "html", content: "<article><h1>Observatory</h1><ul><li>Bring a map</li></ul></article>" }
    ]);
});

test("semantic HTML uses a single main region when article selection is ambiguous", async () => {
    const entries = "<article>East entrance</article><article>West entrance</article>";
    const main = create([semanticHtml], `<div role="main">${entries}</div>`);
    const [result] = await main.scrape("semanticHtml");
    assert.match(result.content, /East entrance.*West entrance/);

    for (const html of [entries, '<main hidden><article>Hidden</article></main>', '<article><script>ignored()</script></article>']) {
        assert.deepEqual(await create([semanticHtml], html).scrape("semanticHtml"), []);
    }
});
