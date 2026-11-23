import type { Plugin } from "@ashtonmeuser/extract-kit";
import { expect, test } from "vitest";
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

  await expect(kit.extract(pipeline)).rejects.toThrow(
    /Pipeline requires a plan/,
  );
  await expect(kit.extract(configuredWithoutPlan)).rejects.toThrow(
    /Pipeline requires a plan/,
  );
});

test("a configured pipeline keeps the default name unless renamed", async () => {
  const article = source([], "article", "Article");
  const kit = createKit([article, pipeline.configure({ plan: article })]);

  expect(await kit.extract("pipeline")).toStrictEqual([
    { kind: "text", content: "Article" },
  ]);
});

test("first skips an empty group and returns the full first nonempty batch", async () => {
  const calls: string[] = [];
  const semanticHtml = source(calls, "semanticHtml");
  const readability = source(calls, "readability", "Title", "Full article");
  const kit = createKit([
    semanticHtml,
    source(calls, "openGraph"),
    readability,
    source(calls, "extractus", "Alternative article"),
    pipeline.configure({
      name: "bestArticle",
      plan: pipeline.first(
        pipeline.all(semanticHtml, "openGraph"),
        readability,
        "extractus",
      ),
    }),
  ]);

  const results = await kit.extract("bestArticle");
  expect(results.map((result) => result.content)).toStrictEqual([
    "Title",
    "Full article",
  ]);
  expect(calls).toStrictEqual(["semanticHtml", "openGraph", "readability"]);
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
  expect(results.map((result) => result.content)).toStrictEqual([
    "Article",
    "Image",
  ]);
  expect(calls).toStrictEqual(["article", "metadata", "image"]);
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
  expect(results.map((result) => result.content)).toStrictEqual([
    "Title",
    "Author",
    "Summary",
  ]);
  expect(calls).toStrictEqual(["jsonLd", "microdata", "openGraph"]);

  calls.length = 0;
  const metadata = await kit.extract("structuredMetadata");
  expect(metadata.map((result) => result.content)).toStrictEqual(["Summary"]);
  expect(calls).toStrictEqual(["jsonLd", "openGraph"]);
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

  await expect(kit.extract("fails")).rejects.toBe(failure);
  await expect(kit.extract("first")).rejects.toThrow(
    /Plugin dependency cycle: first → second → first/,
  );
});
