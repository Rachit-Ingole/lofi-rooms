export const VERTEX = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

/** Mixes the painted light layers and adds everything that moves. y runs downwards, as in the pictures. */
export const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D sky, lamp, screen, fairy, lantern, lines, moves, city;
uniform float time, rain, flash, typing, keys, vinyl, purr, trains, nod;
uniform vec2 look;

const vec2 HEAD = vec2(0.447, 0.545), CAT = vec2(0.905, 0.63), MUG = vec2(0.5772, 0.572), RECORD = vec2(0.0894, 0.6715);

vec3 decode(vec3 c) { c = pow(c, vec3(2.2)); return c / max(1.0 - c, 0.03); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }

/** Water on the glass. xy bends the view, z is how much water is here. */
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

vec3 outside(vec2 p, float blurry) {
  float up = clamp(1.0 - p.y / 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.075, 0.095, 0.27), vec3(0.008, 0.014, 0.07), pow(up, 0.7));
  c += vec3(0.15, 0.06, 0.09) * exp(-up * 6.0);
  float clear = 1.0 - 0.75 * rain;
  vec2 g = p * vec2(150.0, 85.0), cell = floor(g);
  float star = step(0.972, hash(cell)) * smoothstep(0.32, 0.0, length(fract(g) - 0.5));
  c += star * clear * (0.55 + 0.45 * sin(time * (1.0 + 2.0 * hash(cell + 1.0)) + hash(cell) * 60.0)) * smoothstep(0.1, 0.5, up) * 1.6;
  float moon = length((p - vec2(0.595, 0.195)) * vec2(1.778, 1.0));
  c += vec3(1.0, 0.93, 0.78) * (smoothstep(0.034, 0.0315, moon) * (0.95 - 0.3 * noise(p * 90.0)) + 0.16 * exp(-moon * 11.0));
  vec2 w = vec2(p.x * 3.2 - time * 0.006, p.y * 7.0);
  float cloud = smoothstep(0.42 - 0.12 * rain, 0.78, fbm(w + fbm(w * 1.7 - time * 0.004)));
  float lit = clamp(fbm(w + vec2(-0.12, 0.2)) * 1.5 - 0.35, 0.0, 1.0);
  c = mix(c, mix(vec3(0.018, 0.024, 0.085), vec3(0.085, 0.09, 0.22), lit) * (1.0 + 0.4 * exp(-moon * 6.0)), cloud * 0.85);
  c += flash * vec3(0.75, 0.82, 1.3) * (0.4 + cloud);

  vec4 b = textureLod(city, p, blurry);
  vec3 town = decode(b.rgb) * 0.8;
  float bright = smoothstep(0.25, 0.7, max(town.r, town.b * 0.7));
  vec2 room = floor(p * vec2(260.0, 150.0));
  town *= mix(1.0, 0.12 + 1.1 * step(0.24, hash(room + floor(time / 19.0 + hash(room) * 9.0))), bright * smoothstep(1.5, 0.0, blurry));
  c = mix(c, town + flash * vec3(0.1, 0.12, 0.22), b.a);

  // The late train, over its bridge
  float track = 0.442 + 0.004 * p.x;
  float rail = smoothstep(0.0022, 0.0012, abs(p.y - track - 0.0125)) + step(abs(fract(p.x * 26.0) - 0.5), 0.045) * step(track + 0.0125, p.y) * step(p.y, track + 0.12);
  c = mix(c, vec3(0.008, 0.012, 0.05), clamp(rail, 0.0, 1.0) * 0.9);
  float every = trains > 0.0 ? 15.0 : 48.0, x = p.x - (fract(time / every) * every * 0.075 - 0.02) - 0.28 + 0.24;
  if (x < 0.0 && x > -0.24) {
    vec2 q = vec2(x * 50.0, (p.y - track) / 0.011);
    float car = step(abs(q.y), 1.0) * step(0.05, fract(x * 12.5));
    float win = step(abs(q.y + 0.2), 0.42) * step(0.3, fract(q.x)) * step(0.12, fract(x * 12.5)) * step(fract(x * 12.5), 0.95);
    c = mix(c, mix(vec3(0.035, 0.05, 0.14), vec3(1.0, 0.6, 0.26), win), car);
    c += vec3(0.5, 0.3, 0.12) * 0.16 * exp(-abs(q.y) * 0.6) * smoothstep(0.0, -0.02, x) * smoothstep(-0.24, -0.22, x);
  }

  // Rain in the air
  for (int n = 0; n < 3; n++) {
    float k = float(n), s = 70.0 + 45.0 * k;
    vec2 q = vec2(p.x * s + p.y * 9.0, p.y * (3.6 + k) - time * (3.4 - 0.6 * k)); 
    float r = hash(vec2(floor(q.x), k)); q.y += r * 19.0;
    float on = step(hash(vec2(floor(q.x), floor(q.y))), rain * 0.75);
    c += vec3(0.3, 0.37, 0.6) * on * smoothstep(0.2, 0.0, abs(fract(q.x) - 0.5)) * smoothstep(0.5, 0.95, fract(q.y)) * (0.26 - 0.06 * k);
  }
  return c;
}

