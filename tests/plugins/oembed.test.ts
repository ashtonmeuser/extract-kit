import { oEmbed } from "@ashtonmeuser/extract-kit/plugins";
import { afterEach, expect, test, vi } from "vitest";
import { createKit, url } from "../fixtures.ts";

afterEach(() => vi.unstubAllGlobals());

test("oEmbed uses the advertised JSON endpoint without replacing its parameters", async () => {
  const content = {
    version: "1.0",
    type: "video",
    title: "Bread",
    html: "<iframe></iframe>",
  };
  const fetch = vi.fn().mockResolvedValue(Response.json(content));
  vi.stubGlobal("fetch", fetch);
  const plugin = oEmbed();
  const kit = createKit(
    [plugin],
    `<link rel="alternate" type="application/json+oembed"
      href="/embed?url=https%3A%2F%2Fexample.com%2Fbread&amp;format=json">`,
  );
  expect(await kit.extract(plugin)).toEqual([
    { kind: "data", source: "oEmbed", content },
  ]);
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    "https://example.com/embed?url=https%3A%2F%2Fexample.com%2Fbread&format=json",
    { credentials: "omit" },
  );
});

test("oEmbed tries XML after an invalid JSON response", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ title: "Unexpected response" }))
    .mockResolvedValueOnce(
      new Response(
        "<oembed><version>1.0</version><type>link</type><title>Bread</title></oembed>",
      ),
    );
  vi.stubGlobal("fetch", fetch);
  const plugin = oEmbed();
  const kit = createKit(
    [plugin],
    `
      <link rel="alternate" type="text/xml+oembed" href="/embed.xml">
      <link rel="alternate" type="application/json+oembed" href="/embed.json">
    `,
  );

  expect(await kit.extract(plugin)).toEqual([
    {
      kind: "data",
      source: "oEmbed",
      content: { version: "1.0", type: "link", title: "Bread" },
    },
  ]);
  expect(fetch).toHaveBeenNthCalledWith(
    1,
    `https://example.com/embed.json?url=${encodeURIComponent(url)}&format=json`,
    { credentials: "omit" },
  );
});

test("oEmbed skips invalid endpoints and returns no result when none respond", async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
  vi.stubGlobal("fetch", fetch);
  const plugin = oEmbed();
  const kit = createKit(
    [plugin],
    `
      <link rel="alternate" type="application/json+oembed" href="data:,{}">
      <link rel="alternate" type="application/json+oembed" href="/embed.json">
    `,
  );
  expect(await createKit([plugin]).extract(plugin)).toEqual([]);
  expect(await kit.extract(plugin)).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(1);
});
