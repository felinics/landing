# Where do I set Claude Code credentials, and why do they stop working?

Help Center › Agents & models · https://memoh.ai/help/agents-and-models/claude-code-credentials

Credentials are set in the Bot's **Agents** tab:

1. Open the Bot's **Agents** tab and turn on **Claude Code**.
2. Open its settings and choose a sign-in method: enter an **Anthropic API key**, or sign in with a **Claude account** (complete sign-in on the authorization page, then paste the authorization code back).
3. Save. A green dot means the agent is ready; **Needs setup** means credentials are still missing.

Credentials usually stop working for one of these reasons:

- **You signed in from the terminal.** The Claude Code that Memoh runs uses a separate configuration directory for each agent, different from the one used when you run Claude Code yourself in the workspace terminal. A sign-in done in the terminal, or credentials written by hand, are not read by the agent, which keeps reporting missing credentials. Always sign in through the Agents settings.
- **The account authorization expired or was revoked.** With Claude account sign-in, the authorization is issued and managed by Anthropic. It has a limited lifetime and can also be invalidated by security policies on the account side.
- **The sign-in flow changed in a newer version.** If the credentials were configured on an earlier version, you may need to sign in once more in the Agents settings after upgrading.

When you see an expired-credentials notice, sign in again from the **Agents** tab. Workspace files and past sessions are not affected. For scheduled tasks and other long-running unattended work, an API key is recommended, because it does not depend on the lifetime of an account sign-in session.
