import {
  ExtractKit,
  type Plugin,
  type PluginFactory,
  type PluginOptions,
} from "@ashtonmeuser/extract-kit";
import {
  json,
  markdown,
  pipeline,
  rawHtml,
} from "@ashtonmeuser/extract-kit/plugins";
import { expectTypeOf, test } from "vitest";

test("factories and anonymous groups implement the same plugin interface", () => {
  const raw = rawHtml({ name: "html" });
  const group = pipeline.all(pipeline.first(raw), raw);
  expectTypeOf(pipeline.while(group, raw)).toEqualTypeOf<Plugin>();
  expectTypeOf(
    pipeline.if(group, (batch) => !batch.length, raw),
  ).toEqualTypeOf<Plugin>();
  // @ts-expect-error The batch predicate must return a boolean.
  pipeline.if(raw, (batch) => batch.length, group);
  // @ts-expect-error The conditional plugin is required.
  pipeline.if(raw, () => true);
  // @ts-expect-error A group requires at least one plugin.
  pipeline.while();
  const article = pipeline({ source: group, name: "article" });
  const filtered = pipeline.filter(raw, (result) => result.kind === "html");
  const mapped = pipeline.map(filtered, (result) => result);
  const reduced = pipeline.reduce(mapped, (batch, result) => [
    ...batch,
    result,
  ]);
  const page = markdown({ source: group });
  for (const plugin of [raw, group, article, filtered, mapped, reduced, page])
    expectTypeOf(plugin).toEqualTypeOf<Plugin>();
  const kit = new ExtractKit({ document, plugins: [group, page] });
  expectTypeOf(kit.extract(group)).toEqualTypeOf(kit.extract("markdown"));
  // @ts-expect-error Markdown requires a source at construction.
  markdown({});
  // @ts-expect-error A factory must be called to get a plugin.
  markdown({ source: rawHtml });
  // @ts-expect-error A name cannot supply a dependency.
  pipeline.first("rawHtml");
  // @ts-expect-error A filter requires a predicate callback.
  pipeline.filter(raw, { allow: ["html"] });
  // @ts-expect-error A mapper must return an extraction.
  pipeline.map(raw, (result) => result.content);
  // @ts-expect-error A reducer must return a batch of extractions.
  pipeline.reduce(raw, (_batch, result) => result);
  // @ts-expect-error Names must be strings when provided.
  rawHtml({ name: 5 });
});

test("factory options can be omitted only when every option is optional", () => {
  const headings: PluginFactory<PluginOptions & { selector?: string }> = ({
    name,
    selector = "h2",
  } = {}) => ({
    name,
    execute: ({ document }) => [
      {
        kind: "text",
        content: document.querySelector(selector)?.textContent ?? "",
      },
    ],
  });
  expectTypeOf(headings()).toEqualTypeOf<Plugin>();
  headings({ name: "titles", selector: "h1" });
  expectTypeOf(rawHtml()).toEqualTypeOf<Plugin>();
  expectTypeOf(pipeline).toExtend<
    PluginFactory<PluginOptions & { source: Plugin }>
  >();
  expectTypeOf(json).toExtend<
    PluginFactory<PluginOptions & { source: Plugin }>
  >();
  // @ts-expect-error The required source makes the entire options argument required.
  markdown();
  // @ts-expect-error The required source makes the entire options argument required.
  json();
  // @ts-expect-error The required source makes the entire options argument required.
  pipeline();
});