void main() {
  // Turning your head slightly: near things move more than far ones
  float near = texture(moves, uv).r;
  vec2 p = uv - look * (near - 0.3);
  near = texture(moves, p).r;
  p = uv - look * (near - 0.3);

  // Air, breath and music
  float air = noise(vec2(p.x * 5.0 - time * 0.35, p.y * 4.0 + time * 0.1)) - 0.5, small = noise(p * 26.0 + time * 0.5) - 0.5;
  p += texture(lines, p).b * vec2(air * 0.0052 + small * 0.0014, small * 0.0012);
  vec2 body = texture(moves, p).gb;
  vec2 neck = (p - HEAD) * vec2(1.778, 1.0);
  p += body.x * (vec2(-neck.y, neck.x) / vec2(1.778, 1.0) * 0.045 * nod + vec2(0.0, -0.0022 * nod));
  vec2 belly = p - CAT;
  p -= body.y * (belly * vec2(0.012, 0.045) * (0.5 + 0.5 * sin(time * 1.5)) + vec2(0.00035 * sin(time * 150.0) * purr, 0.0));
  vec2 hands = (uv - vec2(0.497, 0.6)) * vec2(1.778, 1.0);
  p.y += typing * keys * 0.0022 * smoothstep(0.035, 0.0, length(hands)) * (uv.x < 0.497 ? 1.0 : -1.0);

  vec3 map = texture(lines, p).rgb;
  // Each light on its own
  float bulb = 0.72 + 0.45 * noise(vec2(p.x * 21.0, time * 0.7));
  float candle = 0.9 + 0.16 * noise(vec2(time * 1.7, 3.0)) + 0.05 * noise(vec2(time * 7.0, 9.0));
  float glow = 0.92 + 0.08 * noise(vec2(time * 0.8, 5.0)) + 0.1 * typing * keys;
  vec3 c = decode(texture(sky, p).rgb) * (1.0 + flash * vec3(3.2, 3.6, 4.6));
  c += decode(texture(lamp, p).rgb);
  c += decode(texture(screen, p).rgb) * glow;
  c += decode(texture(fairy, p).rgb) * bulb;
  c += decode(texture(lantern, p).rgb) * candle;

  if (map.g > 0.01) {
    vec2 far = p - look * 0.55; // The city sits well behind the glass
    vec3 wet = rain > 0.0 ? drops(p * vec2(1.778, 1.0), rain) : vec3(0);
    float mist = rain * 1.7 * (1.0 - clamp(wet.z, 0.0, 1.0));
    vec3 view = outside(far - wet.xy * 0.09, mist);
    view += wet.z * vec3(0.025, 0.032, 0.06);
    vec2 pane = p - vec2(0.42, 0.2);
    view += vec3(0.05, 0.045, 0.06) * smoothstep(0.03, 0.0, abs(pane.x + pane.y * 0.55 - 0.03)) * 0.5;
    c = mix(c, view, map.g);
  }

  // The record, turning
  vec2 disc = p - RECORD; disc = vec2(disc.x - disc.y * -0.25, disc.y) / vec2(0.0325, 0.0092);
  float r = length(disc), turn = atan(disc.y, disc.x);
  c += vinyl * step(r, 0.96) * step(0.3, r) * vec3(0.3, 0.2, 0.16) * pow(abs(cos(turn - time * 3.5)), 14.0);

  // Steam from the mug, and dust in the lamplight
  vec2 s = (p - MUG) * vec2(1.778, 1.0); float rise = -s.y;
  float wisp = fbm(vec2(s.x * 42.0 + sin(rise * 50.0 - time * 1.1) * 0.7, rise * 24.0 - time * 0.75));
  c += vec3(0.5, 0.5, 0.62) * smoothstep(0.42, 0.8, wisp) * smoothstep(0.0, 0.012, rise) * smoothstep(0.065, 0.015, rise) * smoothstep(0.011 + rise * 0.1, 0.0, abs(s.x)) * 0.32;
  for (int i = 0; i < 9; i++) {
    float k = float(i), a = hash(vec2(k, 2.0)), b = hash(vec2(k, 7.0));
    vec2 m = vec2(0.27 + 0.3 * a + 0.02 * sin(time * 0.13 + k * 2.0), 0.42 + 0.32 * fract(b - time * 0.006 * (0.5 + a)));
    c += vec3(1.0, 0.68, 0.36) * 0.35 * smoothstep(0.0021, 0.0004, length((uv - m) * vec2(1.778, 1.0))) * (0.5 + 0.5 * sin(time * 0.6 + k * 1.7));
  }

  // Film-like colour, then ink on top
  c *= 1.25;
  float peak = max(c.r, max(c.g, c.b)) + 1e-5, soft = 1.0 - exp(-peak * 1.35), white = clamp((peak - 2.0) / 26.0, 0.0, 0.6);
  c = mix(c / peak * soft, vec3(soft), white);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = mix(c, vec3(0.07, 0.05, 0.13), map.r * 0.72);
  c = mix(vec3(dot(c, vec3(0.3333))), c, 1.12) * 0.93 + vec3(0.022, 0.02, 0.05);
  vec2 edge = uv - 0.5;
  c *= 1.0 - 0.42 * dot(edge, edge);
  color = vec4(c + (hash(uv * 917.0) - 0.5) / 255.0, 1.0);
}`;
