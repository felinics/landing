# /new、/model 等斜杠命令谁可以使用？

帮助中心 › 消息渠道 · https://memoh.ai/help/channels/slash-command-permissions

斜杠命令按操作性质划分权限：

- **查看类命令**：能够与 Bot 对话的成员均可使用，例如 `/help`、`/status`、`/model list`、`/model current`、`/schedule list`；
- **会话类命令**：`/new`（开启新会话）和 `/stop`（停止当前生成）同样对能够与 Bot 对话的成员开放；
- **修改类命令**：仅限所有者（owner）和具有管理权限的成员使用，包括 `/model set`、`/settings update`，以及 `/schedule` 的 `create`、`update`、`delete`、`enable`、`disable` 等会改变 Bot 配置的操作。

因此在群聊中，任何成员都可以用 `/model current` 查看当前模型，但只有所有者和管理者能够用 `/model set` 切换模型。发送 `/help` 可以查看当前可用的全部命令，其中仅限所有者的命令带有 `[owner]` 标记。

如需让其他人也能在聊天平台上执行修改类命令：

- 在 Bot 的 **Access** 标签页的渠道成员中，为对方勾选**管理**；
- 或者在工作区成员中授予对方**可管理**权限，并由对方通过 `/link` 绑定自己的聊天账号。

不确定自己的权限时，在对应的聊天中发送 `/access`，即可查看 Bot 识别到的身份、角色，以及修改类命令是否被允许。
