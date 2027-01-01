import { isKey, ROOM_ID } from "../shared/protocol.ts";

export { Room } from "./room.ts";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // 32 letters and digits, without the lookalikes l, o, 0, 1

function newRoomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => ALPHABET[b % 32]).join("");
}

/** Who to count a request against. People with IPv6 have a whole block of addresses, so count the block. */
export function visitor(request: Request): string | null {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip?.includes(":")) return ip;
  const [start = "", end] = ip.split("::");
  const groups = start.split(":");
  if (end !== undefined) while (groups.length < 4) groups.push("0");
  return groups.slice(0, 4).join(":");
}

/** Browsers always say which site a request comes from. Other websites and simple bots stop here. */
function fromThisSite(request: Request): boolean {
  return request.headers.get("Origin")?.endsWith(`//${new URL(request.url).host}`) ?? false;
}

async function tooMany(limit: RateLimit, request: Request): Promise<boolean> {
  const key = visitor(request);
  return key !== null && !(await limit.limit({ key })).success;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/rooms") {
      if (request.method !== "POST") return new Response("Use POST", { status: 405, headers: { Allow: "POST" } });
      if (!fromThisSite(request)) return new Response("Open the site to make a room", { status: 403 });
      if (await tooMany(env.NEW_ROOMS, request)) return Response.json({ error: "too-many" }, { status: 429 });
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
      if (!fromThisSite(request)) return new Response("Open the site to join a room", { status: 403 });
      if (await tooMany(env.CONNECTIONS, request)) return new Response("Too many connections", { status: 429 });
      return ctx.exports.Room.getByName(id).fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
