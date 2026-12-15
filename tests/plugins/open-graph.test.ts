import { expect, test } from "vitest";
import { openGraph } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

const plugin = openGraph();

test("Open Graph returns the caption, metadata and image as distinct results", async () => {
  const kit = create(
    [plugin],
    `
        <meta property="og:description" content="The observatory opens at noon.">
        <meta property="og:title" content="Observatory"><meta name="og:site_name" content="Observatory">
        <meta property="og:type" content="article"><meta property="og:image" content="https://example.com/observatory.jpg">`,
  );
  expect(await kit.extract(plugin)).toStrictEqual([
    {
      kind: "text",
      source: "openGraph",
      content: "The observatory opens at noon.",
    },
    {
      kind: "data",
      source: "openGraph",
      content: {
        title: "Observatory",
        siteName: "Observatory",
        type: "article",
      },
    },
    {
      kind: "media",
      mediaKind: "image",
      source: "openGraph",
      content: new URL("https://example.com/observatory.jpg"),
    },
  ]);
});

test("Open Graph can return metadata or an image without a description", async () => {
  const title = '<meta property="og:title" content="Observatory">';
  const image = '<meta property="og:image" content="/tour.jpg">';
  const metadata = {
    kind: "data",
    source: "openGraph",
    content: { title: "Observatory" },
  };
  const photo = {
    kind: "media",
    mediaKind: "image",
    source: "openGraph",
    content: new URL("https://example.com/tour.jpg"),
  };
  expect(await create([plugin], title).extract(plugin)).toStrictEqual([
    metadata,
  ]);
  expect(await create([plugin], image).extract(plugin)).toStrictEqual([photo]);
  expect(await create([plugin], title + image).extract(plugin)).toStrictEqual([
    metadata,
    photo,
  ]);
  const malformedImage = '<meta property="og:image" content="https://[">';
  expect(
    await create([plugin], title + malformedImage).extract(plugin),
  ).toStrictEqual([metadata]);
});

test("openGraph returns no results without matching metadata", async () => {
  expect(await create([plugin]).extract(plugin)).toStrictEqual([]);
  const blank = create(
    [plugin],
    '<meta property="og:description" content="   ">',
  );
  expect(await blank.extract(plugin)).toStrictEqual([]);
});
