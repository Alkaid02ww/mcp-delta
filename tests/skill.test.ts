import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const helper = "skills/mcp-delta/scripts/review.mjs";
test("portable skill agrees with CLI including redaction and line numbers", () => {
  const args = [
    "examples/after.json",
    "--base",
    "examples/before.json",
    "--lines",
    "--zh",
    "--json",
  ];
  const run = (script: string) =>
    spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  const result = run(helper);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, run("src/cli.ts").stdout);
  assert.deepEqual(
    JSON.parse(result.stdout).findings.map((f: { line: number }) => f.line),
    [3, 4, 5, 7, 8, 8],
  );
  assert.doesNotMatch(
    result.stdout,
    /GITHUB_TOKEN|example-only|proxy\.example/,
  );
});
test("helper runs outside the repo with local TOML, JSONC and invalid input", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "delta-skill-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(helper, join(dir, "review.mjs"));
  const run = (text: string) => {
    writeFileSync(join(dir, "配置 file.txt"), text);
    return spawnSync(
      process.execPath,
      [
        "review.mjs",
        "配置 file.txt",
        "--json",
        "--lines",
        "--fail-on",
        "never",
      ],
      { cwd: dir, encoding: "utf8" },
    );
  };
  const toml = run(
    '[mcp_servers.privateName]\ncommand="sample"\n[mcp_servers.privateName.env]\nTOKEN="privateValue"',
  );
  assert.equal(toml.status, 0);
  assert.equal(JSON.parse(toml.stdout).findings[0].rule, "KEY-01");
  assert.equal(JSON.parse(toml.stdout).findings[0].line, undefined);
  assert.doesNotMatch(toml.stdout, /privateName|privateValue/);
  const jsonc = run(
    '// Local only\n{"servers":{"private":{"command":"npx","args":["sample"],},}}',
  );
  assert.equal(JSON.parse(jsonc.stdout).findings[0].line, 2);
  const bad = run('{"servers":\n"privateName":}');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /line 2/);
  assert.doesNotMatch(bad.stdout + bad.stderr, /privateName/);
});
