---
title: Introducing Memoh 1.5
author: Yanbo
authorUrl: https://x.com/yanbo2004
date: 2026-12-22
cover: /blogs/memoh-1-5/memoh-1-5.jpg
excerpt: Memoh 1.5 is our first major release since 1.0. Bots can now answer with interfaces you can use, every Bot has a face of its own, and your teammates can join you.
---

# Introducing Memoh 1.5

![Memoh 1.0 to 1.5, a one-minute film](/blogs/memoh-1-5/memoh-1-5.mp4)

Memoh gives every AI agent a computer of its own: a desktop, a file system, a network connection and long-term memory, running in the cloud so the work continues after you close your laptop.

Version 1.0 put that foundation in place. Version 1.5 is about what it is like to work on top of it. Three things change the most, and each of them is on this page for you to try: answers you can work in, a face for every Bot, and room for your team.

## Answers you can work in

Some questions are badly served by paragraphs. If you ask what a print run will cost, you want to move the quantity and watch the total, not read a table that covers every case.

In 1.5 a Bot can answer with an interface built for the question. It can lay out cards, tables, charts and step-by-step plans, and it can include controls such as sliders, switches and segmented choices. The interface stays live inside the conversation: change an input and the numbers recompute on the spot, without another turn from the model.

![A print run estimate that recalculates as you change the paper stock and the quantity](/blogs/memoh-1-5/demo/index.html?d=answers)

_A working example. Drag the quantity past 1,100 copies and watch the approval row._

A button inside one of these interfaces can also send a follow-up prompt for you, carrying the values you just set. The second button in the example does exactly that.

Documents are easier to reach as well. PDF and Word files now open inline in the workspace file viewer and in the attachment panel, so you can read what a Bot produced without leaving the conversation.

## A face for every Bot

Once you run more than one Bot, you need to tell them apart at a glance. In 1.5 every Bot has an avatar made from a shape, a color, a pair of eyes, a mouth and something to wear on its head. A new Bot starts out as the purple Memoh head, and you can change any part of it.

![An avatar builder: choose a shape, a color, eyes and headwear for a Bot](/blogs/memoh-1-5/demo/index.html?d=faces)

_These avatars are drawn by the same engine Memoh 1.5 uses. They watch where you point, and they react to a click or a tap._

The color goes where the Bot goes. Your message bubbles and the send button take the color of the Bot you are talking to, and the rest of the interface stays neutral, so you always know who is on the other end.

That restraint runs through the whole release. The interface now uses hairlines in place of shadows and gray in place of tint, and it keeps a single blue for things that need your attention, such as unread dots and switches.

## Room for your team

Accounts in 1.5 are organized around teams. Create one, invite people by email or with a link, and give each person a role: Owner, Admin or Member. An invitation stays listed until it is answered, and you can resend or revoke it at any time.

![Team members, pending invitations and a notification inbox](/blogs/memoh-1-5/demo/index.html?d=teams)

_Invite someone and the notice lands in the inbox. Nothing here is sent anywhere._

If you belong to more than one team, you can switch between them at any time.

Everyone also gets an inbox. Security notices, account changes and team events arrive in one list, and you decide for each category whether it reaches you in the app, by email, or both. Required service notices are always delivered.

## Also in 1.5

- **Notifications when they matter.** A scheduled task can notify you after every run, or only when the Bot judges that a run needs you, which is now the default. Failures and requests for confirmation always get through. The Bot can also reach you on the chat platforms you have connected.
- **Unread sessions.** Sessions with new activity are marked unread, and Memoh can raise a system notification for them.
- **Coding agents sign in on their own computer.** Claude Code and Codex now log in inside the Bot's workspace, and Claude Code shows how much of your quota is left. For Codex, Memoh no longer handles the login credentials at all.
- **Edit what you sent.** Change a message in place and run again from there.
- **Long runs keep their thread.** When a task outgrows the model's context, Memoh compacts the history mid-run and continues from the same step.
- **A command line.** `memoh auth login` signs you in once you approve the device in your browser. Personal access tokens and team API keys cover scripts and CI.
- **A quicker start.** A new loading screen shows progress, and the sign-in page no longer waits for the chat interface.

## Start with a Bot

Memoh is open source. You can [read the code](https://github.com/felinics/Memoh), follow along in [the docs](https://docs.memoh.ai), or [open Memoh](https://app.memoh.net) and put a Bot to work.
