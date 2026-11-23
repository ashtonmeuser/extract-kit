import type { Plugin } from "@ashtonmeuser/extract-kit";
import { expect, test } from "vitest";
import { markdown, semanticHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("Markdown converts semantic HTML or a configured source", async () => {
  const html = `
        <nav>Navigation</nav><main><h1>Observatory</h1>
        <ul><li><a href="/visit">Visit</a></li></ul></main>`;
  const source: Plugin = {
    name: "customHtml",
    execute: () => [
      { kind: "text", content: "Unrelated" },
      {
        kind: "html",
        content: "<p><strong>Tour</strong></p><script>tracking()</script>",
      },
      { kind: "html", content: "<p>  </p>" },
      { kind: "html", content: "<p>Open at noon</p>" },
    ],
  };
  const tourMarkdown = markdown.configure({ name: "tourMarkdown", source });
  const namedSource = markdown.configure({
    name: "namedSource",
    source: "customHtml",
  });
  const kit = create(
    [semanticHtml, markdown, source, tourMarkdown, namedSource],
    html,
  );
  expect(await kit.extract(markdown)).toStrictEqual([
    { kind: "markdown", content: "# Observatory\n\n-   [Visit](/visit)" },
  ]);
  const tourResults = await kit.extract(tourMarkdown);
  expect(tourResults).toStrictEqual([
    { kind: "markdown", content: "**Tour**" },
    { kind: "markdown", content: "Open at noon" },
  ]);
  expect(await kit.extract(namedSource)).toStrictEqual(tourResults);
  expect(
    await create([markdown, semanticHtml], "<p>No landmark</p>").extract(
      markdown,
    ),
  ).toStrictEqual([]);
});

test("article Markdown preserves indentation in fenced code", async () => {
  const kit = create(
    [semanticHtml, markdown],
    "<main><pre><code>a\n  b</code></pre></main>",
  );
  expect(await kit.extract(markdown)).toStrictEqual([
    { kind: "markdown", content: "```\na\n  b\n```" },
  ]);
});
