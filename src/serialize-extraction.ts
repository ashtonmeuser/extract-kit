import type { Extraction } from "./extraction.ts";

export type SerializedExtraction<T extends Extraction = Extraction> =
  T extends Extraction
    ? Omit<T & Pick<Extraction, "source">, "content"> & {
        readonly content: string;
      }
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
    case "media":
      text = "href" in content ? content.href : await readDataUrl(content);
      break;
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

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        reject(new TypeError("Could not encode extraction Blob"));
        return;
      }
      resolve(dataUrl);
    };
    reader.onerror = () => reject(reader.error);
    reader.onabort = () =>
      reject(new DOMException("Blob read aborted", "AbortError"));
    reader.readAsDataURL(blob);
  });
}
