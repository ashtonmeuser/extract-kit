import { expect, test } from "vitest";
import { microdata } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";
import { ExtractKit } from "@ashtonmeuser/extract-kit";

const plugin = microdata();

test("generic Microdata retains arbitrary properties, independent scopes, nested items and itemrefs", async () => {
  const html = `<div itemscope itemtype="https://schema.org/Person" itemref="extra">
        <span itemprop="name">Pat</span><a itemprop="sameAs" href="/pat">Profile</a>
        <div itemprop="worksFor" itemscope><span itemprop="name">Observatory</span></div>
      </div><meta id="extra" itemprop="jobTitle" content="Guide">
      <aside itemscope><span itemprop="tag">A</span><span itemprop="tag">B</span></aside>`;
  const kit = create([plugin], html);
  const [person, other] = await kit.extract(plugin);
  expect(person.content).toMatchObject({
    jobTitle: "Guide",
    sameAs: "https://example.com/pat",
    worksFor: { name: "Observatory" },
  });
  expect(other.content).toMatchObject({ tag: ["A", "B"] });
});

test("an itemref can supply a nested item outside its parent scope", async () => {
  const kit = create(
    [plugin],
    `
    <article itemscope itemref="byline"><span itemprop="name">Soup</span></article>
    <aside id="byline" itemprop="author" itemscope><span itemprop="name">Pat</span></aside>
  `,
  );
  expect(await kit.extract(plugin)).toEqual([
    {
      kind: "data",
      source: "microdata",
      content: { name: "Soup", author: { name: "Pat" } },
    },
  ]);
});

test("Microdata preserves an item's itemid as @id", async () => {
  const id = "https://example.com/people/pat";
  const kit = create(
    [plugin],
    `<div itemscope itemtype="https://schema.org/Person" itemid="${id}">
      <span itemprop="name">Pat</span>
    </div>`,
  );
  const [result] = await kit.extract(plugin);
  expect(result.content).toEqual({
    "@type": ["https://schema.org/Person"],
    "@id": id,
    name: "Pat",
  });
});

test("Microdata resolves fetched HTML against its source URL", async () => {
  const parsed = new DOMParser().parseFromString(
    '<div itemscope><a itemprop="url" href="tour">Tour</a></div>',
    "text/html",
  );
  const kit = new ExtractKit({
    document: parsed,
    url: "https://source.example/articles/page",
    plugins: [plugin],
  });
  expect(parsed.baseURI).toBe(document.URL);
  expect(await kit.extract(plugin)).toEqual([
    {
      kind: "data",
      source: "microdata",
      content: { url: "https://source.example/articles/tour" },
    },
  ]);
});

test("Microdata preserves a malformed URL attribute when resolution fails", async () => {
  const malformedUrl = "https://[invalid";
  const kit = create(
    [plugin],
    `
        <div itemscope><a itemprop="url" href="${malformedUrl}">Visit</a></div>`,
  );

  const [result] = await kit.extract(plugin);
  expect(result.content).toMatchObject({ url: malformedUrl });
});

test("Microdata resolves links in detached documents using the page URL and base element", async () => {
  const pageUrl = "https://example.com/articles/page";
  for (const [base, expected] of [
    ["", "https://example.com/articles/tour"],
    ['<base href="../museum/">', "https://example.com/museum/tour"],
    [
      '<base href="https://other.example/visit/">',
      "https://other.example/visit/tour",
    ],
    ['<base href="https://[invalid">', "https://example.com/articles/tour"],
    [
      '<base href="https://[invalid"><base href="../first/"><base href="../second/">',
      "https://example.com/first/tour",
    ],
  ]) {
    const detached = document.implementation.createHTMLDocument();
    detached.head.innerHTML = base;
    detached.body.innerHTML =
      '<div itemscope><a itemprop="url" href="tour">Tour</a></div>';
    const kit = new ExtractKit({
      document: detached,
      url: pageUrl,
      plugins: [plugin],
    });
    const [result] = await kit.extract(plugin);
    expect(result.content).toMatchObject({ url: expected });
  }
});

test("microdata returns no results without matching metadata", async () => {
  expect(await create([plugin]).extract(plugin)).toStrictEqual([]);
});
