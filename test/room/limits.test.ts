import { exports } from "cloudflare:workers";
import { expect, test } from "vitest";
import { visitor } from "../../worker/index.ts";

const from = (ip: string) => ({ headers: { "CF-Connecting-IP": ip } });

test("stops one visitor making rooms without end, and nobody else", async () => {
  const make = (ip: string) => exports.default.fetch("https://rooms.test/api/rooms", { method: "POST", ...from(ip) });
  const answers = [];
  for (let i = 0; i < 25; i++) answers.push((await make("203.0.113.7")).status);
  expect(answers.slice(0, 10)).toEqual(Array(10).fill(201));
  expect(answers).toContain(429);
  expect((await make("203.0.113.8")).status).toBe(201);
});

test("counts everyone in one home's IPv6 block together", () => {
  const key = (ip: string) => visitor(new Request("https://rooms.test", from(ip)));
  expect(key("2401:4900:1:2:aaaa::1")).toBe(key("2401:4900:1:2:bbbb:1:2:3"));
  expect(key("2401:4900:1:2::1")).not.toBe(key("2401:4900:1:3::1"));
  expect(key("2401:4900::1")).toBe("2401:4900:0:0");
  expect(key("203.0.113.7")).toBe("203.0.113.7");
  expect(visitor(new Request("https://rooms.test"))).toBeNull();
});
