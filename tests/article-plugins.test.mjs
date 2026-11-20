import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { MetaScraper } from "meta-scraper";
import { defuddle, defuddleKeepLowScoring, extractus, rawHtml, readability } from "meta-scraper/plugins";

test("article plugins return sanitized HTML and preserve the title as metadata", async t => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", { value: { DOMParser }, configurable: true });
    t.after(() => {
        if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
        else delete globalThis.window;
    });

    const title = "Visiting the observatory";
    const image = "https://example.com/observatory.jpg";
    const paragraph = "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit.";
    const html = `<html><head><title>${title}</title>
        <meta property="og:image" content="${image}"></head>
        <body><article><h1>${title}</h1><p>${(paragraph + " ").repeat(10)}</p>
        <script>tracking()</script></article></body></html>`;
    const articlePlugins = [extractus, readability, defuddle, defuddleKeepLowScoring];

    for (const plugin of articlePlugins) {
        const document = new DOMParser().parseFromString(html, "text/html");
        const scraper = new MetaScraper({
            document,
            url: "https://example.com/observatory",
            plugins: [rawHtml, plugin],
        });

        const results = await scraper.scrape(plugin.name);
        assert.equal(results[0]?.kind, "html", plugin.name);
        assert.ok(results[0].content.includes(paragraph), plugin.name);
        assert.doesNotMatch(results[0].content, /tracking\(\)/, plugin.name);
        assert.equal(results.find(result => result.kind === "json")?.content.title, title, plugin.name);
        if (plugin === extractus) {
            assert.deepEqual(results.find(result => result.kind === "image-url"), { kind: "image-url", content: image });
        }
    }
});
