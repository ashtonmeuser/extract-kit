# meta-scraper

A browser scraper for extracting structured data, metadata, and article content from a DOM document. Register the plugins you need and call them by name. Each call returns an array of typed results, or `[]` when the plugin finds nothing.

## Basic use

```ts
import { MetaScraper } from "meta-scraper";
import { jsonLd, microdata } from "meta-scraper/plugins";

const scraper = new MetaScraper({ document, plugins: [jsonLd, microdata] });

for (const result of await scraper.scrape("jsonLd")) {
  console.log(result.content);
}
```

## Included plugins

All built-in plugins are available from `meta-scraper/plugins`. HTML and article plugins load their parser and sanitizer dependencies when you run them. The table also lists direct import paths.

| Plugin | Import path | Extracts | Required plugins |
| --- | --- | --- | --- |
| `jsonLd`, `microdata` | `meta-scraper/plugins/structured-data` | JSON-LD and Microdata | — |
| `openGraph` | `meta-scraper/plugins/open-graph` | Open Graph metadata | — |
| `rawHtml` | `meta-scraper/plugins/raw-html` | Full page HTML | — |
| `sanitizedHtml` | `meta-scraper/plugins/sanitize-html` | Sanitized page HTML | `rawHtml` |
| `extractus` | `meta-scraper/plugins/extractus` | Article content | `rawHtml` |
| `readability` | `meta-scraper/plugins/readability` | Article content | — |
| `postlight` | `meta-scraper/plugins/postlight` | Article content | — |
| `defuddle`, `defuddleKeepLowScoring` | `meta-scraper/plugins/defuddle` | Article content | — |

Register `rawHtml` alongside `sanitizedHtml` or `extractus`. Both call `rawHtml` internally.

## Write a plugin

Give the plugin a unique name and an `execute(scraper)` function that returns an array of results. The function can be async and can call other registered plugins with `scraper.scrape(name)`.

```ts
import type { Plugin } from "meta-scraper";

const pageTitle: Plugin = {
  name: "pageTitle",
  execute({ document }) {
    const title = document.title.trim();
    return title ? [{ kind: "text", content: title }] : [];
  },
};
```

Add `pageTitle` to the scraper's plugin list, then call `await scraper.scrape("pageTitle")`.
