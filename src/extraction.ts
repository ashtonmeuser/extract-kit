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

interface MediaExtraction<
  K extends string,
  T extends Blob | URL,
> extends BaseExtraction<K, T> {
  readonly mimetype?: string;
}

export type ImageExtraction = MediaExtraction<"image-data", Blob>;

export type AudioExtraction = MediaExtraction<"audio-data", Blob>;

export type VideoExtraction = MediaExtraction<"video-data", Blob>;

export type ImageUrlExtraction = MediaExtraction<"image-url", URL>;

export type AudioUrlExtraction = MediaExtraction<"audio-url", URL>;

export type VideoUrlExtraction = MediaExtraction<"video-url", URL>;

// Union Type

export type Extraction =
  | TextExtraction
  | HtmlExtraction
  | DataExtraction
  | JsonExtraction
  | MarkdownExtraction
  | ImageUrlExtraction
  | AudioUrlExtraction
  | VideoUrlExtraction
  | ImageExtraction
  | AudioExtraction
  | VideoExtraction;
