import type { JsonExtraction } from "../extraction.ts";
import {
  isPlugin,
  type Plugin,
  type PluginFactory,
  type PluginOptions,
} from "../plugin.ts";

type JsonOptions = PluginOptions & { source: Plugin };

export const json: PluginFactory<JsonOptions> = ({ name = "json", source }) => {
  if (!isPlugin(source))
    throw new TypeError("JSON requires a data source plugin");
  return {
    name,
    dependencies: [source],
    async execute(context) {
      const results = await context.extract(source);
      return results.flatMap<JsonExtraction>((result) => {
        if (result.kind !== "data") return [];
        const content = JSON.stringify(result.content);
        if (content === undefined)
          throw new TypeError("Extraction data cannot be serialized as JSON");
        return [{ kind: "json", content }];
      });
    },
  };
};
