// Base Type

interface BaseExtraction<K extends string, T> {
  readonly kind: K;
  readonly content: T;
}

// Textual Data

export type TextExtraction = BaseExtraction<"text", string>;

export type HtmlExtraction = BaseExtraction<"html", string>;

export type JsonExtraction<T = unknown> = BaseExtraction<"json", T>;

export type MarkdownExtraction = BaseExtraction<"markdown", string>;

// Media

interface MediaExtraction<K extends string, T> extends BaseExtraction<K, T> {
  readonly mimetype?: string;
};

export type ImageUrlExtraction = MediaExtraction<"image-url", string>;

export type AudioUrlExtraction = MediaExtraction<"audio-url", string>;

export type VideoUrlExtraction = MediaExtraction<"video-url", string>;

export type ImageExtraction = MediaExtraction<"image-data", Blob>;

export type AudioExtraction = MediaExtraction<"audio-data", Blob>;

export type VideoExtraction = MediaExtraction<"video-data", Blob>;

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
