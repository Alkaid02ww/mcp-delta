import { parse as toml } from "smol-toml";
import {
  parseTree,
  getNodeValue,
  type ParseError,
  type Node,
} from "jsonc-parser";
import { rules, levels, type ID, type Lang } from "./rules.ts";

export const limit = 1024 * 1024;
type Obj = Record<string, unknown>;
function obj(v: unknown): v is Obj {
  return (
    v !== null &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    !(v instanceof Date)
  );
}
function validateTree(n: Node, depth = 0) {
  if (depth > 50) throw Error();
  if (n.type === "object") {
    const keys = n.children?.map((c) => c.children![0].value) ?? [];
    if (new Set(keys).size !== keys.length) throw Error();
  }
  n.children?.forEach((c) => validateTree(c, depth + 1));
}
function parse(text: string): Map<string, Obj> {
  if (new TextEncoder().encode(text).length > limit) throw Error("size");
  const input = text.trim();
  let root: unknown;
  try {
    if (input.startsWith("{") || input.startsWith("/")) {
      const errors: ParseError[] = [];
      const tree = parseTree(input, errors, { allowTrailingComma: true });
      if (!tree || errors.length) throw Error();
      validateTree(tree);
      root = getNodeValue(tree);
    } else {
      root = toml(input);
    }
  } catch {
    throw Error("syntax");
  }
  if (!obj(root)) throw Error("shape");
  const keys = ["mcpServers", "servers", "mcp_servers"].filter((k) =>
    Object.hasOwn(root, k),
  );
  const group = root[keys[0]];
  if (keys.length !== 1 || !obj(group)) throw Error("shape");
  const result = new Map<string, Obj>();
  for (const [name, cfg] of Object.entries(group)) {
    if (!name.trim() || !obj(cfg) || result.size >= 500) throw Error("entry");
    for (const field of ["command", "url", "serverUrl"])
      if (field in cfg && typeof cfg[field] !== "string") throw Error("entry");
    for (const field of ["env", "headers", "http_headers"])
      if (field in cfg && !obj(cfg[field])) throw Error("entry");
    if (
      "args" in cfg &&
      (!Array.isArray(cfg.args) ||
        !cfg.args.every((a) => typeof a === "string"))
    )
      throw Error("entry");
    result.set(name, cfg);
  }
  return result;
}
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    obj(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : v,
  );
}
export type Change = "added" | "modified" | "removed" | "same" | "current";
export type Server = {
  name: string;
  change: Change;
  before?: Obj;
  after?: Obj;
  fields: string[];
};
export type Finding = {
  server: Server;
  id: ID;
  path: string[];
  fresh: boolean;
};
export function at(data: unknown, path: string[]) {
  for (const key of path) {
    if (!(obj(data) || Array.isArray(data)) || !Object.hasOwn(data, key))
      return undefined;
    data = (data as Obj)[key];
  }
  return data;
}
function endpoint(c: Obj) {
  try {
    const url = new URL(String(c.url ?? c.serverUrl));
    if (["http:", "https:"].includes(url.protocol)) return url;
  } catch {}
}
const sensitive =
  /token|secret|passw(or)?d|api[-_]?key|authorization|cookie|credential|private[-_]?key/i;
const isInline = (s: unknown) =>
  typeof s === "string" &&
  !!s.trim() &&
  !/^(?:Bearer\s+)?(?:\$\{[^}]+\}|\$[\w]+|\{\{[^}]+\}\}|%[\w]+%)$/i.test(
    s.trim(),
  );
