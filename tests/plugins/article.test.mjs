import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { MetaScraper } from "page-extract";
import { defuddle, extractus, readability } from "page-extract/plugins";

function installDOMParser(t) {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", { value: { DOMParser }, configurable: true });
    t.after(() => {
        if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
        else delete globalThis.window;
    });
}

test("article plugins return sanitized HTML and preserve the title as metadata", async t => {
    installDOMParser(t);

    const title = "Visiting the observatory";
    const image = "https://example.com/observatory.jpg";
    const paragraph = "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit.";
    const html = `<html><head><title>${title}</title>
        <meta property="og:image" content="${image}"></head>
        <body><article><h1>${title}</h1><p>${(paragraph + " ").repeat(10)}</p>
        <script>tracking()</script></article></body></html>`;
    const articlePlugins = [extractus, readability, defuddle, defuddle.configure({ keepLowScoring: true })];

    for (const plugin of articlePlugins) {
        const document = new DOMParser().parseFromString(html, "text/html");
        const scraper = new MetaScraper({
            document,
            url: "https://example.com/observatory",
            plugins: [plugin],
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

test("Extractus returns no results for missing markup or a page without a readable article", async t => {
    installDOMParser(t);
    for (const html of ["", "<html><head><title>Observatory</title></head><body><p>A short caption.</p></body></html>"]) {
        const document = new DOMParser().parseFromString(html, "text/html");
        const scraper = new MetaScraper({
            document,
            url: "https://example.com/observatory",
            plugins: [extractus],
        });
        assert.deepEqual(await scraper.scrape("extractus"), []);
    }
});

test("Extractus returns article HTML and metadata when there is no image", async t => {
    installDOMParser(t);
    const paragraph = "The public observatory opens at noon and offers tours of the main telescope. ";
    const document = new DOMParser().parseFromString(`
        <html><head><title>Observatory tours</title><meta name="author" content="Pat"></head>
        <body><article><p>${paragraph.repeat(10)}</p></article></body></html>`, "text/html");
    const scraper = new MetaScraper({
        document,
        url: "https://example.com/observatory",
        plugins: [extractus],
    });

    const results = await scraper.scrape("extractus");
    assert.deepEqual(results.map(result => result.kind), ["html", "json"]);
    assert.match(results[0].content, /offers tours of the main telescope/);
    assert.equal(results[1].content.title, "Observatory tours");
    assert.equal(results[1].content.author, "Pat");
    assert.match(results[1].content.description, /public observatory opens at noon/);
});

test("a named Defuddle configuration retains blocks the default removes", async () => {
    const paragraph = "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit. ";
    const html = `<html><head><title>Visiting the observatory</title></head>
        <body><article><h1>Visiting the observatory</h1>
        <p>${paragraph.repeat(6)}</p>
        <div><a href="/map">Map of the grounds</a> <a href="/tickets">Tickets</a> <a href="/hours">Hours</a></div>
        <p>${paragraph.repeat(6)}</p></article></body></html>`;
    const document = new DOMParser().parseFromString(html, "text/html");
    const scraper = new MetaScraper({
        document,
        url: "https://example.com/observatory",
        plugins: [defuddle, defuddle.configure({ name: "defuddleAll", keepLowScoring: true })],
    });

    const [filtered] = await scraper.scrape("defuddle");
    const [retained] = await scraper.scrape("defuddleAll");
    assert.doesNotMatch(filtered.content, /Map of the grounds/);
    assert.match(retained.content, /Map of the grounds/);
});
