import { describe, expect, test } from "vitest";
import { CLOSE, LIMITS } from "../../shared/protocol.ts";
import { createRoom, Friend } from "./friend.ts";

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

  test("repeats one song for everyone, without jumping, until someone turns it off", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    const before = ana.state!.play;
    expect(before.repeat).toBe(false);
    ana.send({ type: "repeat", on: true });
    expect((await ben.sees((s) => s.play.repeat === true)).play).toEqual({ ...before, repeat: true });
    ben.send({ type: "skip", from: before.startedAt });
    expect((await ana.sees((s) => s.play.track !== before.track)).play).toMatchObject({ track: before.track + 1, repeat: true });
    ben.send({ type: "repeat", on: false });
    expect((await ana.sees((s) => s.play.repeat === false)).play.track).toBe(before.track + 1);
  });

  test("starts a chosen song from the beginning for everyone", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    const before = Date.now();
    ben.send({ type: "pick", track: 7 });
    const { play } = await ana.sees((s) => s.play.track === 7);
    expect(play.startedAt).toBeGreaterThanOrEqual(before);
    expect(ben.state!.play).toEqual(play);
  });

  test("shows a reaction to everyone inside, and nobody outside", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    const stranger = await Friend.knock(room, "Cy", crypto.randomUUID());
    ben.send({ type: "react", emoji: 4 });
    const seen = (friend: Friend) => friend.messages.filter((m) => m.type === "reaction");
    await expect.poll(() => [seen(ana), seen(ben)]).toEqual(Array(2).fill([{ type: "reaction", person: ben.state!.you, emoji: 4 }]));
    stranger.send({ type: "react", emoji: 1 });
    await ana.sees((s) => s.waiting.length === 1);
    expect(seen(stranger)).toEqual([]);
    expect(seen(ana)).toHaveLength(1);
  });

  test("changes the scene for everyone, and for people who come later", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    expect(ben.state!.scene).toBe("study");
    ana.send({ type: "scene", id: "campsite" });
    await ben.sees((s) => s.scene === "campsite");
    const cat = await Friend.connect(room, "Cat");
    expect(cat.state!.scene).toBe("campsite");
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

  test("starts the campsite without rain, unless someone has chosen it", async () => {
    const ana = await Friend.connect(await createRoom(), "Ana");
    ana.send({ type: "sound", id: "crickets", level: 0.5 });
    ana.send({ type: "scene", id: "campsite" });
    await ana.sees((s) => s.scene === "campsite" && s.sounds.rain === 0 && s.sounds.crickets === 0.5);
    ana.send({ type: "scene", id: "train" });
    await ana.sees((s) => s.scene === "train" && s.sounds.rain === 0.4);

    ana.send({ type: "sound", id: "rain", level: 0.6 });
    ana.send({ type: "scene", id: "campsite" });
    await ana.sees((s) => s.scene === "campsite" && s.sounds.rain === 0.6);
  });

  test("shares background sounds with everyone, and with people who come later", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    expect(ben.state!.sounds).toMatchObject({ rain: 0.4, train: 0 });
    ana.send({ type: "sound", id: "train", level: 0.7 });
    ben.send({ type: "sound", id: "rain", level: 0 });
    await ana.sees((s) => s.sounds.train === 0.7 && s.sounds.rain === 0);
    const mira = await Friend.connect(room, "Mira");
    expect(mira.state!.sounds).toEqual(ana.state!.sounds);
  });

  test("shows a note next to a task, which only its owner can change", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    ana.send({ type: "add", text: "Essay" });
    const id = (await ana.sees((s) => s.tasks.length === 1)).tasks[0]!.id;
    expect(ana.state!.tasks[0]!.note).toBe("");
    ana.send({ type: "note", id, note: "due Friday" });
    await ben.sees((s) => s.tasks[0]!.note === "due Friday");
    ben.send({ type: "note", id, note: "hacked" });
    ben.send({ type: "add", text: "Marker" });
    expect((await ana.sees((s) => s.tasks.length === 2)).tasks[0]!.note).toBe("due Friday");
  });

  test("shows everyone's status and clock, and keeps them when someone reloads", async () => {
    const room = await createRoom();
    const key = crypto.randomUUID();
    const ana = await Friend.connect(room, "Ana", key);
    const ben = await Friend.connect(room, "Ben");
    const you = ana.state!.you;
    const focusOf = (friend: Friend) => friend.state!.people.find((p) => p.id === you)?.focus;
    expect(focusOf(ben)).toEqual({ phase: "working", clock: null });

    const before = Date.now();
    ana.send({ type: "focus", phase: "break", clock: { length: 300_000, spent: 1000, running: true } });
    await ben.sees(() => focusOf(ben)?.phase === "break");
    const { clock } = focusOf(ben)!;
    expect(clock).toMatchObject({ length: 300_000, spent: 1000 });
    expect(clock!.startedAt).toBeGreaterThanOrEqual(before);

    ana.leave();
    await ben.sees((s) => s.people.length === 1);
    const again = await Friend.connect(room, "Ana", key);
    expect(again.state!.you).toBe(you);
    expect(focusOf(again)).toEqual({ phase: "break", clock });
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
    for (let i = 0; i < 60; i++) ana.send({ type: "clock", sentAt: i });
    await expect.poll(() => ana.messages.filter((m) => m.type === "error").length).toBeGreaterThan(0);
    expect(ana.messages.filter((m) => m.type === "clock").length).toBeLessThan(25);
    expect(ana.closed).toBeNull();
  });

  test("cuts off a connection that won't stop, and friends see it leave", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const bot = await Friend.connect(room, "Bot");
    const key = crypto.randomUUID();
    for (let i = 0; i < 300; i++) bot.send(i % 2 ? { type: "react", emoji: 1 } : { type: "join", key, name: "Bot" });
    await expect.poll(() => bot.closed).toBe(1008);
    expect(bot.messages.filter((m) => m.type === "error").length).toBeLessThan(6);
    await ana.sees((s) => s.people.length === 1);
    expect(ana.closed).toBeNull();
  });

  test("cuts off a connection that sends something huge", async () => {
    const bot = await Friend.connect(await createRoom(), "Bot");
    bot.sendRaw("x".repeat(LIMITS.signalBytes + 1));
    await expect.poll(() => bot.closed).toBe(1008);
  });
});

test("says when a room doesn't exist", async () => {
  const friend = await Friend.connect("aaaaaaaaaa");
  await expect.poll(() => friend.closed).toBe(CLOSE.noSuchRoom);
});

test("says when a room is full", async () => {
  const room = await createRoom();
  const key = crypto.randomUUID();
  await Friend.connect(room, "Ana", key);
  await Promise.all(Array.from({ length: LIMITS.peopleHere - 1 }, () => Friend.connect(room, "Ana", key)));
  const extra = await Friend.knock(room, "Ben");
  await expect.poll(() => extra.closed).toBe(CLOSE.full);
});
