import { DurableObject } from "cloudflare:workers";
import { playAt, type Play } from "../shared/playback.ts";
import { PLAYLIST } from "../shared/playlist.ts";
import {
  CLOSE,
  HEARTBEAT,
  HEARTBEAT_REPLY,
  LIMITS,
  parseClientMessage,
  type ClientMessage,
  type Person,
  type ServerMessage,
  type Task,
} from "../shared/protocol.ts";

/** Kept on each connection so it survives hibernation. */
interface Attachment {
  person: number;
  joinedAt: number;
}

/** A connection with no heartbeat for this long is treated as gone. */
const STALE_MS = 150_000;
/** Each connection may send a burst of this many messages, refilled at this rate. */
const BURST = 20;
const PER_SECOND = 2;

/**
 * One study room. It uses hibernating WebSockets and no timers, so an idle room costs nothing,
 * and it only writes to storage when somebody changes something.
 */
export class Room extends DurableObject {
  private sql = this.ctx.storage.sql;
  private created: boolean;
  private allowance = new WeakMap<WebSocket, { left: number; at: number }>();

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.created = this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'room'").toArray().length > 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(HEARTBEAT, HEARTBEAT_REPLY));
  }

  create(): void {
    if (this.created) return;
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("CREATE TABLE room (track INTEGER NOT NULL, started_at INTEGER NOT NULL)");
      this.sql.exec("CREATE TABLE people (id INTEGER PRIMARY KEY, key TEXT NOT NULL, name TEXT NOT NULL)");
      this.sql.exec(
        "CREATE TABLE tasks (id INTEGER PRIMARY KEY, person INTEGER NOT NULL, text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)",
      );
      this.sql.exec("INSERT INTO room VALUES (0, ?)", Date.now());
    });
    this.created = true;
  }

  override async fetch(_request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    // A browser can't read why a WebSocket was refused, so accept it and close it with a reason.
    if (!this.created || this.ctx.getWebSockets().length >= LIMITS.peopleHere) {
      server.accept();
      if (this.created) server.close(CLOSE.full, "This room is full");
      else server.close(CLOSE.noSuchRoom, "No such room");
    } else {
      this.ctx.acceptWebSocket(server);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== "string" || raw.length > LIMITS.messageBytes) return;
    if (!this.spend(ws)) return this.send(ws, { type: "error", message: "That was a lot at once. Wait a few seconds." });
    const message = parseClientMessage(raw);
    if (!message) return this.send(ws, { type: "error", message: "The room didn't understand that." });

    try {
      this.handle(ws, message);
    } catch (error) {
      // Most likely the free plan's daily storage limit.
      console.error("Room message failed", error);
      this.send(ws, {
        type: "error",
        message: "The room couldn't save that. The site may have hit its free daily limit, which resets at 00:00 UTC.",
      });
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    this.leave(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    this.leave(ws);
  }

  private handle(ws: WebSocket, message: ClientMessage): void {
    if (message.type === "clock") return this.send(ws, { type: "clock", sentAt: message.sentAt, now: Date.now() });
    if (message.type === "join") return this.join(ws, message.key, message.name);

    const me = this.attachment(ws)?.person;
    if (me === undefined) return;

    switch (message.type) {
      case "add": {
        const { n } = this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM tasks WHERE person = ?", me).one();
        if (n >= LIMITS.tasksPerPerson) {
          return this.send(ws, { type: "error", message: `You can have ${LIMITS.tasksPerPerson} tasks. Remove one first.` });
        }
        this.sql.exec("INSERT INTO tasks (person, text) VALUES (?, ?)", me, message.text);
        break;
      }
      // Both check the owner, so people can only change their own tasks.
      case "tick":
        this.sql.exec("UPDATE tasks SET done = ? WHERE id = ? AND person = ?", message.done ? 1 : 0, message.id, me);
        break;
      case "remove":
        this.sql.exec("DELETE FROM tasks WHERE id = ? AND person = ?", message.id, me);
        break;
      case "skip": {
        const current = this.play();
        if (current.startedAt === message.from) {
          this.sql.exec("UPDATE room SET track = ?, started_at = ?", (current.track + 1) % PLAYLIST.length, Date.now());
        }
        break;
      }
    }
    this.broadcast();
  }

  private join(ws: WebSocket, key: string, name: string): void {
    const known = this.sql.exec<{ id: number; name: string }>("SELECT id, name FROM people WHERE key = ?", key).toArray()[0];
    let person = known?.id;
    if (person === undefined) {
      const { n } = this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM people").one();
      if (n >= LIMITS.peopleSaved) return ws.close(CLOSE.full, "This room is full");
      person = this.sql
        .exec<{ id: number }>("INSERT INTO people (key, name) VALUES (?, ?) RETURNING id", key, name)
        .one().id;
    } else if (known!.name !== name) {
      this.sql.exec("UPDATE people SET name = ? WHERE id = ?", name, person);
    }
    ws.serializeAttachment({ person, joinedAt: Date.now() } satisfies Attachment);
    this.broadcast();
  }

  private leave(ws: WebSocket): void {
    const me = this.attachment(ws)?.person;
    ws.serializeAttachment(null);
    if (me === undefined) return;
    // Forget people who leave nothing behind. Those with tasks stay listed as away.
    if (!this.here().has(me)) {
      this.sql.exec("DELETE FROM people WHERE id = ? AND NOT EXISTS (SELECT 1 FROM tasks WHERE person = ?)", me, me);
    }
    this.broadcast();
  }

  private play(): Play {
    const row = this.sql.exec<{ track: number; started_at: number }>("SELECT track, started_at FROM room").one();
    return playAt({ track: row.track, startedAt: row.started_at }, Date.now(), PLAYLIST);
  }

  private attachment(ws: WebSocket): Attachment | null {
    return ws.deserializeAttachment() as Attachment | null;
  }

  /** The people with a live connection. One person may have several tabs open. */
  private here(): Set<number> {
    const here = new Set<number>();
    for (const ws of this.ctx.getWebSockets()) {
      const info = this.attachment(ws);
      if (!info) continue;
      const lastSeen = Math.max(info.joinedAt, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
      if (Date.now() - lastSeen < STALE_MS) here.add(info.person);
    }
    return here;
  }

  private broadcast(): void {
    const here = this.here();
    const tasks: Task[] = this.sql
      .exec<{ id: number; person: number; text: string; done: number }>("SELECT id, person, text, done FROM tasks ORDER BY id")
      .toArray()
      .map((t) => ({ ...t, done: t.done === 1 }));
    const withTasks = new Set(tasks.map((t) => t.person));
    const people: Person[] = this.sql
      .exec<{ id: number; name: string }>("SELECT id, name FROM people ORDER BY id")
      .toArray()
      .filter((p) => here.has(p.id) || withTasks.has(p.id))
      .map((p) => ({ ...p, here: here.has(p.id) }));
    const play = this.play();
    for (const ws of this.ctx.getWebSockets()) {
      const you = this.attachment(ws)?.person;
      if (you !== undefined) this.send(ws, { type: "state", you, play, people, tasks });
    }
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The connection is already closing; webSocketClose tidies up.
    }
  }

  private spend(ws: WebSocket): boolean {
    const now = Date.now();
    const last = this.allowance.get(ws) ?? { left: BURST, at: now };
    const left = Math.min(BURST, last.left + ((now - last.at) / 1000) * PER_SECOND);
    this.allowance.set(ws, { left: left >= 1 ? left - 1 : left, at: now });
    return left >= 1;
  }
}
