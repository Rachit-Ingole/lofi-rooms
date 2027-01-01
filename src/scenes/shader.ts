export const VERTEX = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

const HELPERS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D sky, lamp, screen, fairy, lantern, lines, moves, city;
uniform float time, rain, flash, typing, keys, vinyl, purr, trains, nod, fire, crickets, inside;
uniform vec2 look;
const vec2 WIDE = vec2(1.778, 1.0);

vec3 decode(vec3 c) { c = pow(c, vec3(2.2)); return c / max(1.0 - c, 0.03); }
/** 0 to 1, and exactly the same every time for the same point. Whole numbers, because rounding would tear the noise. */
float hash(vec2 p) {
  uvec2 v = floatBitsToUint(p) * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u;
  return float(v.x >> 8u) / 16777216.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }

/** Turning your head slightly: near things move more than far ones. */
vec2 turned() {
  float near = texture(moves, uv).r;
  vec2 p = uv - look * (near - 0.3);
  near = texture(moves, p).r;
  return uv - look * (near - 0.3);
}

/** Leaves in the air, a nodding head, a breathing cat, and hands on the keys. */
vec2 alive(vec2 p, float wind, vec2 head, vec2 cat, vec2 hands) {
  float air = noise(vec2(p.x * 5.0 - time * 0.35, p.y * 4.0 + time * 0.1)) - 0.5, small = noise(p * 26.0 + time * 0.5) - 0.5;
  p += texture(lines, p).b * wind * vec2(air * 0.0052 + small * 0.0014, small * 0.0012);
  vec2 body = texture(moves, p).gb;
  vec2 neck = (p - head) * WIDE;
  p += body.x * (vec2(-neck.y, neck.x) / WIDE * 0.045 * nod + vec2(0.0, -0.0022 * nod));
  p -= body.y * ((p - cat) * vec2(0.012, 0.045) * (0.5 + 0.5 * sin(time * 1.5)) * (1.0 + 0.35 * purr)); // Deeper breaths while purring
  p.y += typing * keys * 0.0022 * smoothstep(0.035, 0.0, length((uv - hands) * WIDE)) * (uv.x < hands.x ? 1.0 : -1.0);
  return p;
}

/** Light sliding round a record. right and back are where its edges are, seen from its middle. */
float shine(vec2 p, vec2 middle, vec2 right, vec2 back) {
  if (vinyl == 0.0) return 0.0;
  p -= middle;
  float b = p.y / back.y;
  vec2 disc = vec2((p.x - b * back.x) / right.x, b);
  float r = length(disc);
  if (r > 0.96) return 0.0;
  return vinyl * step(r, 0.96) * step(0.3, r) * pow(abs(cos(atan(disc.y, disc.x) - time * 3.5)), 14.0);
}

float steam(vec2 p, vec2 from, float size) {
  vec2 s = (p - from) * WIDE / size; float rise = -s.y;
  float here = smoothstep(0.0, 0.012, rise) * smoothstep(0.065, 0.015, rise) * smoothstep(0.011 + rise * 0.1, 0.0, abs(s.x));
  if (rise < 0.0 || rise > 0.065 || here <= 0.0) return 0.0;
  float wisp = fbm(vec2(s.x * 42.0 + sin(rise * 50.0 - time * 1.1) * 0.7, rise * 24.0 - time * 0.75));
  return smoothstep(0.42, 0.8, wisp) * here * 0.32;
}

/** Rain falling through the air, in three depths. */
float falling(vec2 p) {
  float sum = 0.0;
  if (rain == 0.0) return sum;
  for (int n = 0; n < 3; n++) {
    float k = float(n), s = 70.0 + 45.0 * k;
    vec2 q = vec2(p.x * s + p.y * 9.0, p.y * (3.6 + k) - time * (3.4 - 0.6 * k));
    float r = hash(vec2(floor(q.x), k)); q.y += r * 19.0;
    float on = step(hash(vec2(floor(q.x), floor(q.y))), rain * 0.75);
    sum += on * smoothstep(0.2, 0.0, abs(fract(q.x) - 0.5)) * smoothstep(0.5, 0.95, fract(q.y)) * (0.26 - 0.06 * k);
  }
  return sum;
}

