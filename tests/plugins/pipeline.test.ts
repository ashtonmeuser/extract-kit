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
  const kit = createKit([pipeline({ steps: plan })]);
  expect((await kit.extract("pipeline")).map((r) => r.content)).toEqual([
    "one",
    "two",
    "one",
    "two",
  ]);
  expect(calls).toEqual(["empty", "empty", "hit", "hit"]);
});

test("a private pipeline can call another pipeline with the same name and reuse its source", async () => {
  const raw = rawHtml();
  const inner = pipeline({ steps: pipeline.first(raw) });
  const outer = pipeline({ steps: pipeline.all(inner, raw) });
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
    steps: pipeline.all(inner, raw),
  });
  const publicKit = createKit(
    [markdown({ source: article }), article],
    "<h1>Hello</h1>",
  );
  expect(await publicKit.extract("article")).toEqual(await kit.extract(outer));
});

test("filter combines allow, deny, and a predicate in result order", async () => {
  const step: Plugin = {
    name: "source",
    execute: () => [
      { kind: "text", content: "first" },
      { kind: "html", content: "<p>Denied</p>" },
      { kind: "text", content: "skip" },
      { kind: "json", content: {} },
      { kind: "text", content: "last" },
    ],
  };
  const considered: string[] = [];
  const filtered = pipeline.filter(step, {
    allow: ["text", "html"],
    deny: ["html"],
    filter: (result) => {
      considered.push(result.kind);
      return result.content !== "skip";
    },
  });
  expect(filtered.name).toBeUndefined();
  expect(await createKit([filtered]).extract(filtered)).toEqual([
    { kind: "text", content: "first", source: "source" },
    { kind: "text", content: "last", source: "source" },
  ]);
  expect(considered).toEqual(["text", "text", "text"]);
});

test("first falls through when a filter removes an entire batch", async () => {
  const raw = rawHtml();
  const blocked = pipeline.filter(raw, { allow: [] });
  const fallback = markdown({ source: raw });
  const plan = pipeline.first(blocked, fallback);
  const kit = createKit([plan], "<h1>Hello</h1>");
  expect(await kit.extract(plan)).toEqual([
    { kind: "markdown", content: "# Hello", source: "markdown" },
  ]);
});

test("re-entering the same private pipeline instance on an active path reports a cycle", async () => {
  let outer: Plugin;
  const back = {
    name: "back",
    execute: (ctx) => ctx.extract(outer),
  } satisfies Plugin;
  const inner = pipeline({ steps: back });
  outer = pipeline({ steps: inner });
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
  const plan = pipeline({ steps: pipeline.first(broken, rawHtml()) });
  await expect(createKit([plan]).extract(plan)).rejects.toBe(error);
  // @ts-expect-error A pipeline requires a step at construction.
  expect(() => pipeline({})).toThrow("Pipeline requires an executable step");
});
