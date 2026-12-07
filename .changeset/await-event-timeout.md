---
"@convex-dev/workflow": minor
---

`step.awaitEvent` takes an optional `timeout` in milliseconds. With it, the call
resolves to `{ kind: "event", value }` or `{ kind: "timeout" }` instead of
waiting forever. Waits without `timeout` are unchanged.
