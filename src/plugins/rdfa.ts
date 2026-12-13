import type { Quad, Term } from "@rdfjs/types";
import type { PluginFactory } from "../plugin.ts";

function serializeTerm(term: Term) {
  const { termType, value } = term;
  if (termType === "Literal") {
    const { language, datatype, direction } = term;
    return { termType, value, language, datatype: datatype.value, direction };
  }
  return { termType, value };
}

export const rdfa: PluginFactory = ({ name = "rdfa" } = {}) => ({
  name,
  async execute({ document, url }) {
    const html = document.documentElement?.outerHTML;
    if (!html) return [];

    const { RdfaParser } = await import("rdfa-streaming-parser");
    const parser = new RdfaParser({
      baseIRI: url,
      contentType: document.contentType,
    });
    const quads = await new Promise<Quad[]>((resolve, reject) => {
      const collected: Quad[] = [];
      parser.on("data", (quad: Quad) => collected.push(quad));
      parser.once("error", reject);
      parser.once("end", () => resolve(collected));
      parser.end(html);
    });
    const triples = quads.map(({ subject, predicate, object }) => ({
      subject: serializeTerm(subject),
      predicate: serializeTerm(predicate),
      object: serializeTerm(object),
    }));
    return triples.length ? [{ kind: "data", content: triples }] : [];
  },
});