/** Film-like colour, then ink on top. */
vec4 film(vec3 c, float ink) {
  c *= 1.25;
  float peak = max(c.r, max(c.g, c.b)) + 1e-5, soft = 1.0 - exp(-peak * 1.35), white = clamp((peak - 2.0) / 26.0, 0.0, 0.6);
  c = mix(c / peak * soft, vec3(soft), white);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = mix(c, vec3(0.07, 0.05, 0.13), ink * 0.72);
  c = mix(vec3(dot(c, vec3(0.3333))), c, 1.12) * 0.93 + vec3(0.022, 0.02, 0.05);
  vec2 edge = uv - 0.5;
  c *= 1.0 - 0.42 * dot(edge, edge);
  return vec4(c + (hash(uv * 917.0) - 0.5) / 255.0, 1.0);
}
`;

/** Water on a window. xy bends the view, z is how much water is here. */
export const GLASS = `
vec3 drops(vec2 p, float amount) {
  vec3 sum = vec3(0);
  // Beads that sit still, grow, and dry up
  for (int n = 0; n < 2; n++) {
    vec2 q = p * (n == 0 ? 46.0 : 78.0) + float(n) * 7.7, cell = floor(q);
    float r = hash(cell), age = fract(r * 9.0 + time * (0.03 + 0.04 * r));
    vec2 d = fract(q) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 8.7)) - 0.5) * 0.5;
    float size = (0.1 + 0.2 * r) * smoothstep(0.0, 0.1, age) * smoothstep(1.0, 0.6, age) * step(r, 0.25 + amount * 0.6);
    float m = smoothstep(size, size * 0.45, length(d));
    sum += vec3(d * m * 1.6, m);
  }
  // Drops that run down, stop, and run again
  for (int n = 0; n < 2; n++) {
    float across = n == 0 ? 17.0 : 27.0, column = floor(p.x * across), r = hash(vec2(column, 4.0 + float(n)));
    float speed = 0.05 + 0.07 * r, t = time * speed + r * 13.0;
    float y = p.y * 1.7 - t - 0.09 * sin(t * 24.0 + r * 40.0) * 0.5, row = floor(y);
    float r2 = hash(vec2(column + 0.5, row));
    if (r2 < 0.12 + amount * 0.6) {
      vec2 f = vec2(fract(p.x * across) - 0.5 - (r2 - 0.5) * 0.4 - 0.05 * sin(p.y * 60.0 + r2 * 20.0), fract(y));
      vec2 d = vec2(f.x, (f.y - 0.86) * across / 1.7 * 0.8);
      float head = smoothstep(0.15, 0.06, length(d));
      float trail = smoothstep(0.055, 0.015, abs(f.x)) * smoothstep(0.35, 0.86, f.y) * step(f.y, 0.86);
      sum += vec3(d * head * 2.2 + vec2(f.x * trail * 1.6, 0.0), max(head, trail * 0.7));
    }
  }
  return sum;
}
`;

/** The same as `hash` in the drawing code, for numbers that can be worked out once instead of for every dot. */
export function hash(x: number, y: number): number {
  const mix = (n: number) => (Math.imul(n, 1664525) + 1013904223) >>> 0;
  let [a, b] = new Uint32Array(new Float32Array([x, y]).buffer).map(mix) as unknown as [number, number];
  for (let i = 0; i < 2; i++) {
    a = (a + Math.imul(b, 1664525)) >>> 0;
    b = (b + Math.imul(a, 1664525)) >>> 0;
    a = (a ^ (a >>> 16)) >>> 0;
    b = (b ^ (b >>> 16)) >>> 0;
  }
  return (a >>> 8) / 16777216;
}

/** Completes a scene's own drawing code. y runs downwards, as in the pictures. */
export const fragment = (...parts: string[]): string => HELPERS + parts.join("\n");
