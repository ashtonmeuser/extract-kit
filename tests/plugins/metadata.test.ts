import { metadata } from "@ashtonmeuser/extract-kit/plugins";
import { expect, test } from "vitest";
import { createKit } from "../fixtures.ts";

test("page metadata falls back field by field and resolves URLs", async () => {
  const plugin = metadata({ name: "preview" });
  const kit = createKit(
    [plugin],
    `
      <base href="/articles/">
      <title>HTML title</title>
      <meta property="og:title" content="Open Graph title">
      <meta property="og:description" content=" ">
      <meta name="twitter:description" content="Card description">
      <meta name="description" content="HTML description">
      <meta property="og:url" content="/alternate">
      <link rel="canonical" href="bread">
      <meta property="og:image" content="javascript:void(0)">
      <meta name="twitter:image" content="bread.jpg">
    `,
  );

  expect(await kit.extract("preview")).toEqual([
    {
      kind: "data",
      source: "preview",
      content: {
        title: "Open Graph title",
        description: "Card description",
        canonicalUrl: "https://example.com/articles/bread",
        imageUrl: "https://example.com/articles/bread.jpg",
      },
    },
  ]);
});

test("page metadata uses plain HTML and skips empty documents", async () => {
  const plugin = metadata();
  const kit = createKit(
    [plugin],
    '<title>Bread</title><meta name="description" content="A recipe">',
  );
  expect(await kit.extract("metadata")).toEqual([
    {
      kind: "data",
      source: "metadata",
      content: { title: "Bread", description: "A recipe" },
    },
  ]);
  expect(await createKit([plugin]).extract(plugin)).toEqual([]);
});
