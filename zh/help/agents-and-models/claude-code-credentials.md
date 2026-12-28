# Claude Code 的凭据在哪里设置？为什么会失效？

帮助中心 › Agent、模型 · https://memoh.ai/help/agents-and-models/claude-code-credentials

凭据在 Bot 的 **Agents** 标签页中设置：

1. 打开 Bot 的 **Agents** 标签页，开启 **Claude Code**；
2. 进入它的设置，选择登录方式：填写 **Anthropic API Key**，或使用 **Claude 账号**登录（打开授权页完成登录后，将授权码粘贴回来）；
3. 保存。出现绿点表示 Agent 已就绪；显示 **Needs setup** 表示尚缺凭据。

凭据失效通常有以下几种原因：

- **登录是在终端里手动完成的。** 由 Memoh 运行的 Claude Code 为每个 Agent 使用独立的配置目录，与你在工作区终端里直接运行 Claude Code 时使用的目录不同。在终端里登录或手动写入的凭据不会被 Agent 读取，Agent 仍会提示缺少凭据。请始终通过 Agents 设置完成登录；
- **账号授权已过期或被撤销。** 使用 Claude 账号登录时，授权由 Anthropic 签发和管理，存在有效期，也可能因账号侧的安全策略而失效；
- **版本升级后登录方式发生调整。** 如果凭据是在较早的版本中配置的，升级后可能需要在 Agents 设置中重新登录一次。

出现失效提示时，回到 **Agents** 标签页重新登录即可，工作区文件与历史会话不受影响。对于定时任务等需要长期无人值守运行的场景，建议使用 API Key，它不依赖账号登录会话的有效期。
