import {
  serializeExtraction,
  type SerializedExtraction,
} from "@ashtonmeuser/extract-kit";
import { expect, expectTypeOf, onTestFinished, test, vi } from "vitest";

test("preserves text, pre-encoded JSON, and provenance", async () => {
  const text = { kind: "markdown", content: "# Recipe", source: "" } as const;
  const json = { kind: "json", content: '{"servings": 4}' } as const;
  await expect(serializeExtraction(text)).resolves.toEqual(text);
  await expect(serializeExtraction(json)).resolves.toEqual(json);
});

test("serializes structured data using JSON.stringify", async () => {
  await expect(
    serializeExtraction({
      kind: "data",
      content: { servings: 4, ingredients: ["flour", "water"], note: null },
      source: "recipe",
    }),
  ).resolves.toEqual({
    kind: "data",
    content: '{"servings":4,"ingredients":["flour","water"],"note":null}',
    source: "recipe",
  });

  const cyclic: unknown[] = [];
  cyclic.push(cyclic);
  for (const content of [undefined, 1n, cyclic])
    await expect(
      serializeExtraction({ kind: "data", content }),
    ).rejects.toThrow(TypeError);
});

test("serializes media URLs and preserves advertised MIME types", async () => {
  const content = new URL("https://example.com/video.mp4");
  await expect(
    serializeExtraction({ kind: "video-url", content, mimetype: "video/mp4" }),
  ).resolves.toEqual({
    kind: "video-url",
    content: content.href,
    mimetype: "video/mp4",
  });
});

test("preserves additional fields and their types through serialization", async () => {
  const extraction = {
    kind: "video-url",
    content: new URL("https://example.com/video.mp4"),
    duration: 42,
  } as const;
  const result = await serializeExtraction(extraction);
  expect(result).toEqual({
    kind: "video-url",
    content: extraction.content.href,
    duration: 42,
  });
  expectTypeOf(result.duration).toEqualTypeOf<42>();
  expectTypeOf(result.content).toEqualTypeOf<string>();
  expectTypeOf<
    Extract<SerializedExtraction, { kind: "text" }>
  >().not.toHaveProperty("mimetype");
});

test("serializes blob bytes as base64 and carries the blob MIME type", async () => {
  const content = new Blob([new Uint8Array([0, 128, 255])], {
    type: "audio/ogg",
  });
  const result = await serializeExtraction({
    kind: "audio-data",
    content,
    source: "recorder",
  });
  expect(result).toEqual({
    kind: "audio-data",
    content: "AID/",
    source: "recorder",
    mimetype: "audio/ogg",
  });
  expectTypeOf(result.mimetype).toEqualTypeOf<string | undefined>();
  const explicit = await serializeExtraction({
    kind: "audio-data",
    content,
    mimetype: "application/ogg",
  } as const);
  expect(explicit.mimetype).toBe("application/ogg");
  expectTypeOf(explicit.mimetype).toEqualTypeOf<"application/ogg">();
  await expect(
    serializeExtraction({ kind: "image-data", content: new Blob() }),
  ).resolves.toEqual({ kind: "image-data", content: "" });
});

test("rejects a completed blob read without a string result", async () => {
  const result = vi
    .spyOn(FileReader.prototype, "result", "get")
    .mockReturnValue(new ArrayBuffer(0));
  onTestFinished(() => result.mockRestore());

  await expect(
    serializeExtraction({ kind: "image-data", content: new Blob() }),
  ).rejects.toThrow(new TypeError("Could not encode extraction Blob"));
});

test("rejects an aborted blob read with AbortError", async () => {
  const readAsDataURL = FileReader.prototype.readAsDataURL;
  const read = vi
    .spyOn(FileReader.prototype, "readAsDataURL")
    .mockImplementation(function (this: FileReader, blob) {
      readAsDataURL.call(this, blob);
      this.abort();
    });
  onTestFinished(() => read.mockRestore());

  const result = serializeExtraction({
    kind: "image-data",
    content: new Blob(),
  });
  await expect(result).rejects.toBeInstanceOf(DOMException);
  await expect(result).rejects.toMatchObject({
    name: "AbortError",
    message: "Blob read aborted",
  });
});
