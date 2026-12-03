import type { Plugin } from "@ashtonmeuser/extract-kit";
import { markdown, rawHtml } from "@ashtonmeuser/extract-kit/plugins";
import { expect, test } from "vitest";
import { createKit as create } from "../fixtures.ts";

test("Markdown converts each nonempty HTML result from its configured source", async () => {
  const source = {
    name: "customHtml",
    execute: () => [
      { kind: "text", content: "Unrelated" },
      {
        kind: "html",
        content: "<p><strong>Tour</strong></p><script>tracking()</script>",
      },
      { kind: "html", content: "<p> </p>" },
      { kind: "html", content: "<p>Open at noon</p>" },
    ],
  } satisfies Plugin;
  const tour = markdown({ name: "tour", source });
  const page = markdown({ name: "page", source: rawHtml() });
  const kit = create([page, tour], "<h1>Observatory</h1>");
  expect(await kit.extract("page")).toEqual([
    { kind: "markdown", source: "page", content: "# Observatory" },
  ]);
  expect(await kit.extract(tour)).toEqual([
    { kind: "markdown", source: "tour", content: "**Tour**" },
    { kind: "markdown", source: "tour", content: "Open at noon" },
  ]);
  await expect(create([page]).extract(source)).rejects.toThrow(
    "Unregistered plugin instance",
  );
});

test("a shared source can be registered implicitly or explicitly in either order", async () => {
  const raw = rawHtml();
  const page = markdown({ source: raw });
  for (const plugins of [[page], [page, raw], [raw, page]]) {
    const kit = create(plugins, "<pre><code>a\n  b</code></pre>");
    expect(await kit.extract(page)).toEqual([
      { kind: "markdown", source: "markdown", content: "```\na\n  b\n```" },
    ]);
    if (plugins.includes(raw)) {
      expect(await kit.extract("rawHtml")).toEqual(await kit.extract(raw));
    } else {
      await expect(kit.extract("rawHtml")).rejects.toThrow(
        "Unknown extraction method: rawHtml",
      );
    }
  }
});

test("a public name can coincide with a private source name in either order", async () => {
  const raw = rawHtml();
  const page = markdown({ source: raw });
  const other = { name: "rawHtml", execute: () => [] } satisfies Plugin;
  for (const plugins of [
    [page, other],
    [other, page],
  ]) {
    const kit = create(plugins, "<h1>Article</h1>");
    expect(await kit.extract("rawHtml")).toEqual([]);
    expect(await kit.extract("markdown")).toEqual([
      { kind: "markdown", source: "markdown", content: "# Article" },
    ]);
  }
});

test("two different public instances cannot claim the same name", () => {
  const raw = rawHtml();
  expect(() => create([raw, rawHtml()])).toThrow("Duplicate plugin: rawHtml");
  expect(() => create([raw, raw])).not.toThrow();
});

test("Markdown requires a source instance and returns nothing for a source without HTML", async () => {
  const empty = { name: "empty", execute: () => [] } satisfies Plugin;
  const page = markdown({ source: empty });
  expect(await create([page]).extract(page)).toEqual([]);
  // @ts-expect-error A source name cannot provide a dependency.
  expect(() => markdown({ source: "rawHtml" })).toThrow(
    "requires an HTML source plugin",
  );
});
