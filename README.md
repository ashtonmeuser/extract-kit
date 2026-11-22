# extract-kit

A browser toolkit for extracting structured data, metadata, and article content from a DOM document. Register the plugins you need and call them by name. Each call returns an array of typed results, or `[]` when the plugin finds nothing.

## Installation

Configure the `@ashtonmeuser` scope to use `https://npm.pkg.github.com` and authenticate with a GitHub credential that can read the package. Then run `pnpm add @ashtonmeuser/extract-kit`.

## Releases

To build locally, use Node 24.11 or later in the 24.x series, matching CI. Run `pnpm install` and `pnpm test` to build the browser modules and declarations and run the tests.

Set the version in `package.json`, commit it, and push the matching Git tag (for example, `v1.0.0`). GitHub Actions builds the package, runs the tests, and publishes it to GitHub Packages.

## Basic Use

```ts
import { ExtractKit } from "@ashtonmeuser/extract-kit";
import { jsonLd, microdata } from "@ashtonmeuser/extract-kit/plugins";

const kit = new ExtractKit({ document, plugins: [jsonLd, microdata] });

for (const result of await kit.extract("jsonLd")) {
  console.log(result.content);
}
```

An array of results is returned from `extract()`. Each result has a `kind` and `content`. A plugin can return several results of different kinds, such as article HTML and an image URL. In the example above, each `jsonLd` result has `kind: "json"` and its `content` is an already-parsed JSON value.

See [extraction.ts](src/extraction.ts) for possible result types.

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
