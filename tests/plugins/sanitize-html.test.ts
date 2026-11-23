import { expect, test } from "vitest";
import { sanitizedHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("sanitizedHtml removes scripts and skips empty pages", async () => {
  const html = "<script>hidden()</script><p>Visible.</p>";
  const kit = create([sanitizedHtml], html);
  expect(await kit.extract("sanitizedHtml")).toStrictEqual([
    { kind: "html", content: "<p>Visible.</p>" },
  ]);
  expect(await create([sanitizedHtml]).extract("sanitizedHtml")).toStrictEqual(
    [],
  );
});

test("sanitizing preserves preformatted whitespace and still removes scripts", async () => {
  const pre = "<pre><code>a\n  <span>b</span>\t c</code></pre>";
  const kit = create(
    [sanitizedHtml],
    pre.replace("</code>", "<script>bad()</script></code>") +
      "<p>After   pre</p>",
  );
  expect(await kit.extract("sanitizedHtml")).toStrictEqual([
    { kind: "html", content: pre + "<p>After pre</p>" },
  ]);
});
