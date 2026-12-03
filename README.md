# extract-kit

Extract article content, structured data, and metadata from a DOM document in the browser.

## Installation

```sh
npm install @ashtonmeuser/extract-kit
```

## Quick start

To extract an article as Markdown, give the converter an HTML source. You can also register a structured data plugin to read the same document.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { jsonLd, markdown, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";

const article = markdown({ source: semanticHtml() });
const kit = new ExtractKit({ document, plugins: [article, jsonLd()] });

const markdownResults = await kit.extract(article);
const structuredData = await kit.extract("jsonLd");
```

`semanticHtml()` looks for a single article or main region. If it finds none, Markdown returns `[]`. Use `markdown({ source: readability() })` for heuristic article extraction or `markdown({ source: rawHtml() })` to convert the full page.

Each factory call creates a distinct plugin. Keep its return value to call it by instance or share it as a dependency. Only named plugins listed directly in `plugins` are callable by string. In the example, `"markdown"` and `"jsonLd"` are public names. To expose a different name, pass it when creating the plugin, for example `jsonLd({ name: "linkedData" })`.

When parsing HTML fetched from another page, pass its final URL as `url` so plugins can resolve links against the source page.

## Built-in plugins

Import the factories you need from `@ashtonmeuser/extract-kit/plugins`.

| Factory | Extraction results |
| --- | --- |
| `jsonLd()` | One JSON result per valid JSON-LD script block |
| `microdata()` | A JSON result for each top-level Microdata item |
| `microformats()` | Microformats entries and link relations in a JSON result |
| `openGraph()` | A text description, JSON metadata, and an image URL, depending on the tags present |
| `rawHtml()` | The full document HTML |
| `sanitizedHtml()` | Sanitized page HTML |
| `semanticHtml()` | Sanitized HTML from a single article or main region |
| `readability()` | Article HTML extracted by Mozilla Readability and a title when available |
| `extractus()` | Article HTML and JSON metadata, plus an image URL when available |
| `defuddle()` | Article HTML and a title when available. Pass `{ keepLowScoring: true }` to retain low-scoring nodes. |
| `markdown({ source })` | A Markdown result for each HTML result that produces nonempty Markdown |
| `pipeline({ steps })` | The results of the supplied plugin or group, in order |

## Pipelines

Use `pipeline.first(...steps)` to try plugins in order and take the entire first nonempty batch. Use `pipeline.all(...steps)` to run every step in order and combine the batches. Groups are anonymous and can be nested. Errors propagate to the caller.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import {
  markdown,
  openGraph,
  pipeline,
  readability,
  semanticHtml,
} from "@ashtonmeuser/extract-kit/plugins";

const article = markdown({ source: pipeline.first(semanticHtml(), readability()) });
const page = pipeline({ name: "page", steps: pipeline.all(article, openGraph()) });
const kit = new ExtractKit({ document, plugins: [page] });

const results = await kit.extract("page");
```

This tries semantic HTML first and falls back to Readability if the first batch is empty. Markdown converts the chosen source’s HTML. The pipeline then appends any Open Graph results. You can also call `kit.extract(article)` by instance. To expose `"markdown"` as a public name, include `article` in the registration list.

## Results

`kit.extract(plugin)` and `kit.extract(name)` return a `Promise<readonly Extraction[]>`. Pass any reachable plugin instance or the name of an explicitly registered plugin. An empty array means the plugin found nothing. The promise rejects for an unregistered target, an extraction cycle, or a plugin error.

Check each result’s `kind` to determine how to use its `content`.

| `kind` | `content` |
| --- | --- |
| `text`, `html`, `markdown` | A string in the indicated format |
| `json` | A JSON value whose shape depends on the plugin, typed as `unknown` by default |
| `image-url`, `audio-url`, `video-url` | A URL string. The result may also include a `mimetype` field. |
| `image-data`, `audio-data`, `video-data` | A browser `Blob` |

Each result can also carry a `source`. A named plugin fills in its configured name when a result has no source. Pipelines preserve the source of each result they forward. A converter such as Markdown creates a new result with its own name. Results can remain unattributed when every step is anonymous.

Import the `Extraction` type from `@ashtonmeuser/extract-kit` for the full union.

## Write a Plugin

A factory returns a plain `Plugin` object. Annotate it with `PluginFactory` to type its options and execution context and check the results. Extend `PluginOptions` to add configuration alongside the optional `name`.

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
