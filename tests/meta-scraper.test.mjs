import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { MetaScraper } from "page-extract";
import { createScraper as create, url } from "./fixtures.mjs";

test("a custom plugin can read the page title and the default document URL", async () => {
    const document = new DOMParser().parseFromString(
        "<html><head><title>Observatory</title></head><body></body></html>",
        "text/html",
    );
    Object.defineProperty(document, "URL", { value: url });
    const pageTitle = {
        name: "pageTitle",
        execute({ document, url: sourceUrl }) {
            assert.equal(sourceUrl, url);
            const title = document.title.trim();
            return title ? [{ kind: "text", content: title }] : [];
        },
    };

    const scraper = new MetaScraper({ document, plugins: [pageTitle] });
    assert.deepEqual(await scraper.scrape("pageTitle"), [{ kind: "text", content: "Observatory" }]);
});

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
    const bodyText = {
        name: "bodyText",
        execute: ({ document }) => [{ kind: "text", content: document.body.textContent }],
    };
    const both = { name: "both", async execute(scraper) {
        const results = await Promise.all([scraper.scrape("bodyText"), scraper.scrape("bodyText")]);
        return results.flat();
    } };
    const scraper = create([both, bodyText], "before");
    const [a, b] = await Promise.all([scraper.scrape("both"), scraper.scrape("both")]);
    assert.deepEqual(a, b);
    assert.deepEqual(a, Array(2).fill({ kind: "text", content: "before" }));
    scraper.document.body.textContent = "after";
    assert.match((await scraper.scrape("both"))[0].content, /after/);
});
