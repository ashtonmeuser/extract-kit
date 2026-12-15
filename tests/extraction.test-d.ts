import type {
  DataExtraction,
  Extraction,
  JsonExtraction,
  MediaExtraction,
  MediaKind,
} from "@ashtonmeuser/extract-kit";
import { expectTypeOf, test } from "vitest";

test("extraction kinds determine the content type", () => {
  type TextKind = "text" | "html" | "markdown" | "json";
  type Content<Kind> = Extract<Extraction, { kind: Kind }>["content"];

  expectTypeOf<Extraction["kind"]>().toEqualTypeOf<
    TextKind | "media" | "data"
  >();
  expectTypeOf<Content<TextKind>>().toEqualTypeOf<string>();
  expectTypeOf<Content<"media">>().toEqualTypeOf<URL | Blob>();
  expectTypeOf<MediaExtraction["mediaKind"]>().toEqualTypeOf<MediaKind>();
  expectTypeOf<MediaExtraction>().not.toHaveProperty("mimetype");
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
