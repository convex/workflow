/// <reference types="vite/client" />

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createEvent, getStatus, sendEvent } from "@convex-dev/workflow";
import { v } from "convex/values";
import { components, internal } from "../_generated/api";
import { initConvexTest } from "../setup.test";
import { workflow } from "./crossWorkflowEvent";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// Workflow b waits by ID on an event created for workflow a. send used to
// enqueue a (the event's owner), so b never resumed.
test("a send resumes the workflow waiting on another workflow's event", async () => {
  const t = initConvexTest();
  const a = await t.run((ctx) =>
    workflow.start(ctx, internal.test.crossWorkflowEvent.sleepOnce, {}),
  );
  const eventId = await t.run((ctx) =>
    createEvent(ctx, components.workflow, { name: "shared", workflowId: a }),
  );
  const b = await t.run((ctx) =>
    workflow.start(ctx, internal.test.crossWorkflowEvent.waitById, { eventId }),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await t.run((ctx) =>
    sendEvent(ctx, components.workflow, {
      id: eventId,
      validator: v.string(),
      value: "hello",
    }),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await t.run((ctx) => getStatus(ctx, components.workflow, b))).toEqual({
    type: "completed",
    result: "hello",
  });
});
