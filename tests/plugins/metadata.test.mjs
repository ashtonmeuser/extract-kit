import assert from "node:assert/strict";
import test from "node:test";
import { microformats } from "page-extract/plugins/microformats";
import { openGraph } from "page-extract/plugins/open-graph";
import { jsonLd, microdata } from "page-extract/plugins/structured-data";
import { createScraper as create } from "../fixtures.mjs";

test("JSON-LD returns each valid script as a parsed root, including arrays and unrelated nodes", async () => {
    const org = { "@type": "Organization", name: "Observatory" };
    const list = [{ "@type": "Person", name: "Pat" }];
    const html = [JSON.stringify(org), "{broken", JSON.stringify(list)].map(text =>
        `<script type="application/ld+json">${text}</script>`).join("");
    const scraper = create([jsonLd], html);
    assert.deepEqual((await scraper.scrape("jsonLd")).map(r => r.content), [org, list]);
});

test("JSON-LD reads scripts without serializing the page", async () => {
    const value = { "@type": "WebPage", name: "Visiting the observatory" };
    const scraper = create([jsonLd], `<script type="application/ld+json">${JSON.stringify(value)}</script>`);
    Object.defineProperty(scraper.document.documentElement, "outerHTML", {
        get() { throw new Error("unexpected serialization"); },
    });
    assert.deepEqual(await scraper.scrape("jsonLd"), [{ kind: "json", content: value }]);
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

test("Microdata preserves a malformed URL attribute when resolution fails", async () => {
    const malformedUrl = "https://[invalid";
    const scraper = create([microdata], `
        <div itemscope><a itemprop="url" href="${malformedUrl}">Visit</a></div>`);

    const [result] = await scraper.scrape("microdata");
    assert.equal(result.content.url, malformedUrl);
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

test("metadata plugins return an empty array when the page has no matching content", async () => {
    const scraper = create([jsonLd, microdata, openGraph]);
    for (const method of ["jsonLd", "microdata", "openGraph"]) {
        assert.deepEqual(await scraper.scrape(method), []);
    }
    const blank = create([openGraph], '<meta property="og:description" content="   ">');
    assert.deepEqual(await blank.scrape("openGraph"), []);
});
