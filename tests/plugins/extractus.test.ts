import { expect, test } from "vitest";
import { extractus } from "@ashtonmeuser/extract-kit/plugins";
import { createKit, expectSanitizedArticle, url } from "../fixtures.ts";
import { ExtractKit } from "@ashtonmeuser/extract-kit";

const plugin = extractus();

test("Extractus returns sanitized article content, title and image", async () => {
  const results = await expectSanitizedArticle(plugin);
  expect(results.find((result) => result.kind === "media")).toStrictEqual({
    kind: "media",
    mediaKind: "image",
    source: "extractus",
    content: new URL("https://example.com/observatory.jpg"),
  });
});

test("Extractus returns no results for missing markup or a page without a readable article", async () => {
  const empty = new ExtractKit({
    document: document.implementation.createDocument(null, null),
    url,
    plugins: [plugin],
  });
  const caption = createKit(
    [plugin],
    "<html><head><title>Observatory</title></head><body><p>A short caption.</p></body></html>",
  );
  for (const kit of [empty, caption]) {
    expect(await kit.extract(plugin)).toStrictEqual([]);
  }
});

test("Extractus returns article HTML and metadata when there is no image", async () => {
  const paragraph =
    "The public observatory opens at noon and offers tours of the main telescope. ";
  const kit = createKit(
    [plugin],
    `
        <html><head><title>Observatory tours</title><meta name="author" content="Pat"></head>
        <body><article><p>${paragraph.repeat(10)}</p></article></body></html>`,
  );

  const results = await kit.extract(plugin);
  expect(results.map((result) => result.kind)).toStrictEqual(["html", "data"]);
  expect(results[0].kind).toBe("html");
  expect(results[0].content).toMatch(/offers tours of the main telescope/);
  const metadata = results[1].content;
  expect(metadata).toMatchObject({
    title: "Observatory tours",
    author: "Pat",
    description: expect.stringMatching(/public observatory opens at noon/),
  });
});
