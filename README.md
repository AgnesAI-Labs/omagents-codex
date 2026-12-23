# OmAgents for AGH

This package ports `@omagents/omagents-codex` (MIT, 0.25.1) to AGH. It keeps the three
user-facing surfaces of the source package: the full skill catalog, the shared MCP catalog, and the
deep-research CLI.

## What is included

- **31 skills**: the 16 OmAgents skills (`skills/<name>`) and the 15 pinned Superpowers skills
  (`skills/superpowers/<name>`), registered through `ctx.skills.register`. Every `SKILL.md` ships with
  the same text the upstream renderer selects, and each skill body appends an inventory of its
  sibling `references/`, `templates/`, `prompts/`, `agents/` and `scripts/` files so those assets
  stay reachable in an AGH session.
- **MCP catalog** (`mcp.json`): the same servers the source generates in `src/setup.js:generateMcpJson`
  — `agentmemory`, `codegraph`, `context7`, the anonymous `grep_app` fallback (upstream uses it when
  `GITHUB_TOKEN` is unset), and `websearch`. Remote entries use `${CONTEXT7_API_KEY}` and
  `${EXA_API_KEY}` placeholders only; see `SETUP.md`.
- **`deep_research` tool**: runs the bundled `skills/deep-research/scripts/deep_research.py` CLI, so
  the deep-research workflow documented by that skill is executable instead of a dead reference.
- `index.mjs`: scans both skill roots, parses each frontmatter, registers the skills, and registers
  the CLI tool.

## What is not ported

- The Codex installer itself (`bin/install.js`, `src/setup.js` writing `~/.codex/config.toml`, the
  plugin cache, `marketplace.json` and the SessionStart venv hook). AGH installs and enables plugins
  itself and has no Codex config-TOML or plugin-cache step.
- The local six-module Search Proxy and the LSP stdio runtime, which the source materializes from
  `@omagents/core` at install time. The catalog keeps the equivalent `websearch` endpoint as a remote
  MCP entry; user-installed language servers are out of scope for this package.
- Host-specific skill overrides for other hosts (`SKILL.codex.md`, `SKILL.pi.md`) are excluded from
  the package; AGH renders from `SKILL.md`.

## Usage

Install the package in AGH. The 31 skills and the `deep_research` tool become available immediately;
MCP servers start from `mcp.json` and need the credentials described in `SETUP.md` only when you use
their authenticated routes.
