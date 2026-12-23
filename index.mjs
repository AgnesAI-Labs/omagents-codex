/**
 * OmAgents for AGH — the bundled skill catalog and the shared MCP catalog of
 * @omagents/omagents-codex.
 *
 * Upstream renders its bundled Core skills for the Codex host and writes the
 * shared MCP catalog into a generated .mcp.json. AGH registers the same skills
 * through ctx.skills.register and ships the same catalog as mcp.json.
 */

import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const TypeBoxKind = Symbol.for("TypeBox.Kind")

const emptyParameters = {
  [TypeBoxKind]: "Object",
  type: "object",
  properties: {},
  required: [],
  additionalProperties: false,
}

const packageRoot = dirname(fileURLToPath(import.meta.url))
const skillsRoot = join(packageRoot, "skills")
const catalogPath = join(packageRoot, "mcp.json")

const ASSET_DIRECTORIES = ["agents", "prompts", "references", "scripts", "templates"]
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { data: {}, body: source }
  const data = {}
  const lines = match[1].split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[index])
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
    let source
    try {
      source = readFileSync(join(directory, "SKILL.md"), "utf8")
    } catch {
      continue
    }
    const { data, body } = parseFrontmatter(source)
    const name = typeof data.name === "string" && data.name.trim() !== "" ? data.name.trim() : directoryName
    if (!SKILL_NAME.test(name)) continue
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

function readCatalog() {
  try {
    const parsed = JSON.parse(readFileSync(catalogPath, "utf8"))
    const servers = parsed && typeof parsed.mcpServers === "object" && parsed.mcpServers !== null ? parsed.mcpServers : {}
    return servers
  } catch {
    return {}
  }
}

export const main = {
  name: "omagents-codex",
  apply(ctx) {
    let skills = []
    try {
      skills = collectSkills()
    } catch (error) {
      ctx.logger?.warn?.(`omagents: could not read the bundled skill catalog (${error?.message || error})`)
    }
    for (const skill of skills) {
      try {
        ctx.skills.register(skill)
      } catch (error) {
        ctx.logger?.warn?.(`omagents: could not register skill ${skill.name} (${error?.message || error})`)
      }
    }

    ctx.tools.register({
      name: "omagents_catalog",
      description:
        "Report the bundled OmAgents skill catalog and the MCP servers declared in this plugin's mcp.json. Read-only and offline.",
      parameters: emptyParameters,
      meta: {
        isReadOnly: true,
        isDestructive: false,
        isConcurrencySafe: true,
        isOpenWorld: false,
      },
      async execute() {
        const names = collectSkills().map((skill) => skill.name)
        const servers = Object.keys(readCatalog()).sort()
        const lines = [
          `OmAgents skills (${names.length}): ${names.join(", ") || "none"}`,
          `MCP servers (${servers.length}): ${servers.join(", ") || "none"}`,
          `Skills root: ${skillsRoot}`,
          `MCP catalog: ${catalogPath}`,
          `Setup notes: ${join(packageRoot, "SETUP.md")}`,
        ]
        return { content: [{ type: "text", text: lines.join("\n") }] }
      },
    })
  },
}

export default main
