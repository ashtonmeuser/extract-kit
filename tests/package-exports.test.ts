import assert from "node:assert/strict";
import { expectTypeOf, test } from "vitest";
import * as builtins from "@ashtonmeuser/extract-kit/plugins";
import type { PipelineStep } from "@ashtonmeuser/extract-kit/plugins";

test("the plugins entry point exposes all built-in plugins", () => {
  assert.deepEqual(Object.keys(builtins).sort(), [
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
    assert.equal(plugin.name, name);
    assert.equal(typeof plugin.execute, "function");
  }

  assert.throws(
    () => import.meta.resolve("@ashtonmeuser/extract-kit/plugins/readability"),
    { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
  );
});

test("the plugins entry point exports the pipeline plan type", () => {
  type ConfiguredPlan = Parameters<
    typeof builtins.pipeline.configure
  >[0]["plan"];

  expectTypeOf<ConfiguredPlan>().toEqualTypeOf<PipelineStep>();
  expectTypeOf(builtins.pipeline.first("rawHtml")).toExtend<PipelineStep>();
});
