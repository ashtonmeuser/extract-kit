import type { Extraction } from "./extraction.ts";

export interface PluginContext {
  readonly document: Document;
  readonly url: string;
  extract(target: string | Plugin): Promise<readonly Extraction[]>;
}

export interface Plugin {
  readonly name?: string;
  readonly dependencies?: readonly Plugin[];
  execute(
    context: PluginContext,
  ): readonly Extraction[] | Promise<readonly Extraction[]>;
}

export type PluginOptions = { name?: string };

export type PluginFactory<Options extends object & PluginOptions = {}> =
  {} extends Options
    ? (options?: Options & PluginOptions) => Plugin
    : (options: Options & PluginOptions) => Plugin;

/**
 * This guard catches JavaScript callers passing non-Plugin values and
 * TypeScript callers using `any` or an unchecked type assertion.
 */
export function isPlugin(value: unknown): value is Plugin {
  return (
    typeof value === "object" &&
    value !== null &&
    "execute" in value &&
    typeof value.execute === "function" &&
    (!("name" in value) ||
      value.name === undefined ||
      typeof value.name === "string")
  );
}
