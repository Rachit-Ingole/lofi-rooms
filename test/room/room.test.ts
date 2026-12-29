import { exports } from "cloudflare:workers";
import { describe, expect, test } from "vitest";
import { CLOSE, LIMITS, type ClientMessage, type ServerMessage } from "../../shared/protocol.ts";

type State = Extract<ServerMessage, { type: "state" }>;
const site = "https://rooms.test";

async function createRoom(): Promise<string> {
  const response = await exports.default.fetch(`${site}/api/rooms`, { method: "POST" });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

/** A stand-in for one friend's browser. */
class Friend {
  messages: ServerMessage[] = [];
  closed: number | null = null;
  private constructor(private ws: WebSocket) {}

  static async connect(room: string, name?: string, key = crypto.randomUUID()): Promise<Friend> {
    const response = await exports.default.fetch(`${site}/api/rooms/${room}/ws`, { headers: { Upgrade: "websocket" } });
    expect(response.status).toBe(101);
    const ws = response.webSocket!;
    const friend = new Friend(ws);
    ws.addEventListener("message", (e) => void friend.messages.push(JSON.parse(e.data as string)));
    ws.addEventListener("close", (e) => void (friend.closed = e.code));
    ws.accept();
    if (name) {
      friend.send({ type: "join", key, name });
      await friend.sees((s) => s.people.some((p) => p.id === s.you && p.name === name));
    }
    return friend;
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message));
  }
  leave(): void {
    this.ws.close(1000);
  }
  get state(): State | undefined {
    return this.messages.findLast((m) => m.type === "state");
  }
  /** Waits until the latest state satisfies the check. */
  async sees(check: (state: State) => boolean): Promise<State> {
    await expect.poll(() => (this.state ? check(this.state) : false), { timeout: 3000, interval: 10 }).toBe(true);
    return this.state!;
  }
}

describe("a room", () => {
  test("shows friends the same song and each other's tasks", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    await ana.sees((s) => s.people.length === 2);
    expect(ana.state!.play).toEqual(ben.state!.play);

    ana.send({ type: "add", text: "Read chapter 3" });
    const { tasks } = await ben.sees((s) => s.tasks.length === 1);
    expect(tasks[0]).toMatchObject({ person: ana.state!.you, text: "Read chapter 3", done: false });

    ana.send({ type: "tick", id: tasks[0]!.id, done: true });
    await ben.sees((s) => s.tasks[0]!.done);
  });

  test("only lets people change their own tasks", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    ana.send({ type: "add", text: "Mine" });
    const id = (await ben.sees((s) => s.tasks.length === 1)).tasks[0]!.id;

    ben.send({ type: "tick", id, done: true });
    ben.send({ type: "remove", id });
    ben.send({ type: "add", text: "Marker" });
    const { tasks } = await ana.sees((s) => s.tasks.length === 2);
    expect(tasks[0]).toMatchObject({ text: "Mine", done: false });
  });

  test("skips one song when two people skip at once", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    const before = ana.state!.play;
    await new Promise((r) => setTimeout(r, 20));
    ana.send({ type: "skip", from: before.startedAt });
    ben.send({ type: "skip", from: before.startedAt });
    ben.send({ type: "add", text: "Marker" });
    const { play } = await ana.sees((s) => s.tasks.length === 1);
    expect(play.track).toBe(before.track + 1);
  });

  test("remembers someone with tasks as away, and lets them back in as themselves", async () => {
    const room = await createRoom();
    const key = crypto.randomUUID();
    const ana = await Friend.connect(room, "Ana", key);
    const ben = await Friend.connect(room, "Ben");
    const id = ana.state!.you;
    ana.send({ type: "add", text: "Essay" });
    await ben.sees((s) => s.tasks.length === 1);
    ana.leave();
    await ben.sees((s) => s.people.some((p) => p.id === id && !p.here));

    const again = await Friend.connect(room, "Ana", key);
    expect(again.state!.you).toBe(id);
    expect(again.state!.tasks[0]!.text).toBe("Essay");
  });

  test("forgets someone who leaves without tasks", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    await ana.sees((s) => s.people.length === 2);
    ben.leave();
    await ana.sees((s) => s.people.length === 1);
  });

  test("never sends out anyone's private key", async () => {
    const room = await createRoom();
    const key = crypto.randomUUID();
    await Friend.connect(room, "Ana", key);
    const ben = await Friend.connect(room, "Ben");
    expect(JSON.stringify(ben.messages)).not.toContain(key);
  });

  test("ignores changes from a connection that hasn't joined", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const stranger = await Friend.connect(room);
    stranger.send({ type: "add", text: "Hello" });
    ana.send({ type: "add", text: "Marker" });
    const { tasks } = await ana.sees((s) => s.tasks.length > 0);
    expect(tasks.map((t) => t.text)).toEqual(["Marker"]);
    expect(stranger.state).toBeUndefined();
  });

  test("slows down a connection that floods it", async () => {
    const ana = await Friend.connect(await createRoom(), "Ana");
    for (let i = 0; i < 40; i++) ana.send({ type: "clock", sentAt: i });
    await expect.poll(() => ana.messages.filter((m) => m.type === "error").length).toBeGreaterThan(10);
  });
});

test("says when a room doesn't exist", async () => {
  const friend = await Friend.connect("aaaaaaaaaa");
  await expect.poll(() => friend.closed).toBe(CLOSE.noSuchRoom);
});

test("says when a room is full", async () => {
  const room = await createRoom();
  await Promise.all(Array.from({ length: LIMITS.peopleHere }, () => Friend.connect(room)));
  const extra = await Friend.connect(room);
  await expect.poll(() => extra.closed).toBe(CLOSE.full);
});
