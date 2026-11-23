import { expect, test } from "vitest";
import { ExtractKit, type Plugin } from "@ashtonmeuser/extract-kit";
import { createKit as create, url } from "./fixtures.ts";

test("a custom plugin can read the page title and the default document URL", async () => {
  document.title = "Observatory";
  const pageTitle: Plugin = {
    name: "pageTitle",
    execute({ document, url: sourceUrl }) {
      expect(sourceUrl).toBe(url);
      const title = document.title.trim();
      return title ? [{ kind: "text", content: title }] : [];
    },
  };

  const kit = new ExtractKit({ document, plugins: [pageTitle] });
  expect(await kit.extract(pageTitle)).toStrictEqual([
    { kind: "text", content: "Observatory" },
  ]);
});

test("a plugin chooses which dependency results to expose", async () => {
  const calls: string[] = [];
  const values = {
    name: "values",
    execute: () => [
      { kind: "text", content: "first" },
      { kind: "text", content: "second" },
    ],
  } satisfies Plugin;
  const last: Plugin = {
    name: "last",
    async execute(context) {
      expect(context.document).toBe(kit.document);
      expect(context.url).toBe(url);
      calls.push("last");
      return (await context.extract(values)).slice(1);
    },
  };
  const kit = create([last, values]);
  expect(await kit.extract(last)).toStrictEqual([
    { kind: "text", content: "second" },
  ]);
  expect(await kit.extract("values")).toStrictEqual(values.execute());
  expect(calls).toStrictEqual(["last"]);
});

test("instance lookup requires the registered object, including for nested calls", async () => {
  const registered: Plugin = { name: "article", execute: () => [] };
  const other = { ...registered };
  const delegate: Plugin = {
    name: "delegate",
    execute: (context) => context.extract(other),
  };
  const kit = create([registered, delegate]);

  expect(await kit.extract(registered)).toEqual([]);
  expect(await kit.extract("article")).toEqual([]);
  await expect(kit.extract(other)).rejects.toThrow(
    "Unregistered plugin instance: article",
  );
  await expect(kit.extract(delegate)).rejects.toThrow(
    "Unregistered plugin instance: article",
  );
  await expect(create([]).extract(registered)).rejects.toThrow(
    "Unregistered plugin instance: article",
  );
});

test("reports missing methods, duplicate names, cycles and actual plugin failures", async () => {
  const delegates = (name: string, next: string | Plugin): Plugin => ({
    name,
    execute: (context) => context.extract(next),
  });
  const a = delegates("a", "b");
  expect(() => create([a, a])).toThrow(/Duplicate plugin: a/);
  await expect(create([]).extract("all")).rejects.toThrow(
    /Unknown extraction method: all/,
  );
  await expect(create([a]).extract("a")).rejects.toThrow(
    /Unknown extraction method: b/,
  );
  await expect(create([a, delegates("b", a)]).extract(a)).rejects.toThrow(
    /a → b → a/,
  );
  await expect(create([delegates("a", "a")]).extract("a")).rejects.toThrow(
    /a → a/,
  );
  const error = new Error("parser failure");
  await expect(
    create([
      a,
      {
        name: "b",
        execute() {
          throw error;
        },
      },
    ]).extract("a"),
  ).rejects.toBe(error);
});

test("concurrent requests are independent and later calls see document edits", async () => {
  const bodyText: Plugin = {
    name: "bodyText",
    execute: ({ document }) => [
      { kind: "text", content: document.body.textContent ?? "" },
    ],
  };
  const both: Plugin = {
    name: "both",
    async execute(context) {
      const results = await Promise.all([
        context.extract(bodyText),
        context.extract("bodyText"),
      ]);
      return results.flat();
    },
  };
  const kit = create([both, bodyText], "before");
  const [a, b] = await Promise.all([kit.extract("both"), kit.extract("both")]);
  expect(a).toStrictEqual(b);
  expect(a).toStrictEqual(Array(2).fill({ kind: "text", content: "before" }));
  kit.document.body.textContent = "after";
  expect((await kit.extract("both"))[0]).toStrictEqual({
    kind: "text",
    content: "after",
  });
});
