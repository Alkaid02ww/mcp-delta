# How the review works

MCP Delta reads a server map from each input. It compares entries by exact name, ignores object key order and preserves array order. Other top-level client settings do not participate. A change to a capability can matter even if no rule fires. Review the Servers tab as well.

| Rule | Level | Evidence used | Limits |
| --- | --- | --- | --- |
| FS-01 | High | Recognizable filesystem command or argument plus a root, home or broad user directory argument | Does not resolve symlinks, host permissions or custom wrappers |
| KEY-01 | High | Credential-like names with literal values in env or headers, selected secret flags and URL components | Reference syntax is heuristic. A reference is not evidence of secure storage |
| SYS-01 | High | Docker or Podman command with a privileged flag or Docker socket argument | No container inspection |
| DB-01 | Medium | Explicit write flags such as `--allow-write` | Defaults and effective database permissions are unknown |
| NET-01 | Medium | Non-loopback HTTP URL | No connection, redirect or TLS checks |
| NET-02 | Medium | Change to scheme, host or effective port of an existing HTTP(S) endpoint | Only runs with a baseline. Path changes remain visible in Servers |
| AUTH-01 | Medium | Enabled or populated autoApprove, alwaysAllow or auto_approve | Client behavior varies |
| CMD-01 | Medium | A known shell is the direct launch command | Does not analyze scripts |
| PKG-01 | Low | First positional package argument of npx, bunx or uvx lacks a recognizable exact version | Complex options and package aliases can be misread |
| CFG-01 | Medium | Missing command and usable endpoint, or malformed endpoint | Custom transport formats may be valid |
| CFG-02 | Low | Explicit disabled or enabled flag marks the service inactive | Other rules still run to help review before enabling |

## Reading the comparison

- **New or changed** means the same rule at the same evidence path did not match before, or the associated value changed. Moving an argument may trigger a fresh review.
- **Existing** means the same rule, path and value were present. This is not an approval.
- **No longer matched** counts distinct server and rule pairs on retained servers. Changing the value while the rule still matches does not clear it. Removed and renamed entries are excluded. A disappearance is not proof of a fix.
- Report schema 2 adds `cleared` to the JSON output. Filtering the CLI with `--new-only` limits current findings and the exit decision. The server inventory and cleared rules remain available.

## Configuration references

[Cursor](https://cursor.com/guides/coding-agent-mcp) · [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) · [Codex](https://developers.openai.com/zh-Hans/docs/config-file/config-basic) · [Claude Desktop](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers)

The formats above are client-specific. The severity levels are project judgments. This tool does not inspect remote endpoints, packages, tool descriptions or runtime controls.
