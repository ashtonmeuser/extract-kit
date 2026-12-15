import type { Extraction } from "../extraction.ts";
import { isPlugin, type Plugin, type PluginFactory } from "../plugin.ts";

type GroupBuilder = (...sources: [Plugin, ...Plugin[]]) => Plugin;

function group(mode: "first" | "all" | "while"): GroupBuilder {
  return (...sources) => ({
    dependencies: Object.freeze(sources),
    async execute(context) {
      const results: Extraction[] = [];
      for (const source of sources) {
        const batch = await context.extract(source);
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

function transform(source: Plugin, apply: (batch: Batch) => Batch): Plugin {
  if (!isPlugin(source))
    throw new TypeError("Pipeline operation requires an executable step");

  return {
    dependencies: [source],
    async execute(context) {
      return apply(await context.extract(source));
    },
  };
}

function filter(source: Plugin, predicate: ResultCallback<boolean>): Plugin {
  return transform(source, (batch) => batch.filter(predicate));
}

function map(source: Plugin, mapper: ResultCallback<Extraction>): Plugin {
  return transform(source, (batch) => batch.map(mapper));
}

function reduce(
  source: Plugin,
  reducer: (
    accumulator: Batch,
    result: Extraction,
    index: number,
    batch: Batch,
  ) => Batch,
  initial: Batch = [],
): Plugin {
  return transform(source, (batch) => batch.reduce(reducer, [...initial]));
}

const createPipeline: PluginFactory<{ source: Plugin }> = ({
  name = "pipeline",
  source,
}) => {
  if (!isPlugin(source))
    throw new TypeError("Pipeline requires an executable source");
  return {
    name,
    dependencies: [source],
    execute: (context) => context.extract(source),
  };
};

export const pipeline = Object.assign(createPipeline, {
  all: group("all"),
  first: group("first"),
  while: group("while"),
  if: conditional,
  filter,
  map,
  reduce,
});
