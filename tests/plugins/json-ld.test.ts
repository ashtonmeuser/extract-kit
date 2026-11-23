import { expect, test } from "vitest";
import { jsonLd } from "@ashtonmeuser/extract-kit/plugins";
import { createKit as create } from "../fixtures.ts";

test("JSON-LD returns each valid script as a parsed root, including arrays and unrelated nodes", async () => {
  const org = { "@type": "Organization", name: "Observatory" };
  const list = [{ "@type": "Person", name: "Pat" }];
  const html = [JSON.stringify(org), "{broken", JSON.stringify(list)]
    .map((text) => `<script type="application/ld+json">${text}</script>`)
    .join("");
  const kit = create([jsonLd], html);
  expect((await kit.extract("jsonLd")).map((r) => r.content)).toStrictEqual([
    org,
    list,
  ]);
});

test("JSON-LD reads scripts without serializing the page", async () => {
  const value = { "@type": "WebPage", name: "Visiting the observatory" };
  const kit = create(
    [jsonLd],
    `<script type="application/ld+json">${JSON.stringify(value)}</script>`,
  );
  Object.defineProperty(kit.document.documentElement, "outerHTML", {
    get() {
      throw new Error("unexpected serialization");
    },
  });
  expect(await kit.extract("jsonLd")).toStrictEqual([
    { kind: "json", content: value },
  ]);
});

test("jsonLd returns no results without matching metadata", async () => {
  expect(await create([jsonLd]).extract("jsonLd")).toStrictEqual([]);
});
