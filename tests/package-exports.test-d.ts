import {
  ExtractKit,
  type Plugin,
  type PluginFactory,
  type PluginOptions,
} from "@ashtonmeuser/extract-kit";
import { markdown, pipeline, rawHtml } from "@ashtonmeuser/extract-kit/plugins";
import { expectTypeOf, test } from "vitest";

test("factories and anonymous groups implement the same plugin interface", () => {
  const raw = rawHtml({ name: "html" });
  const group = pipeline.all(pipeline.first(raw), raw);
  const article = pipeline({ steps: group, name: "article" });
  const filtered = pipeline.filter(raw, { allow: ["html"] });
  const page = markdown({ source: group });
  for (const plugin of [raw, group, article, filtered, page])
    expectTypeOf(plugin).toEqualTypeOf<Plugin>();
  const kit = new ExtractKit({ document, plugins: [group, page] });
  expectTypeOf(kit.extract(group)).toEqualTypeOf(kit.extract("markdown"));
  // @ts-expect-error Markdown requires a source at construction.
  markdown({});
  // @ts-expect-error A factory must be called to get a plugin.
  markdown({ source: rawHtml });
  // @ts-expect-error A name cannot supply a dependency.
  pipeline.first("rawHtml");
  // @ts-expect-error Lists accept extraction kinds.
  pipeline.filter(raw, { deny: ["rawHtml"] });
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
    PluginFactory<PluginOptions & { steps: Plugin }>
  >();
  // @ts-expect-error The required source makes the entire options argument required.
  markdown();
  // @ts-expect-error The required steps make the entire options argument required.
  pipeline();
});
