import type { Extraction } from "./extraction.ts";

export type * from "./extraction.ts";

export interface PluginContext {
  readonly document: Document;
  readonly url: string;
  extract(target: string | Plugin): Promise<readonly Extraction[]>;
}

export interface Plugin {
  readonly name: string;
  execute(
    context: PluginContext,
  ): readonly Extraction[] | Promise<readonly Extraction[]>;
}

export interface ConfigurablePlugin<
  Options extends { name?: string },
> extends Plugin {
  configure(options: Options): Plugin;
}

export class ExtractKit implements PluginContext {
  readonly document: Document;
  readonly url: string;
  readonly #plugins = new Map<string, Plugin>();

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
      if (this.#plugins.has(plugin.name))
        throw new Error(`Duplicate plugin: ${plugin.name}`);
      this.#plugins.set(plugin.name, plugin);
    }
  }

  extract(target: string | Plugin) {
    return this.#execute(target, []);
  }

  async #execute(
    target: string | Plugin,
    parents: readonly string[],
  ): Promise<readonly Extraction[]> {
    const name = typeof target === "string" ? target : target.name;
    const plugin = this.#plugins.get(name);
    if (typeof target !== "string" && target !== plugin)
      throw new Error(`Unregistered plugin instance: ${name}`);
    if (!plugin) throw new Error(`Unknown extraction method: ${name}`);
    const path = [...parents, name];
    if (parents.includes(name))
      throw new Error(`Plugin dependency cycle: ${path.join(" → ")}`);

    // Each invocation gets its own dependency path, including concurrent calls.
    return plugin.execute({
      document: this.document,
      url: this.url,
      extract: (dependency) => this.#execute(dependency, path),
    });
  }
}
