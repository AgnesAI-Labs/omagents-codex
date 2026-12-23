# MCP 配置说明（OmAgents for AGH）

本插件沿用 `@omagents/omagents-codex` 在安装时生成的 MCP 目录（`mcp.json`），字段与上游
`src/setup.js:generateMcpJson` 保持一致：本地服务器使用 `command`/`args`，远程服务器使用
`url`/`headers`。

## 已声明的服务器

| 名称 | 启动方式 | 凭据 |
| :--- | :--- | :--- |
| `agentmemory` | `npx -y @agentmemory/mcp@0.9.38` | 无需 |
| `codegraph` | `npx -y @colbymchenry/codegraph@1.6.7 serve --mcp` | 无需 |
| `context7` | 远程 `https://mcp.context7.com/mcp` | 可选，`CONTEXT7_API_KEY` 仅提高限流额度 |
| `websearch` | 远程 `https://mcp.exa.ai/mcp` | 需要时填写 `EXA_API_KEY` |
| `grep_app` | 远程 `https://mcp.grep.app` | 无需（上游在未配置 `GITHUB_TOKEN` 时同样改用 grep.app） |

## 需要你填写的内容

1. **MCP 地址**：远程条目已使用上游默认地址，一般无需修改；若使用自建代理，请直接编辑插件目录下的
   `mcp.json` 中对应的 `url` 字段。
2. **API Key**：`mcp.json` 中只保留 `${CONTEXT7_API_KEY}`、`${EXA_API_KEY}` 形式的占位符，不要写入真实密钥。
   请在 AGH 的环境变量或密钥配置中提供同名变量；需要 GitHub 官方 MCP 时，可在 `mcp.json` 中新增
   `https://api.githubcopilot.com/mcp/` 条目并使用 `${GITHUB_TOKEN}` 占位符（上游同一逻辑：
   有 token 用 GitHub，无 token 用 grep.app）。
3. **申请入口**：Context7 与 Exa 的密钥需在各自服务官网注册后获取；本仓库源码未给出注册链接，因此此处不提供。
4. **重启生效**：修改 `mcp.json` 或环境变量后，重启 AGH 会话使 MCP 服务器重新连接。
