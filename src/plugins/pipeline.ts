import type { Extraction } from "../extraction.ts";
import { isPlugin, type Plugin, type PluginOptions } from "../plugin.ts";

type GroupBuilder = (...steps: [Plugin, ...Plugin[]]) => Plugin;

function group(mode: "first" | "all" | "while"): GroupBuilder {
  return (...steps) => ({
    dependencies: Object.freeze(steps),
    async execute(context) {
      const results: Extraction[] = [];
      for (const step of steps) {
        const batch = await context.extract(step);
        if (mode === "first" && batch.length) return batch;
        if (mode === "while" && !batch.length) break;
        for (const result of batch) results.push(result);
      }
      return results;
    },
  });
}

type Batch = readonly Extraction[];
type ResultCallback<T> = (result: Extraction, index: number, batch: Batch) => T;

function conditional(
  source: Plugin,
  predicate: (batch: Batch) => boolean,
  conditional: Plugin,
): Plugin {
  if (!isPlugin(source) || !isPlugin(conditional))
    throw new TypeError("Pipeline operation requires an executable step");

  return {
    dependencies: [source, conditional],
    async execute({ extract }) {
      const batch = await extract(source);
      if (!predicate(batch)) return batch;
      return [...batch, ...(await extract(conditional))];
    },
  };
}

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

pipeline.all = group("all");
pipeline.first = group("first");
pipeline.while = group("while");
pipeline.if = conditional;
pipeline.filter = filter;
pipeline.map = map;
pipeline.reduce = reduce;
