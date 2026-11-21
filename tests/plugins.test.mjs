import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { MetaScraper } from "page-extract";
import { openGraph } from "page-extract/plugins/open-graph";
import { rawHtml } from "page-extract/plugins/raw-html";
import * as builtins from "page-extract/plugins";
import { sanitizedHtml } from "page-extract/plugins/sanitize-html";
import { jsonLd, microdata } from "page-extract/plugins/structured-data";

const url = "https://example.com/observatory";
function create(plugins, body = "") {
    const document = new DOMParser().parseFromString(`<html><body>${body}</body></html>`, "text/html");
    return new MetaScraper({ document, url, plugins });
}

test("a plugin chooses which dependency results to expose", async () => {
    const calls = [];
    const values = { name: "values", execute: () => [
        { kind: "text", content: "first" }, { kind: "text", content: "second" },
    ] };
    const last = { name: "last", async execute(scraper) {
        assert.equal(scraper.document, instance.document);
        assert.equal(scraper.url, url);
        calls.push("last");
        return (await scraper.scrape("values")).slice(1);
    } };
    const instance = create([last, values]);
    assert.deepEqual(await instance.scrape("last"), [{ kind: "text", content: "second" }]);
    assert.deepEqual(await instance.scrape("values"), values.execute());
    assert.deepEqual(calls, ["last"]);
});

test("reports missing methods, duplicate names, cycles and actual plugin failures", async () => {
    const delegates = (name, next) => ({ name, execute: s => s.scrape(next) });
    const a = delegates("a", "b");
    assert.throws(() => create([a, a]), /Duplicate plugin: a/);
    await assert.rejects(create([]).scrape("all"), /Unknown extraction method: all/);
    await assert.rejects(create([a]).scrape("a"), /Unknown extraction method: b/);
    await assert.rejects(create([a, delegates("b", "a")]).scrape("a"), /a → b → a/);
    await assert.rejects(create([delegates("a", "a")]).scrape("a"), /a → a/);
    const error = new Error("parser failure");
    await assert.rejects(create([a, { name: "b", execute() { throw error; } }]).scrape("a"), e => e === error);
});

test("concurrent requests are independent and later calls see document edits", async () => {
    const both = { name: "both", async execute(scraper) {
        const results = await Promise.all([scraper.scrape("rawHtml"), scraper.scrape("rawHtml")]);
        return results.flat();
    } };
    const scraper = create([both, rawHtml], "before");
    const [a, b] = await Promise.all([scraper.scrape("both"), scraper.scrape("both")]);
    assert.deepEqual(a, b);
    assert.equal(a.length, 2);
    scraper.document.body.textContent = "after";
    assert.match((await scraper.scrape("both"))[0].content, /after/);
});

test("JSON-LD returns each valid script as a parsed root, including arrays and unrelated nodes", async () => {
    const org = { "@type": "Organization", name: "Observatory" };
    const list = [{ "@type": "Person", name: "Pat" }];
    const html = [JSON.stringify(org), "{broken", JSON.stringify(list)].map(text =>
        `<script type="application/ld+json">${text}</script>`).join("");
    const scraper = create([jsonLd], html);
    assert.deepEqual((await scraper.scrape("jsonLd")).map(r => r.content), [org, list]);
});

test("generic Microdata retains arbitrary properties, independent scopes, nested items and itemrefs", async () => {
    const html = `<div itemscope itemtype="https://schema.org/Person" itemref="extra">
        <span itemprop="name">Pat</span><a itemprop="sameAs" href="/pat">Profile</a>
        <div itemprop="worksFor" itemscope><span itemprop="name">Observatory</span></div>
      </div><meta id="extra" itemprop="jobTitle" content="Guide">
      <aside itemscope><span itemprop="tag">A</span><span itemprop="tag">B</span></aside>`;
    const scraper = create([microdata], html);
    const [person, other] = await scraper.scrape("microdata");
    assert.equal(person.content.jobTitle, "Guide");
    assert.equal(person.content.sameAs, "https://example.com/pat");
    assert.equal(person.content.worksFor.name, "Observatory");
    assert.deepEqual(other.content.tag, ["A", "B"]);
});

test("raw and sanitized HTML are independently selectable", async () => {
    const html = "<script>hidden()</script><p>Visible.</p>";
    assert.match((await create([rawHtml], html).scrape("rawHtml"))[0].content, /hidden\(\)/);
    const scraper = create([sanitizedHtml], html);
    assert.deepEqual(await scraper.scrape("sanitizedHtml"), [{ kind: "html", content: "<p>Visible.</p>" }]);
});

test("central and direct imports expose the same plugin objects", async () => {
    const modules = {
        "structured-data": ["jsonLd", "microdata"],
        "raw-html": ["rawHtml"],
        "sanitize-html": ["sanitizedHtml"],
        extractus: ["extractus"],
        "open-graph": ["openGraph"],
        readability: ["readability"],
        postlight: ["postlight"],
        markdown: ["markdown"],
        microformats: ["microformats"],
        "semantic-html": ["semanticHtml"],
        defuddle: ["defuddle"],
    };
    for (const [path, names] of Object.entries(modules)) {
        const exports = await import(`page-extract/plugins/${path}`);
        assert.deepEqual(Object.keys(exports).sort(), names);
        for (const name of names) {
            assert.equal(exports[name], builtins[name]);
            assert.equal(exports[name].name, name);
            assert.equal(typeof exports[name].execute, "function");
        }
    }
});

test("Open Graph returns the caption, metadata and image as distinct results", async () => {
    const scraper = create([openGraph], `
        <meta property="og:description" content="The observatory opens at noon.">
        <meta property="og:title" content="Observatory"><meta name="og:site_name" content="Observatory">
        <meta property="og:type" content="article"><meta property="og:image" content="https://example.com/observatory.jpg">`);
    assert.deepEqual(await scraper.scrape("openGraph"), [
        { kind: "text", content: "The observatory opens at noon." },
        { kind: "json", content: { title: "Observatory", siteName: "Observatory", type: "article" } },
        { kind: "image-url", content: "https://example.com/observatory.jpg" }
    ]);
});

test("JSON-LD reads scripts without serializing the page", async () => {
    const value = { "@type": "WebPage", name: "Visiting the observatory" };
    const scraper = create([jsonLd], `<script type="application/ld+json">${JSON.stringify(value)}</script>`);
    Object.defineProperty(scraper.document.documentElement, "outerHTML", {
        get() { throw new Error("unexpected serialization"); },
    });
    assert.deepEqual(await scraper.scrape("jsonLd"), [{ kind: "json", content: value }]);
});

test("plugins return an empty array when the page has no matching content", async () => {
    const scraper = create([jsonLd, microdata, sanitizedHtml, openGraph]);
    for (const method of ["jsonLd", "microdata", "openGraph", "sanitizedHtml"]) {
        assert.deepEqual(await scraper.scrape(method), []);
    }
    const blank = create([openGraph], '<meta property="og:description" content="   ">');
    assert.deepEqual(await blank.scrape("openGraph"), []);
});
