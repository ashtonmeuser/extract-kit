import { expect, test } from "vitest";
import { rawHtml, markdown, pipeline } from "@ashtonmeuser/extract-kit/plugins";
import { createKit } from "./fixtures.ts";

test("factory defaults and explicit names resolve to their registered instances", async () => {
  const raw = rawHtml();
  const plugins = [
    raw,
    rawHtml({ name: "" }),
    markdown({ source: raw }),
    pipeline({ source: raw }),
  ];
  const kit = createKit(plugins, "<h1>Page</h1>");
  for (const [i, name] of ["rawHtml", "", "markdown", "pipeline"].entries()) {
    expect(await kit.extract(name)).toEqual(await kit.extract(plugins[i]));
  }
  await expect(kit.extract(rawHtml())).rejects.toThrow(
    "Unregistered plugin instance",
  );
});

test("anonymous groups can be registered or used as Markdown sources", async () => {
  const group = pipeline.all(pipeline.first(rawHtml()));
  const page = markdown({ source: group });
  const kit = createKit([group, page], "<h1>Page</h1>");
  expect(group.name).toBeUndefined();
  expect(await kit.extract(group)).toHaveLength(1);
  expect(await kit.extract(page)).toEqual([
    { kind: "markdown", source: "markdown", content: "# Page" },
  ]);
});

test("pipeline helpers are exposed through pipeline", async () => {
  const plugins = await import("@ashtonmeuser/extract-kit/plugins");
  for (const name of ["first", "all", "while", "if", "filter"] as const) {
    expect(plugins).not.toHaveProperty(name);
    expect(typeof pipeline[name]).toBe("function");
  }
});
