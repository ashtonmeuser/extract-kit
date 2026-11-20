// Textual Data

export type JsonExtraction<T = unknown> = {
  kind: "json";
  content: T;
};

export type TextExtraction = {
  kind: "text";
  content: string;
};

export type HtmlExtraction = {
  kind: "html";
  content: string;
};

// Media URLs

export type ImageUrlExtraction = {
  kind: "image-url";
  mimetype?: string;
  content: string;
};

export type AudioUrlExtraction = {
  kind: "audio-url";
  mimetype?: string;
  content: string;
};

export type VideoUrlExtraction = {
  kind: "video-url";
  mimetype?: string;
  content: string;
};

// Media Data

export type ImageExtraction = {
  kind: "image-data";
  mimetype?: string;
  content: Blob;
};

export type AudioExtraction = {
  kind: "audio-data";
  mimetype?: string;
  content: Blob;
};

export type VideoExtraction = {
  kind: "video-data";
  mimetype?: string;
  content: Blob;
};

// Union Type

export type Extraction =
  | JsonExtraction
  | TextExtraction
  | HtmlExtraction
  | ImageUrlExtraction
  | AudioUrlExtraction
  | VideoUrlExtraction
  | ImageExtraction
  | AudioExtraction
  | VideoExtraction;
