import { ExtractKit, type Plugin } from "@ashtonmeuser/extract-kit";

export const url = document.URL;

export function createKit(plugins: readonly Plugin[], html = "") {
  return new ExtractKit({
    document: new DOMParser().parseFromString(html, "text/html"),
    url,
    plugins,
  });
}
