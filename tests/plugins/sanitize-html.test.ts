import { expect, test } from "vitest";
import { sanitizedHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

const plugin = sanitizedHtml();

test("sanitizedHtml removes scripts and skips empty pages", async () => {
  const html = "<script>hidden()</script><p>Visible.</p>";
  const kit = create([plugin], html);
  expect(await kit.extract(plugin)).toStrictEqual([
    { kind: "html", source: "sanitizedHtml", content: "<p>Visible.</p>" },
  ]);
  expect(await create([plugin]).extract(plugin)).toStrictEqual([]);
});

test("sanitizing preserves preformatted whitespace and still removes scripts", async () => {
  const pre = "<pre><code>a\n  <span>b</span>\t c</code></pre>";
  const kit = create(
    [plugin],
    pre.replace("</code>", "<script>bad()</script></code>") +
      "<p>After   pre</p>",
  );
  expect(await kit.extract(plugin)).toStrictEqual([
    {
      kind: "html",
      source: "sanitizedHtml",
      content: pre + "<p>After pre</p>",
    },
  ]);
});
