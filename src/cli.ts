#!/usr/bin/env node
import { readFileSync, statSync } from "node:fs";
import { limit, review, report, sourceLocator, InputError } from "./core.ts";
import { levels, rules, type Level } from "./rules.ts";
const usage =
  "node " +
  (process.argv[1].endsWith(".mjs") ? "scripts/review.mjs" : "src/cli.ts") +
  " CURRENT [--base BEFORE] [--json] [--lines] [--zh] [--fail-on high|medium|low|never] [--new-only]";
function read(file: string) {
  if (!statSync(file).isFile() || statSync(file).size > limit) throw Error();
  return readFileSync(file, "utf8");
}
function run(args: string[]) {
  if (args.includes("--help")) {
    console.log(usage);
    return;
  }
  let base: string | undefined,
    threshold: Level | "never" = "high",
    json = false,
    lines = false,
    zh = false,
    newOnly = false;
  const path = args.shift();
  if (!path || path.startsWith("--")) throw Error();
  while (args.length) {
    switch (args.shift()) {
      case "--zh":
        zh = true;
        break;
      case "--lines":
        lines = true;
        break;
      case "--json":
        json = true;
        break;
      case "--new-only":
        newOnly = true;
        break;
      case "--base":
        base = args.shift();
        if (!base) throw Error();
        break;
      case "--fail-on":
        threshold = args.shift() as Level | "never";
        if (![...levels, "never"].includes(threshold)) throw Error();
        break;
      default:
        throw Error();
    }
  }
  if (newOnly && !base) throw Error();
  const text = read(path);
  const data = review(text, base ? read(base) : undefined);
  if (newOnly) data.findings = data.findings.filter((f) => f.fresh);
  const output = report(data, zh ? "zh" : "en");
  const locate = lines ? sourceLocator(text) : undefined;
  const findings = output.findings.map((f, i) => ({
    ...f,
    line: locate?.(data.findings[i])?.line,
  }));
  if (json) console.log(JSON.stringify({ ...output, findings }, null, 2));
  else {
    console.log("MCP Delta ·", findings.length, zh ? "项风险" : "findings");
    for (const f of findings)
      console.log(
        f.server + (f.line ? ":" + f.line : ""),
        f.severity,
        f.rule,
        f.title,
        "—",
        f.fix,
      );
  }
  if (threshold !== "never") {
    const rank = levels.indexOf(threshold);
    if (data.findings.some((f) => levels.indexOf(rules[f.id].level) <= rank))
      process.exitCode = 1;
  }
}
try {
  run(process.argv.slice(2));
} catch (e) {
  if (e instanceof InputError)
    console.error(
      e.side === "before" ? "Baseline" : "Current",
      e.line ? "line " + e.line : "",
      e.message,
    );
  else console.error("Invalid arguments or configuration. " + usage);
  process.exitCode = 2;
}
