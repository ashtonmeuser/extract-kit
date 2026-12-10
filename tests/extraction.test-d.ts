import type {
  DataExtraction,
  Extraction,
  JsonExtraction,
} from "@ashtonmeuser/extract-kit";
import { expectTypeOf, test } from "vitest";

test("extraction kinds determine the content type", () => {
  type TextKind = "text" | "html" | "markdown" | "json";
  type MediaUrlKind = "image-url" | "audio-url" | "video-url";
  type BinaryKind = "image-data" | "audio-data" | "video-data";
  type Content<Kind> = Extract<Extraction, { kind: Kind }>["content"];

  expectTypeOf<Extraction["kind"]>().toEqualTypeOf<
    TextKind | MediaUrlKind | BinaryKind | "data"
  >();
  expectTypeOf<Content<TextKind>>().toEqualTypeOf<string>();
  expectTypeOf<Content<MediaUrlKind>>().toEqualTypeOf<URL>();
  expectTypeOf<Content<BinaryKind>>().toEqualTypeOf<Blob>();
  expectTypeOf<Content<"data">>().toEqualTypeOf<unknown>();
});

test("data extractions preserve a plugin's payload type", () => {
  type Recipe = { title: string; servings: number };
  expectTypeOf<DataExtraction<Recipe>["content"]>().toEqualTypeOf<Recipe>();
  expectTypeOf<DataExtraction<Recipe>>().toExtend<Extraction>();
});

test("JSON extractions are the string-valued JSON variant", () => {
  expectTypeOf<JsonExtraction["content"]>().toEqualTypeOf<string>();
  expectTypeOf<JsonExtraction>().toEqualTypeOf<
    Extract<Extraction, { kind: "json" }>
  >();
});
