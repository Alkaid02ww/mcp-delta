import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { review, report, limit } from "../src/core.ts";
import { rules } from "../src/rules.ts";
const from = (cfg: object) => JSON.stringify({ servers: { local: cfg } });
const ids = (cfg: object) => review(from(cfg)).findings.map((f) => f.id);
const before = readFileSync("examples/before.json", "utf8");
const after = readFileSync("examples/after.json", "utf8");
test("sample numbers and risk order", () => {
  const r = review(after, before);
  assert.deepEqual(
    r.findings.map((f) => f.id),
    ["FS-01", "KEY-01", "DB-01", "NET-01", "AUTH-01", "PKG-01"],
  );
  assert.deepEqual(
    r.servers.map((s) => s.change),
    ["modified", "modified", "modified", "same", "added", "added", "removed"],
  );
  assert.ok(r.findings.every((f) => f.fresh));
  assert.ok(review(after, after).findings.every((f) => !f.fresh));
});
test("VS Code JSONC, BOM, comments, trailing commas and URL strings", () => {
  assert.equal(
    review(
      '\ufeff{ // test\n "servers":{"name":{"url":"https://example.org/mcp",},},}',
    ).findings.length,
    0,
  );
});
test("Codex TOML with other settings and env", () => {
  const r = review(
    'model="test"\n[mcp_servers.x]\ncommand="uvx"\nargs=["demo==1.0.0"]\n[mcp_servers.x.env]\nAPI_KEY="test-only"',
  );
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].id, "KEY-01");
});
test("object order does not change a server, array order does", () => {
  assert.equal(
    review(from({ args: [], command: "a" }), from({ command: "a", args: [] }))
      .servers[0].change,
    "same",
  );
  assert.equal(
    review(from({ args: ["a", "b"] }), from({ args: ["b", "a"] })).servers[0]
      .change,
    "modified",
  );
});
test("only changed values are fresh", () => {
  const base = { command: "bash", env: { TOKEN: "first" } };
  const r = review(from({ ...base, env: { TOKEN: "second" } }), from(base));
  assert.deepEqual(
    r.findings.map((f) => f.fresh),
    [true, false],
  );
});
test("deleted entries stay visible without current alerts", () => {
  const r = review('{"servers":{}}', after);
  assert.equal(r.findings.length, 0);
  assert.ok(r.servers.every((s) => s.change === "removed"));
});
test("reference forms and local loopback", () => {
  assert.deepEqual(
    ids({
      url: "http://[::1]:3000/mcp",
      headers: { Authorization: "Bearer $" + "{input:password}" },
    }),
    [],
  );
  assert.deepEqual(
    ids({ url: "http://127.0.0.1:9000", env: { API_KEY: "$KEY" } }),
    [],
  );
  assert.deepEqual(ids({ url: "https://example.org/?api_key=demo" }), [
    "KEY-01",
  ]);
});
test("all rules have a positive example", () => {
  const samples = [
    { command: "docker", args: ["--privileged"] },
    { command: "pwsh" },
    {},
    { command: "demo", disabled: true },
  ];
  const seen = new Set([
    ...samples.flatMap(ids),
    ...review(after, before).findings.map((f) => f.id),
    ...review(
      from({ url: "https://new.example" }),
      from({ url: "https://old.example" }),
    ).findings.map((f) => f.id),
  ]);
  assert.deepEqual([...seen].sort(), Object.keys(rules).sort());
});
test("Windows filesystem roots and pinned packages", () => {
  assert.deepEqual(
    ids({
      command: "npx.cmd",
      args: ["-y", "@example/filesystem@1.0.1", "C:\\"],
    }),
    ["FS-01"],
  );
  assert.deepEqual(
    ids({
      command: "npx",
      args: ["-y", "@example/filesystem@1.0.1", "C:\\projects\\demo"],
    }),
    [],
  );
});
test("reject ambiguous, malformed and oversized input", () => {
  for (const raw of [
    "",
    "[]",
    "{}",
    "{bad",
    '{"mcpServers":{},"servers":{}}',
    '{"servers":{"x":{},"x":{}}}',
    from({ args: 42 }),
    from({ headers: [] }),
    from({ command: 3 }),
    "a".repeat(limit + 1),
  ])
    assert.throws(() => review(raw));
});
test("untrusted strings and unusual keys never appear in reports", () => {
  const r = review(
    '{"servers":{"__proto__":{"command":"example-private","env":{"SECRET_PRIVATE":"never-echo"}}}}',
  );
  assert.equal(r.servers[0].name, "__proto__");
  for (const lang of ["zh", "en"] as const)
    assert.doesNotMatch(
      JSON.stringify(report(r, lang)),
      /PRIVATE|__proto__|never-echo|example-private/,
    );
});
test("CLI returns documented status and redacted JSON", () => {
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ["src/cli.ts", ...args], { encoding: "utf8" });
  const fail = run("examples/after.json", "--json");
  assert.equal(fail.status, 1);
  assert.equal(JSON.parse(fail.stdout).findings.length, 6);
  assert.doesNotMatch(
    fail.stdout,
    /example-only|github|workspace.docs.private/,
  );
  assert.equal(
    run("examples/after.json", "--base", "examples/after.json", "--new-only")
      .status,
    0,
  );
  assert.equal(run("examples/after.json", "--fail-on", "never").status, 0);
  assert.equal(run("examples/after.json", "--new-only").status, 2);
  assert.equal(run("missing.json").status, 2);
});
import { locate, markdown, InputError } from "../src/core.ts";
test("recheck counts cleared rules only on retained servers", () => {
  const r = review(before, after);
  assert.deepEqual(
    r.cleared.map((f) => f.id),
    ["FS-01", "KEY-01", "DB-01"],
  );
  assert.equal(r.findings.length, 0);
  assert.equal(r.servers.filter((s) => s.change === "removed").length, 2);
  assert.ok(!markdown(r).includes("github"));
  assert.doesNotMatch(
    JSON.stringify(report(r)),
    /GITHUB_TOKEN|example-only|postgres/,
  );
});
test("reordering a risky argument does not count as a fix", () => {
  const a = from({ command: "filesystem", args: ["/"] });
  const b = from({ command: "filesystem", args: ["/docs", "/"] });
  assert.equal(review(b, a).cleared.length, 0);
});
test("locate picks the exact array element even with JSONC comments", () => {
  const text =
    '// sample\n{"servers":{"a":{"command":"filesystem","args":["docs","/"]}}}';
  const where = locate(text, review(text).findings[0])!;
  assert.equal(where.line, 2);
  assert.equal(text.slice(where.start, where.end), '"/"');
});
test("error identifies the correct side and line without echoing input", () => {
  for (const [raw, line] of [
    ['{\n "servers": }', 2],
    ["[mcp_servers.demo]\ncommand=", 2],
  ] as const)
    assert.throws(
      () => review(after, raw),
      (e) => e instanceof InputError && e.side === "before" && e.line === line,
    );
});
test("flag and value pairs, with multiple matches and non-secret token counts", () => {
  assert.deepEqual(
    ids({
      command: "tool",
      args: ["--token", "demo", "--secret=demo"],
      env: { MAX_TOKENS: "420", TOKEN_FILE: "path" },
    }),
    ["KEY-01", "KEY-01"],
  );
});
test("both language reports exclude identifiers, values and paths", () => {
  const r = review(
    from({ command: "private-launcher", env: { SECRET_PRIVATE: "raw-value" } }),
  );
  for (const lang of ["zh", "en"] as const)
    assert.doesNotMatch(
      markdown(r, lang),
      /private-launcher|SECRET_PRIVATE|raw-value|local/,
    );
});
