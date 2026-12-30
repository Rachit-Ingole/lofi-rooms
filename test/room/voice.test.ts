import { describe, expect, test } from "vitest";
import { LIMITS, type ServerMessage } from "../../shared/protocol.ts";
import { createRoom, Friend } from "./friend.ts";

const session = (n: number) => n.toString(16).padStart(16, "0");
const voice = (n: number, muted = false, deafened = false) => ({ session: session(n), speaker: session(n), muted, deafened });
const signals = (f: Friend) => f.messages.filter((m) => m.type === "signal");
const ended = (f: Friend) => f.messages.filter((m): m is Extract<ServerMessage, { type: "voice-end" }> => m.type === "voice-end");
const inVoice = (f: Friend) => f.state!.people.filter((p) => p.voice).map((p) => p.name);

describe("voice", () => {
  test("shows who is in voice and whether they are muted or deafened", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    expect(inVoice(ben)).toEqual([]);
    ana.send({ type: "voice", voice: voice(1) });
    await ben.sees((s) => s.people[0]!.voice?.session === session(1));
    ana.send({ type: "voice", voice: voice(1, true, true) });
    await ben.sees((s) => s.people[0]!.voice!.muted && s.people[0]!.voice!.deafened);
    ana.send({ type: "voice", voice: null });
    await ben.sees((s) => s.people[0]!.voice === null);
  });

  test("passes call setup only between people in voice", async () => {
    const room = await createRoom();
    const [ana, ben, cat] = [await Friend.connect(room, "Ana"), await Friend.connect(room, "Ben"), await Friend.connect(room, "Cat")];
    ana.send({ type: "voice", voice: voice(1) });
    ben.send({ type: "voice", voice: voice(2) });
    await cat.sees((s) => s.people.filter((p) => p.voice).length === 2);
    cat.send({ type: "signal", to: session(1), data: "from outside" });
    ben.send({ type: "signal", to: session(1), data: "hello" });
    await expect.poll(() => signals(ana)).toEqual([{ type: "signal", from: session(2), data: "hello" }]);
    expect(signals(cat)).toEqual([]);
    expect(signals(ben)).toEqual([]);
  });

  test("drops people from voice when they disconnect", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    ana.send({ type: "add", text: "Still listed" });
    ana.send({ type: "voice", voice: voice(1) });
    await ben.sees((s) => s.people[0]!.voice !== null);
    ana.leave();
    await ben.sees((s) => !s.people[0]!.here && s.people[0]!.voice === null);
  });

  test("moves voice to the newest tab of the same person", async () => {
    const room = await createRoom();
    const key = "k".repeat(20);
    const first = await Friend.connect(room, "Ana", key);
    const second = await Friend.connect(room, "Ana", key);
    first.send({ type: "voice", voice: voice(1) });
    await second.sees((s) => s.people[0]!.voice?.session === session(1));
    second.send({ type: "voice", voice: voice(2) });
    await first.sees((s) => s.people[0]!.voice?.session === session(2));
    expect(ended(first)).toEqual([{ type: "voice-end", reason: "moved" }]);
  });

  test("doesn't let someone take over another person's session", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    ana.send({ type: "voice", voice: voice(1) });
    await ben.sees((s) => s.people[0]!.voice !== null);
    ben.send({ type: "voice", voice: voice(1) });
    ben.send({ type: "add", text: "Marker" });
    await ana.sees((s) => s.tasks.length === 1);
    expect(inVoice(ana)).toEqual(["Ana"]);
  });

  test("tells people when voice is full", async () => {
    const room = await createRoom();
    const friends = await Promise.all(Array.from({ length: LIMITS.voice + 1 }, (_, i) => Friend.connect(room, `Friend ${i}`)));
    const late = friends.pop()!;
    friends.forEach((f, i) => f.send({ type: "voice", voice: voice(i + 1) }));
    await late.sees((s) => s.people.filter((p) => p.voice).length === LIMITS.voice);
    late.send({ type: "voice", voice: voice(99) });
    await expect.poll(() => ended(late)).toEqual([{ type: "voice-end", reason: "full" }]);
    expect(inVoice(late)).toHaveLength(LIMITS.voice);
  });
});
