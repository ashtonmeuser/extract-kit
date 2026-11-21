import { DOMParser } from "linkedom";
import { ExtractKit } from "@ashtonmeuser/extract-kit";

export const url = "https://example.com/observatory";

export function createKit(plugins, body = "") {
    const document = new DOMParser().parseFromString(`<html><body>${body}</body></html>`, "text/html");
    return new ExtractKit({ document, url, plugins });
}
