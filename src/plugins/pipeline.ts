import type { Extraction } from "../extraction.ts";
import { isPlugin, type Plugin, type PluginOptions } from "../plugin.ts";

type GroupBuilder = (...steps: [Plugin, ...Plugin[]]) => Plugin;

export const first: GroupBuilder = (...steps) => {
  return {
    dependencies: Object.freeze(steps),
    async execute(context) {
      for (const step of steps) {
        const batch = await context.extract(step);
        if (batch.length) return batch;
      }
      return [];
    },
  };
};

export const all: GroupBuilder = (...steps) => {
  return {
    dependencies: Object.freeze(steps),
    async execute(context) {
      const results: Extraction[] = [];
      for (const step of steps) {
        for (const result of await context.extract(step)) results.push(result);
      }
      return results;
    },
  };
};

type PipelineOptions = PluginOptions & { steps: Plugin };

export function pipeline({
  name = "pipeline",
  steps,
}: PipelineOptions): Plugin {
  if (!isPlugin(steps))
    throw new TypeError("Pipeline requires an executable step");
  return {
    name,
    dependencies: [steps],
    execute: (context) => context.extract(steps),
  };
}

pipeline.all = all;
pipeline.first = first;
