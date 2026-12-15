import { media } from "@ashtonmeuser/extract-kit/plugins";
import { afterEach, expect, test, vi } from "vitest";
import { createKit } from "../fixtures.ts";

afterEach(() => vi.unstubAllGlobals());

test("media resolves and deduplicates HTML sources and discovers tracks without fetching", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const plugin = media();
  const kit = createKit(
    [plugin],
    `
      <base href="/assets/">
      <video>
        <source src="bread.mp4" type="video/mp4">
        <source src="bread.mp4">
        <source src="blob:https://example.com/local">
        <track kind="captions" src="en.vtt" srclang="en" label="English" default>
        <track kind="chapters" src="chapters.vtt">
      </video>
      <audio src="bread.mp3"></audio>
    `,
  );

  expect(await kit.extract(plugin)).toEqual([
    {
      kind: "media",
      mediaKind: "video",
      source: "media",
      content: new URL("https://example.com/assets/bread.mp4"),
    },
    {
      kind: "data",
      source: "media",
      content: {
        kind: "captions",
        url: "https://example.com/assets/en.vtt",
        language: "en",
        label: "English",
        default: true,
      },
    },
    {
      kind: "media",
      mediaKind: "audio",
      source: "media",
      content: new URL("https://example.com/assets/bread.mp3"),
    },
  ]);
  expect(fetch).not.toHaveBeenCalled();
});

test("media optionally fetches WebVTT and retains tracks when fetching fails", async () => {
  const text = "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nKnead the bread.\n";
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(text))
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(new Response("<html>Missing captions</html>"));
  vi.stubGlobal("fetch", fetch);
  const plugin = media({ fetchCaptions: true });
  const kit = createKit(
    [plugin],
    `<video>
      <track src="/en.vtt" srclang="en">
      <track src="/en.vtt" srclang="en" label="English">
      <track src="/fr.vtt" srclang="fr">
      <track src="/it.vtt" srclang="it">
    </video>`,
  );

  const results = await kit.extract(plugin);
  expect(results.map((result) => result.content)).toMatchObject([
    { kind: "subtitles", language: "en", text },
    { label: "English", text },
    { url: "https://example.com/fr.vtt", language: "fr" },
    { url: "https://example.com/it.vtt", language: "it" },
  ]);
  expect(results[2].content).not.toHaveProperty("text");
  expect(results[3].content).not.toHaveProperty("text");
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(fetch).toHaveBeenNthCalledWith(1, "https://example.com/en.vtt", {
    credentials: "omit",
  });
});
