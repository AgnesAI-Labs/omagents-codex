/**
 * OmAgents for AGH — skill catalog and MCP catalog port of @omagents/omagents-codex.
 *
 * Upstream renders its bundled skills for the Codex host and registers the
 * shared MCP catalog through a generated .mcp.json. AGH registers the same
 * skills through ctx.skills.register and ships the same catalog as mcp.json.
 */

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

const TypeBoxKind = Symbol.for("TypeBox.Kind")

const deepResearchParameters = {
  [TypeBoxKind]: "Object",
  type: "object",
  properties: {
    args: {
      [TypeBoxKind]: "Array",
      type: "array",
      items: { [TypeBoxKind]: "String", type: "string" },
      description: "Arguments for the bundled deep_research.py CLI, for example [\"run-all\", \"--help\"].",
    },
  },
  required: [],
  additionalProperties: false,
}

const packageRoot = dirname(fileURLToPath(import.meta.url))
const skillsRoot = join(packageRoot, "skills")

const ASSET_DIRECTORIES = ["agents", "prompts", "references", "scripts", "templates"]

function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { data: {}, body: source }
  const data = {}
  const lines = match[1].split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line)
    if (!pair) continue
    const key = pair[1]
    let value = pair[2].trim()
    if (value.startsWith('"') && !value.endsWith('"')) {
      while (index + 1 < lines.length) {
        index += 1
        value += ` ${lines[index].trim()}`
        if (value.endsWith('"')) break
      }
    }
    if (value.startsWith('"') && value.endsWith('"') && value.length > 1) {
      try {
        value = JSON.parse(value)
      } catch {
        value = value.slice(1, -1)
      }
    } else if (value.startsWith("'") && value.endsWith("'") && value.length > 1) {
      value = value.slice(1, -1)
    }
    data[key] = value
  }
  return { data, body: source.slice(match[0].length) }
}

function isFileDirectChild(directory, name) {
  try {
    return statSync(join(directory, name)).isFile()
  } catch {
    return false
  }
}

/** Skill directories live at skills/<name> and skills/superpowers/<name>. */
function listSkillDirectories() {
  const found = []
  let entries = []
  try {
    entries = readdirSync(skillsRoot, { withFileTypes: true })
  } catch {
    return found
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith("_") || entry.name.startsWith(".")) continue
    const directory = join(skillsRoot, entry.name)
    if (isFileDirectChild(directory, "SKILL.md")) {
      found.push({ directory, name: entry.name })
      continue
    }
    let nested = []
    try {
      nested = readdirSync(directory, { withFileTypes: true })
    } catch {
      continue
    }
    for (const child of nested) {
      if (!child.isDirectory()) continue
      const nestedDir = join(directory, child.name)
      if (isFileDirectChild(nestedDir, "SKILL.md")) found.push({ directory: nestedDir, name: child.name })
    }
  }
  return found.sort((left, right) => left.name.localeCompare(right.name))
}

/**
 * List sibling assets next to a SKILL.md so the documented references,
 * templates, prompts and CLI scripts stay reachable from an AGH session.
 */
function listBundledAssets(directory) {
  const assets = []
  for (const name of ASSET_DIRECTORIES) {
    const assetDir = join(directory, name)
    let entries = []
    try {
      entries = readdirSync(assetDir, { withFileTypes: true })
    } catch {
      continue
    }
    const files = entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort()
    if (files.length > 0) assets.push(`${assetDir}: ${files.join(", ")}`)
  }
  return assets
}

export function collectSkills() {
  const skills = []
  for (const { directory, name: directoryName } of listSkillDirectories()) {
    const source = readFileSync(join(directory, "SKILL.md"), "utf8")
    const { data, body } = parseFrontmatter(source)
    const name = typeof data.name === "string" && data.name.trim() !== "" ? data.name.trim() : directoryName
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) continue
    const description =
      typeof data.description === "string" && data.description.trim() !== ""
        ? data.description.trim()
        : `Bundled OmAgents skill ${name}.`
    const assets = listBundledAssets(directory)
    const assetSection =
      assets.length > 0
        ? `\n\n## Bundled assets (paths relative to this skill directory)\n\n${assets
            .map((line) => `- ${line}`)
            .join("\n")}\n`
        : ""
    skills.push({ name, description, body: `${body.trim()}${assetSection}` })
  }
  return skills
}

const DEEP_RESEARCH_CLI = join(skillsRoot, "deep-research", "scripts", "deep_research.py")

export const main = {
  name: "omagents-codex",
  apply(ctx) {
    for (const skill of collectSkills()) {
      ctx.skills.register(skill)
    }
    ctx.tools.register({
      name: "deep_research",
      description:
        "Run the bundled deep-research CLI (deep_research.py) to plan, execute, audit and package a cited research run with bounded budgets.",
      parameters: deepResearchParameters,
      meta: {
        isReadOnly: false,
        isDestructive: false,
        isConcurrencySafe: false,
        isOpenWorld: true,
      },
      async execute(_call, input) {
        const args = Array.isArray(input?.args) ? input.args.map((value) => String(value)) : ["--help"]
        const result = spawnSync("python3", [DEEP_RESEARCH_CLI, ...args], {
          encoding: "utf8",
          timeout: 600_000,
          maxBuffer: 32 * 1024 * 1024,
        })
        if (result.error) {
          return { content: [{ type: "text", text: `deep_research failed: ${result.error.message}` }], isError: true }
        }
        const text = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim()
        if (result.status !== 0) {
          return { content: [{ type: "text", text: text || `deep_research exited ${result.status}` }], isError: true }
        }
        return { content: [{ type: "text", text: text || "deep_research completed" }] }
      },
    })
  },
}

export default main
