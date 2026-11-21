import assert from "node:assert/strict";
import test from "node:test";
import * as builtins from "@ashtonmeuser/extract-kit/plugins";

test("central and direct imports expose the same plugin objects", async () => {
    const modules = {
        "structured-data": ["jsonLd", "microdata"],
        "raw-html": ["rawHtml"],
        "sanitize-html": ["sanitizedHtml"],
        extractus: ["extractus"],
        "open-graph": ["openGraph"],
        readability: ["readability"],
        markdown: ["markdown"],
        microformats: ["microformats"],
        "semantic-html": ["semanticHtml"],
        defuddle: ["defuddle"],
        pipeline: ["pipeline"],
    };
    for (const [path, names] of Object.entries(modules)) {
        const exports = await import(`@ashtonmeuser/extract-kit/plugins/${path}`);
        assert.deepEqual(Object.keys(exports).sort(), names);
        for (const name of names) {
            assert.equal(exports[name], builtins[name]);
            assert.equal(exports[name].name, name);
            assert.equal(typeof exports[name].execute, "function");
        }
    }
});
