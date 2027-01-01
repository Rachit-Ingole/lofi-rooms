import { isKey, ROOM_ID } from "../shared/protocol.ts";

export { Room } from "./room.ts";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // 32 letters and digits, without the lookalikes l, o, 0, 1

function newRoomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => ALPHABET[b % 32]).join("");
}

export default {
  async fetch(request, _env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/rooms") {
      if (request.method !== "POST") return new Response("Use POST", { status: 405, headers: { Allow: "POST" } });
      const id = newRoomId();
      const { key } = await request.json<{ key?: unknown }>().catch(() => ({ key: null }));
      try {
        await ctx.exports.Room.getByName(id).create(isKey(key) ? key : null);
      } catch (error) {
        // Most likely the free plan's daily limit.
        console.error("Could not create a room", error);
        return Response.json({ error: "unavailable" }, { status: 503 });
      }
      return Response.json({ id }, { status: 201 });
    }

    const id = pathname.match(/^\/api\/rooms\/([^/]+)\/ws$/)?.[1];
    if (id && ROOM_ID.test(id)) {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      return ctx.exports.Room.getByName(id).fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler;
