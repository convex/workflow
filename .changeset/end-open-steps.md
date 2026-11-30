---
"@convex-dev/workflow": patch
---

Canceling a workflow marks its steps still in progress as canceled: their queued
jobs and child workflows are canceled, and their event waits stop waiting.
Before, those steps stayed in progress forever, so `restart` on a canceled
workflow never ran the handler. A result that arrives for a step that already
ended is ignored. A step still running when a workflow fails records its result
when it finishes, and if the workflow was restarted meanwhile, the restarted run
continues. A workflow replays once its last step in progress ends, not after
each one. Sending an event by name skips waits that already ended and goes to
the next one.
