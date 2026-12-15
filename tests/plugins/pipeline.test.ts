import type { Plugin } from "@ashtonmeuser/extract-kit";
import { markdown, pipeline, rawHtml } from "@ashtonmeuser/extract-kit/plugins";
import { expect, test } from "vitest";
import { createKit } from "../fixtures.ts";

test("nested groups run in order and first returns the entire first nonempty batch", async () => {
  const calls: string[] = [];
  const source = (name: string, ...values: string[]) =>
    ({
      name: name,
      execute: async () => {
        await Promise.resolve();
        calls.push(name);
        return values.map((content) => ({ kind: "text" as const, content }));
      },
    }) satisfies Plugin;
  const empty = source("empty");
  const hit = source("hit", "one", "two");
  const skipped = source("skipped", "wrong");
  const plan = pipeline.all(
    pipeline.first(empty),
    pipeline.first(pipeline.all(empty, hit), skipped),
    hit,
  );
  const kit = createKit([pipeline({ source: plan })]);
  expect((await kit.extract("pipeline")).map((r) => r.content)).toEqual([
    "one",
    "two",
    "one",
    "two",
  ]);
  expect(calls).toEqual(["empty", "empty", "hit", "hit"]);
});

test("while skips later steps when the first or a subsequent batch is empty", async () => {
  const empty: Plugin = { execute: () => [] };
  const skipped: Plugin = {
    execute() {
      throw new Error("Step ran after an empty batch");
    },
  };
  const hit: Plugin = {
    name: "hit",
    execute: () => [
      { kind: "text", content: "one" },
      { kind: "text", content: "two" },
    ],
  };
  const start = pipeline.while(empty, skipped);
  const middle = pipeline.while(hit, empty, skipped);
  const complete = pipeline.while(pipeline.first(empty, hit), hit);
  const kit = createKit([start, middle, complete]);
  const batch = await kit.extract(hit);
  expect(await kit.extract(start)).toEqual([]);
  expect(await kit.extract(middle)).toEqual(batch);
  expect(await kit.extract(complete)).toEqual([...batch, ...batch]);
});

test("while propagates errors unless suppressed, then stops with earlier results", async () => {
  const hit = rawHtml();
  const failed: Plugin = {
    execute() {
      throw new Error("failed parser");
    },
  };
  const plan = pipeline.while(hit, failed, hit);
  const kit = createKit([plan], "<p>Hello</p>");
  await expect(kit.extract(plan)).rejects.toThrow("failed parser");
  expect(await kit.extract(plan, true)).toEqual(await kit.extract(hit));
});

test("if checks the complete batch once and appends the conditional plugin’s results in order", async () => {
  const calls: string[] = [];
  const source: Plugin = {
    name: "source",
    execute() {
      calls.push("source");
      return [
        { kind: "text", content: "one" },
        { kind: "text", content: "two" },
      ];
    },
  };
  const conditional: Plugin = {
    name: "conditional",
    execute() {
      calls.push("conditional");
      return [{ kind: "text", content: "three" }];
    },
  };
  const plan = pipeline.if(
    source,
    (batch) => {
      calls.push("predicate");
      return batch.some((result) => result.content === "two");
    },
    conditional,
  );
  const skip = pipeline.if(source, (batch) => !batch.length, conditional);
  const kit = createKit([plan, skip]);
  const expected = [
    { kind: "text", source: "source", content: "one" },
    { kind: "text", source: "source", content: "two" },
  ];
  expect(await kit.extract(plan)).toEqual([
    ...expected,
    { kind: "text", source: "conditional", content: "three" },
  ]);
  expect(await kit.extract(skip)).toEqual(expected);
  expect(calls).toEqual(["source", "predicate", "conditional", "source"]);
});

test("if supports empty batches and respects error suppression on either step", async () => {
  const failed: Plugin = {
    execute() {
      throw new Error("failed parser");
    },
  };
  const empty: Plugin = { execute: () => [] };
  const raw = rawHtml();
  const fallback = pipeline.if(empty, (batch) => !batch.length, raw);
  const recover = pipeline.if(failed, (batch) => !batch.length, raw);
  const append = pipeline.if(raw, () => true, failed);
  const kit = createKit([fallback, recover, append], "<p>Hello</p>");
  const expected = await kit.extract(raw);
  expect(await kit.extract(fallback)).toEqual(expected);
  for (const plan of [recover, append]) {
    await expect(kit.extract(plan)).rejects.toThrow("failed parser");
    expect(await kit.extract(plan, true)).toEqual(expected);
  }
});

test("if requires executable plugins in both positions", () => {
  // @ts-expect-error The factory needs to be called first.
  expect(() => pipeline.if(rawHtml, () => true, rawHtml())).toThrow(TypeError);
  // @ts-expect-error The factory needs to be called first.
  expect(() => pipeline.if(rawHtml(), () => true, rawHtml)).toThrow(TypeError);
});

test("a private pipeline can call another pipeline with the same name and reuse its source", async () => {
  const raw = rawHtml();
  const inner = pipeline({ source: pipeline.first(raw) });
  const outer = pipeline({ source: pipeline.all(inner, raw) });
  const page = markdown({ source: outer });
  const kit = createKit([page], "<h1>Hello</h1>");
  expect(await kit.extract(page)).toEqual(
    Array(2).fill({ kind: "markdown", source: "markdown", content: "# Hello" }),
  );
  expect(await kit.extract(inner)).toEqual(await kit.extract(raw));
  await expect(kit.extract("pipeline")).rejects.toThrow(
    "Unknown extraction method: pipeline",
  );
  const article = pipeline({
    name: "article",
    source: pipeline.all(inner, raw),
  });
  const publicKit = createKit(
    [markdown({ source: article }), article],
    "<h1>Hello</h1>",
  );
  expect(await publicKit.extract("article")).toEqual(await kit.extract(outer));
});

