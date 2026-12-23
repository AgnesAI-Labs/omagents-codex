# MCP 配置说明（OmAgents for AGH）

本插件沿用 `@omagents/omagents-codex` 安装时生成的 MCP 目录（`mcp.json`）。上游在
`src/setup.js:generateMcpJson` 中把 Core 的目录解析结果写成 `.mcp.json`；本插件把同一份目录直接随包发布。
字段形状与上游一致：本地服务器用 `command`/`args`，远程服务器用 `url`，需要凭据的用 `${变量}`
占位符，绝不写入真实密钥。

## 已声明的服务器

| 名称 | 启动方式 | 凭据 |
| :--- | :--- | :--- |
| `agentmemory` | `npx -y @agentmemory/mcp@0.9.38` | 无需 |
| `codegraph` | `npx -y @colbymchenry/codegraph@1.6.7 serve --mcp` | 无需 |
| `context7` | `npx -y @upstash/context7-mcp@4.9.15` | 可选，`CONTEXT7_API_KEY` 仅提高限流额度 |
| `websearch` | `node ${OMAGENTS_SEARCH_PROXY_ENTRY}`（自动搜索代理） | 可选，见下 |
| `grep_app` | 远程 `https://mcp.grep.app` | 无需（上游在未配置 `GITHUB_TOKEN` 时同样改用 grep.app） |

## 需要你填写的内容

1. **搜索代理入口**：`websearch` 使用上游的六模块 Search Proxy（Exa → Keenable → You.com，每次调用每个
   提供方最多一次 30 秒尝试）。请把环境变量 `OMAGENTS_SEARCH_PROXY_ENTRY` 设为已安装的
   `@omagents/core@0.25.4` 中 `mcp-servers/search-proxy/index.mjs` 的绝对路径，
   例如在 AGH 启动脚本里 `export OMAGENTS_SEARCH_PROXY_ENTRY=/abs/path/search-proxy/index.mjs`。
   上游在安装时把该目录复制进插件缓存，AGH 不写宿主缓存，因此这里用显式变量代替硬编码路径。
2. **API Key**：三个搜索提供方的密钥都是可选的——`EXA_API_KEY`、`KEENABLE_API_KEY`、`YDC_API_KEY`；
   无密钥时代理会走公共端点。请在 AGH 的环境或密钥配置中提供同名变量，`mcp.json` 里只保留
   `${...}` 占位符。
3. **GitHub 替代**：需要 GitHub 官方 MCP 时，在 `mcp.json` 中把 `grep_app` 换成
   `https://api.githubcopilot.com/mcp/`，并使用 `${GITHUB_TOKEN}` 占位符（上游同一逻辑：有 token 用
   GitHub，无 token 用 grep.app）。Context7、Exa 等密钥需在各自服务官网注册后获取，本仓库源码没有给出
   注册链接，因此此处不提供。
4. **重启生效**：修改 `mcp.json` 或上述环境变量后，重启 AGH 会话，让 MCP 服务器重新连接。

## 未随包发布的部分

上游的 LSP stdio 运行时（`src/lsp.js`）要在 Codex 插件缓存里落地 Core 入口、import 图、四个 schema 与
生产依赖闭包，并且只有宿主显式给出 `one-connection-one-session/v1` 证明时才暴露该工具。AGH 没有对应的
插件缓存与宿主证明通道，因此本包不发布该服务器；语言服务器本身也由用户自行安装。需要时可按
`~/.omagents/lsp.json` 的格式自行在 AGH 侧接入。
