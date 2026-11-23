import type { Plugin } from "@ashtonmeuser/extract-kit";
import assert from "node:assert/strict";
import { test } from "vitest";
import { pipeline } from "@ashtonmeuser/extract-kit/plugins";
import { createKit } from "../fixtures.ts";

function source(calls: string[], name: string, ...content: string[]): Plugin {
  return {
    name,
    execute() {
      calls.push(name);
      return content.map((value) => ({ kind: "text", content: value }));
    },
  };
}

test("running a pipeline without a plan reports a configuration error", async () => {
  // @ts-expect-error Exercise JavaScript callers that omit the required plan.
  const configuredWithoutPlan = pipeline.configure({ name: "incomplete" });
  const kit = createKit([pipeline, configuredWithoutPlan]);

  await assert.rejects(kit.extract("pipeline"), /Pipeline requires a plan/);
  await assert.rejects(kit.extract("incomplete"), /Pipeline requires a plan/);
});

test("a configured pipeline keeps the default name unless renamed", async () => {
  const kit = createKit([
    source([], "article", "Article"),
    pipeline.configure({ plan: "article" }),
  ]);

  assert.deepEqual(await kit.extract("pipeline"), [
    { kind: "text", content: "Article" },
  ]);
});

test("first skips an empty group and returns the full first nonempty batch", async () => {
  const calls: string[] = [];
  const kit = createKit([
    source(calls, "semanticHtml"),
    source(calls, "openGraph"),
    source(calls, "readability", "Title", "Full article"),
    source(calls, "extractus", "Alternative article"),
    pipeline.configure({
      name: "bestArticle",
      plan: pipeline.first(
        pipeline.all("semanticHtml", "openGraph"),
        "readability",
        "extractus",
      ),
    }),
  ]);

  const results = await kit.extract("bestArticle");
  assert.deepEqual(
    results.map((result) => result.content),
    ["Title", "Full article"],
  );
  assert.deepEqual(calls, ["semanticHtml", "openGraph", "readability"]);
});

test("first accepts an all group with a mix of empty and nonempty results", async () => {
  const calls: string[] = [];
  const kit = createKit([
    source(calls, "article", "Article"),
    source(calls, "metadata"),
    source(calls, "image", "Image"),
    source(calls, "fallback", "Fallback article"),
    pipeline.configure({
      plan: pipeline.first(
        pipeline.all("article", "metadata", "image"),
        "fallback",
      ),
    }),
  ]);

  const results = await kit.extract("pipeline");
  assert.deepEqual(
    results.map((result) => result.content),
    ["Article", "Image"],
  );
  assert.deepEqual(calls, ["article", "metadata", "image"]);
});

test("all combines results in order even when a nested first group is empty", async () => {
  const calls: string[] = [];
  const kit = createKit([
    source(calls, "jsonLd"),
    source(calls, "microdata", "Title", "Author"),
    source(calls, "openGraph", "Summary"),
    pipeline.configure({
      name: "pageMetadata",
      plan: pipeline.all(pipeline.first("jsonLd", "microdata"), "openGraph"),
    }),
    pipeline.configure({
      name: "structuredMetadata",
      plan: pipeline.all(pipeline.first("jsonLd"), "openGraph"),
    }),
  ]);

  const results = await kit.extract("pageMetadata");
  assert.deepEqual(
    results.map((result) => result.content),
    ["Title", "Author", "Summary"],
  );
  assert.deepEqual(calls, ["jsonLd", "microdata", "openGraph"]);

  calls.length = 0;
  const metadata = await kit.extract("structuredMetadata");
  assert.deepEqual(
    metadata.map((result) => result.content),
    ["Summary"],
  );
  assert.deepEqual(calls, ["jsonLd", "openGraph"]);
});

test("a pipeline propagates plugin failures and dependency cycles", async () => {
  const failure = new Error("Extraction failed");
  const kit = createKit([
    {
      name: "broken",
      execute: async () => {
        throw failure;
      },
    },
    source([], "fallback", "Result"),
    pipeline.configure({
      name: "fails",
      plan: pipeline.first("broken", "fallback"),
    }),
    pipeline.configure({ name: "first", plan: "second" }),
    pipeline.configure({
      name: "second",
      plan: pipeline.first("first", "fallback"),
    }),
  ]);

  await assert.rejects(kit.extract("fails"), (error) => error === failure);
  await assert.rejects(
    kit.extract("first"),
    /Plugin dependency cycle: first → second → first/,
  );
});