function checks(c: Obj, prior?: Obj) {
  const hits: { id: ID; path: string[] }[] = [];
  const add = (id: ID, ...path: string[]) => hits.push({ id, path });
  const args = (c.args ?? []) as string[];
  const cmd = String(c.command ?? "")
    .trim()
    .split(/[/\\]/)
    .pop()!
    .replace(/\.(exe|cmd)$/i, "")
    .toLowerCase();
  const url = endpoint(c);
  const key = "url" in c ? "url" : "serverUrl";
  if ((!cmd && !url) || (!url && key in c))
    add("CFG-01", key in c ? key : "command");
  if (c.enabled === false || c.disabled === true)
    add("CFG-02", c.enabled === false ? "enabled" : "disabled");
  const arg = (id: ID, match: (v: string) => boolean) => {
    const i = args.findIndex(match);
    if (i !== -1) add(id, "args", String(i));
  };
  if (
    [cmd, ...args].some((a) => /filesystem|fileserver|file-server/i.test(a))
  ) {
    arg("FS-01", (v) =>
      /^(?:\/+|[A-Z]:[/\\]*|~|\$HOME|\$\{HOME\}|%USERPROFILE%|\/(?:home|Users)(?:\/[^/]+)?|[a-z]:\\Users(?:\\[^\\]+)?)[/\\]?$/i.test(
        v,
      ),
    );
  }
  for (const field of ["env", "headers", "http_headers"]) {
    const values = c[field];
    if (obj(values))
      for (const [k, v] of Object.entries(values))
        if (sensitive.test(k) && isInline(v)) add("KEY-01", field, k);
  }
  arg(
    "KEY-01",
    (v) =>
      /^--(?:token|api-key|password|secret)=/i.test(v) &&
      isInline(v.slice(v.indexOf("=") + 1)),
  );
  if (url) {
    if (
      url.password ||
      url.username ||
      [...url.searchParams].some(([k, v]) => sensitive.test(k) && isInline(v))
    )
      add("KEY-01", key);
    if (
      url.protocol === "http:" &&
      !/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(url.hostname)
    )
      add("NET-01", key);
    const old = prior && endpoint(prior);
    if (old && old.origin !== url.origin) add("NET-02", key);
  }
  if (["docker", "podman"].includes(cmd))
    arg("SYS-01", (v) => /^--privileged(?:=true)?$|docker\.sock/.test(v));
  arg("DB-01", (v) =>
    /^--(allow-write|read-write|write|writable)(=true)?$/.test(v),
  );
  for (const f of ["autoApprove", "alwaysAllow", "auto_approve"])
    if (c[f] === true || (Array.isArray(c[f]) && c[f].length))
      add("AUTH-01", f);
  if (["sh", "cmd", "bash", "zsh", "powershell", "pwsh"].includes(cmd))
    add("CMD-01", "command");
  if (["npx", "uvx", "bunx"].includes(cmd)) {
    const i = args.findIndex((v) => !!v && !v.startsWith("-"));
    if (
      i >= 0 &&
      !(
        cmd === "uvx" ? /==\d+(?:\.\d+)+$/ : /@\d+\.\d+\.\d+(?:-[\w.-]+)?$/
      ).test(args[i])
    )
      add("PKG-01", "args", String(i));
  }
  return hits;
}
export function review(current: string, baseline?: string) {
  const after = parse(current);
  const before =
    baseline === undefined ? new Map<string, Obj>() : parse(baseline);
  const servers: Server[] = [],
    findings: Finding[] = [];
  for (const name of new Set([...after.keys(), ...before.keys()])) {
    const a = after.get(name),
      b = before.get(name);
    const fields = [
      ...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]),
    ].filter((k) => canonical(a?.[k]) !== canonical(b?.[k]));
    const change =
      baseline === undefined
        ? "current"
        : !b
          ? "added"
          : !a
            ? "removed"
            : fields.length
              ? "modified"
              : "same";
    const server: Server = { name, change, fields, before: b, after: a };
    servers.push(server);
    if (!a) continue;
    const known = new Set(
      b ? checks(b).map((h) => JSON.stringify([h.id, h.path])) : [],
    );
    for (const { id, path } of checks(a, b)) {
      const fresh =
        !known.has(JSON.stringify([id, path])) ||
        canonical(at(a, path)) !== canonical(at(b, path));
      findings.push({ id, server, path, fresh });
      if (findings.length > 2000) throw Error("size");
    }
  }
  findings.sort(
    (x, y) =>
      levels.indexOf(rules[x.id].level) - levels.indexOf(rules[y.id].level) ||
      Number(y.fresh) - Number(x.fresh),
  );
  return { servers, findings, compared: baseline !== undefined };
}
export type Review = ReturnType<typeof review>;
// Construct reports from allowlisted values only. Never serialize the parsed configuration.
export function report(r: Review, lang: Lang = "en") {
  const ids = new Map(
    r.servers.map((s, i) => [s, "MCP-" + String(i + 1).padStart(2, "0")]),
  );
  return {
    version: 1,
    compared: r.compared,
    servers: r.servers.map((s) => ({ server: ids.get(s), change: s.change })),
    findings: r.findings.map((f) => ({
      server: ids.get(f.server),
      rule: f.id,
      severity: rules[f.id].level,
      fresh: f.fresh,
      ...rules[f.id][lang],
    })),
  };
}
