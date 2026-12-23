# OmAgents for AGH

This package ports `@omagents/omagents-codex` (MIT, 0.25.4) to AGH. It keeps the user-facing
surfaces of the source package: the full skill catalog and the shared MCP catalog.

## What is included

- **31 skills**: the 16 OmAgents skills (`skills/<name>`) and the 15 pinned Superpowers skills
  (`skills/superpowers/<name>`) from `@omagents/core@0.25.4`, the version the source package pins.
  Each `SKILL.md` is registered through `ctx.skills.register`; every skill body appends an inventory
  of its sibling `references/`, `templates/`, `prompts/`, `agents/` and `scripts/` files so those
  assets stay reachable in an AGH session. The `using-superpowers` entry carries Core's routing
  override, exactly as Core's `selectSkillPath` does for every host.
- **MCP catalog** (`mcp.json`): the servers the source generates in `src/setup.js:generateMcpJson`
  — `agentmemory`, `codegraph`, `context7` (`@upstash/context7-mcp@4.9.15`), the automatic Search
  Proxy and the anonymous `grep_app` fallback (upstream uses it when `GITHUB_TOKEN` is unset).
  Credentials are `${...}` placeholders only; see `SETUP.md`.
- **`omagents_catalog` tool**: read-only, offline summary of the registered skill names, the MCP
  servers declared in `mcp.json`, and where the bundled assets live. Its output is deterministic,
  so it doubles as a health check for the installed package.

## What is not ported

- The Codex installer itself (`bin/install.js`, `src/setup.js` writing `~/.codex/config.toml`, the
  plugin cache, `marketplace.json`, `plugin.json` and the SessionStart venv hook). AGH installs and
  enables plugins itself and has no Codex config-TOML, cache or catalog-budget step.
- The Codex `omagents-codex-doctor` CLI. It reads `~/.codex` state and `mcp_servers` TOML overrides;
  both are Codex-specific, and its read-only health checks belong to that host's installer.
- The LSP stdio runtime. It is materialized into the Codex plugin cache and exposed only with an
  explicit `one-connection-one-session/v1` host attestation the default installer never supplies;
  AGH has no equivalent cache root or host grant channel, so the server is not published here.
- Host-specific skill overrides (`SKILL.codex.md`, `SKILL.pi.md`, `SKILL.dsh.md`). AGH renders from
  `SKILL.md`; the host-specific variants target other harnesses' tool names.
- Install-time provider snapshots. Upstream fixes `OMAGENTS_SEARCH_PROVIDER` and credentials into the
  copied proxy at install time; here the proxy reads its environment at AGH start-up, so changing a
  key means restarting AGH rather than reinstalling a Codex plugin.

## Bundled CLIs

Upstream ships no host tool per bundled script; the skills themselves describe running them. That
contract is unchanged here: the deep-research CLI stays at
`skills/deep-research/scripts/deep_research.py` and the `deep-research` skill body documents
`deep_research.py run-all …`. An AGH session can run it with the system Python (3.11+, `jinja2`
for report generation), exactly as the skill describes, and `omagents_catalog` reports the absolute
`skills` root so the script path is discoverable.

## Usage

Install the package in AGH. The 31 skills and `omagents_catalog` become available immediately; MCP
servers start from `mcp.json` and need the values described in `SETUP.md` only when you use the
authenticated or proxy-backed routes.
