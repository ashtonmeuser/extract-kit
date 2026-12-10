import type { Extraction, JsonExtraction } from "@ashtonmeuser/extract-kit";
import { expectTypeOf, test } from "vitest";

test("extraction kinds determine the content type", () => {
  type TextKind = "text" | "html" | "markdown";
  type MediaUrlKind = "image-url" | "audio-url" | "video-url";
  type BinaryKind = "image-data" | "audio-data" | "video-data";
  type Content<Kind> = Extract<Extraction, { kind: Kind }>["content"];

  expectTypeOf<Extraction["kind"]>().toEqualTypeOf<
    TextKind | MediaUrlKind | BinaryKind | "json"
  >();
  expectTypeOf<Content<TextKind>>().toEqualTypeOf<string>();
  expectTypeOf<Content<MediaUrlKind>>().toEqualTypeOf<URL>();
  expectTypeOf<Content<BinaryKind>>().toEqualTypeOf<Blob>();
  expectTypeOf<Content<"json">>().toEqualTypeOf<unknown>();
});

test("JSON extractions preserve a plugin's payload type", () => {
  type Recipe = { title: string; servings: number };
  expectTypeOf<JsonExtraction<Recipe>["content"]>().toEqualTypeOf<Recipe>();
  expectTypeOf<JsonExtraction<Recipe>>().toExtend<Extraction>();
});
