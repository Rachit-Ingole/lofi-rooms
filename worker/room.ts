import { DurableObject } from "cloudflare:workers";
import type { Focus } from "../shared/focus.ts";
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
  type Voice,
} from "../shared/protocol.ts";
import type { SceneId } from "../shared/scenes.ts";
import { levelsIn, type Levels } from "../shared/sounds.ts";

/** Kept on each connection so it survives hibernation. */
interface Attachment {
  person: number;
  joinedAt: number;
  voice: Voice | null;
}

/** The same, for someone who hasn't been let in yet. */
interface Outside {
  id: string;
  key: string;
  name: string;
  joinedAt: number;
}

/** A connection with no heartbeat for this long is treated as gone. */
const STALE_MS = 150_000;
/** How long the host can be gone before someone else takes over. Long enough for a reload or a dropped connection. */
const HOST_AWAY_MS = 20_000;
/** A room nobody opens for this long is deleted. */
export const KEEP_MS = 30 * 24 * 60 * 60_000;
/** A room nobody ever goes into is deleted sooner, so bots can't fill the storage. */
export const KEEP_UNOPENED_MS = 2 * 24 * 60 * 60_000;
/** Each connection may send a burst of this many messages, refilled at this rate. */
const BURST = 20;
const PER_SECOND = 2;
/** Joining a voice chat takes several messages per person already in it, so those are counted apart. */
const SIGNAL_BURST = 100;
const SIGNALS_PER_SECOND = 10;
/** Someone who ignores the limits is cut off after this many bursts' worth of extra messages. Messages count towards the free daily limit. */
const FLOOD = 4;

interface Allowance {
  left: number;
  at: number;
  /** Messages over the limit since they last paused. */
  over: number;
}

/**
 * One study room. It uses hibernating WebSockets and no running timers, so an idle room costs nothing,
 * and it only writes to storage when somebody comes, goes or changes something.
 *
 * An alarm is always set. It hands over the host soon after they leave, and otherwise checks whether the room is still used.
 */
