---
layout: ../../layouts/DocsLayout.astro
title: AI Connection
description: Connect Claude or another MCP client to Skol Arena — what it can read and write, how permissions work, and what leaves your instance.
---

Skol Arena can answer an AI client such as Claude over
[MCP](https://modelcontextprotocol.io). Each person connects their own AI to their own
account: the instance holds no AI key and pays for nothing. The AI reads figures, and a super
admin's AI can also suggest badges and messages for the rules engine.

It is **off by default**. Set `MCP_ENABLED="true"` and restart the server to turn it on.

## Connecting

The address is your instance's own, followed by `/mcp`. It is shown in **Settings → AI
connection**.

Super admins can create a **personal token** there, for clients such as Claude Code. The token
is shown once, lasts 90 days unless you choose otherwise, and can be revoked at any time:

```bash
claude mcp add --transport http skol https://your-instance.example/mcp \
  --header "Authorization: Bearer <token>"
```

Your reverse proxy must let `/mcp` through, and pass the `Authorization` header along.

## What an AI may do

Super admins choose it under **Admin → AI permissions**, per role, with exceptions per person.

| Permission              | What it opens                                                 | Players | Super admins | By default |
| ----------------------- | ------------------------------------------------------------- | ------- | ------------ | ---------- |
| Their own stats         | Record, streaks, MMR and badges of the connected person       | Yes     | Yes          | On         |
| Season stats            | Overall figures without any name                              | Yes     | Yes          | On         |
| Other players' stats    | Leaderboards, profiles and head-to-heads, with short names    | Yes     | Yes          | **Off**    |
| Read and simulate rules | The badges and messages in place, and what a rule would do    | Never   | Yes          | On         |
| Propose rules           | Suggestions that wait in the app for a super admin's decision | Never   | Yes          | On         |
| Publish messages        | Messages that go live without review                          | Never   | Yes          | **Off**    |

Tournament admins have the same limits as players. "Never" cannot be lifted, not even by an
exception. Permissions are read again on each request, so a change applies at once, and an
account that is deactivated or demoted loses its access with it.

**A badge always needs a human decision.** An AI can only propose one. It shows up under
**Admin → Rules engine → Proposals**, with how many players it would have reached.

Messages published directly are limited to 20 an hour per person, and listed in the **Message
journal**, where each change can be undone.

## What leaves your instance

Whatever the AI reads is sent to its provider. Before opening it up, know that:

- **Full names and email addresses are never sent.** Players are an id, and a short name only
  with _Other players' stats_.
- **Rule texts are sent as they are written.** A first name typed by hand in a message goes out
  with it.
- A player only gets the seasons they can see in the app, so organizations stay separate.
