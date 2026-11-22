import assert from "node:assert/strict";
import test from "node:test";
import { microformats } from "@ashtonmeuser/extract-kit/plugins/microformats";
import { openGraph } from "@ashtonmeuser/extract-kit/plugins/open-graph";
import {
  jsonLd,
  microdata,
} from "@ashtonmeuser/extract-kit/plugins/structured-data";
import { createKit as create } from "../fixtures.ts";

test("JSON-LD returns each valid script as a parsed root, including arrays and unrelated nodes", async () => {
  const org = { "@type": "Organization", name: "Observatory" };
  const list = [{ "@type": "Person", name: "Pat" }];
  const html = [JSON.stringify(org), "{broken", JSON.stringify(list)]
    .map((text) => `<script type="application/ld+json">${text}</script>`)
    .join("");
  const kit = create([jsonLd], html);
  assert.deepEqual(
    (await kit.extract("jsonLd")).map((r) => r.content),
    [org, list],
  );
});

test("JSON-LD reads scripts without serializing the page", async () => {
  const value = { "@type": "WebPage", name: "Visiting the observatory" };
  const kit = create(
    [jsonLd],
    `<script type="application/ld+json">${JSON.stringify(value)}</script>`,
  );
  Object.defineProperty(kit.document.documentElement, "outerHTML", {
    get() {
      throw new Error("unexpected serialization");
    },
  });
  assert.deepEqual(await kit.extract("jsonLd"), [
    { kind: "json", content: value },
  ]);
});

test("generic Microdata retains arbitrary properties, independent scopes, nested items and itemrefs", async () => {
  const html = `<div itemscope itemtype="https://schema.org/Person" itemref="extra">
        <span itemprop="name">Pat</span><a itemprop="sameAs" href="/pat">Profile</a>
        <div itemprop="worksFor" itemscope><span itemprop="name">Observatory</span></div>
      </div><meta id="extra" itemprop="jobTitle" content="Guide">
      <aside itemscope><span itemprop="tag">A</span><span itemprop="tag">B</span></aside>`;
  const kit = create([microdata], html);
  const [person, other] = await kit.extract("microdata");
  assert.partialDeepStrictEqual(person.content, {
    jobTitle: "Guide",
    sameAs: "https://example.com/pat",
    worksFor: { name: "Observatory" },
  });
  assert.ok(
    other.content &&
      typeof other.content === "object" &&
      "tag" in other.content,
  );
  assert.deepEqual(other.content.tag, ["A", "B"]);
});

test("Microdata preserves a malformed URL attribute when resolution fails", async () => {
  const malformedUrl = "https://[invalid";
  const kit = create(
    [microdata],
    `
        <div itemscope><a itemprop="url" href="${malformedUrl}">Visit</a></div>`,
  );

  const [result] = await kit.extract("microdata");
  assert.partialDeepStrictEqual(result.content, { url: malformedUrl });
});

test("Microformats returns structured entries with nested authors and resolved links", async () => {
  const kit = create(
    [microformats],
    `
        <article class="h-entry">
          <h1 class="p-name">Observatory</h1>
          <a class="u-url" href="/visit">Visit</a>
          <span class="p-author h-card"><span class="p-name">Pat</span></span>
        </article>`,
  );
  const [result] = await kit.extract("microformats");
  assert.equal(result.kind, "json");
  assert.deepEqual(result.content, {
    rels: {},
    "rel-urls": {},
    items: [
      {
        type: ["h-entry"],
        properties: {
          name: ["Observatory"],
          url: ["https://example.com/visit"],
          author: [
            { type: ["h-card"], properties: { name: ["Pat"] }, value: "Pat" },
          ],
        },
      },
    ],
  });
  assert.deepEqual(
    await create([microformats], "<p>Plain content</p>").extract(
      "microformats",
    ),
    [],
  );
});

test("Open Graph returns the caption, metadata and image as distinct results", async () => {
  const kit = create(
    [openGraph],
    `
        <meta property="og:description" content="The observatory opens at noon.">
        <meta property="og:title" content="Observatory"><meta name="og:site_name" content="Observatory">
        <meta property="og:type" content="article"><meta property="og:image" content="https://example.com/observatory.jpg">`,
  );
  assert.deepEqual(await kit.extract("openGraph"), [
    { kind: "text", content: "The observatory opens at noon." },
    {
      kind: "json",
      content: {
        title: "Observatory",
        siteName: "Observatory",
        type: "article",
      },
    },
    { kind: "image-url", content: "https://example.com/observatory.jpg" },
  ]);
});

test("metadata plugins return an empty array when the page has no matching content", async () => {
  const kit = create([jsonLd, microdata, openGraph]);
  for (const method of ["jsonLd", "microdata", "openGraph"]) {
    assert.deepEqual(await kit.extract(method), []);
  }
  const blank = create(
    [openGraph],
    '<meta property="og:description" content="   ">',
  );
  assert.deepEqual(await blank.extract("openGraph"), []);
});
