import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { index: "src/index.ts", "plugins/index": "src/plugins/index.ts" },
  platform: "browser",
  target: "es2022",
  deps: { onlyBundle: false },
  dts: { typecheck: true },
});
