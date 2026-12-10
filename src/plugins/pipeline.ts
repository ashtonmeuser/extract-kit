import type { Extraction } from "../extraction.ts";
import { isPlugin, type Plugin, type PluginOptions } from "../plugin.ts";

type GroupBuilder = (...steps: [Plugin, ...Plugin[]]) => Plugin;

const first: GroupBuilder = (...steps) => {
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

const all: GroupBuilder = (...steps) => {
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

type FilterOptions = {
  allow?: readonly Extraction["kind"][];
  deny?: readonly Extraction["kind"][];
  filter?: (result: Extraction) => boolean;
};

type FilterBuilder = (step: Plugin, options?: FilterOptions) => Plugin;

const filter: FilterBuilder = (step, { allow, deny, filter: keep } = {}) => {
  if (!isPlugin(step))
    throw new TypeError("Filter requires an executable step");

  const allowed = allow && new Set(allow);
  const denied = new Set(deny);
  return {
    dependencies: [step],
    async execute(context) {
      const batch = await context.extract(step);
      return batch.filter(
        (result) =>
          (allowed?.has(result.kind) ?? true) &&
          !denied.has(result.kind) &&
          (keep?.(result) ?? true),
      );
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
pipeline.filter = filter;
