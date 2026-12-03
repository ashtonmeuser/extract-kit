import { expect, test } from "vitest";
import { defuddle } from "@ashtonmeuser/extract-kit/plugins";
import { createKit, expectSanitizedArticle } from "../fixtures.ts";

const plugin = defuddle();

test("Defuddle returns sanitized article content and title with either scoring configuration", async () => {
  await expectSanitizedArticle(plugin);
  await expectSanitizedArticle(defuddle({ keepLowScoring: true }));
});

test("a named Defuddle configuration retains blocks the default removes", async () => {
  const paragraph =
    "The entrance to the observatory faces west. Visitors can use the lower path to reach the main exhibit. ";
  const html = `<html><head><title>Visiting the observatory</title></head>
        <body><article><h1>Visiting the observatory</h1>
        <p>${paragraph.repeat(6)}</p>
        <div><a href="/map">Map of the grounds</a> <a href="/tickets">Tickets</a> <a href="/hours">Hours</a></div>
        <p>${paragraph.repeat(6)}</p></article></body></html>`;
  const defuddleAll = defuddle({
    name: "defuddleAll",
    keepLowScoring: true,
  });
  const kit = createKit([plugin, defuddleAll], html);

  const [filtered] = await kit.extract(plugin);
  const [retained] = await kit.extract(defuddleAll);
  expect(filtered.kind).toBe("html");
  expect(retained.kind).toBe("html");
  expect(filtered.content).not.toMatch(/Map of the grounds/);
  expect(retained.content).toMatch(/Map of the grounds/);
});
