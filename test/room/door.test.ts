import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { describe, expect, test } from "vitest";
import { CLOSE, LIMITS } from "../../shared/protocol.ts";
import { Room } from "../../worker/room.ts";
import { createRoom, Friend } from "./friend.ts";

const isWaiting = (friend: Friend) => friend.messages.some((m) => m.type === "waiting");

describe("the waiting room", () => {
  test("shows someone new nothing until a friend lets them in, then remembers them", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    ana.send({ type: "add", text: "Private plans" });
    const key = crypto.randomUUID();
    const ben = await Friend.knock(room, "Ben", key);
    const { waiting, people } = await ana.sees((s) => s.waiting.length === 1);
    expect(waiting[0]!.name).toBe("Ben");
    expect(people).toHaveLength(1);
    ben.send({ type: "add", text: "Sneaky" });
    ben.send({ type: "answer", id: waiting[0]!.id, yes: true });
    ana.send({ type: "add", text: "Marker" });
    await ana.sees((s) => s.tasks.length === 2);
    expect(ana.state!.waiting).toHaveLength(1);
    expect(ben.state).toBeUndefined();
    expect(JSON.stringify(ben.messages)).not.toMatch(/Private|Ana/);

    ana.send({ type: "answer", id: waiting[0]!.id, yes: true });
    await ben.sees((s) => s.people.length === 2);
    expect(ana.state!.waiting).toEqual([]);
    ben.leave();
    await ana.sees((s) => s.people.length === 1);
    const again = await Friend.knock(room, "Ben", key);
    await again.sees((s) => s.people.length === 2);
    expect(isWaiting(again)).toBe(false);
  });

  test("turns someone away", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const stranger = await Friend.knock(room, "Zed");
    const { waiting } = await ana.sees((s) => s.waiting.length === 1);
    ana.send({ type: "answer", id: waiting[0]!.id, yes: false });
    await expect.poll(() => stranger.closed).toBe(CLOSE.refused);
    await ana.sees((s) => s.waiting.length === 0);
    expect(stranger.state).toBeUndefined();
  });

  test("clears someone who gives up waiting", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.knock(room, "Ben");
    await ana.sees((s) => s.waiting.length === 1);
    ben.leave();
    await ana.sees((s) => s.waiting.length === 0);
  });

  test("makes whoever created the room its host, even if a friend arrives first", async () => {
    const key = crypto.randomUUID();
    const room = await createRoom(key);
    const ben = await Friend.knock(room, "Ben");
    await expect.poll(() => ben.messages.at(-1)).toEqual({ type: "waiting", company: false });
    const ana = await Friend.knock(room, "Ana", key);
    await ana.sees((s) => s.host === s.you && s.waiting.length === 1);
    await expect.poll(() => ben.messages.at(-1)).toEqual({ type: "waiting", company: true });
  });

  test("only holds so many people outside", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    await Promise.all(Array.from({ length: LIMITS.waiting }, (_, i) => Friend.knock(room, `Stranger ${i}`)));
    await ana.sees((s) => s.waiting.length === LIMITS.waiting);
    const extra = await Friend.knock(room, "One more");
    await expect.poll(() => extra.closed).toBe(CLOSE.full);
  });

  test("a crowd of strangers can't keep friends out", async () => {
    const key = crypto.randomUUID();
    const room = await createRoom(key);
    await Promise.all(Array.from({ length: LIMITS.peopleHere + LIMITS.waiting + 5 }, () => Friend.knock(room)));
    const ana = await Friend.knock(room, "Ana", key);
    await ana.sees((s) => s.people.length === 1);
  });
});

describe("the host", () => {
  test("can remove someone, who then has to ask again", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const key = crypto.randomUUID();
    const ben = await Friend.connect(room, "Ben", key);
    const cat = await Friend.connect(room, "Cat");
    ben.send({ type: "add", text: "Ben's task" });
    await ana.sees((s) => s.tasks.length === 1);
    const id = ben.state!.you;
    ana.send({ type: "remove-person", id });
    await expect.poll(() => ben.closed).toBe(CLOSE.removed);
    await cat.sees((s) => s.people.length === 2 && s.tasks.length === 0);
    expect(cat.messages).toContainEqual({ type: "removed", person: id });

    const again = await Friend.knock(room, "Ben", key);
    await ana.sees((s) => s.waiting.length === 1);
    expect(again.state).toBeUndefined();
  });

  test("is the only one who can, and can't be removed", async () => {
    const room = await createRoom();
    const ana = await Friend.connect(room, "Ana");
    const ben = await Friend.connect(room, "Ben");
    const cat = await Friend.connect(room, "Cat");
    ben.send({ type: "remove-person", id: ana.state!.you });
    ben.send({ type: "remove-person", id: cat.state!.you });
    ana.send({ type: "remove-person", id: ana.state!.you });
    ben.send({ type: "add", text: "Marker" });
    ana.send({ type: "add", text: "Marker" });
    expect((await cat.sees((s) => s.tasks.length === 2)).people).toHaveLength(3);
    expect(cat.state!.host).toBe(ana.state!.you);
  });
});

describe("when the host leaves", () => {
  const wait = (room: string) => runDurableObjectAlarm(exports.Room.getByName(room)); // Skips ahead to when the room checks

  test("whoever has been there longest takes over, until the room's maker is back", async () => {
    const key = crypto.randomUUID();
    const room = await createRoom(key);
    const ana = await Friend.connect(room, "Ana", key);
    const ben = await Friend.connect(room, "Ben");
    await new Promise((r) => setTimeout(r, 5));
    const cat = await Friend.connect(room, "Cat");
    ana.leave();
    await cat.sees((s) => s.people.length === 2);
    expect(cat.state!.host).toBeNull();
    expect(await wait(room)).toBe(true);
    await cat.sees((s) => s.host === ben.state!.you);

    ben.send({ type: "remove-person", id: cat.state!.you });
    await expect.poll(() => cat.closed).toBe(CLOSE.removed);
    const back = await Friend.knock(room, "Ana", key);
    await back.sees((s) => s.host === s.you && s.people.length === 2);
  });

  test("a reload keeps them as host", async () => {
    const key = crypto.randomUUID();
    const room = await createRoom(key);
    const ana = await Friend.connect(room, "Ana", key);
    const ben = await Friend.connect(room, "Ben");
    ana.leave();
    await ben.sees((s) => s.people.length === 1);
    const again = await Friend.knock(room, "Ana", key);
    await again.sees((s) => s.host === s.you);
    await wait(room);
    ben.send({ type: "add", text: "Marker" });
    const { host } = await again.sees((s) => s.tasks.length === 1);
    expect(host).toBe(again.state!.you);
  });
});

test("a room from before waiting rooms keeps the people it knew, and gets a host", async () => {
  const room = await createRoom();
  await runInDurableObject(exports.Room.getByName(room), (_room, state) => {
    const { sql } = state.storage;
    sql.exec("DROP TABLE guests");
    for (const column of ["host", "stand_in", "scene", "repeat_song"]) sql.exec(`ALTER TABLE room DROP COLUMN ${column}`);
    sql.exec("INSERT INTO people (key, name) VALUES ('an-older-friend-key', 'Ben')");
    new Room(state, env); // Waking up on the new version
  });
  const ana = await Friend.connect(room, "Ana");
  expect(ana.state).toMatchObject({ host: ana.state!.you, scene: "study" });
  const ben = await Friend.knock(room, "Ben", "an-older-friend-key");
  await ben.sees((s) => s.people.length === 2);
});
