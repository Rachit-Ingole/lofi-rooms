import type { Play } from "../shared/playback.ts";
import {
  CLOSE,
  HEARTBEAT,
  HEARTBEAT_REPLY,
  type ClientMessage,
  type Person,
  type ServerMessage,
  type Task,
  type Visitor,
} from "../shared/protocol.ts";
import type { SceneId } from "../shared/scenes.ts";
import type { Levels } from "../shared/sounds.ts";

export interface RoomState {
  you: number;
  host: number | null;
  waiting: Visitor[];
  play: Play;
  people: Person[];
  tasks: Task[];
  sounds: Levels;
  scene: SceneId;
}

export interface Snapshot {
  status: "connecting" | "open" | "lost" | "missing" | "full" | "waiting" | "refused" | "removed";
  /** While waiting outside: whether anyone is inside to answer. */
  company: boolean;
  /** Failed attempts in a row since the last working connection. */
  failures: number;
  room: RoomState | null;
  error: string | null;
}

/** The parts of the connection that voice needs to hear about. */
export interface VoiceEvents {
  /** Connected or reconnected. The room has forgotten that this browser was in voice. */
  opened(): void;
  lost(): void;
  signal(from: string, data: string): void;
  /** The host took this person out of the room. */
  removed(person: number): void;
  ended(reason: "full" | "moved"): void;
}

const HEARTBEAT_MS = 45_000;
const REPLY_MS = 10_000;
const CLOCK_SAMPLES = 5;
/** Trying again on its own won't help with these. */
const FINAL: Record<number, Snapshot["status"]> = {
  [CLOSE.noSuchRoom]: "missing",
  [CLOSE.full]: "full",
  [CLOSE.refused]: "refused",
  [CLOSE.removed]: "removed",
};

/** A private value that lets this browser come back to a room as the same person. */
export function personKey(): string {
  const saved = localStorage.getItem("lofi-key");
  if (saved) return saved;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem("lofi-key", key);
  return key;
}

export class RoomConnection {
  voice: VoiceEvents | null = null;
  onReaction: ((person: number, emoji: number) => void) | null = null;
  private snapshot: Snapshot = { status: "connecting", company: false, failures: 0, room: null, error: null };
  private ws: WebSocket | null = null;
  private closed = false;
  private retry?: number;
  private heartbeat?: number;
  private replyTimer?: number;
  private errorTimer?: number;
  /** Add to performance.now() to get the room's clock. Computer clocks can't be trusted to agree. */
  private clockOffset: number | null = null;
  private samples: { trip: number; offset: number }[] = [];

  constructor(
    private readonly roomId: string,
    private readonly name: string,
    private readonly onChange: (snapshot: Snapshot) => void,
  ) {
    this.connect();
    window.addEventListener("online", this.reconnectNow);
    window.addEventListener("pagehide", this.pageLeft);
    window.addEventListener("pageshow", this.reconnectNow);
  }

  /** The room's clock in ms, or null until it has been measured. */
  now = (): number | null => (this.clockOffset === null ? null : performance.now() + this.clockOffset);

  send(message: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  close(): void {
    this.closed = true;
    window.removeEventListener("online", this.reconnectNow);
    window.removeEventListener("pagehide", this.pageLeft);
    window.removeEventListener("pageshow", this.reconnectNow);
    this.stopTimers();
    this.ws?.close();
  }

  private update(change: Partial<Snapshot>): void {
    if (this.closed) return;
    this.snapshot = { ...this.snapshot, ...change };
    this.onChange(this.snapshot);
  }

  private connect(): void {
    const scheme = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${scheme}://${location.host}/api/rooms/${this.roomId}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      this.samples = [];
      this.send({ type: "join", key: personKey(), name: this.name });
      this.voice?.opened();
      this.askClock();
      this.heartbeat = window.setInterval(() => {
        ws.send(HEARTBEAT);
        clearTimeout(this.replyTimer);
        this.replyTimer = window.setTimeout(() => this.drop(ws), REPLY_MS);
      }, HEARTBEAT_MS);
    };
    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      if (event.data === HEARTBEAT_REPLY) return clearTimeout(this.replyTimer);
      this.receive(JSON.parse(event.data) as ServerMessage);
    };
    ws.onclose = (event) => {
      const final = FINAL[event.code];
      if (final) {
        this.stopTimers();
        this.update({ status: final, room: null });
        this.ws = null;
      } else {
        this.drop(ws);
      }
    };
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case "state": {
        const { type: _, ...room } = message;
        this.update({ status: "open", failures: 0, room });
        break;
      }
      case "waiting":
        this.update({ status: "waiting", failures: 0, room: null, company: message.company });
        break;
      case "removed":
        this.voice?.removed(message.person);
        break;
      case "clock": {
        // Assume the reply took as long as the question. The quickest trip gives the best estimate.
        const received = performance.now();
        const first = this.clockOffset === null;
        const trip = received - message.sentAt;
        this.samples.push({ trip, offset: message.now - (message.sentAt + trip / 2) });
        this.clockOffset = this.samples.reduce((a, b) => (b.trip < a.trip ? b : a)).offset;
        if (first) this.update({}); // Clocks can be shown now
        if (this.samples.length < CLOCK_SAMPLES) this.askClock();
        break;
      }
      case "reaction":
        this.onReaction?.(message.person, message.emoji);
        break;
      case "signal":
        this.voice?.signal(message.from, message.data);
        break;
      case "voice-end":
        this.voice?.ended(message.reason);
        break;
      case "error":
        clearTimeout(this.errorTimer);
        this.update({ error: message.message });
        this.errorTimer = window.setTimeout(() => this.update({ error: null }), 8000);
        break;
    }
  }

  private askClock(): void {
    this.send({ type: "clock", sentAt: performance.now() });
  }

  /** Gives up on a connection and tries again, waiting longer after each failure. */
  private drop(ws: WebSocket): void {
    if (this.ws !== ws || this.closed) return;
    this.ws = null;
    this.stopTimers();
    ws.close();
    const failures = this.snapshot.failures + 1;
    this.update({ status: "lost", failures });
    this.voice?.lost();
    const wait = Math.min(30_000, 500 * 2 ** failures) * (0.5 + Math.random() / 2);
    this.retry = window.setTimeout(() => this.connect(), wait);
  }

  private reconnectNow = (): void => {
    if (this.ws || this.closed || this.snapshot.status !== "lost") return;
    clearTimeout(this.retry);
    this.connect();
  };

  /** Browsers may keep a page frozen for the Back button, with its connection open, so friends would still see this person here. */
  private pageLeft = (): void => {
    if (this.ws) this.drop(this.ws);
  };

  private stopTimers(): void {
    clearTimeout(this.retry);
    clearInterval(this.heartbeat);
    clearTimeout(this.replyTimer);
  }
}
