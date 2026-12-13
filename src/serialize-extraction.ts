import type { Extraction } from "./extraction.ts";

export type SerializedExtraction<T extends Extraction = Extraction> =
  T extends Extraction
    ? Omit<T, "content"> & {
        readonly content: string;
      } & (T["content"] extends Blob ? { readonly mimetype?: string } : unknown)
    : never;

export function serializeExtraction<T extends Extraction>(
  extraction: T,
): Promise<SerializedExtraction<T>>;
export async function serializeExtraction(
  extraction: Extraction,
): Promise<SerializedExtraction> {
  const { kind, content } = extraction;
  let text: string;

  switch (kind) {
    case "image-url":
    case "audio-url":
    case "video-url":
      text = content.href;
      break;
    case "image-data":
    case "audio-data":
    case "video-data": {
      // Blob type is lost when its bytes become a base64 string.
      const mimetype = content.type;
      return {
        ...(mimetype && { mimetype }),
        ...extraction,
        content: await encodeBase64(content),
      };
    }
    case "data": {
      const json = JSON.stringify(content);
      if (json === undefined)
        throw new TypeError("Extraction data cannot be serialized as JSON");
      text = json;
      break;
    }
    default:
      text = content;
  }

  return { ...extraction, content: text };
}

function encodeBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        reject(new TypeError("Could not encode extraction Blob"));
        return;
      }
      resolve(dataUrl.slice(dataUrl.lastIndexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.onabort = () =>
      reject(new DOMException("Blob read aborted", "AbortError"));
    reader.readAsDataURL(blob);
  });
}
