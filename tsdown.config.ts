import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/plugins/*.ts"],
  platform: "browser",
  target: "es2022",
  deps: { onlyBundle: false },
  dts: { typecheck: true },
});
