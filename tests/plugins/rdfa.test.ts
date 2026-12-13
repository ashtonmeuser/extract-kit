import { rdfa } from "@ashtonmeuser/extract-kit/plugins";
import { expect, test } from "vitest";
import { createKit } from "../fixtures.ts";

test("RDFa returns serializable triples with resolved IRIs and literal metadata", async () => {
  const plugin = rdfa();
  const kit = createKit(
    [plugin],
    `
      <article prefix="schema: https://schema.org/" about="/bread">
        <span property="schema:name" lang="fr">Pain</span>
        <a property="schema:url" href="/recipes/bread">Recipe</a>
      </article>
    `,
  );

  expect(await kit.extract(plugin)).toEqual([
    {
      kind: "data",
      source: "rdfa",
      content: [
        {
          subject: {
            termType: "NamedNode",
            value: "https://example.com/bread",
          },
          predicate: {
            termType: "NamedNode",
            value: "https://schema.org/name",
          },
          object: {
            termType: "Literal",
            value: "Pain",
            language: "fr",
            datatype: "http://www.w3.org/1999/02/22-rdf-syntax-ns#langString",
            direction: "",
          },
        },
        {
          subject: {
            termType: "NamedNode",
            value: "https://example.com/bread",
          },
          predicate: { termType: "NamedNode", value: "https://schema.org/url" },
          object: {
            termType: "NamedNode",
            value: "https://example.com/recipes/bread",
          },
        },
      ],
    },
  ]);
  expect(
    await createKit([plugin], "<p>Plain page</p>").extract(plugin),
  ).toEqual([]);
});
