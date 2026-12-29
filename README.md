# MCP Delta

**See what changed before you run an MCP server.** Compare two configs or check a single file. No server startup, API key, or account required.

[Open the live review](https://alkaid02ww.github.io/mcp-delta/) · [Download offline HTML](https://github.com/Alkaid02ww/mcp-delta/releases/latest/download/mcp-delta.html) · [简体中文](README.zh-CN.md) · [CLI](#cli) · [Rule reference](docs/rules.md)

[![MCP Delta showing a filesystem scope change from a documentation directory to the root](docs/review.png)](https://alkaid02ww.github.io/mcp-delta/)

### Try the sample

1. Open the review. The sample changes a filesystem server's allowed directory from `/workspace/docs` to `/`. Select the first finding to see the exact argument.
2. Choose **Servers** to inspect added, modified, removed and unchanged entries, including changes with no matching rule.
3. Choose **New review** and paste or drop JSON, JSONC or Codex TOML. For two files, put the older one on the left. Choose **Where is my config?** for common locations. Syntax errors identify the input and line when available.
4. Use **Edit and recheck** to compare a revision against the current file. In JSON and JSONC the editor selects the matching value when available. A rule that stops matching on a retained server is listed separately from deletions.
5. **Export report** previews the entire review, independent of filters. Copy Markdown into a PR or download Markdown or JSON. The on-screen server key stays out of both formats. **Save config copy** after editing downloads unredacted text with a separate confirmation. Never share it as a report.

The [before](examples/before.json) and [after](examples/after.json) files contain illustrative configuration only. Do not launch them.

| Input | Server map | Typical source |
| --- | --- | --- |
| JSON / JSONC | `mcpServers` | Claude Desktop, Cursor |
| JSON / JSONC | `servers` | [VS Code mcp.json](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) |
| TOML | `[mcp_servers.name]` | [Codex config.toml](https://developers.openai.com/learn/docs-mcp) |

One server map per file. Maximum 1 MiB and 500 entries per file, 2,000 current findings. This is a heuristic review of selected fields, not a complete client schema validator.

## CLI

Requires Node.js 24 and pnpm 11.25.0. From a checkout, run the same rules as the browser.

```sh
git clone https://github.com/Alkaid02ww/mcp-delta.git
cd mcp-delta
pnpm install --frozen-lockfile
node src/cli.ts examples/after.json --base examples/before.json --fail-on never
```

For CI, compare against a trusted baseline and fail on new or changed high or medium findings. The example below deliberately exits with code 1.

```sh
node src/cli.ts examples/after.json --base examples/before.json --new-only --fail-on medium --json > report.json
```

- `--base FILE` enables comparison. Servers match by exact name. Renames appear as a removal and an addition.
- `--new-only` requires a baseline. A finding is fresh if the server, rule or evidence path is new, or its evidence value changed. With no baseline all findings are fresh.
- `--fail-on high|medium|low|never` defaults to high and includes higher severities. Exit codes are 0 for pass, 1 for threshold reached, 2 for an input or usage error.
- `--json` replaces text output with a redacted report. Server numbers follow current map iteration order, then removed entries. They are local to the report.

## Privacy and limits

The production page loads static assets. Review logic runs in memory, with no analytics, remote model, local storage, tool invocation or request to configured endpoints. For disconnected use, download the HTML asset from [Releases](https://github.com/Alkaid02ww/mcp-delta/releases) and open it in a modern browser.

The editor contains raw text. File names, server names and field paths are visible on screen. Imported values are masked in the inspector until revealed. Reports use anonymous server IDs and fixed rule text. They still expose risk types, counts and change states. Review before sharing.

Rules check configuration clues. They cannot establish effective permissions, verify packages, inspect server code or determine runtime behavior. False positives and missed risks are possible. Review disabled entries separately. [See the rules and blind spots](docs/rules.md).

## Development

```sh
pnpm dev
pnpm test
pnpm build
pnpm preview
```

The build writes a static site to `dist/` and a standalone `dist/mcp-delta.html`. The shared analyzer lives in [core.ts](src/core.ts), with bilingual explanations in [rules.ts](src/rules.ts). Contributions are welcome. Include a small synthetic example and a regression test for a rule change. Never attach real credentials or private configurations to an issue.

MIT © Alkaid02ww. [Instrument Sans](public/OFL.txt), [Lucide](public/lucide-LICENSE.txt), [smol-toml](public/smol-toml-LICENSE.txt) and [jsonc-parser](public/jsonc-parser-LICENSE.txt) retain their own licenses.
