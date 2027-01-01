import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { expect, test } from "vitest";
import { CLOSE } from "../../shared/protocol.ts";
import { KEEP_MS, KEEP_UNOPENED_MS, Room } from "../../worker/room.ts";
import { createRoom, Friend } from "./friend.ts";

const HOUR = 60 * 60_000;
const find = (room: string) => exports.Room.getByName(room);
const check = (room: string) => runDurableObjectAlarm(find(room)); // Skips ahead to when the room checks
const alarm = (room: string) => runInDurableObject(find(room), (_room, state) => state.storage.getAlarm());
const lastUsed = (room: string, ago: number) =>
  runInDurableObject(find(room), (_room, state) => void state.storage.sql.exec("UPDATE room SET used_at = ?", Date.now() - ago));
const usedAt = (room: string) =>
  runInDurableObject(find(room), (_room, state) => state.storage.sql.exec<{ used_at: number }>("SELECT used_at FROM room").one().used_at);
const tables = (room: string) =>
  runInDurableObject(find(room), (_room, state) => state.storage.sql.exec("SELECT name FROM sqlite_master WHERE name IN ('room', 'tasks', 'people', 'guests')").toArray().length);

/** A room with a task in it and nobody there. */
async function emptyRoom(): Promise<string> {
  const room = await createRoom();
  const ana = await Friend.connect(room, "Ana");
  ana.send({ type: "add", text: "Read chapter 3" });
  await ana.sees((s) => s.tasks.length === 1);
  const before = Date.now();
  ana.leave();
  await expect.poll(() => usedAt(room)).toBeGreaterThanOrEqual(before);
  return room;
}

test("a room nobody has opened for 30 days is deleted, with everything in it", async () => {
  const room = await emptyRoom();
  await lastUsed(room, KEEP_MS + HOUR);
  expect(await check(room)).toBe(true);
  expect(await tables(room)).toBe(0);
  expect(await alarm(room)).toBeNull();
  const late = await Friend.knock(room, "Ana");
  await expect.poll(() => late.closed).toBe(CLOSE.noSuchRoom);
});

test("a room nobody ever goes into is deleted after two days, and one with visitors isn't", async () => {
  const [unopened, used] = [await createRoom(), await createRoom()];
  expect((await alarm(unopened))! - Date.now()).toBeLessThanOrEqual(KEEP_UNOPENED_MS);
  const ana = await Friend.connect(used, "Ana");
  ana.send({ type: "add", text: "Read chapter 3" });
  await ana.sees((s) => s.tasks.length === 1);
  for (const room of [unopened, used]) await lastUsed(room, Date.now() - (await usedAt(room)) + KEEP_UNOPENED_MS + HOUR); // Two days later
  ana.leave();
  for (const room of [unopened, used]) await check(room);
  expect(await tables(unopened)).toBe(0);
  expect(await tables(used)).toBe(4);
});

test("a room used more recently is kept, and checked again when its 30 days are up", async () => {
  const room = await emptyRoom();
  await lastUsed(room, KEEP_MS - HOUR);
  await check(room);
  expect(await tables(room)).toBe(4);
  const next = (await alarm(room))! - Date.now();
  expect(next).toBeGreaterThan(HOUR - 60_000);
  expect(next).toBeLessThanOrEqual(HOUR);
});

test("a room with someone in it is never deleted, however long they stay", async () => {
  const room = await createRoom();
  const ana = await Friend.connect(room, "Ana");
  await lastUsed(room, KEEP_MS * 2);
  await check(room);
  ana.send({ type: "add", text: "Still here" });
  await ana.sees((s) => s.tasks.length === 1);
  expect(await alarm(room)).toBeGreaterThan(Date.now() + KEEP_MS - HOUR);
});

test("handing over the host doesn't stop the room being cleared up later", async () => {
  const key = crypto.randomUUID();
  const room = await createRoom(key);
  const ana = await Friend.connect(room, "Ana", key);
  const ben = await Friend.connect(room, "Ben");
  ana.leave();
  await ben.sees((s) => s.people.length === 1);
  expect(await alarm(room)).toBeLessThan(Date.now() + 60_000);
  await check(room);
  await ben.sees((s) => s.host === s.you);
  expect(await alarm(room)).toBeGreaterThan(Date.now() + KEEP_MS - HOUR);
});

test("someone still waiting outside is told when the room goes", async () => {
  const room = await emptyRoom();
  const stranger = await Friend.knock(room, "Cy");
  await expect.poll(() => stranger.messages.length).toBeGreaterThan(0);
  await lastUsed(room, KEEP_MS + HOUR);
  await check(room);
  await expect.poll(() => stranger.closed).toBe(CLOSE.noSuchRoom);
});

test("a room from before this gets its full 30 days from when it is next opened", async () => {
  const room = await createRoom();
  await runInDurableObject(find(room), async (_room, state) => {
    state.storage.sql.exec("ALTER TABLE room DROP COLUMN used_at");
    await state.storage.deleteAlarm();
    new Room(state, env); // Waking up on the new version
  });
  expect(await alarm(room)).toBeGreaterThan(Date.now() + KEEP_MS - HOUR);
  await check(room);
  expect(await tables(room)).toBe(4);
});
