import { expect, test } from "vitest";
import { ExtractKit, type Plugin } from "@ashtonmeuser/extract-kit";
import { createKit as create, url } from "./fixtures.ts";

test("a plugin reads the document and its default URL", async () => {
  document.title = "Observatory";
  const title = {
    name: "title",
    execute: ({ document, url: sourceUrl }) => {
      expect(sourceUrl).toBe(url);
      return [{ kind: "text", content: document.title }];
    },
  } satisfies Plugin;
  const kit = new ExtractKit({ document, plugins: [title] });
  expect(await kit.extract(title)).toEqual([
    { kind: "text", source: "title", content: "Observatory" },
  ]);
  expect(await kit.extract("title")).toEqual(await kit.extract(title));
});

test("declared dependencies are reachable transitively", async () => {
  const leaf = {
    name: "leaf",
    execute: () => [{ kind: "text", content: "leaf" }],
  } satisfies Plugin;
  const delegate = (name: string, child: Plugin) =>
    ({
      name: name,
      execute: (ctx) => ctx.extract(child),
      dependencies: [child],
    }) satisfies Plugin;
  const parent = delegate("parent", leaf);
  const root = delegate("root", parent);
  const kit = create([root]);
  for (const target of [root, parent, leaf]) {
    expect(await kit.extract(target)).toEqual([
      { kind: "text", source: "leaf", content: "leaf" },
    ]);
  }
});

test("a named parent fills only missing sources from an anonymous plugin", async () => {
  const batch = [
    { kind: "text", content: "one" },
    { kind: "text", content: "two", source: "custom" },
  ] as const;
  const anonymous: Plugin = { execute: () => batch };
  const parent: Plugin = {
    name: "parent",
    dependencies: [anonymous],
    execute: (ctx) => ctx.extract(anonymous),
  };
  const kit = create([parent]);
  expect(await kit.extract(parent)).toStrictEqual([
    { kind: "text", content: "one", source: "parent" },
    batch[1],
  ]);
  expect((await kit.extract(anonymous))[0]).not.toHaveProperty("source");
});

test("implicit dependency names are private for both callers and plugins", async () => {
  const source = { name: "source", execute: () => [] } satisfies Plugin;
  const parent = {
    name: "parent",
    execute: (ctx) => ctx.extract("source"),
    dependencies: [source],
  } satisfies Plugin;
  const kit = create([parent]);
  await expect(kit.extract("source")).rejects.toThrow(
    "Unknown extraction method: source",
  );
  await expect(kit.extract(parent)).rejects.toThrow(
    "Unknown extraction method: source",
  );
  expect(await kit.extract(source)).toEqual([]);
  expect(await create([parent, source]).extract(parent)).toEqual([]);
});

test("lookup requires the registered instance and propagates errors from nested calls", async () => {
  const registered = { name: "article", execute: () => [] } satisfies Plugin;
  const other = { name: "article", execute: () => [] } satisfies Plugin;
  const delegate = {
    name: "delegate",
    execute: (ctx) => ctx.extract(other),
  } satisfies Plugin;
  const kit = create([registered, delegate]);
  await expect(kit.extract(other)).rejects.toThrow(
    "Unregistered plugin instance: article",
  );
  await expect(kit.extract(delegate)).rejects.toThrow(
    "Unregistered plugin instance: article",
  );
  await expect(kit.extract("missing")).rejects.toThrow(
    "Unknown extraction method: missing",
  );
  const error = new Error("parser failure");
  const broken = {
    name: "broken",
    execute: () => {
      throw error;
    },
  } satisfies Plugin;
  await expect(create([broken]).extract(broken)).rejects.toBe(error);
});

test("anonymous plugins can be registered and nested extraction reports the cycle", async () => {
  const anonymous: Plugin = { execute: () => [] };
  expect(await create([anonymous]).extract(anonymous)).toEqual([]);
  await expect(create([anonymous]).extract("undefined")).rejects.toThrow(
    "Unknown extraction method",
  );
  const a = { name: "a", execute: (ctx) => ctx.extract("b") } satisfies Plugin;
  const b = { name: "b", execute: (ctx) => ctx.extract(a) } satisfies Plugin;
  await expect(create([a, b]).extract(a)).rejects.toThrow("a → b → a");
});

test("concurrent extractions have independent paths and later calls see document edits", async () => {
  const body = {
    name: "body",
    execute: ({ document }) => [
      { kind: "text", content: document.body.textContent },
    ],
  } satisfies Plugin;
  const both = {
    name: "both",
    execute: async (ctx) =>
      (await Promise.all([ctx.extract(body), ctx.extract("body")])).flat(),
  } satisfies Plugin;
  const kit = create([body, both], "before");
  const expected = Array(2).fill({
    kind: "text",
    source: "body",
    content: "before",
  });
  expect(await Promise.all([kit.extract(both), kit.extract("both")])).toEqual([
    expected,
    expected,
  ]);
  kit.document.body.textContent = "after";
  expect(await kit.extract(body)).toEqual([
    { kind: "text", source: "body", content: "after" },
  ]);
});
