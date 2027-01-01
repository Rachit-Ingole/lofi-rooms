import { exports } from "cloudflare:workers";
import { expect } from "vitest";
import type { ClientMessage, ServerMessage } from "../../shared/protocol.ts";

type State = Extract<ServerMessage, { type: "state" }>;
const site = "https://rooms.test";

export async function createRoom(key?: string): Promise<string> {
  const response = await exports.default.fetch(`${site}/api/rooms`, { method: "POST", headers: { Origin: site }, body: key && JSON.stringify({ key }) });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

/** A stand-in for one friend's browser. */
export class Friend {
  messages: ServerMessage[] = [];
  closed: number | null = null;
  private constructor(private ws: WebSocket) {}
  private static inside = new Map<string, Friend>();

  /** Connects, and joins if given a name. The first friend in a room lets the others in. */
  static async connect(room: string, name?: string, key: string = crypto.randomUUID()): Promise<Friend> {
    const friend = await Friend.knock(room, name, key);
    if (!name) return friend;
    await expect.poll(() => friend.state ?? friend.messages.find((m) => m.type === "waiting"), { timeout: 3000, interval: 10 }).toBeDefined();
    if (!friend.state) {
      const host = Friend.inside.get(room)!;
      const { waiting } = await host.sees((s) => s.waiting.some((w) => w.name === name));
      host.send({ type: "answer", id: waiting.find((w) => w.name === name)!.id, yes: true });
    } else if (!Friend.inside.has(room)) Friend.inside.set(room, friend);
    await friend.sees((s) => s.people.some((p) => p.id === s.you && p.name === name));
    return friend;
  }

  /** Connects and asks to join, without anyone answering yet. */
  static async knock(room: string, name?: string, key: string = crypto.randomUUID()): Promise<Friend> {
    const response = await exports.default.fetch(`${site}/api/rooms/${room}/ws`, { headers: { Upgrade: "websocket", Origin: site } });
    expect(response.status).toBe(101);
    const ws = response.webSocket!;
    const friend = new Friend(ws);
    ws.addEventListener("message", (e) => void friend.messages.push(JSON.parse(e.data as string)));
    ws.addEventListener("close", (e) => void (friend.closed = e.code));
    ws.accept();
    if (name) friend.send({ type: "join", key, name });
    return friend;
  }

  send(message: ClientMessage): void {
    this.sendRaw(JSON.stringify(message));
  }
  sendRaw(data: string): void {
    this.ws.send(data);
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
