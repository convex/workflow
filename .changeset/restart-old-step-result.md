---
"@convex-dev/workflow": patch
---

Restarting a workflow that failed while one of its steps was still running no
longer leaves it in progress forever. When that step finished, its result was
dropped because it belonged to the earlier generation, so the restarted workflow
waited on it. Now the result is recorded and the workflow replays.
