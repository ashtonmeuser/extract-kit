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

type Batch = readonly Extraction[];
type ResultCallback<T> = (result: Extraction, index: number, batch: Batch) => T;

function transform(step: Plugin, apply: (batch: Batch) => Batch): Plugin {
  if (!isPlugin(step))
    throw new TypeError("Pipeline operation requires an executable step");

  return {
    dependencies: [step],
    async execute(context) {
      return apply(await context.extract(step));
    },
  };
}

function filter(step: Plugin, f: ResultCallback<boolean>): Plugin {
  return transform(step, (batch) => batch.filter(f));
}

function map(step: Plugin, f: ResultCallback<Extraction>): Plugin {
  return transform(step, (batch) => batch.map(f));
}

function reduce(
  step: Plugin,
  f: (
    accumulator: Batch,
    result: Extraction,
    index: number,
    batch: Batch,
  ) => Batch,
  initial: Batch = [],
): Plugin {
  return transform(step, (batch) => batch.reduce(f, [...initial]));
}

type PipelineOptions = PluginOptions & { source: Plugin };

export function pipeline({
  name = "pipeline",
  source,
}: PipelineOptions): Plugin {
  if (!isPlugin(source))
    throw new TypeError("Pipeline requires an executable source");
  return {
    name,
    dependencies: [source],
    execute: (context) => context.extract(source),
  };
}

pipeline.all = all;
pipeline.first = first;
pipeline.filter = filter;
pipeline.map = map;
pipeline.reduce = reduce;
