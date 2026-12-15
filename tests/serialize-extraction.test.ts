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

test("serializes media URLs as their URI strings", async () => {
  for (const uri of [
    "https://example.com/image.png",
    "data:image/png;base64,AAEC",
  ]) {
    const result = await serializeExtraction({
      kind: "media",
      mediaKind: "image",
      content: new URL(uri),
    });
    expect(result).toEqual({ kind: "media", mediaKind: "image", content: uri });
    expectTypeOf(result.kind).toEqualTypeOf<"media">();
    expectTypeOf(result.mediaKind).toEqualTypeOf<"image">();
  }
});

test("preserves additional fields and their types through serialization", async () => {
  const extraction = {
    kind: "media",
    mediaKind: "video",
    content: new URL("https://example.com/video.mp4"),
    duration: 42,
  } as const;
  const result = await serializeExtraction(extraction);
  expect(result).toEqual({
    kind: "media",
    mediaKind: "video",
    content: extraction.content.href,
    duration: 42,
  });
  expectTypeOf(result.duration).toEqualTypeOf<42>();
  expectTypeOf(result.content).toEqualTypeOf<string>();
  expectTypeOf<
    Extract<SerializedExtraction, { kind: "media" }>
  >().not.toHaveProperty("mimetype");
  expectTypeOf<
    Extract<SerializedExtraction, { kind: "text" }>
  >().not.toHaveProperty("mediaKind");
});

test("serializes a Blob as a data URI with its MIME type", async () => {
  const content = new Blob([new Uint8Array([0, 128, 255])], {
    type: "audio/ogg",
  });
  const result = await serializeExtraction({
    kind: "media",
    mediaKind: "audio",
    content,
    source: "recorder",
  });
  expect(result).toEqual({
    kind: "media",
    mediaKind: "audio",
    content: "data:audio/ogg;base64,AID/",
    source: "recorder",
  });
  await expect(
    serializeExtraction({
      kind: "media",
      mediaKind: "image",
      content: new Blob(),
    }),
  ).resolves.toEqual({
    kind: "media",
    mediaKind: "image",
    content: "data:application/octet-stream;base64,",
  });
});

test("rejects a completed blob read without a string result", async () => {
  const result = vi
    .spyOn(FileReader.prototype, "result", "get")
    .mockReturnValue(new ArrayBuffer(0));
  onTestFinished(() => result.mockRestore());

  await expect(
    serializeExtraction({
      kind: "media",
      mediaKind: "image",
      content: new Blob(),
    }),
  ).rejects.toThrow(new TypeError("Could not encode extraction Blob"));
});

test("rejects with the FileReader error when a blob read fails", async () => {
  const error = new DOMException("Could not read blob", "NotReadableError");
  const readerError = vi
    .spyOn(FileReader.prototype, "error", "get")
    .mockReturnValue(error);
  const read = vi
    .spyOn(FileReader.prototype, "readAsDataURL")
    .mockImplementation(function (this: FileReader) {
      this.dispatchEvent(new ProgressEvent("error"));
    });
  onTestFinished(() => {
    read.mockRestore();
    readerError.mockRestore();
  });

  await expect(
    serializeExtraction({
      kind: "media",
      mediaKind: "image",
      content: new Blob(),
    }),
  ).rejects.toBe(error);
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
    kind: "media",
    mediaKind: "image",
    content: new Blob(),
  });
  await expect(result).rejects.toBeInstanceOf(DOMException);
  await expect(result).rejects.toMatchObject({
    name: "AbortError",
    message: "Blob read aborted",
  });
});
