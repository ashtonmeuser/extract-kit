import type { TestContext } from "node:test";
import { DOMParser, parseHTML } from "linkedom";
import { ExtractKit, type Plugin } from "@ashtonmeuser/extract-kit";

export const url = "https://example.com/observatory";

export function createKit(plugins: readonly Plugin[], body = "") {
  const { document } = parseHTML(`<html><body>${body}</body></html>`);
  return new ExtractKit({ document, url, plugins });
}

export function installDOMParser(t: TestContext) {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    value: { DOMParser },
    configurable: true,
  });
  t.after(() => {
    if (previousWindow)
      Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  });
}
