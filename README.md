# extract-kit

[![Release](https://github.com/ashtonmeuser/extract-kit/actions/workflows/release.yml/badge.svg)](https://github.com/ashtonmeuser/extract-kit/actions/workflows/release.yml)
![NPM Version](https://img.shields.io/npm/v/%40ashtonmeuser%2Fextract-kit)
![MIT License](https://img.shields.io/github/license/ashtonmeuser/extract-kit)

Extract article content, structured data, and metadata from a DOM document in the browser. Extend with your own extraction methods via a simple plugin system.

## Installation

```sh
npm install @ashtonmeuser/extract-kit
```

## Quick Start

The following example reads the current page’s article as Markdown using two plugins: `semanticHtml` finds the article or main section of the page while `markdown` converts source HTML to Markdown.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { markdown, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";

const article = markdown({ source: semanticHtml() });
const kit = new ExtractKit({ document, plugins: [article] });

const results = await kit.extract(article);
```

## Built-in Plugins

Import plugin factories from `@ashtonmeuser/extract-kit/plugins`. Every plugin factory accepts an optional `name` string to override its default plugin name. For example, register `markdown({ name: "article", source: readability() })` in `plugins` to call `kit.extract("article")`.

| Factory | Options | Extraction results |
| --- | --- | --- |
| `jsonLd` | | One `data` result containing the parsed value of each valid JSON-LD script block |
| `microdata` | | A `data` result for each top-level Microdata item |
| `microformats` | | Microformats entries and link relations in a `data` result |
| `openGraph` | | A text description, metadata as a `data` result, and an image URL, depending on the tags present |
| `rawHtml` | | The full document HTML |
| `sanitizedHtml` | | Sanitized page HTML |
| `semanticHtml` | | Sanitized HTML from a single article or main region |
| `readability` | | Article HTML extracted by Mozilla Readability and a `data` result with the title when available |
| `extractus` | | Article HTML, metadata as a `data` result, and an image URL when available |
| `defuddle` | `keepLowScoring?: boolean` | Article HTML and a `data` result with the title when available. Set `keepLowScoring` to `true` to retain low-scoring nodes. |
| `markdown` | `source: Plugin` | A `markdown` result for each `html` result from the source that produces nonempty Markdown |
| `json` | `source: Plugin` | A `json` result for each `data` result from the source |
| `pipeline` | `source: Plugin` | Creates a named pipeline from a named or anonymous plugin and returns its results |

## Pipelines

The `pipeline` plugin combines and transforms extraction results from other plugins. Each helper returns an anonymous (unnamed) plugin that you can pass to another helper or use as the `source` in `pipeline({ name, source })`.

- `pipeline.first(...plugins)` tries each plugin in order and returns the entire first nonempty batch.
- `pipeline.all(...plugins)` runs every plugin in order and combines their batches.
- `pipeline.filter(plugin, predicate)` keeps the results for which the predicate returns `true`. Put the filter inside `pipeline.first()` to let it fall through when a batch becomes empty.
- `pipeline.map(plugin, mapper)` returns one extraction per input result. To carry over fields such as `source`, include them in the returned extraction.
- `pipeline.reduce(plugin, reducer, initial?)` folds results into a single batch. The reducer receives the accumulator as its first argument and returns the next batch. The initial batch defaults to `[]` and is returned when the input is empty.

Callbacks run synchronously in result order and receive the current result, its index, and the input batch. Errors propagate to the caller.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import {
  markdown,
  openGraph,
  pipeline,
  readability,
  semanticHtml,
} from "@ashtonmeuser/extract-kit/plugins";

const article = markdown({
  source: pipeline.first(semanticHtml(), readability()),
});
const description = pipeline.filter(
  openGraph(),
  (result) => result.kind === "text",
);
const page = pipeline({
  name: "page",
  source: pipeline.all(article, description),
});
const kit = new ExtractKit({ document, plugins: [page] });

const results = await kit.extract("page");
```

This tries semantic HTML first and falls back to Readability if the first batch is empty. Markdown converts the chosen source’s HTML. The pipeline then appends the Open Graph description when available. You can also call `kit.extract(article)` by instance. To expose `"markdown"` as a public name, also register the `article` plugin with `new ExtractKit({ document, plugins: [article, page] })`.

## Results

`kit.extract(plugin)` and `kit.extract(name)` return a `Promise<readonly Extraction[]>`. Pass any reachable plugin instance or the name of an explicitly registered plugin. An empty array means the plugin found nothing. The promise rejects for an unregistered target, an extraction cycle, or a plugin error.

Check each result’s `kind` to determine how to use its `content`.

| `kind` | `content` |
| --- | --- |
| `text`, `html`, `markdown`, `json` | A string in the indicated format |
| `data` | A JavaScript value. `DataExtraction<T>` lets a plugin describe the shape of `content`, which defaults to `unknown`. |
| `image-url`, `audio-url`, `video-url` | A browser `URL` object. Read `content.href` for its string form. The result may also include a `mimetype` field. |
| `image-data`, `audio-data`, `video-data` | A browser `Blob` |

Each result can also carry a `source`. A named plugin fills in its configured name when a result has no source. Pipelines preserve the source of each result they forward. A converter such as Markdown creates a new result with its own name. Results can remain unattributed when every plugin involved is anonymous.

Import the `Extraction` type from `@ashtonmeuser/extract-kit` for the full union.

## Write a Plugin

A plugin factory returns a plain `Plugin` object. Annotate it with `PluginFactory` to type its options and execution context and check the results. Extend `PluginOptions` to add configuration alongside the optional `name`.

```ts
import type { PluginFactory, PluginOptions } from "@ashtonmeuser/extract-kit";

interface HeadingOptions extends PluginOptions {
  selector?: string;
}

export const headings: PluginFactory<HeadingOptions> = ({
  name = "headings",
  selector = "h2",
} = {}) => ({
  name,
  execute({ document }) {
    return Array.from(document.querySelectorAll(selector), (element) => ({
      kind: "text",
      content: element.textContent,
    }));
  },
});

const subtitles = headings();
const titles = headings({ name: "titles", selector: "h1" });
```

When any option is required, callers must pass the options argument. For a plugin with a required `source: Plugin`, return `dependencies: [source]` alongside `execute` and call `context.extract(source)` inside it. Dependencies can be shared or nested. The kit detects a cycle if execution returns to the same instance on the active chain of calls.

A name-only factory can use `PluginFactory` without a type argument. A plugin can omit `name` to stay anonymous. Its only required member is `execute(context)`, which may be synchronous or async. The context provides `document`, `url`, and `extract()`.
