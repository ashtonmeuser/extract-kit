# page-extract

A browser scraper for extracting structured data, metadata, and article content from a DOM document. Register the plugins you need and call them by name. Each call returns an array of typed results, or `[]` when the plugin finds nothing.

## Basic use

```ts
import { MetaScraper } from "page-extract";
import { jsonLd, microdata } from "page-extract/plugins";

const scraper = new MetaScraper({ document, plugins: [jsonLd, microdata] });

for (const result of await scraper.scrape("jsonLd")) {
  console.log(result.content);
}
```

## Included plugins

All built-in plugins are available from `page-extract/plugins`.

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
`postlight` | Article content | | [`@postlight/parser`](https://www.npmjs.com/package/@postlight/parser)
`defuddle` | Article content | | [`defuddle`](https://www.npmjs.com/package/defuddle)

Defuddle removes low-scoring nodes by default. Use `defuddle.configure({ keepLowScoring: true })` to keep them.

Markdown uses `semanticHtml` by default. Use `markdown.configure({ source })` to select another HTML plugin. Both plugins accept an optional `name` so you can register multiple configurations together.

```ts
import { MetaScraper } from "page-extract";
import { markdown, readability, semanticHtml } from "page-extract/plugins";

const scraper = new MetaScraper({
  document,
  plugins: [
    semanticHtml,
    readability,
    markdown,
    markdown.configure({ name: "articleMarkdown", source: "readability" }),
  ],
});
const results = await scraper.scrape("articleMarkdown");
```

## Write a plugin

Give the plugin a unique name and an `execute(scraper)` function that returns an array of results. The function can be async and can call other registered plugins with `scraper.scrape(name)`.

```ts
import type { Plugin } from "page-extract";

const pageTitle: Plugin = {
  name: "pageTitle",
  execute({ document }) {
    const title = document.title.trim();
    return title ? [{ kind: "text", content: title }] : [];
  },
};
```

Add `pageTitle` to the scraper's plugin list, then call `await scraper.scrape("pageTitle")`.
