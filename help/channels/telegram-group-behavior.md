# In a Telegram group, why does the Bot speak without being mentioned, and why can it not see other members’ messages?

Help Center › Messaging channels · https://memoh.ai/help/channels/telegram-group-behavior

These two behaviors come from Memoh's session mode and Telegram's privacy setting respectively.

### Speaking without being mentioned

Group sessions use **Discuss mode** by default: the Bot follows the conversation and decides for itself when to speak, and staying quiet most of the time is normal. Direct messages and in-app sessions use Chat mode by default, where every message gets a reply.

If you want the Bot to be more reserved in a group, tell it the rule directly, for example "Only speak when you are mentioned, asked a direct question, or when someone states something factually wrong."

### Not seeing other members' messages

Telegram enables Privacy Mode for bots by default. In this mode a bot in a group receives only commands, messages that mention it, and replies to its own messages; everything else is never delivered. This is a Telegram platform restriction, not a Memoh setting.

To let the Bot receive all messages in a group, do either of the following:

- Make the Bot an **administrator** of the group.
- Send `/setprivacy` to @BotFather, select the Bot and choose **Disable**, then remove the Bot from the group and add it again so the change takes effect.

If the Bot still does not respond, check in the Bot's **Access** tab that the group has chat permission (in allowlist mode it must be added manually). You can also send `/access` in the group to see how the Bot identifies the current conversation.
