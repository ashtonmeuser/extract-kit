// Plugins load heavier dependencies lazily with `await import()` inside execute().
// This lets bundlers drop those dependencies along with unused plugins.
export { rawHtml } from "./raw-html.ts";
export { sanitizedHtml } from "./sanitize-html.ts";
export { jsonLd, microdata } from "./structured-data.ts";
export { openGraph } from "./open-graph.ts";
export { extractus } from "./extractus.ts";
export { readability } from "./readability.ts";
export { defuddle } from "./defuddle.ts";
export { markdown } from "./markdown.ts";
export { microformats } from "./microformats.ts";
export { semanticHtml } from "./semantic-html.ts";
export { pipeline, type PipelineStep } from "./pipeline.ts";
