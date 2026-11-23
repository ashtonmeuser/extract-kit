# extract-kit

A browser toolkit for extracting structured data, metadata, and article content from a DOM document. Register the plugins you need and call them by name. Each call returns an array of typed results, or `[]` when the plugin finds nothing.

## Installation

```sh
npm install @ashtonmeuser/extract-kit
```

## Quick start

To extract the main article as Markdown, register the HTML source and the Markdown converter. This example runs on a page containing `<main><h1>Observatory</h1><p>Open at noon.</p></main>`.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { markdown, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";

const kit = new ExtractKit({ document, plugins: [semanticHtml, markdown] });
const results = await kit.extract(markdown.name);
// [{ kind: "markdown", content: "# Observatory\n\nOpen at noon." }]
```

If the page has no unambiguous article or main region, this returns `[]`. For less structured pages, register `readability` and configure Markdown with `markdown.configure({ source: readability.name })`.

To read structured data, register the corresponding plugins and choose one by name.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { jsonLd, microdata } from "@ashtonmeuser/extract-kit/plugins";

const kit = new ExtractKit({ document, plugins: [jsonLd, microdata] });
for (const result of await kit.extract(jsonLd.name)) {
  console.log(result.content);
}
```

## Results

`ExtractKit.extract(name)` returns a `Promise<readonly Extraction[]>`. A plugin can return several kinds in one call. For example, `openGraph` can return a text description, JSON metadata, and an image URL. An empty array means the plugin found nothing. An unknown plugin name, a plugin dependency cycle, or a plugin error rejects the promise.

Check each result’s `kind` to determine how to use its `content`.

| `kind` | `content` |
| --- | --- |
| `text`, `html`, `markdown` | A string in the indicated format |
| `json` | A JSON value whose shape depends on the plugin, typed as `unknown` by default |
| `image-url`, `audio-url`, `video-url` | A URL string. The result may also include a `mimetype` field. |
| `image-data`, `audio-data`, `video-data` | A browser `Blob` |

Import the `Extraction` type from `@ashtonmeuser/extract-kit` for the full union.

## Included Plugins

Import built-in plugins by name from `@ashtonmeuser/extract-kit/plugins`. When upgrading from v1, use this entry point in place of individual plugin subpaths such as `@ashtonmeuser/extract-kit/plugins/readability`.

Plugin | Extracts | Required Plugins | Source
--- | --- | --- | ---
`jsonLd`, `microdata` | JSON-LD and Microdata | |
`openGraph` | Open Graph metadata | |
`microformats` | Microformats entries and link relations | | [`microformats-parser`](https://www.npmjs.com/package/microformats-parser)
`rawHtml` | Full page HTML | |
`sanitizedHtml` | Sanitized page HTML | | [`sanitize-html`](https://www.npmjs.com/package/sanitize-html)
`semanticHtml` | A single article or main region | |
`markdown` | Markdown from an HTML plugin | `semanticHtml` by default | [`turndown`](https://www.npmjs.com/package/turndown)
`extractus` | Article content | | [`@extractus/article-extractor`](https://www.npmjs.com/package/@extractus/article-extractor)
`readability` | Article content | | [`@mozilla/readability`](https://www.npmjs.com/package/@mozilla/readability)
`defuddle` | Article content | | [`defuddle`](https://www.npmjs.com/package/defuddle)
`pipeline` | Results from a plan of other plugins | Plugins named in the plan |

### Configuring Plugins

Call `configure(options)` before registering a plugin. A configured plugin uses the default name unless you pass a custom `name`. Use distinct names to register multiple configurations, then pass the registered name to `extract()`.

- `defuddle` removes low-scoring nodes by default. Set `keepLowScoring: true` to keep them.
- `markdown` uses `semanticHtml` by default. Set `source` to the name of another registered plugin that returns HTML.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { defuddle, markdown, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";

const kit = new ExtractKit({
  document,
  plugins: [
    semanticHtml,
    markdown,
    defuddle.configure({ keepLowScoring: true }),
    markdown.configure({ name: "defuddleMarkdown", source: "defuddle" }),
  ],
});

const pageMarkdown = await kit.extract("markdown");
const articleMarkdown = await kit.extract("defuddleMarkdown");
```

### Using the Pipeline Plugin

The `pipeline` plugin allows composing a plan of other plugins.

Set a plan with `pipeline.configure({ plan })`. The configured plugin uses the name `pipeline` unless you provide a custom `name`. Running it without a plan throws a configuration error. Nest `pipeline.first()` and `pipeline.all()` groups in any order. Each group runs its steps from left to right.

- `all()` runs every step and combines their results in order. Empty steps contribute nothing.
- `first()` stops at the first nonempty step and returns all its results. It returns `[]` if every step is empty.

Plugin errors propagate to the caller.

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { openGraph, pipeline, readability, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";

const myCustomPipeline = pipeline.configure({
  name: "myCustomPipeline",
  plan: pipeline.all(pipeline.first("semanticHtml", "readability"), "openGraph"),
});
const kit = new ExtractKit({
  document,
  plugins: [semanticHtml, openGraph, readability, myCustomPipeline],
});
const results = await kit.extract("myCustomPipeline");
```

## Write a Plugin

Give the plugin a unique name and an `execute(context)` function that returns an array of results. The `PluginContext` provides the document, its URL, and `context.extract(name)` to call other registered plugins. The function can be async.

```ts
import type { Plugin } from "@ashtonmeuser/extract-kit";

const pageTitle: Plugin = {
  name: "pageTitle",
  execute({ document }) {
    const title = document.title.trim();
    return title ? [{ kind: "text", content: title }] : [];
  },
};
```

Add `pageTitle` to the `plugins` array, then call `await kit.extract("pageTitle")`.

To accept configuration, use `ConfigurablePlugin<Options>` from `@ashtonmeuser/extract-kit` and include an optional `name` in your options type. Return a new `Plugin` from `configure(options)` with the selected name. Its `execute` method can close over the options.
