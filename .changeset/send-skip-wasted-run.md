---
"@convex-dev/workflow": patch
---

Sending an event no longer runs the waiting workflow while it has another step
still in progress. Before, a workflow waiting on events created by two other
workflows ran once for nothing when the first event arrived.
