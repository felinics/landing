# Who can use slash commands such as /new and /model?

Help Center › Messaging channels · https://memoh.ai/help/channels/slash-command-permissions

Slash-command permissions follow the kind of operation:

- **Read-only commands**: available to anyone who can chat with the Bot, for example `/help`, `/status`, `/model list`, `/model current` and `/schedule list`.
- **Session commands**: `/new` (start a new session) and `/stop` (stop the current generation) are likewise open to anyone who can chat with the Bot.
- **Write commands**: limited to the owner and members with manage permission. These include `/model set`, `/settings update`, and the `create`, `update`, `delete`, `enable` and `disable` actions of `/schedule`, along with other operations that change the Bot's configuration.

In a group chat, any member can therefore check the current model with `/model current`, but only the owner or a manager can switch it with `/model set`. Send `/help` to list every command currently available; owner-only commands are marked `[owner]`.

To let someone else run write commands from a chat platform:

- In the Bot's **Access** tab, under channel members, enable **Manage** for that person.
- Or grant them **Can manage** under workspace members, and have them link their chat account with `/link`.

If you are unsure about your own permissions, send `/access` in the chat in question to see the identity and role the Bot recognizes and whether write commands are allowed.
