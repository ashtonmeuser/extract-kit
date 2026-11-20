# meta-scraper

A browser scraper for extracting structured data, metadata, and article content from a DOM document. Register the plugins you need and call them by name. Each call returns an array of typed results, or `[]` when the plugin finds nothing.

## Basic use

```ts
import { MetaScraper } from "meta-scraper";
import { jsonLd, microdata } from "meta-scraper/plugins";

const scraper = new MetaScraper({ document, plugins: [jsonLd, microdata] });

for (const result of await scraper.scrape("json-ld")) {
  console.log(result.content);
}
```

## Included plugins

| Purpose | Plugin exports | Method names |
| --- | --- | --- |
| Structured data | `jsonLd`, `microdata` | `json-ld`, `microdata` |
| Open Graph metadata | `openGraph` | `openGraph` |
| Page HTML | `rawHtml`, `sanitizedHtml` | `raw-html`, `sanitized-html` |
| Article content | `extractus`, `readability`, `postlight`, `defuddle`, `defuddleKeepLowScoring` | Same as the exports |

Register `rawHtml` alongside `sanitizedHtml` or `extractus`. Both call `raw-html` internally.

## Write a plugin

Give the plugin a unique name and an `execute(scraper)` function that returns an array of results. The function can be async and can call other registered plugins with `scraper.scrape(name)`.

```ts
import type { Plugin } from "meta-scraper";

const pageTitle: Plugin = {
  name: "page-title",
  execute({ document }) {
    const title = document.title.trim();
    return title ? [{ kind: "text", content: title }] : [];
  },
};
```

Add `pageTitle` to the scraper's plugin list, then call `await scraper.scrape("page-title")`.
