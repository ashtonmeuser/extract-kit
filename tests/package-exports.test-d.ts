import { pipeline, type PipelineStep } from "@ashtonmeuser/extract-kit/plugins";
import { expectTypeOf, test } from "vitest";

test("the plugins entry point exports the pipeline plan type", () => {
  type ConfiguredPlan = Parameters<typeof pipeline.configure>[0]["plan"];

  expectTypeOf<ConfiguredPlan>().toEqualTypeOf<PipelineStep>();
  expectTypeOf(pipeline.first("rawHtml")).toExtend<PipelineStep>();
});
