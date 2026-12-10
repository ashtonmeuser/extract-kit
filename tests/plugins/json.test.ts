import type { Plugin } from "@ashtonmeuser/extract-kit";
import { json, jsonLd, rawHtml } from "@ashtonmeuser/extract-kit/plugins";
import { expect, test } from "vitest";
import { createKit } from "../fixtures.ts";

test("JSON encodes data from an implicitly registered JSON-LD source", async () => {
  const plugin = json({ source: jsonLd() });
  const kit = createKit(
    [plugin],
    '<script type="application/ld+json">{ "name": "Observatory" }</script>',
  );
  expect(await kit.extract("json")).toStrictEqual([
    { kind: "json", source: "json", content: '{"name":"Observatory"}' },
  ]);
});

test("JSON encodes each data result in order and skips other kinds", async () => {
  const source = {
    name: "metadata",
    execute: () => [
      { kind: "text", content: "Observatory" },
      { kind: "data", content: [1, true] },
      { kind: "json", content: '"Already encoded"' },
      { kind: "data", content: null },
      { kind: "data", content: "" },
    ],
  } satisfies Plugin;
  const plugin = json({ name: "encoded", source });
  expect(await createKit([plugin]).extract("encoded")).toStrictEqual([
    { kind: "json", source: "encoded", content: "[1,true]" },
    { kind: "json", source: "encoded", content: "null" },
    { kind: "json", source: "encoded", content: '""' },
  ]);
});

test("JSON requires a plugin instance and returns nothing without data", async () => {
  const plugin = json({ source: rawHtml() });
  expect(await createKit([plugin]).extract(plugin)).toStrictEqual([]);
  // @ts-expect-error A source name cannot provide a dependency.
  expect(() => json({ source: "jsonLd" })).toThrow(
    "JSON requires a data source plugin",
  );
});

test("JSON rejects values that cannot be encoded", async () => {
  const cyclic: { self?: object } = {};
  cyclic.self = cyclic;
  for (const [content, error] of [
    [undefined, "Extraction data cannot be serialized as JSON"],
    [cyclic, TypeError],
  ] as const) {
    const source = {
      execute: () => [{ kind: "data", content }],
    } satisfies Plugin;
    const plugin = json({ source });
    await expect(createKit([plugin]).extract(plugin)).rejects.toThrow(error);
  }
});
