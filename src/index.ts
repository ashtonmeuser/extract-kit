import { isPlugin, type Plugin, type PluginContext } from "./plugin.ts";
import type { Extraction } from "./extraction.ts";

export type {
  Plugin,
  PluginContext,
  PluginOptions,
  PluginFactory,
} from "./plugin.ts";
export type * from "./extraction.ts";
export {
  serializeExtraction,
  type SerializedExtraction,
} from "./serialize-extraction.ts";

export class ExtractKit implements PluginContext {
  readonly document: Document;
  readonly url: string;
  readonly #named = new Map<string, Plugin>();
  readonly #steps = new Set<Plugin>();

  constructor({
    document,
    url = document.URL,
    plugins = [],
  }: {
    document: Document;
    url?: string;
    plugins?: readonly Plugin[];
  }) {
    this.document = document;
    this.url = url;
    for (const plugin of plugins) {
      if (!isPlugin(plugin))
        throw new TypeError("Expected an executable plugin");
      if (plugin.name !== undefined) {
        const registered = this.#named.get(plugin.name);
        if (registered && registered !== plugin)
          throw new Error(`Duplicate plugin: ${plugin.name}`);
        this.#named.set(plugin.name, plugin);
      }
      this.#steps.add(plugin);
    }

    // Set iteration visits newly discovered dependencies once, even in a cyclic graph.
    for (const step of this.#steps) {
      for (const dependency of step.dependencies ?? []) {
        if (!isPlugin(dependency))
          throw new TypeError("Expected an executable dependency");
        this.#steps.add(dependency);
      }
    }
  }

  extract(target: string | Plugin, suppressErrors = false) {
    return this.#extract(target, [], suppressErrors);
  }

  // Suppress at each call boundary so a failed dependency is an empty batch
  // for its caller and sibling steps can still run.
  #extract(
    target: string | Plugin,
    parents: readonly Plugin[],
    suppressErrors: boolean,
  ): Promise<readonly Extraction[]> {
    const results = this.#execute(target, parents, suppressErrors);
    return suppressErrors ? results.catch(() => []) : results;
  }

  async #execute(
    target: string | Plugin,
    parents: readonly Plugin[],
    suppressErrors: boolean,
  ): Promise<readonly Extraction[]> {
    const step = typeof target === "string" ? this.#named.get(target) : target;
    if (!step || !this.#steps.has(step)) {
      if (typeof target === "string")
        throw new Error(`Unknown extraction method: ${target}`);
      throw new Error(`Unregistered plugin instance: ${stepName(target)}`);
    }
    const path = [...parents, step];
    if (parents.includes(step))
      throw new Error(
        `Plugin dependency cycle: ${path.map(stepName).join(" → ")}`,
      );

    const results = await step.execute({
      document: this.document,
      url: this.url,
      extract: (dependency) => this.#extract(dependency, path, suppressErrors),
    });
    const source = step.name;
    if (source === undefined) return results;
    return results.map((result) =>
      result.source === undefined ? { ...result, source } : result,
    );
  }
}

function stepName(plugin: Plugin) {
  return plugin?.name ?? "(anonymous plugin)";
}
