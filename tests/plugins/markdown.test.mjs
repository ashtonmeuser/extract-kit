import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { markdown } from "@ashtonmeuser/extract-kit/plugins/markdown";
import { semanticHtml } from "@ashtonmeuser/extract-kit/plugins/semantic-html";
import { createKit as create } from "../fixtures.mjs";

test("Markdown converts semantic HTML or a configured source", async t => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", { value: { DOMParser }, configurable: true });
    t.after(() => {
        if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
        else delete globalThis.window;
    });

    const html = `
        <nav>Navigation</nav><main><h1>Observatory</h1>
        <ul><li><a href="/visit">Visit</a></li></ul></main>`;
    const source = {
        name: "customHtml",
        execute: () => [
            { kind: "text", content: "Unrelated" },
            { kind: "html", content: "<p><strong>Tour</strong></p><script>tracking()</script>" },
            { kind: "html", content: "<p>  </p>" },
            { kind: "html", content: "<p>Open at noon</p>" },
        ],
    };
    const kit = create([
        semanticHtml, markdown, source,
        markdown.configure({ name: "tourMarkdown", source: "customHtml" }),
    ], html);
    assert.deepEqual(await kit.extract("markdown"), [{ kind: "markdown", content: "# Observatory\n\n-   [Visit](/visit)" }]);
    assert.deepEqual(await kit.extract("tourMarkdown"), [
        { kind: "markdown", content: "**Tour**" },
        { kind: "markdown", content: "Open at noon" },
    ]);
    assert.deepEqual(await create([markdown, semanticHtml], "<p>No landmark</p>").extract("markdown"), []);
});
