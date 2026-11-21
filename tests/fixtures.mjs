import { DOMParser } from "linkedom";
import { MetaScraper } from "page-extract";

export const url = "https://example.com/observatory";

export function createScraper(plugins, body = "") {
    const document = new DOMParser().parseFromString(`<html><body>${body}</body></html>`, "text/html");
    return new MetaScraper({ document, url, plugins });
}