export class Room extends DurableObject {
  private sql = this.ctx.storage.sql;
  private created: boolean;
  private allowance = new WeakMap<WebSocket, Allowance>();
  private signalAllowance = new WeakMap<WebSocket, Allowance>();
  private handingOver = false;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.created = this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'room'").toArray().length > 0;
    if (this.created && this.upgrade()) void ctx.storage.setAlarm(Date.now() + KEEP_MS);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(HEARTBEAT, HEARTBEAT_REPLY));
  }

  /** `host` is the private key of whoever made the room. */
  create(host: string | null = null): void {
    if (this.created) return;
    this.ctx.storage.transactionSync(() => {
      // Made in one go, because every step counts towards the free plan's daily limit. Older rooms get here through upgrade().
      this.sql.exec(`CREATE TABLE room (
        track INTEGER NOT NULL, started_at INTEGER NOT NULL, sounds TEXT NOT NULL DEFAULT '{}', repeat_song INTEGER NOT NULL DEFAULT 0,
        scene TEXT NOT NULL DEFAULT 'study', host TEXT, stand_in TEXT, used_at INTEGER NOT NULL)`);
      this.sql.exec("CREATE TABLE people (id INTEGER PRIMARY KEY, key TEXT NOT NULL, name TEXT NOT NULL, focus TEXT)");
      this.sql.exec(
        "CREATE TABLE tasks (id INTEGER PRIMARY KEY, person INTEGER NOT NULL, text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '')",
      );
      this.sql.exec("CREATE TABLE guests (key TEXT PRIMARY KEY)");
      this.sql.exec("INSERT INTO room (track, started_at, host, used_at) VALUES (0, ?, ?, ?)", Date.now(), host, Date.now() + KEEP_UNOPENED_MS - KEEP_MS);
    });
    void this.ctx.storage.setAlarm(Date.now() + KEEP_UNOPENED_MS);
    this.created = true;
  }

  /** Adds what newer versions of the site need, so rooms made earlier keep working. Returns true if the room had no alarm yet. */
  private upgrade(): boolean {
    const has = new Set(this.sql.exec<{ name: string }>("SELECT name FROM pragma_table_info('room')").toArray().map((c) => c.name));
    if (!has.has("sounds")) {
      this.sql.exec("ALTER TABLE tasks ADD COLUMN note TEXT NOT NULL DEFAULT ''");
      this.sql.exec("ALTER TABLE people ADD COLUMN focus TEXT"); // Null means working, with no clock
      this.sql.exec(`ALTER TABLE room ADD COLUMN sounds TEXT NOT NULL DEFAULT '{}'`);
    }
    if (!has.has("repeat_song")) this.sql.exec("ALTER TABLE room ADD COLUMN repeat_song INTEGER NOT NULL DEFAULT 0");
    if (!has.has("scene")) this.sql.exec("ALTER TABLE room ADD COLUMN scene TEXT NOT NULL DEFAULT 'study'");
    if (!has.has("host")) {
      this.sql.exec("ALTER TABLE room ADD COLUMN host TEXT"); // Whoever made the room. Null until the next person comes in
      this.sql.exec("ALTER TABLE room ADD COLUMN stand_in TEXT"); // Host while they are away
      this.sql.exec("CREATE TABLE guests (key TEXT PRIMARY KEY)"); // Everyone who has been let in
      this.sql.exec("INSERT OR IGNORE INTO guests SELECT key FROM people");
    }
    if (has.has("used_at")) return false;
    this.sql.exec("ALTER TABLE room ADD COLUMN used_at INTEGER NOT NULL DEFAULT 0"); // When someone last came in or the last person left
    this.markUsed();
    return true;
  }

  override async fetch(_request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    // A browser can't read why a WebSocket was refused, so accept it and close it with a reason.
    if (this.created) {
      const all = this.ctx.getWebSockets();
      // Strangers can't use up the space: people outside make way for new connections.
      if (all.length >= LIMITS.peopleHere + LIMITS.waiting) all.find((ws) => !this.attachment(ws))?.close(CLOSE.full, "Too many waiting");
      this.ctx.acceptWebSocket(server);
    } else {
      server.accept();
      server.close(CLOSE.noSuchRoom, "No such room");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (ws.readyState !== WebSocket.OPEN) return; // Cut off, with messages still on their way
    if (typeof raw !== "string" || raw.length > LIMITS.signalBytes) return this.cutOff(ws); // The site never sends these
    const message = parseClientMessage(raw);
    if (message?.type === "signal") {
      if (this.spend(ws, this.signalAllowance, SIGNAL_BURST, SIGNALS_PER_SECOND)) this.signal(ws, message.to, message.data);
      return;
    }
    if (!this.spend(ws, this.allowance, BURST, PER_SECOND)) {
      const { over } = this.allowance.get(ws)!;
      if (over % BURST === 1) this.send(ws, { type: "error", message: "That was a lot at once. Wait a few seconds." });
      return;
    }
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

  override async alarm(): Promise<void> {
    this.handingOver = false;
    if (!this.created) return;
    if (this.live().length > 0) {
      this.markUsed();
      this.handOver();
    }
    const { used_at } = this.sql.exec<{ used_at: number }>("SELECT used_at FROM room").one();
    if (Date.now() < used_at + KEEP_MS) return this.ctx.storage.setAlarm(used_at + KEEP_MS);

    this.created = false;
    for (const ws of this.ctx.getWebSockets()) this.sendAway(ws, CLOSE.noSuchRoom, "No such room"); // Anyone still waiting outside
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  private markUsed(): void {
    this.sql.exec("UPDATE room SET used_at = ?", Date.now());
  }

  /** When the host has been away for a while, whoever has been here longest takes over. */
  private handOver(): void {
    const live = this.live();
    const host = this.host();
    if (live.some((c) => c.info.person === host)) return;
    const next = live.reduce((a, b) => (b.info.joinedAt < a.info.joinedAt ? b : a)).info.person;
    this.sql.exec("UPDATE room SET stand_in = (SELECT key FROM people WHERE id = ?)", next);
    this.broadcast();
  }

  private handle(ws: WebSocket, message: ClientMessage): void {
    if (message.type === "clock") return this.send(ws, { type: "clock", sentAt: message.sentAt, now: Date.now() });
    if (message.type === "join") return this.join(ws, message.key, message.name);

    const me = this.attachment(ws)?.person;
    if (me === undefined) return;

    switch (message.type) {
      case "voice":
        if (!this.setVoice(ws, message.voice)) return;
        break;
      case "add": {
        const { n } = this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM tasks WHERE person = ?", me).one();
        if (n >= LIMITS.tasksPerPerson) {
          return this.send(ws, { type: "error", message: `You can have ${LIMITS.tasksPerPerson} tasks. Remove one first.` });
        }
        this.sql.exec("INSERT INTO tasks (person, text) VALUES (?, ?)", me, message.text);
        break;
      }
      // These check the owner, so people can only change their own tasks.
      case "tick":
        this.sql.exec("UPDATE tasks SET done = ? WHERE id = ? AND person = ?", message.done ? 1 : 0, message.id, me);
        break;
      case "note":
        this.sql.exec("UPDATE tasks SET note = ? WHERE id = ? AND person = ?", message.note, message.id, me);
        break;
      case "sound":
        this.sql.exec("UPDATE room SET sounds = ?", JSON.stringify({ ...this.chosenSounds(), [message.id]: message.level }));
        break;
      case "focus": {
        const { phase, clock } = message;
        const focus: Focus = { phase, clock: clock && { length: clock.length, spent: clock.spent, startedAt: clock.running ? Date.now() : null } };
        this.sql.exec("UPDATE people SET focus = ? WHERE id = ?", phase === "working" && !clock ? null : JSON.stringify(focus), me);
        break;
      }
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
      case "react":
        for (const { ws: other } of this.live()) this.send(other, { type: "reaction", person: me, emoji: message.emoji });
        return;
      case "pick":
        this.sql.exec("UPDATE room SET track = ?, started_at = ?", message.track, Date.now());
        break;
      case "repeat": {
        // Settle which song is on first, because the old and new ways of playing would disagree about the past.
        const current = this.play();
        this.sql.exec("UPDATE room SET track = ?, started_at = ?, repeat_song = ?", current.track, current.startedAt, message.on ? 1 : 0);
        break;
      }
      case "scene":
        this.sql.exec("UPDATE room SET scene = ?", message.id);
        break;
      case "answer":
        this.answer(message.id, message.yes);
        break;
      case "remove-person":
        if (me !== this.host() || message.id === me) return;
        this.removePerson(message.id);
        break;
    }
    this.broadcast();
  }

  private join(ws: WebSocket, key: string, name: string): void {
    if (this.live().filter((c) => c.ws !== ws).length >= LIMITS.peopleHere) return ws.close(CLOSE.full, "This room is full");
    if (this.mayEnter(key)) this.enter(ws, key, name);
    else {
      const others = new Set(this.outside().filter((c) => c.ws !== ws).map((c) => c.info.key));
      if (!others.has(key) && others.size >= LIMITS.waiting) return ws.close(CLOSE.full, "Too many waiting");
      const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
      ws.serializeAttachment({ id, key, name, joinedAt: Date.now() } satisfies Outside);
    }
    this.broadcast();
  }

  /** The host and anyone let in before can walk in. A room without a host takes the first person as its host. */
  private mayEnter(key: string): boolean {
    const { host } = this.sql.exec<{ host: string | null }>("SELECT host FROM room").one();
    if (host === null) this.sql.exec("UPDATE room SET host = ?", key);
    return host === null || host === key || this.sql.exec("SELECT 1 FROM guests WHERE key = ?", key).toArray().length > 0;
  }

  /** The current host's number, or null when the room has nothing of theirs and they aren't here. */
  private host(): number | null {
    return this.sql.exec<{ id: number }>("SELECT people.id FROM people JOIN room ON people.key = COALESCE(room.stand_in, room.host)").toArray()[0]?.id ?? null;
  }

  private answer(id: string, yes: boolean): void {
    const outside = this.outside();
    const key = outside.find((c) => c.info.id === id)?.info.key;
    if (key === undefined) return; // Someone else answered first
    if (yes) this.sql.exec("INSERT OR IGNORE INTO guests VALUES (?)", key);
    for (const { ws, info } of outside) {
      if (info.key !== key) continue; // The same person may be waiting in two tabs
      if (yes) this.enter(ws, key, info.name);
      else this.sendAway(ws, CLOSE.refused, "Not let in");
    }
  }

  /** Forgets someone completely, so they have to ask to come in again. */
  private removePerson(id: number): void {
    this.sql.exec("DELETE FROM guests WHERE key IN (SELECT key FROM people WHERE id = ?)", id);
    this.sql.exec("DELETE FROM tasks WHERE person = ?", id);
    this.sql.exec("DELETE FROM people WHERE id = ?", id);
    for (const ws of this.ctx.getWebSockets()) {
      const person = this.attachment(ws)?.person;
      if (person === id) this.sendAway(ws, CLOSE.removed, "Removed by the host");
      else if (person !== undefined) this.send(ws, { type: "removed", person: id });
    }
  }

  private sendAway(ws: WebSocket, code: number, reason: string): void {
    ws.serializeAttachment(null);
    ws.close(code, reason);
  }

  private enter(ws: WebSocket, key: string, name: string): void {
    this.sql.exec("UPDATE room SET stand_in = NULL WHERE host = ? AND stand_in IS NOT NULL", key); // The room's maker is back
    const known = this.sql.exec<{ id: number; name: string }>("SELECT id, name FROM people WHERE key = ?", key).toArray()[0];
    let person = known?.id;
    if (person === undefined) {
      const { n } = this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM people").one();
      if (n >= LIMITS.peopleSaved && !this.forgetSomeone()) return ws.close(CLOSE.full, "This room is full");
      person = this.sql
        .exec<{ id: number }>("INSERT INTO people (key, name) VALUES (?, ?) RETURNING id", key, name)
        .one().id;
    } else if (known!.name !== name) {
      this.sql.exec("UPDATE people SET name = ? WHERE id = ?", name, person);
    }
    ws.serializeAttachment({ person, joinedAt: Date.now(), voice: null } satisfies Attachment);
    this.markUsed();
  }

  /** Puts this connection in or out of voice. Returns false when nothing changed for the others. */
  private setVoice(ws: WebSocket, voice: Voice | null): boolean {
    const info = this.attachment(ws)!;
    if (voice) {
      const others = this.live().filter((c) => c.ws !== ws && c.info.voice);
      if (others.some((c) => c.info.person !== info.person && c.info.voice!.session === voice.session)) return false;
      const inVoice = new Set(others.map((c) => c.info.person));
      inVoice.delete(info.person);
      if (inVoice.size >= LIMITS.voice) {
        this.send(ws, { type: "voice-end", reason: "full" });
        return false;
      }
      // One person speaks from one place. The newest tab wins.
      for (const c of others) {
        if (c.info.person !== info.person) continue;
        c.ws.serializeAttachment({ ...c.info, voice: null } satisfies Attachment);
        this.send(c.ws, { type: "voice-end", reason: "moved" });
      }
    }
    ws.serializeAttachment({ ...info, voice } satisfies Attachment);
    return true;
  }

  /** Hands a call setup message to one other browser. Both ends must be in voice. */
  private signal(ws: WebSocket, to: string, data: string): void {
    const from = this.attachment(ws)?.voice?.session;
    if (!from) return;
    const target = this.live().find((c) => c.ws !== ws && c.info.voice?.session === to);
    if (target) this.send(target.ws, { type: "signal", from, data });
  }

  private leave(ws: WebSocket): void {
    const me = this.attachment(ws)?.person;
    const known = ws.deserializeAttachment() !== null;
    ws.serializeAttachment(null);
    if (!known || !this.created) return;
    if (me !== undefined && this.live().length === 0) this.markUsed();
    // Forget people who leave nothing behind. Those with tasks stay listed as away, and a clock survives a reload.
    if (me !== undefined && !this.live().some((c) => c.info.person === me)) {
      this.sql.exec("DELETE FROM people WHERE id = ? AND focus IS NULL AND NOT EXISTS (SELECT 1 FROM tasks WHERE person = ?)", me, me);
    }
    this.broadcast();
  }

  /** Makes space by dropping someone who left without tasks. */
  private forgetSomeone(): boolean {
    const here = new Set(this.live().map((c) => c.info.person));
    const gone = this.sql
      .exec<{ id: number }>("SELECT id FROM people WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE person = people.id) ORDER BY id")
      .toArray()
      .find((p) => !here.has(p.id));
    if (gone) this.sql.exec("DELETE FROM people WHERE id = ?", gone.id);
    return gone !== undefined;
  }

  /** Only the levels someone has changed. */
  private chosenSounds(): Partial<Levels> {
    const { sounds } = this.sql.exec<{ sounds: string }>("SELECT sounds FROM room").one();
    return JSON.parse(sounds) as Partial<Levels>;
  }

  private play(): Play {
    const row = this.sql.exec<{ track: number; started_at: number; repeat_song: number }>("SELECT track, started_at, repeat_song FROM room").one();
    return playAt({ track: row.track, startedAt: row.started_at, repeat: row.repeat_song === 1 }, Date.now(), PLAYLIST);
  }

  private attachment(ws: WebSocket): Attachment | null {
    const info = ws.deserializeAttachment() as Attachment | Outside | null;
    return info && "person" in info ? info : null;
  }

  /** Whether a connection still answers. */
  private answers(ws: WebSocket, joinedAt: number): boolean {
    const lastSeen = Math.max(joinedAt, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
    return Date.now() - lastSeen < STALE_MS;
  }

  /** People waiting to be let in. */
  private outside(): { ws: WebSocket; info: Outside }[] {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const info = ws.deserializeAttachment() as Attachment | Outside | null;
      return info && "key" in info && this.answers(ws, info.joinedAt) ? [{ ws, info }] : [];
    });
  }

  /** Connections that have joined and still answer. One person may have several tabs open. */
  private live(): { ws: WebSocket; info: Attachment }[] {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const info = this.attachment(ws);
      return info && this.answers(ws, info.joinedAt) ? [{ ws, info }] : [];
    });
  }

  private broadcast(): void {
    const live = this.live();
    const here = new Set(live.map((c) => c.info.person));
    const voices = new Map(live.flatMap((c) => (c.info.voice ? [[c.info.person, c.info.voice] as const] : [])));
    const tasks: Task[] = this.sql
      .exec<{ id: number; person: number; text: string; note: string; done: number }>("SELECT id, person, text, note, done FROM tasks ORDER BY id")
      .toArray()
      .map((t) => ({ ...t, done: t.done === 1 }));
    const withTasks = new Set(tasks.map((t) => t.person));
    const people: Person[] = this.sql
      .exec<{ id: number; name: string; focus: string | null }>("SELECT id, name, focus FROM people ORDER BY id")
      .toArray()
      .filter((p) => here.has(p.id) || withTasks.has(p.id))
      .map(({ id, name, focus }) => ({
        id,
        name,
        here: here.has(id),
        voice: voices.get(id) ?? null,
        focus: focus ? (JSON.parse(focus) as Focus) : { phase: "working", clock: null },
      }));
    const play = this.play();
    const { scene } = this.sql.exec<{ scene: SceneId }>("SELECT scene FROM room").one();
    const sounds = levelsIn(scene, this.chosenSounds());
    const host = this.host();
    if (here.size > 0 && (host === null || !here.has(host)) && !this.handingOver) {
      this.handingOver = true;
      void this.ctx.storage.setAlarm(Date.now() + HOST_AWAY_MS);
    }
    const outside = this.outside();
    const waiting = [...new Map(outside.map(({ info }) => [info.key, { id: info.id, name: info.name }])).values()];
    for (const ws of this.ctx.getWebSockets()) {
      const you = this.attachment(ws)?.person;
      if (you !== undefined) this.send(ws, { type: "state", you, host, waiting, play, people, tasks, sounds, scene });
    }
    // People outside learn nothing about the room except whether anyone is there to answer.
    for (const { ws } of outside) this.send(ws, { type: "waiting", company: here.size > 0 });
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The connection is already closing; webSocketClose tidies up.
    }
  }

  private spend(ws: WebSocket, allowance: WeakMap<WebSocket, Allowance>, burst: number, perSecond: number): boolean {
    const now = Date.now();
    const last = allowance.get(ws) ?? { left: burst, at: now, over: 0 };
    const left = Math.min(burst, last.left + ((now - last.at) / 1000) * perSecond);
    const allowed = left >= 1;
    const over = left === burst ? 0 : last.over + (allowed ? 0 : 1);
    allowance.set(ws, { left: allowed ? left - 1 : left, at: now, over });
    if (over > burst * FLOOD) this.cutOff(ws);
    return allowed;
  }

  /** Ends a connection that isn't behaving like the site. A real browser would just connect again. */
  private cutOff(ws: WebSocket): void {
    this.leave(ws);
    ws.close(1008, "Too many messages");
  }
}
