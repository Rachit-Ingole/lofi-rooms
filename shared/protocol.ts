import type { Play } from "./playback.ts";

export const LIMITS = {
  name: 24,
  task: 140,
  tasksPerPerson: 30,
  peopleHere: 25,
  peopleSaved: 200,
  messageBytes: 2048,
} as const;

export const ROOM_ID = /^[a-z0-9]{10}$/;

/** Sent on a timer to keep the connection alive. The room answers without waking up. */
export const HEARTBEAT = "hb";
export const HEARTBEAT_REPLY = "hb-ok";

/** WebSocket close codes the page treats as final, so it doesn't try to reconnect. */
export const CLOSE = { noSuchRoom: 4404, full: 4429 } as const;

export interface Person {
  id: number;
  name: string;
  here: boolean;
}

export interface Task {
  id: number;
  person: number;
  text: string;
  done: boolean;
}

export type ClientMessage =
  /** `key` is a private random value that lets the same browser come back as the same person. */
  | { type: "join"; key: string; name: string }
  | { type: "clock"; sentAt: number }
  | { type: "add"; text: string }
  | { type: "tick"; id: number; done: boolean }
  | { type: "remove"; id: number }
  /** `from` is the startedAt of the song being skipped, so two people skipping at once skip one song. */
  | { type: "skip"; from: number };

export type ServerMessage =
  | { type: "state"; you: number; play: Play; people: Person[]; tasks: Task[] }
  | { type: "clock"; sentAt: number; now: number }
  | { type: "error"; message: string };

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

/** Checks a raw message from a browser. Returns null for anything malformed. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== "object" || m === null) return null;
  switch (m.type) {
    case "join": {
      const name = text(m.name, LIMITS.name);
      const key = typeof m.key === "string" && /^[a-zA-Z0-9-]{16,64}$/.test(m.key) ? m.key : null;
      return name && key ? { type: "join", key, name } : null;
    }
    case "add": {
      const task = text(m.text, LIMITS.task);
      return task ? { type: "add", text: task } : null;
    }
    case "tick":
      return Number.isSafeInteger(m.id) && typeof m.done === "boolean"
        ? { type: "tick", id: m.id as number, done: m.done }
        : null;
    case "remove":
      return Number.isSafeInteger(m.id) ? { type: "remove", id: m.id as number } : null;
    case "skip":
      return Number.isFinite(m.from) ? { type: "skip", from: m.from as number } : null;
    case "clock":
      return Number.isFinite(m.sentAt) ? { type: "clock", sentAt: m.sentAt as number } : null;
    default:
      return null;
  }
}
