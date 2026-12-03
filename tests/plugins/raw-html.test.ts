import { expect, test } from "vitest";
import { rawHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("rawHtml preserves the original markup", async () => {
  const html = "<script>hidden()</script><p>Visible.</p>";
  const source = rawHtml();
  const [raw] = await create([source], html).extract(source);
  expect(raw.kind).toBe("html");
  expect(raw.content).toMatch(/hidden\(\)/);
});
