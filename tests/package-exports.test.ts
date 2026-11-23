import { expect, expectTypeOf, test } from "vitest";
import * as builtins from "@ashtonmeuser/extract-kit/plugins";
import type { PipelineStep } from "@ashtonmeuser/extract-kit/plugins";

test("the plugins entry point exposes all built-in plugins", () => {
  expect(Object.keys(builtins).sort()).toStrictEqual([
    "defuddle",
    "extractus",
    "jsonLd",
    "markdown",
    "microdata",
    "microformats",
    "openGraph",
    "pipeline",
    "rawHtml",
    "readability",
    "sanitizedHtml",
    "semanticHtml",
  ]);
  for (const [name, plugin] of Object.entries(builtins)) {
    expect(plugin.name).toBe(name);
    expect(typeof plugin.execute).toBe("function");
  }

  expect(() =>
    import.meta.resolve("@ashtonmeuser/extract-kit/plugins/readability"),
  ).toThrow(expect.objectContaining({ code: "ERR_PACKAGE_PATH_NOT_EXPORTED" }));
});

test("the plugins entry point exports the pipeline plan type", () => {
  type ConfiguredPlan = Parameters<
    typeof builtins.pipeline.configure
  >[0]["plan"];

  expectTypeOf<ConfiguredPlan>().toEqualTypeOf<PipelineStep>();
  expectTypeOf(builtins.pipeline.first("rawHtml")).toExtend<PipelineStep>();
});
