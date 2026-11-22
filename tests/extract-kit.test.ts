import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { ExtractKit, type Plugin } from "@ashtonmeuser/extract-kit";
import { createKit as create, url } from "./fixtures.ts";

test("a custom plugin can read the page title and the default document URL", async () => {
  const { document } = parseHTML(
    "<html><head><title>Observatory</title></head><body></body></html>",
  );
  Object.defineProperty(document, "URL", { value: url });
  const pageTitle: Plugin = {
    name: "pageTitle",
    execute({ document, url: sourceUrl }) {
      assert.equal(sourceUrl, url);
      const title = document.title.trim();
      return title ? [{ kind: "text", content: title }] : [];
    },
  };

  const kit = new ExtractKit({ document, plugins: [pageTitle] });
  assert.deepEqual(await kit.extract("pageTitle"), [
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
      assert.equal(context.document, kit.document);
      assert.equal(context.url, url);
      calls.push("last");
      return (await context.extract("values")).slice(1);
    },
  };
  const kit = create([last, values]);
  assert.deepEqual(await kit.extract("last"), [
    { kind: "text", content: "second" },
  ]);
  assert.deepEqual(await kit.extract("values"), values.execute());
  assert.deepEqual(calls, ["last"]);
});

test("reports missing methods, duplicate names, cycles and actual plugin failures", async () => {
  const delegates = (name: string, next: string): Plugin => ({
    name,
    execute: (context) => context.extract(next),
  });
  const a = delegates("a", "b");
  assert.throws(() => create([a, a]), /Duplicate plugin: a/);
  await assert.rejects(
    create([]).extract("all"),
    /Unknown extraction method: all/,
  );
  await assert.rejects(
    create([a]).extract("a"),
    /Unknown extraction method: b/,
  );
  await assert.rejects(
    create([a, delegates("b", "a")]).extract("a"),
    /a → b → a/,
  );
  await assert.rejects(create([delegates("a", "a")]).extract("a"), /a → a/);
  const error = new Error("parser failure");
  await assert.rejects(
    create([
      a,
      {
        name: "b",
        execute() {
          throw error;
        },
      },
    ]).extract("a"),
    (e) => e === error,
  );
});

test("concurrent requests are independent and later calls see document edits", async () => {
  const bodyText: Plugin = {
    name: "bodyText",
    execute: ({ document }) => [
      { kind: "text", content: document.body.textContent },
    ],
  };
  const both: Plugin = {
    name: "both",
    async execute(context) {
      const results = await Promise.all([
        context.extract("bodyText"),
        context.extract("bodyText"),
      ]);
      return results.flat();
    },
  };
  const kit = create([both, bodyText], "before");
  const [a, b] = await Promise.all([kit.extract("both"), kit.extract("both")]);
  assert.deepEqual(a, b);
  assert.deepEqual(a, Array(2).fill({ kind: "text", content: "before" }));
  kit.document.body.textContent = "after";
  assert.deepEqual((await kit.extract("both"))[0], {
    kind: "text",
    content: "after",
  });
});
