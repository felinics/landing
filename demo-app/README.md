# Memoh landing demo

The hero of the landing page is the real Memoh 1.5 web app, running on sample data
inside an iframe at `/memoh-demo/index.html`. There is no API server, remote desktop,
or running terminal behind it.

| Path | What it is |
| --- | --- |
| `apps/`, `packages/`, `patches/`, `scripts/` | The product source, copied unchanged. `UPSTREAM.json` records the exact revision, `LICENSE` the terms. |
| `demo/` | Everything the landing page adds: entry, Vite config, browser isolation, window buttons, notices. |
| `mocks/` | The sample workspace and the local HTTP, chat, terminal, and desktop transports. |

## How it runs

- `demo/src/main.ts` isolates the browser first, then loads the app. Storage lives in
  memory, and `fetch`, `WebSocket`, `XMLHttpRequest`, and `RTCPeerConnection` are
  replaced, so nothing reads the host page's session or leaves the tab. The CSP in
  `demo/index.html` blocks other origins as well.
- Reads the sample data does not cover fail with 501. Unsupported writes fail with 403
  and show a short notice. Neither pretends to succeed.
- Sending a message keeps the draft and explains that this is a preview. Account and
  bot settings do not open.
- `demo/overrides.ts` holds the only changes to product source: four one-line insertions
  applied at build time. Each anchor must match exactly once, or the build and
  `overrides.test.ts` fail.
- From 768px up the demo looks like the desktop app, with traffic lights drawn by
  `demo/src/app.ts`. Below that it uses the product's phone layout.

## Sample data

- `mocks/data.ts`: the user, four bots, sessions, models, folders, and files.
- `mocks/conversations.ts`: scripted conversations, including two interactive answers.
- `mocks/fixtures.ts`: container, usage, schedule, and memory details.
- `mocks/scenario.json`: agents, computers, and folders. The landing page's agent
  animation reads the same file.
- `mocks/workspace-template.json` and `installed-skills.json`: verbatim copies of the
  default workspace and three installed skills, with their licenses.

Text comes in English, Chinese, and Japanese, chosen by `?lang=`.

## Commands

From the landing root, `npm run dev` and `npm run build` build the demo first, and
`npm run test:demo` runs its tests. To work on the demo alone, use
`pnpm --dir demo-app dev`; `pnpm --dir demo-app typecheck` covers `demo/`, `mocks/`,
and the product modules they import.

`public/memoh-demo` is generated. Rebuilds keep earlier hashed files so that a page
already open can finish loading.

## Updating the product source

1. Copy the paths in `UPSTREAM.json` from the new revision, leave out `omitted`, and
   record the version and commit.
2. Keep `- demo` in `pnpm-workspace.yaml` and the root scripts in `package.json`, then
   run `pnpm install`.
3. Run the tests. A failed anchor means the code around an override moved.
4. Open every bot, session, and right-panel view and look for 501 responses:
   `__memohDemo.requests` in the iframe lists each call with its status.
