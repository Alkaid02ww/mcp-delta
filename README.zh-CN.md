# MCP Delta

**运行 MCP 服务前，先看配置改了什么。** 可以检查单份配置，也可以对比两个版本。无需登录、API Key 或启动服务。

[在线体验](https://alkaid02ww.github.io/mcp-delta/) · [下载离线单文件](https://github.com/Alkaid02ww/mcp-delta/releases/latest/download/mcp-delta.html) · [English](README.md) · [手机预览](docs/mobile.png) · [检查规则](docs/rules.md)

[![文件访问范围从项目目录变为根目录的配置审查示例](docs/review-zh.png)](https://alkaid02ww.github.io/mcp-delta/)

## Windows 桌面版

[下载 Windows x64 单文件 EXE](https://github.com/Alkaid02ww/mcp-delta/releases/latest/download/MCP-Delta-win-x64.exe) · [校验值](https://github.com/Alkaid02ww/mcp-delta/releases/latest/download/SHA256SUMS.txt)

支持 Windows 10/11 x64。已打包 .NET，需要系统具备 [Microsoft Edge WebView2 运行时](https://learn.microsoft.com/zh-cn/microsoft-edge/webview2/concepts/distribution)。当前版本未做代码签名，请核对发布包并遵守设备的软件策略。

双击启动，或把配置文件拖放到 EXE 图标。也可运行 `MCP-Delta-win-x64.exe before.json after.json`，第一份为原配置，第二份为当前配置。应用在独立窗口内运行，不启动本地 HTTP 服务或后台监控。WebView2 使用隐私会话，会在 LocalAppData 中创建运行时目录。

## Agent Skill 版

[下载 Skill 压缩包](https://github.com/Alkaid02ww/mcp-delta/releases/latest/download/mcp-delta-skill.zip) · [查看 Skill 源码](skills/mcp-delta)

需要支持 SKILL.md 且能运行本地命令的智能体，以及 Node.js 22 或更高版本。无需安装 npm 依赖。解压后把整个 `mcp-delta` 文件夹放入客户端的技能目录。例如使用 Codex 项目级配置时，文件位置应为 `.agents/skills/mcp-delta/SKILL.md`。开启新会话后可以这样说。

> 用 $mcp-delta 对比 examples/before.json 和 examples/after.json，列出新增权限、涉及行号和修复建议，不要输出密钥原文。

脚本本地读取配置，向智能体提供脱敏结果。智能体服务商可能处理这些结果。完全脱离聊天环境时可用离线 HTML 或桌面版。命令行加 `--zh` 可输出中文说明，加 `--lines` 可显示 JSON 或 JSONC 行号。

## 先试一个例子

打开首页，选择「文件系统访问范围过大」。示例中的文件服务原来只指定了 `/workspace/docs`，新配置却指向根目录 `/`。右侧展示变化的参数和收窄权限的建议。点击「服务」能查看全部服务，包括没有触发规则的变更。

选择「新建审查」，粘贴或拖入配置。对比时左侧放原配置，右侧放当前配置。选择「仅看新增或变化的风险」可以隐藏原有问题。找不到配置时，展开「在哪里找到配置文件？」查看常见位置。语法错误会标出输入侧，并在解析器提供位置时定位到行。

## 修改后怎么复查

1. 选择风险详情下的「编辑并复查」。JSON 和 JSONC 会尽量选中对应值，TOML 可手动编辑。只修改浏览器内的副本。
2. 再次审查时，工具自动用修改前的配置作为对照。保留服务中不再命中的规则会单独列出，删除和改名不会计入。请人工确认实际权限。
3. 选择「导出报告」可复制 Markdown 或下载 Markdown、JSON。报告包含全部结果，不受界面筛选影响。服务编号对照只在本页显示。
4. 要带走编辑结果，请选择「保存配置副本」。它会写出**未脱敏**的当前配置，可能包含密钥，请勿用作分享报告。点击垃圾桶图标可以清除本页审查并返回示例。

支持 Claude Desktop、Cursor 常见的 `mcpServers`、VS Code 的 `servers` 以及 Codex TOML 的 `[mcp_servers.名称]`。JSON 可以带注释和尾逗号。每份文件应有一个服务映射，大小不超过 1 MiB，最多包含 500 个服务，当前风险项上限为 2,000 条。示例文件仅用于审查演示，请勿执行。

## 本地与持续集成

准备 Node.js 24 和 pnpm 11.25.0，然后运行以下命令。

```sh
git clone https://github.com/Alkaid02ww/mcp-delta.git
cd mcp-delta
pnpm install --frozen-lockfile
pnpm dev
```

网页和命令行共用规则。以下命令只检查新增或发生变化的风险，遇到中风险或高风险时返回 1。示例会触发该条件。

```sh
node src/cli.ts examples/after.json --base examples/before.json --new-only --fail-on medium --json > report.json
```

服务按名称匹配。改名视为移除和新增。相同服务、规则、字段位置的证据值发生变化，也会重新提示。默认阈值为 high，可选 medium、low、never。退出码 0 表示没有达到阈值，1 表示达到阈值，2 表示输入或参数错误。使用 `pnpm test` 运行测试，`pnpm build` 生成静态网站和离线单文件。

## 隐私与边界

正式版在浏览器内存中处理配置，不调用远程模型，不把配置持久化，不执行命令，也不会连接配置中的服务。离线版下载后直接用现代浏览器打开即可。

编辑器里保留原始文本，文件名、服务名和字段路径在界面中可见。详情默认隐藏导入的值。导出仅使用临时服务编号和固定规则文案，仍会反映风险类型、数量和变更状态，分享前请复核。请勿在 Issue 中公开真实配置或密钥。

本工具依据字段和参数做静态提示，无法验证程序行为或实际权限，可能漏报或误报。禁用的服务仍会参与检查。完整规则见应用内「规则库」和[规则说明](docs/rules.md)。

项目代码采用 MIT 许可证。字体、图标和依赖各自保留原许可证。