test("filter keeps results selected by a predicate in result order", async () => {
  const step: Plugin = {
    name: "source",
    execute: () => [
      { kind: "text", content: "first" },
      { kind: "html", content: "<p>Denied</p>" },
      { kind: "text", content: "skip" },
      { kind: "data", content: {} },
      { kind: "text", content: "last" },
    ],
  };
  const considered: string[] = [];
  const filtered = pipeline.filter(step, (result) => {
    considered.push(result.kind);
    return result.kind === "text" && result.content !== "skip";
  });
  expect(filtered.name).toBeUndefined();
  expect(await createKit([filtered]).extract(filtered)).toEqual([
    { kind: "text", content: "first", source: "source" },
    { kind: "text", content: "last", source: "source" },
  ]);
  expect(considered).toEqual(["text", "html", "text", "data", "text"]);
});

test("first falls through when a filter removes an entire batch", async () => {
  const raw = rawHtml();
  const blocked = pipeline.filter(raw, () => false);
  const fallback = markdown({ source: raw });
  const plan = pipeline.first(blocked, fallback);
  const kit = createKit([plan], "<h1>Hello</h1>");
  expect(await kit.extract(plan)).toEqual([
    { kind: "markdown", content: "# Hello", source: "markdown" },
  ]);
});

test("a pipeline operation rejects a plugin factory passed as a step", () => {
  // @ts-expect-error Simulate a JavaScript caller passing the factory without calling it.
  expect(() => pipeline.filter(rawHtml, () => true)).toThrow(
    new TypeError("Pipeline operation requires an executable step"),
  );
});

test("map transforms each extraction and reduce combines the mapped results in order", async () => {
  const step: Plugin = {
    name: "source",
    execute: () => [
      { kind: "text", content: "one" },
      { kind: "text", content: "two" },
    ],
  };
  const mapped = pipeline.map(step, (result, index, batch) => ({
    ...result,
    kind: "text",
    content: `${index + 1}/${batch.length} ${result.content}`,
  }));
  const reduced = pipeline.reduce(mapped, (accumulator, result) => [
    {
      kind: "text",
      content: [
        ...accumulator.map((item) => item.content),
        result.content,
      ].join("\n"),
    },
  ]);
  const kit = createKit([reduced]);

  expect(await kit.extract(mapped)).toEqual([
    { kind: "text", content: "1/2 one", source: "source" },
    { kind: "text", content: "2/2 two", source: "source" },
  ]);
  expect(await kit.extract(reduced)).toEqual([
    { kind: "text", content: "1/2 one\n2/2 two" },
  ]);
});

test("reduce returns its initial batch when the input is empty", async () => {
  const empty = pipeline.filter(rawHtml(), () => false);
  const reducer = () => {
    throw new Error("Reducer was called for an empty batch");
  };
  const initial = [{ kind: "text", content: "seed" }] as const;
  const seeded = pipeline.reduce(empty, reducer, initial);
  const unseeded = pipeline.reduce(empty, reducer);
  const kit = createKit([seeded, unseeded]);
  expect(await kit.extract(seeded)).toEqual(initial);
  expect(await kit.extract(unseeded)).toEqual([]);
});

test("re-entering the same private pipeline instance on an active path reports a cycle", async () => {
  let outer: Plugin;
  const back = {
    name: "back",
    execute: (ctx) => ctx.extract(outer),
  } satisfies Plugin;
  const inner = pipeline({ source: back });
  outer = pipeline({ source: inner });
  const root = {
    name: "root",
    execute: (ctx) => ctx.extract(outer),
    dependencies: [outer],
  } satisfies Plugin;
  await expect(createKit([root]).extract(root)).rejects.toThrow(
    "Plugin dependency cycle: root → pipeline → pipeline → back → pipeline",
  );
});

test("first propagates a step failure and a pipeline requires a plan", async () => {
  const error = new Error("failed");
  const broken = {
    name: "broken",
    execute: () => {
      throw error;
    },
  } satisfies Plugin;
  const plan = pipeline({ source: pipeline.first(broken, rawHtml()) });
  await expect(createKit([plan]).extract(plan)).rejects.toBe(error);
  // @ts-expect-error A pipeline requires a source at construction.
  expect(() => pipeline({})).toThrow("Pipeline requires an executable source");
});

test("suppression lets nested first fall through and all keep successful siblings", async () => {
  const failed: Plugin = {
    execute() {
      throw new Error("failed parser");
    },
  };
  const hit: Plugin = {
    name: "hit",
    execute: () => [{ kind: "text", content: "kept" }],
  };
  const transform = pipeline.map(hit, () => {
    throw new Error("failed transform");
  });
  const plan = pipeline({
    source: pipeline.all(hit, transform, pipeline.first(failed, hit)),
  });
  const kit = createKit([plan]);
  await expect(kit.extract(plan, true)).resolves.toEqual([
    { kind: "text", source: "hit", content: "kept" },
    { kind: "text", source: "hit", content: "kept" },
  ]);
  await expect(kit.extract(plan)).rejects.toThrow("failed transform");
});
