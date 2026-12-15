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
  const headings: PluginFactory<{ selector?: string }> = ({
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
  headings({ name: "subtitles" });
  // @ts-expect-error Shared options are validated even when not declared by the plugin.
  headings({ name: 42 });
  expectTypeOf(rawHtml()).toEqualTypeOf<Plugin>();
  expectTypeOf(pipeline).toExtend<PluginFactory<{ source: Plugin }>>();
  expectTypeOf(json).toExtend<PluginFactory<{ source: Plugin }>>();
  // @ts-expect-error The required source makes the entire options argument required.
  markdown();
  // @ts-expect-error The required source makes the entire options argument required.
  json();
  // @ts-expect-error The required source makes the entire options argument required.
  pipeline();
});

test("factory options add the shared name and preserve required fields", () => {
  expectTypeOf<PluginFactory>().toBeCallableWith();
  expectTypeOf<PluginFactory>().toBeCallableWith({ name: "titles" });

  const requiredSelector = expectTypeOf<PluginFactory<{ selector: string }>>();
  requiredSelector.toBeCallableWith({ selector: "h1" });
  requiredSelector.toBeCallableWith({ selector: "h1", name: "titles" });
  // @ts-expect-error The options argument is required.
  requiredSelector.toBeCallableWith();
  // @ts-expect-error A name alone cannot satisfy a required selector.
  requiredSelector.toBeCallableWith({ name: "titles" });

  const optionalName = expectTypeOf<PluginFactory<{ name?: string }>>();
  optionalName.toBeCallableWith();
  optionalName.toBeCallableWith({ name: "titles" });

  const requiredName = expectTypeOf<PluginFactory<{ name: string }>>();
  requiredName.toBeCallableWith({ name: "titles" });
  // @ts-expect-error A required name keeps the options argument required.
  requiredName.toBeCallableWith();
  // @ts-expect-error The shared optional name cannot weaken a required name.
  requiredName.toBeCallableWith({});
});

test("factory options preserve compatible shared fields and reject conflicts", () => {
  type Legacy = PluginOptions & { source: Plugin };
  expectTypeOf<PluginFactory<Legacy>>().toEqualTypeOf<
    PluginFactory<{ source: Plugin }>
  >();
  type Named = PluginFactory<{ name: "heading" }>;
  expectTypeOf<Parameters<Named>[0]["name"]>().toEqualTypeOf<"heading">();
  // @ts-expect-error A required name keeps the options argument required.
  const missing: Parameters<Named> = [];
  // @ts-expect-error A shared name must be a string.
  type Numeric = PluginFactory<{ name: number }>;
  // @ts-expect-error An optional name must also be compatible.
  type OptionalNumeric = PluginFactory<{ name?: number }>;
  // @ts-expect-error Incompatible name types must not be silently narrowed.
  type Mixed = PluginFactory<{ name: string | number }>;
  // @ts-expect-error Every union member must respect the shared options.
  type InvalidUnion = PluginFactory<{ name: number } | { source: Plugin }>;
  type ValidUnion = PluginFactory<{ name: "heading" } | { source: Plugin }>;
  expectTypeOf<ValidUnion>().toBeFunction();
});
