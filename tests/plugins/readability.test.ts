import { test } from "vitest";
import { readability } from "@ashtonmeuser/extract-kit/plugins";
import { expectSanitizedArticle } from "../fixtures.ts";

test("Readability returns sanitized article content and title", async () => {
  await expectSanitizedArticle(readability);
});
