---
"@convex-dev/workflow": patch
---

Canceling a workflow now marks its in-progress steps as canceled. Before, they
stayed in progress forever, so `restart` without `from` on a canceled workflow
left it in progress and never ran the handler.
