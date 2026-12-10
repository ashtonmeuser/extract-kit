import { expect, test } from "vitest";
import { microformats } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

const plugin = microformats();

test("Microformats returns structured entries with nested authors and resolved links", async () => {
  const kit = create(
    [plugin],
    `
        <article class="h-entry">
          <h1 class="p-name">Observatory</h1>
          <a class="u-url" href="/visit">Visit</a>
          <span class="p-author h-card"><span class="p-name">Pat</span></span>
        </article>`,
  );
  const [result] = await kit.extract(plugin);
  expect(result.kind).toBe("data");
  expect(result.content).toStrictEqual({
    rels: {},
    "rel-urls": {},
    items: [
      {
        type: ["h-entry"],
        properties: {
          name: ["Observatory"],
          url: ["https://example.com/visit"],
          author: [
            { type: ["h-card"], properties: { name: ["Pat"] }, value: "Pat" },
          ],
        },
      },
    ],
  });
  expect(
    await create([plugin], "<p>Plain content</p>").extract(plugin),
  ).toStrictEqual([]);
});
