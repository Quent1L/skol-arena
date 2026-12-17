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

**Any member** can add it as a custom connector in Claude (Settings → Connectors). Claude then
opens Skol Arena: they sign in as usual, password or SSO, and choose what the AI may do. The
connection is listed in their settings, where they can disconnect it; its access ends at once.

Signing in this way needs the instance to be served over **HTTPS** (or `localhost` in
development). Clients identify themselves with a
[Client ID Metadata Document](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/):
nothing to register, and no anonymous client registration is open. To read that document,
the server makes an HTTPS request to the client's own address, so it needs outbound access to
the Internet.

**Super admins** can also create a **personal token**, for clients such as Claude Code, and
for instances without HTTPS. The token is shown once, lasts 90 days unless you choose
otherwise, and can be revoked at any time:

```bash
claude mcp add --transport http skol https://your-instance.example/mcp \
  --header "Authorization: Bearer <token>"
```

Your reverse proxy must let `/mcp` and `/.well-known/` through to the server, and pass the
`Authorization` header along.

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
