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

export type JsonExtraction<T = unknown> = BaseExtraction<"json", T>;

// Media Data

export type ImageExtraction = BaseExtraction<"image-data", Blob>;

export type AudioExtraction = BaseExtraction<"audio-data", Blob>;

export type VideoExtraction = BaseExtraction<"video-data", Blob>;

// Media URLs

interface MediaUrlExtraction<K extends string, T> extends BaseExtraction<K, T> {
  readonly mimetype?: string;
}

export type ImageUrlExtraction = MediaUrlExtraction<"image-url", string>;

export type AudioUrlExtraction = MediaUrlExtraction<"audio-url", string>;

export type VideoUrlExtraction = MediaUrlExtraction<"video-url", string>;

// Union Type

export type Extraction =
  | TextExtraction
  | HtmlExtraction
  | JsonExtraction
  | MarkdownExtraction
  | ImageUrlExtraction
  | AudioUrlExtraction
  | VideoUrlExtraction
  | ImageExtraction
  | AudioExtraction
  | VideoExtraction;
