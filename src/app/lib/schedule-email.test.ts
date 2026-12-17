import assert from "node:assert/strict";
import test from "node:test";
import { buildScheduleMessage } from "./schedule-email.ts";

test("the schedule email lists each crew member's shifts and skips the superintendent id", () => {
  const message = buildScheduleMessage({
    course: "The Legends",
    weekLabel: "December 14–20, 2026",
    excludeIds: ["s1"],
    staff: [
      { id: "s1", name: "Hal Gray", email: "hal@chateauelan.com" },
      { id: "s2", name: "John Mercer", email: "john@club.test" },
    ],
    entries: [
      { staffId: "s2", day: "Mon", shift: "5:30am–2:00pm", tasks: ["Mow greens"] },
    ],
  });
  assert.deepEqual(message.to, ["john@club.test"]);
  assert.deepEqual(message.missingEmail, []);
  assert.match(message.text, /John Mercer/);
  assert.match(message.text, /Mon: 5:30am–2:00pm — Mow greens/);
  assert.equal(message.text.includes("Hal Gray"), false);
});

test("a crew member without an email blocks the send", () => {
  const message = buildScheduleMessage({
    course: "The Legends",
    weekLabel: "December 14–20, 2026",
    staff: [{ id: "s2", name: "John Mercer", email: "" }],
    entries: [],
  });
  assert.deepEqual(message.to, []);
  assert.deepEqual(message.missingEmail, ["John Mercer"]);
});
