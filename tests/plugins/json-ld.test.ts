import { expect, test } from "vitest";
import { jsonLd } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

const plugin = jsonLd();

test("JSON-LD returns each valid script as a parsed root, including arrays and unrelated nodes", async () => {
  const org = { "@type": "Organization", name: "Observatory" };
  const list = [{ "@type": "Person", name: "Pat" }];
  const html = [JSON.stringify(org), "{broken", JSON.stringify(list)]
    .map((text) => `<script type="application/ld+json">${text}</script>`)
    .join("");
  const kit = create([plugin], html);
  expect((await kit.extract(plugin)).map((r) => r.content)).toStrictEqual([
    org,
    list,
  ]);
});

test("JSON-LD reads scripts without serializing the page", async () => {
  const value = { "@type": "WebPage", name: "Visiting the observatory" };
  const kit = create(
    [plugin],
    `<script type="application/ld+json">${JSON.stringify(value)}</script>`,
  );
  Object.defineProperty(kit.document.documentElement, "outerHTML", {
    get() {
      throw new Error("unexpected serialization");
    },
  });
  expect(await kit.extract(plugin)).toStrictEqual([
    { kind: "data", source: "jsonLd", content: value },
  ]);
});

test("JSON-LD normalizes the media type and ignores other script types", async () => {
  const kit = create(
    [plugin],
    `<script type="application/json">{"ignored":true}</script>
     <script type=" Application/LD+JSON ; charset=utf-8">{"name":"Pat"}</script>`,
  );
  expect(await kit.extract(plugin)).toStrictEqual([
    { kind: "data", source: "jsonLd", content: { name: "Pat" } },
  ]);
});

test("jsonLd returns no results without matching metadata", async () => {
  expect(await create([plugin]).extract(plugin)).toStrictEqual([]);
});
