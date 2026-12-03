import type { Plugin } from "@ashtonmeuser/extract-kit";
import {
  all,
  first,
  markdown,
  pipeline,
  rawHtml,
} from "@ashtonmeuser/extract-kit/plugins";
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
  const plan = all(first(empty), first(all(empty, hit), skipped), hit);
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
  const inner = pipeline({ steps: first(raw) });
  const outer = pipeline({ steps: all(inner, raw) });
  const page = markdown({ source: outer });
  const kit = createKit([page], "<h1>Hello</h1>");
  expect(await kit.extract(page)).toEqual(
    Array(2).fill({ kind: "markdown", source: "markdown", content: "# Hello" }),
  );
  expect(await kit.extract(inner)).toEqual(await kit.extract(raw));
  await expect(kit.extract("pipeline")).rejects.toThrow(
    "Unknown extraction method: pipeline",
  );
  const article = pipeline({ name: "article", steps: all(inner, raw) });
  const publicKit = createKit(
    [markdown({ source: article }), article],
    "<h1>Hello</h1>",
  );
  expect(await publicKit.extract("article")).toEqual(await kit.extract(outer));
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
  const plan = pipeline({ steps: first(broken, rawHtml()) });
  await expect(createKit([plan]).extract(plan)).rejects.toBe(error);
  // @ts-expect-error A pipeline requires a step at construction.
  expect(() => pipeline({})).toThrow("Pipeline requires an executable step");
});
