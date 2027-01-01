import { expect, test } from "vitest";
import { parseClientMessage } from "../../shared/protocol.ts";

const key = "a".repeat(32);

test("tidies up names and tasks", () => {
  expect(parseClientMessage(JSON.stringify({ type: "join", key, name: "  Ana \n B " }))).toEqual({ type: "join", key, name: "Ana B" });
});

test("a note can be cleared, and a sound level is rounded", () => {
  expect(parseClientMessage('{"type":"note","id":1,"note":""}')).toEqual({ type: "note", id: 1, note: "" });
  expect(parseClientMessage('{"type":"sound","id":"rain","level":0.12345}')).toEqual({ type: "sound", id: "rain", level: 0.12 });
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
  JSON.stringify({ type: "repeat", on: 1 }),
  JSON.stringify({ type: "pick", track: 16 }),
  JSON.stringify({ type: "pick", track: 1.5 }),
  JSON.stringify({ type: "react", emoji: 8 }),
  JSON.stringify({ type: "react", emoji: "👋" }),
  JSON.stringify({ type: "scene", id: "moon" }),
  JSON.stringify({ type: "note", id: 1, note: "x".repeat(81) }),
  JSON.stringify({ type: "note", id: 1, note: "   " }),
  JSON.stringify({ type: "sound", id: "siren", level: 0.5 }),
  JSON.stringify({ type: "sound", id: "rain", level: 1.5 }),
  JSON.stringify({ type: "focus", phase: "asleep", clock: null }),
  JSON.stringify({ type: "focus", phase: "working" }),
  JSON.stringify({ type: "focus", phase: "working", clock: { length: 5, spent: 0, running: true } }),
  JSON.stringify({ type: "focus", phase: "working", clock: { length: null, spent: -1, running: true } }),
  JSON.stringify({ type: "voice" }),
  JSON.stringify({ type: "voice", voice: { session: "nope", speaker: "a".repeat(16), muted: false, deafened: false } }),
  JSON.stringify({ type: "signal", to: "nope", data: "" }),
  JSON.stringify({ type: "add", text: "ok", padding: "x".repeat(3000) }),
])("rejects %s", (raw) => {
  expect(parseClientMessage(raw)).toBeNull();
});
