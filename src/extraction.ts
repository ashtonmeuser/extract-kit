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

// Media Data

export type ImageExtraction = BaseExtraction<"image-data", Blob>;

export type AudioExtraction = BaseExtraction<"audio-data", Blob>;

export type VideoExtraction = BaseExtraction<"video-data", Blob>;

// Media URLs

interface MediaUrlExtraction<K extends string> extends BaseExtraction<K, URL> {
  readonly mimetype?: string;
}

export type ImageUrlExtraction = MediaUrlExtraction<"image-url">;

export type AudioUrlExtraction = MediaUrlExtraction<"audio-url">;

export type VideoUrlExtraction = MediaUrlExtraction<"video-url">;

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
