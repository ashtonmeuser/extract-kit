// Base Type

interface BaseExtraction<K extends string, T> {
  readonly kind: K;
  readonly content: T;
  readonly source?: string;
}

// Textual Data

export type TextExtraction = BaseExtraction<"text", string>;

export type HtmlExtraction = BaseExtraction<"html", string>;

export type MarkdownExtraction = BaseExtraction<"markdown", string>;

// Structured Data

export type DataExtraction<T = unknown> = BaseExtraction<"data", T>;

export type JsonExtraction = BaseExtraction<"json", string>;

// Media

export type MediaKind = "image" | "audio" | "video";

export interface MediaExtraction extends BaseExtraction<"media", URL | Blob> {
  readonly mediaKind: MediaKind;
}

// Union Type

export type Extraction =
  | TextExtraction
  | HtmlExtraction
  | DataExtraction
  | JsonExtraction
  | MarkdownExtraction
  | MediaExtraction;
