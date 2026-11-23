import { expect, test } from "vitest";
import { openGraph } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("Open Graph returns the caption, metadata and image as distinct results", async () => {
  const kit = create(
    [openGraph],
    `
        <meta property="og:description" content="The observatory opens at noon.">
        <meta property="og:title" content="Observatory"><meta name="og:site_name" content="Observatory">
        <meta property="og:type" content="article"><meta property="og:image" content="https://example.com/observatory.jpg">`,
  );
  expect(await kit.extract("openGraph")).toStrictEqual([
    { kind: "text", content: "The observatory opens at noon." },
    {
      kind: "json",
      content: {
        title: "Observatory",
        siteName: "Observatory",
        type: "article",
      },
    },
    { kind: "image-url", content: "https://example.com/observatory.jpg" },
  ]);
});

test("Open Graph can return metadata or an image without a description", async () => {
  const title = '<meta property="og:title" content="Observatory">';
  const image =
    '<meta property="og:image" content="https://example.com/tour.jpg">';
  const metadata = { kind: "json", content: { title: "Observatory" } };
  const photo = { kind: "image-url", content: "https://example.com/tour.jpg" };
  expect(await create([openGraph], title).extract("openGraph")).toStrictEqual([
    metadata,
  ]);
  expect(await create([openGraph], image).extract("openGraph")).toStrictEqual([
    photo,
  ]);
  expect(
    await create([openGraph], title + image).extract("openGraph"),
  ).toStrictEqual([metadata, photo]);
});

test("openGraph returns no results without matching metadata", async () => {
  expect(await create([openGraph]).extract("openGraph")).toStrictEqual([]);
  const blank = create(
    [openGraph],
    '<meta property="og:description" content="   ">',
  );
  expect(await blank.extract("openGraph")).toStrictEqual([]);
});
