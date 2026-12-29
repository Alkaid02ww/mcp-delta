import { readFileSync, writeFileSync } from "node:fs";
const read = (path) =>
  readFileSync(path === "MIT.txt" ? "LICENSE" : "dist/" + path, "utf8");
const svg = (name) =>
  "data:image/svg+xml;base64," +
  Buffer.from(read(name + ".svg")).toString("base64");
const policy = (inline) =>
  '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; script-src ' +
  (inline ? "'unsafe-inline'" : "'self'") +
  "; style-src " +
  (inline ? "'unsafe-inline'" : "'self'") +
  "; img-src 'self' data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'" +
  '">';
const html = read("index.html");
function asset(ext) {
  const path = html.match(
    new RegExp('"(\\./assets/[^"]+\\.' + ext + ')"'),
  )?.[1];
  if (!path) throw Error("Missing asset: " + ext);
  return read(path);
}
const js = asset("js")
  .replaceAll("./mark.svg", svg("mark"))
  .replaceAll(/<\/script/gi, "<\\/script");
const css = asset("css").replaceAll("../stack.svg", svg("stack"));
const licenses = [
  "OFL.txt",
  "lucide-LICENSE.txt",
  "smol-toml-LICENSE.txt",
  "jsonc-parser-LICENSE.txt",
  "MIT.txt",
]
  .map(read)
  .join("\n")
  .replaceAll("--", "- -");
const standalone = html
  .replace("<head>", "<head>" + policy(true))
  .replace("./mark.svg", svg("mark"))
  .replace(
    /<script [^>]+><\/script>/,
    () => '<script type="module">' + js + "</script>",
  )
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + css + "</style>");
writeFileSync(
  "dist/mcp-delta.html",
  standalone + "\n<!--\n" + licenses + "\n-->",
);
writeFileSync(
  "dist/index.html",
  html.replace("<head>", "<head>" + policy(false)),
);
writeFileSync("dist/.nojekyll", "");
