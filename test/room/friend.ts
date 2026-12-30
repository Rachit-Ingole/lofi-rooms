import { exports } from "cloudflare:workers";
import { expect } from "vitest";
import type { ClientMessage, ServerMessage } from "../../shared/protocol.ts";

type State = Extract<ServerMessage, { type: "state" }>;
const site = "https://rooms.test";

export async function createRoom(): Promise<string> {
  const response = await exports.default.fetch(`${site}/api/rooms`, { method: "POST" });
  expect(response.status).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

/** A stand-in for one friend's browser. */
export class Friend {
  messages: ServerMessage[] = [];
  closed: number | null = null;
  private constructor(private ws: WebSocket) {}

  static async connect(room: string, name?: string, key: string = crypto.randomUUID()): Promise<Friend> {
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
