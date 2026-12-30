import { expect, test } from "vitest";
import { parseClientMessage } from "../../shared/protocol.ts";

const key = "a".repeat(32);

test("tidies up names and tasks", () => {
  expect(parseClientMessage(JSON.stringify({ type: "join", key, name: "  Ana \n B " }))).toEqual({ type: "join", key, name: "Ana B" });
});

test.each([
  "not json",
  "null",
  "[]",
  '{"type":"nope"}',
  JSON.stringify({ type: "join", key, name: "   " }),
  JSON.stringify({ type: "join", key, name: "x".repeat(25) }),
  JSON.stringify({ type: "join", key: "short", name: "Ana" }),
  JSON.stringify({ type: "add", text: "x".repeat(141) }),
  JSON.stringify({ type: "tick", id: "1", done: true }),
  JSON.stringify({ type: "tick", id: 1, done: "yes" }),
  JSON.stringify({ type: "skip", from: null }),
  JSON.stringify({ type: "voice" }),
  JSON.stringify({ type: "voice", voice: { session: "nope", speaker: "a".repeat(16), muted: false, deafened: false } }),
  JSON.stringify({ type: "signal", to: "nope", data: "" }),
  JSON.stringify({ type: "add", text: "ok", padding: "x".repeat(3000) }),
])("rejects %s", (raw) => {
  expect(parseClientMessage(raw)).toBeNull();
});
