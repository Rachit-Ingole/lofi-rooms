import type { Play } from "./playback.ts";

export const LIMITS = {
  name: 24,
  task: 140,
  tasksPerPerson: 30,
  peopleHere: 25,
  peopleSaved: 200,
  messageBytes: 2048,
  /** Everyone in voice sends their voice to everyone else, so this keeps upload speeds reasonable. */
  voice: 8,
  /** Messages that set up a voice call are longer than the rest. */
  signalBytes: 16_384,
} as const;

export const ROOM_ID = /^[a-z0-9]{10}$/;

/** Sent on a timer to keep the connection alive. The room answers without waking up. */
export const HEARTBEAT = "hb";
export const HEARTBEAT_REPLY = "hb-ok";

/** WebSocket close codes the page treats as final, so it doesn't try to reconnect. */
export const CLOSE = { noSuchRoom: 4404, full: 4429 } as const;

export interface Voice {
  /** Picked by the browser each time it joins voice. Names one end of a call. */
  session: string;
  /** Stays the same for one browser in every room, so friends keep the volume they set for each other. */
  speaker: string;
  muted: boolean;
  deafened: boolean;
}

export interface Person {
  id: number;
  name: string;
  here: boolean;
  /** Null when they aren't in voice. */
  voice: Voice | null;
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
  | { type: "skip"; from: number }
  /** Joins voice, or updates mute and deafen. */
  | { type: "voice"; voice: Voice | null }
  /** Passed on unread to another browser in voice, to set up a direct call. */
  | { type: "signal"; to: string; data: string };

export type ServerMessage =
  | { type: "state"; you: number; play: Play; people: Person[]; tasks: Task[] }
  | { type: "clock"; sentAt: number; now: number }
  | { type: "signal"; from: string; data: string }
  /** The room took this browser out of voice. */
  | { type: "voice-end"; reason: "full" | "moved" }
  | { type: "error"; message: string };

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

const shortId = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{16}$/.test(value);

/** Checks a raw message from a browser. Returns null for anything malformed. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > LIMITS.signalBytes) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== "object" || m === null) return null;
  if (raw.length > LIMITS.messageBytes && m.type !== "signal") return null;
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
    case "voice": {
      if (m.voice === null) return { type: "voice", voice: null };
      const v = m.voice as Record<string, unknown> | undefined;
      if (typeof v !== "object" || !shortId(v.session) || !shortId(v.speaker) || typeof v.muted !== "boolean" || typeof v.deafened !== "boolean") return null;
      return { type: "voice", voice: { session: v.session, speaker: v.speaker, muted: v.muted, deafened: v.deafened } };
    }
    case "signal":
      return shortId(m.to) && typeof m.data === "string" ? { type: "signal", to: m.to, data: m.data } : null;
    default:
      return null;
  }
}
