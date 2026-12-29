import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
const outDir = "skills/mcp-delta/scripts";
const notices = [
  "LICENSE",
  "public/smol-toml-LICENSE.txt",
  "public/jsonc-parser-LICENSE.txt",
]
  .map((file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n"))
  .join("\n");
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    target: "node22",
    minify: false,
    sourcemap: false,
    lib: { entry: "src/cli.ts", formats: ["es"], fileName: () => "review.mjs" },
    rolldownOptions: { external: [/^node:/] },
  },
});
const [chunk] = (Array.isArray(result) ? result[0] : result).output;
if (
  chunk.type !== "chunk" ||
  chunk.dynamicImports.length ||
  chunk.imports.some((name) => !name.startsWith("node:"))
)
  throw Error("Skill must be self-contained");
const banner =
  "// Built by scripts/build-skill.mjs from src/cli.ts.\n/*\n" +
  notices +
  "\n*/\n";
writeFileSync(
  outDir + "/review.mjs",
  banner + chunk.code.replace(/^#!.*\n/, "").replaceAll("\r\n", "\n"),
);
