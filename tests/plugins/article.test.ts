import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { installDOMParser } from "../fixtures.ts";
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import {
  defuddle,
  extractus,
  readability,
} from "@ashtonmeuser/extract-kit/plugins";

test("article plugins return sanitized HTML and preserve the title as metadata", async (t) => {
  installDOMParser(t);

  const title = "Visiting the observatory";
  const image = "https://example.com/observatory.jpg";
  const paragraph =
    "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit.";
  const html = `<html><head><title>${title}</title>
        <meta property="og:image" content="${image}"></head>
        <body><article><h1>${title}</h1><p>${(paragraph + " ").repeat(10)}</p>
        <script>tracking()</script></article></body></html>`;
  const articlePlugins = [
    extractus,
    readability,
    defuddle,
    defuddle.configure({ keepLowScoring: true }),
  ];

  for (const plugin of articlePlugins) {
    const { document } = parseHTML(html);
    const kit = new ExtractKit({
      document,
      url: "https://example.com/observatory",
      plugins: [plugin],
    });

    const results = await kit.extract(plugin.name);
    assert.equal(results[0]?.kind, "html", plugin.name);
    assert.ok(results[0].content.includes(paragraph), plugin.name);
    assert.doesNotMatch(results[0].content, /tracking\(\)/, plugin.name);
    assert.partialDeepStrictEqual(
      results.find((result) => result.kind === "json")?.content,
      { title },
      plugin.name,
    );
    if (plugin === extractus) {
      assert.deepEqual(
        results.find((result) => result.kind === "image-url"),
        { kind: "image-url", content: image },
      );
    }
  }
});

test("Extractus returns no results for missing markup or a page without a readable article", async (t) => {
  installDOMParser(t);
  for (const html of [
    "",
    "<html><head><title>Observatory</title></head><body><p>A short caption.</p></body></html>",
  ]) {
    const { document } = parseHTML(html);
    const kit = new ExtractKit({
      document,
      url: "https://example.com/observatory",
      plugins: [extractus],
    });
    assert.deepEqual(await kit.extract("extractus"), []);
  }
});

test("Extractus returns article HTML and metadata when there is no image", async (t) => {
  installDOMParser(t);
  const paragraph =
    "The public observatory opens at noon and offers tours of the main telescope. ";
  const { document } = parseHTML(`
        <html><head><title>Observatory tours</title><meta name="author" content="Pat"></head>
        <body><article><p>${paragraph.repeat(10)}</p></article></body></html>`);
  const kit = new ExtractKit({
    document,
    url: "https://example.com/observatory",
    plugins: [extractus],
  });

  const results = await kit.extract("extractus");
  assert.deepEqual(
    results.map((result) => result.kind),
    ["html", "json"],
  );
  assert.equal(results[0].kind, "html");
  assert.match(results[0].content, /offers tours of the main telescope/);
  const metadata = results[1].content;
  assert.partialDeepStrictEqual(metadata, {
    title: "Observatory tours",
    author: "Pat",
  });
  assert.ok(
    metadata &&
      typeof metadata === "object" &&
      "description" in metadata &&
      typeof metadata.description === "string",
  );
  assert.match(metadata.description, /public observatory opens at noon/);
});

test("a named Defuddle configuration retains blocks the default removes", async () => {
  const paragraph =
    "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit. ";
  const html = `<html><head><title>Visiting the observatory</title></head>
        <body><article><h1>Visiting the observatory</h1>
        <p>${paragraph.repeat(6)}</p>
        <div><a href="/map">Map of the grounds</a> <a href="/tickets">Tickets</a> <a href="/hours">Hours</a></div>
        <p>${paragraph.repeat(6)}</p></article></body></html>`;
  const { document } = parseHTML(html);
  const kit = new ExtractKit({
    document,
    url: "https://example.com/observatory",
    plugins: [
      defuddle,
      defuddle.configure({ name: "defuddleAll", keepLowScoring: true }),
    ],
  });

  const [filtered] = await kit.extract("defuddle");
  const [retained] = await kit.extract("defuddleAll");
  assert.equal(filtered.kind, "html");
  assert.equal(retained.kind, "html");
  assert.doesNotMatch(filtered.content, /Map of the grounds/);
  assert.match(retained.content, /Map of the grounds/);
});
