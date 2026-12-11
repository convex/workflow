---
"@convex-dev/workflow": patch
---

A step result is now recorded even if the step was started before a `restart`.
Before, it was dropped, so the restarted workflow waited on that step forever.
This fixes `restart` after `cancel` (the canceled step now replays as canceled)
and `restart` while a step from the failed run is still running.
