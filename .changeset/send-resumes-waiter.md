---
"@convex-dev/workflow": patch
---

Sending an event that another workflow waits on by ID now resumes the waiting
workflow. Before, `sendEvent` resumed the workflow that created the event, so
the waiting workflow stayed in progress until something else replayed it.
