---
type: fixed
title: The hidden email and password sign-in now works for creating an account too
audience: self-hosters
---
When the email and password form is hidden in favour of single sign-on, the hidden way back
to it (five taps on "Sign in", or `?native=true` in the address) now also carries over to
sign-up: after entering an invitation code, you can create an account with an email and a
password instead of being sent to single sign-on.

To invite someone straight to it, add `&login=native` to their invitation link:
`/signup?code=<code>&login=native`.
