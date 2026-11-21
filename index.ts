import type { Extraction } from "./extraction.js";

export type * from "./extraction.js";

export interface Scraper {
  readonly document: Document;
  readonly url: string;
  scrape(method: string): Promise<readonly Extraction[]>;
}

export interface Plugin {
  readonly name: string;
  execute(
    scraper: Scraper,
  ): readonly Extraction[] | Promise<readonly Extraction[]>;
}

export interface ConfigurablePlugin<Options extends { name?: string }> extends Plugin {
  configure(options: Options): Plugin;
}

export class MetaScraper implements Scraper {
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

  scrape(method: string) {
    return this.#execute(method, []);
  }

  async #execute(
    method: string,
    parents: readonly string[],
  ): Promise<readonly Extraction[]> {
    const plugin = this.#plugins.get(method);
    if (!plugin) throw new Error(`Unknown extraction method: ${method}`);
    const path = [...parents, method];
    if (parents.includes(method))
      throw new Error(`Plugin dependency cycle: ${path.join(" → ")}`);

    // Each invocation gets its own dependency path, including concurrent calls.
    return plugin.execute({
      document: this.document,
      url: this.url,
      scrape: (dependency) => this.#execute(dependency, path),
    });
  }
}
