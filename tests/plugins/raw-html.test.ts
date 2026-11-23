import { expect, test } from "vitest";
import { rawHtml } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("rawHtml preserves the original markup", async () => {
  const html = "<script>hidden()</script><p>Visible.</p>";
  const [raw] = await create([rawHtml], html).extract("rawHtml");
  expect(raw.kind).toBe("html");
  expect(raw.content).toMatch(/hidden\(\)/);
});
