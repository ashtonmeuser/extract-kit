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

| Factory | Options | Description |
| --- | --- | --- |
| `jsonLd` | | One `data` result containing the parsed value of each valid JSON-LD script block. |
| `microdata` | | A `data` result for each top-level Microdata item. |
| `microformats` | | Microformats entries and link relations in a `data` result from [microformats-parser](https://github.com/microformats/microformats-parser). |
| `rdfa` | | One `data` result containing an array of `{ subject, predicate, object }` triples parsed with [RDFa Streaming Parser](https://github.com/rubensworks/rdfa-streaming-parser.js). Each term has `termType` and `value`. Literals also include `datatype` (an IRI), `language`, and `direction`. |
| `openGraph` | | A text description, metadata as a `data` result, and an image URL, depending on the tags present. |
| `metadata` | | One `data` object with the available string fields `title`, `description`, `canonicalUrl`, and `imageUrl`. Title, description, and image fall back independently from Open Graph to Twitter Cards to HTML. Canonical links take precedence over `og:url`. Relative URLs resolve against the document’s base URL. |
| `media` | `fetchCaptions?: boolean` | `media` results with HTTP(S) URLs from HTML audio and video elements, plus one `data` result per caption or subtitle track with `url`, `kind`, `default`, and optional `language` and `label`. With `fetchCaptions: true`, accessible WebVTT tracks include the raw file in `text`. Caption requests omit credentials and follow browser cross-origin rules. |
| `oEmbed` | | One `data` result with the first valid [oEmbed](https://oembed.com/) response from JSON or XML discovery links in the document head. Requests omit credentials and follow browser cross-origin rules. Treat any embed HTML as untrusted provider content. |
| `rawHtml` | | The full document HTML. |
| `sanitizedHtml` | | Page HTML cleaned with [sanitize-html]. |
| `semanticHtml` | | HTML from a single article or main region, cleaned with [sanitize-html]. |
| `readability` | | Article HTML extracted with [Mozilla Readability](https://github.com/mozilla/readability) and cleaned with [sanitize-html], plus a `data` result with the title when available. |
| `extractus` | | Article HTML extracted with [Extractus Article Extractor](https://github.com/extractus/article-extractor) and cleaned with [sanitize-html], plus metadata as a `data` result and an image URL when available. |
| `defuddle` | `keepLowScoring?: boolean` | Article HTML extracted with [Defuddle](https://github.com/kepano/defuddle) and cleaned with [sanitize-html], plus a `data` result with the title when available. Set `keepLowScoring` to `true` to retain low-scoring nodes. |
| `markdown` | `source: Plugin` | A `markdown` result for each source `html` result that [Turndown](https://github.com/mixmark-io/turndown) converts to nonempty Markdown. |
| `json` | `source: Plugin` | A `json` result for each `data` result from the source. |
| `pipeline` | `source: Plugin` | Creates a named pipeline from a named or anonymous plugin and returns its results. |

[sanitize-html]: https://github.com/apostrophecms/apostrophe/tree/main/packages/sanitize-html

## Pipelines

The `pipeline` plugin combines and transforms extraction results from other plugins. Each helper returns an anonymous (unnamed) plugin that you can pass to another helper or use as the `source` in `pipeline({ name, source })`.

- `pipeline.first(...sources)` tries each source in order and returns the entire first nonempty batch.
- `pipeline.all(...sources)` runs every source in order and combines their batches.
- `pipeline.while(...sources)` runs sources in order until the first empty batch. It returns all earlier results and skips the remaining sources.
- `pipeline.if(source, predicate, conditional)` runs `source` once and passes its entire batch, even when empty, to `predicate`. If the predicate returns `true`, it runs `conditional` and appends its results. Otherwise, it returns the original batch.
- `pipeline.filter(source, predicate)` keeps the results for which the predicate returns `true`. Put the filter inside `pipeline.first()` to let it fall through when a batch becomes empty.
- `pipeline.map(source, mapper)` returns one extraction per input result. To carry over fields such as `source`, include them in the returned extraction.
- `pipeline.reduce(source, reducer, initial?)` folds results into a single batch. The reducer receives the accumulator as its first argument and returns the next batch. The initial batch defaults to `[]` and is returned when the input is empty.

Callbacks run synchronously. The callbacks for `filter`, `map` and `reduce` receive the current result, its index, and the input batch in result order. Errors propagate to the caller by default.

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

`kit.extract(plugin)` and `kit.extract(name)` return a `Promise<readonly Extraction[]>`. Pass any reachable plugin instance or the name of an explicitly registered plugin. By default, an empty array means the plugin found nothing. The promise rejects for an unregistered target, an extraction cycle, or a plugin error.

Pass `true` as the optional second argument (`suppressErrors`, default `false`) to treat each failed extraction as an empty batch.

```ts
const results = await kit.extract("page", true);
```

The setting applies to this call and all its nested `context.extract()` calls. If a source fails, `pipeline.first()` tries the next source, `pipeline.all()` keeps the other sources’ results, and `pipeline.while()` stops and returns the results so far. Suppression also covers lookup errors and dependency cycles. Leave it off when diagnosing a pipeline. Invalid registrations still throw when constructing the kit.

Check each result’s `kind` to determine how to use its `content`.

| `kind` | Description |
| --- | --- |
| `text`, `html`, `markdown`, `json` | `content` is a string in the indicated format. |
| `data` | `content` is a JavaScript value. `DataExtraction<T>` lets a plugin describe the shape of `content`, which defaults to `unknown`. |
| `media` | `content` is a browser `URL` or `Blob`. Media results also include a `mediaKind` field of `image`, `audio`, or `video`. |

Each result can also carry a `source`. A named plugin fills in its configured name when a result has no source. Pipelines preserve the source of each result they forward. A converter such as Markdown creates a new result with its own name. Results can remain unattributed when every plugin involved is anonymous.

Import the `Extraction` type from `@ashtonmeuser/extract-kit` for the full union.

Use the async `serializeExtraction(result)` helper from `@ashtonmeuser/extract-kit` to pass results across a JSON boundary. `SerializedExtraction` preserves the fields of each extraction kind, including additional fields, and replaces `content` with a string. Text and JSON strings pass through. Media URLs become their `href`, and blobs become complete `data:` URIs such as `data:audio/ogg;base64,AAEC`. The helper serializes `data` values with `JSON.stringify`. Use JSON-compatible values for additional fields if you plan to encode the whole result as JSON. The helper rejects if the data cannot produce JSON text or a blob cannot be read.

```ts
import { serializeExtraction } from "@ashtonmeuser/extract-kit";

const results = await kit.extract("page");
const serialized = await Promise.all(results.map(serializeExtraction));
```

## Write a Plugin

A plugin factory returns a plain `Plugin` object. Annotate it with `PluginFactory` to type its options and execution context and check the results. Pass only the plugin’s own options as the type argument. `PluginFactory` adds the shared options from `PluginOptions`, including the optional `name`. If you declare `name` yourself, its type must be compatible with `string`.

```ts
import type { PluginFactory } from "@ashtonmeuser/extract-kit";

interface HeadingOptions {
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
