import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { MetaScraper } from "page-extract";
import { markdown, microformats, semanticHtml } from "page-extract/plugins";

const url = "https://example.com/observatory";
function create(plugins, html) {
    const document = new DOMParser().parseFromString(`<html><body>${html}</body></html>`, "text/html");
    return new MetaScraper({ document, url, plugins });
}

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

test("Microformats returns structured entries with nested authors and resolved links", async () => {
    const scraper = create([microformats], `
        <article class="h-entry">
          <h1 class="p-name">Observatory</h1>
          <a class="u-url" href="/visit">Visit</a>
          <span class="p-author h-card"><span class="p-name">Pat</span></span>
        </article>`);
    const [result] = await scraper.scrape("microformats");
    assert.equal(result.kind, "json");
    const [entry] = result.content.items;
    assert.deepEqual(entry.type, ["h-entry"]);
    assert.deepEqual(entry.properties.name, ["Observatory"]);
    assert.deepEqual(entry.properties.url, ["https://example.com/visit"]);
    assert.deepEqual(entry.properties.author[0].properties.name, ["Pat"]);
    assert.deepEqual(await create([microformats], "<p>Plain content</p>").scrape("microformats"), []);
});

test("Markdown converts semantic HTML or a configured source", async t => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", { value: { DOMParser }, configurable: true });
    t.after(() => {
        if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
        else delete globalThis.window;
    });

    const html = `
        <nav>Navigation</nav><main><h1>Observatory</h1>
        <ul><li><a href="/visit">Visit</a></li></ul></main>`;
    const source = {
        name: "customHtml",
        execute: () => [
            { kind: "text", content: "Unrelated" },
            { kind: "html", content: "<p><strong>Tour</strong></p><script>tracking()</script>" },
            { kind: "html", content: "<p>  </p>" },
            { kind: "html", content: "<p>Open at noon</p>" },
        ],
    };
    const scraper = create([
        semanticHtml, markdown, source,
        markdown.configure({ name: "tourMarkdown", source: "customHtml" }),
    ], html);
    assert.deepEqual(await scraper.scrape("markdown"), [{ kind: "markdown", content: "# Observatory\n\n-   [Visit](/visit)" }]);
    assert.deepEqual(await scraper.scrape("tourMarkdown"), [
        { kind: "markdown", content: "**Tour**" },
        { kind: "markdown", content: "Open at noon" },
    ]);
    assert.deepEqual(await create([markdown, semanticHtml], "<p>No landmark</p>").scrape("markdown"), []);
});
