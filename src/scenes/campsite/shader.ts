import { fragment, hash } from "../shader.ts";

const FLIES = Array.from({ length: 26 }, (_, k) => `vec2(${hash(k, 2).toFixed(9)}, ${hash(k, 7).toFixed(9)})`);

export const CAMPSITE = fragment(`
const vec2 FIRE = vec2(0.409, 0.808);
const vec2 FLIES[26] = vec2[26](${FLIES.join(", ")});
const float SHORE = 0.4262; // Where the water meets the far side

/** The sunset, the mountains, and whatever crosses the sky. */
vec3 above(vec2 p, float blurry) {
  vec2 s = (p - vec2(0.497, 0.302)) * WIDE; float sun = length(s);
  vec4 hills = textureLod(city, p, blurry);
  vec3 c = vec3(0);
  if (hills.a < 0.999) { // Behind solid hills there is no sky to paint
  float up = clamp(1.0 - p.y / SHORE, 0.0, 1.0);
  c = mix(vec3(1.25, 0.42, 0.2), vec3(0.62, 0.17, 0.3), smoothstep(0.12, 0.42, up));
  c = mix(c, vec3(0.2, 0.085, 0.33), smoothstep(0.38, 0.75, up));
  c = mix(c, vec3(0.055, 0.04, 0.2), smoothstep(0.7, 1.0, up));
  c += vec3(1.5, 0.6, 0.2) * (0.55 * exp(-sun * 9.0) + 0.3 * exp(-sun * 3.2));
  c += vec3(4.6, 2.9, 1.5) * smoothstep(0.047, 0.043, sun);

  vec2 g = p * vec2(150.0, 85.0), cell = floor(g);
  float star = step(0.975, hash(cell)) * smoothstep(0.3, 0.0, length(fract(g) - 0.5));
  c += star * (1.0 - 0.9 * rain) * (0.5 + 0.5 * sin(time * (1.0 + 2.0 * hash(cell + 1.0)) + hash(cell) * 60.0)) * smoothstep(0.62, 0.95, up) * 1.3;

  // Long evening clouds, lit from underneath
  vec2 w = vec2(p.x * 2.3 - time * 0.0045, p.y * 11.0);
  float cloud = smoothstep(0.5 - 0.2 * rain, 0.8, fbm(w + fbm(w * 1.6 - time * 0.003)));
  float lit = clamp(fbm(w + vec2(0.0, 0.34)) * 1.9 - 0.45, 0.0, 1.0);
  vec3 belly = mix(vec3(0.95, 0.3, 0.26), vec3(0.4, 0.13, 0.33), smoothstep(0.25, 0.8, up));
  c = mix(c, mix(vec3(0.17, 0.075, 0.25), belly, lit) * (1.0 + 1.3 * exp(-sun * 4.5)), cloud * 0.82);
  c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(0.62, 0.56, 0.86), rain * 0.62);
  c += flash * vec3(0.95, 0.85, 1.3) * (0.35 + cloud);

  // Birds going home
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    vec2 at = vec2(fract(time * 0.0042 + 0.55) * 1.3 - 0.15 - 0.016 * abs(k - 2.0) - 0.004 * k, 0.135 + 0.013 * (k - 2.0) + 0.006 * sin(time * 0.3 + k));
    vec2 b = (p - at) * WIDE / 0.0085;
    float flap = 0.25 + 0.55 * sin(time * 5.0 + k * 1.9);
    c = mix(c, vec3(0.05, 0.025, 0.1), smoothstep(0.2, 0.08, abs(b.y + abs(b.x) * flap - 0.1)) * step(abs(b.x), 1.0) * (1.0 - blurry * 0.4));
  }

  }
  vec3 land = decode(hills.rgb) * mix(vec3(1.0), vec3(0.52, 0.56, 0.76), rain) + flash * vec3(0.16, 0.16, 0.3);
  land += vec3(0.75, 0.25, 0.13) * exp(-sun * 5.0) * 0.55 * (1.0 - rain * 0.7); // Light spilling through the pass
  c = mix(c, land, hills.a);

  // The evening train along the far shore
  float every = trains > 0.0 ? 15.0 : 52.0, x = p.x - fract(time / every) * every * 0.07 + 0.02;
  if (x < 0.0 && x > -0.2) {
    vec2 q = vec2(x * 62.0, (p.y - 0.4125) / 0.0068);
    float car = step(abs(q.y), 1.0) * step(0.05, fract(x * 15.0));
    float win = step(abs(q.y + 0.1), 0.45) * step(0.3, fract(q.x)) * step(0.12, fract(x * 15.0));
    c = mix(c, mix(vec3(0.06, 0.035, 0.12), vec3(1.5, 0.85, 0.36), win), car);
    c += vec3(0.5, 0.26, 0.1) * 0.14 * exp(-abs(q.y) * 0.5) * smoothstep(0.0, -0.02, x) * smoothstep(-0.2, -0.18, x);
  }
  return c;
}

vec3 outside(vec2 p) {
  if (p.y < SHORE) return above(p, 0.0);
  float d = p.y - SHORE, away = 0.02 + d; // Ripples look finer further off
  vec2 w = vec2(p.x * 1.778 / away * 0.55, 1.6 / away);
  float ripple = noise(vec2(w.x, w.y + time * 0.9)) + 0.6 * noise(vec2(w.x * 2.1 + 9.0, w.y * 1.9 - time * 0.7)) - 0.8;
  vec3 c = above(vec2(p.x + ripple * 0.012 * smoothstep(0.0, 0.04, d), SHORE - d * 1.12 - abs(ripple) * d * 0.4), 1.2 + d * 9.0);
  c = c * vec3(0.72, 0.68, 0.84) + vec3(0.012, 0.012, 0.05);
  float glint = smoothstep(0.45, 0.75, ripple) * exp(-abs(p.x - 0.497) * (16.0 - d * 40.0));
  c += vec3(2.2, 1.1, 0.5) * glint * (1.0 - rain * 0.85);
  for (int n = 0; n < 3 && rain > 0.0; n++) { // Rings where the rain lands
    vec2 q = vec2(p.x * 1.778 / away * 1.5, 2.4 / away) + float(n) * 5.3, cell = floor(q);
    float age = fract(time * (0.9 + 0.3 * float(n)) + hash(cell) * 9.0), r = length(fract(q) - 0.5);
    c += vec3(0.4, 0.36, 0.55) * step(hash(cell + floor(time * (0.9 + 0.3 * float(n)) + hash(cell) * 9.0)), rain * 0.6) * smoothstep(0.07, 0.0, abs(r - age * 0.42)) * (1.0 - age) * 0.6;
  }
  return c + smoothstep(0.004, 0.0, d) * vec3(0.3, 0.13, 0.16);
}

/** Flames: x across, y up from the logs, both about 0 to 1. a is how solid they are. */
vec4 flames(vec2 q, float power) {
  if (q.y < -0.2 || q.y > 1.5 || abs(q.x) > 0.9) return vec4(0);
  float hot = 0.0;
  for (int i = 0; i < 7; i++) { // Each tongue leans and stretches on its own
    float k = float(i), side = (k - 3.0) / 3.0;
    float tall = (1.2 - 0.7 * abs(side)) * (0.55 + 0.5 * power) * (0.72 + 0.56 * noise(vec2(time * 1.7 + k * 3.1, k * 7.7)));
    float t = (q.y + 0.16) / tall;
    if (t < 0.0 || t > 1.0) continue;
    float lean = (noise(vec2(q.y * 3.4 - time * 2.3, k * 5.3)) - 0.5) * 0.5 * t + (noise(vec2(q.y * 8.0 - time * 4.1, k * 9.1)) - 0.5) * 0.13 * t;
    float wide = 0.23 * (0.75 + 0.35 * power) * pow(t + 0.05, 0.3) * pow(1.0 - t, 0.75);
    float body = 1.0 - abs(q.x - side * 0.36 * (1.0 - 0.45 * t) - lean) / max(wide, 0.001);
    hot = max(hot, body) + 0.22 * max(min(hot, body), 0.0); // Fuller where tongues overlap
  }
  hot -= 0.2 * (fbm(vec2(q.x * 7.0, q.y * 5.0 - time * 2.6)) - 0.35);
  float core = hot * (1.0 - 0.55 * smoothstep(0.1, 1.0, q.y));
  vec3 c = mix(vec3(1.9, 0.3, 0.05), vec3(3.2, 1.0, 0.16), smoothstep(0.24, 0.36, core));
  c = mix(c, vec3(4.6, 2.5, 0.7), smoothstep(0.56, 0.72, core));
  return vec4(c, smoothstep(0.02, 0.12, hot) * smoothstep(-0.16, -0.02, q.y));
}

void main() {
  float dry = 1.0 - inside; // When it rains, the camper and the cat are in the tent and the fire is out
  vec2 p = alive(turned(), 1.5, mix(vec2(0.6, 0.61), vec2(0.162, 0.57), inside), mix(vec2(0.2415, 0.775), vec2(0.2116, 0.695), inside), mix(vec2(0.5475, 0.6705), vec2(0.138, 0.662), inside));
  vec3 map = texture(lines, p).rgb;

  float bulb = 0.72 + 0.45 * noise(vec2(p.x * 21.0, time * 0.7));
  float candle = 0.92 + 0.12 * noise(vec2(time * 1.7, 3.0)) + 0.04 * noise(vec2(time * 7.0, 9.0));
  float glow = 0.92 + 0.08 * noise(vec2(time * 0.8, 5.0)) + 0.1 * typing * keys;
  float power = 0.45 + 0.55 * fire;
  float blaze = dry * power * (0.78 + 0.3 * noise(vec2(time * 3.1, 1.0)) + 0.16 * noise(vec2(time * 9.0, 4.0)));
  vec3 day = texture(sky, p).rgb, warm = texture(lamp, p).rgb, blue = texture(screen, p).rgb, strings = texture(fairy, p).rgb, lit = texture(lantern, p).rgb, c = vec3(0);
  if (map.g < 0.999) {
  c = decode(day) * (mix(vec3(1.0), vec3(0.62, 0.68, 0.86), rain) + flash * vec3(2.2, 2.4, 3.4));
  c += decode(warm) * blaze;
  c += decode(blue) * glow;
  c += decode(strings) * bulb;
  c += decode(lit) * candle * (1.0 + 0.2 * inside);
  }
  if (map.g > 0.01) c = mix(c, outside(p - look * 0.3), map.g);

  // The fire, its sparks, and a little smoke
  vec2 q = (p - FIRE) * WIDE / 0.17; q.y = -q.y;
  if (dry > 0.0) {
    vec4 burn = flames(q, power);
    c = mix(c, burn.rgb, burn.a * 0.92);
  }
  c += vec3(1.0, 0.34, 0.08) * 0.42 * blaze * exp(-length(q - vec2(0.0, 0.35)) * 2.1);
  bool near = dry > 0.0 && abs(uv.x - FIRE.x) < 0.085 && uv.y > 0.29 && uv.y < 0.74;
  for (int i = 0; near && i < 16 && float(i) <= 3.0 + 13.0 * fire; i++) {
    float k = float(i), t = time * (0.16 + 0.12 * hash(vec2(k, 1.0))) + hash(vec2(k, 5.0)), age = fract(t), life = floor(t);
    float side = hash(vec2(k, life)) - 0.5;
    vec2 at = FIRE + vec2(side * 0.05 + sin(age * 7.0 + k * 2.0) * 0.012 * age + age * side * 0.07, -0.08 - age * (0.2 + 0.22 * hash(vec2(life, k))));
    c += vec3(2.6, 0.95, 0.25) * smoothstep(0.0023, 0.0006, length((uv - at) * WIDE)) * (1.0 - age);
  }
  float drift = (p.x - FIRE.x) + 0.05 * (FIRE.y - p.y) - 0.02 * sin(p.y * 14.0 + time * 0.5), high = FIRE.y - 0.17 - p.y;
  if (high > 0.0 && high < 0.5 && abs(drift) < 0.02 + high * 0.1)
    c += vec3(0.16, 0.12, 0.17) * smoothstep(0.45, 0.85, fbm(vec2(drift * 30.0, p.y * 11.0 + time * 0.55))) * smoothstep(0.0, 0.08, high) * smoothstep(0.5, 0.1, high) * smoothstep(0.02 + high * 0.1, 0.0, abs(drift)) * (0.3 + 0.2 * dry);

  c += vec3(0.3, 0.2, 0.16) * shine(p, vec2(0.8157, 0.6305), vec2(0.0228, 0.0), vec2(-0.0078, -0.0062));
  if (dry > 0.0) c += vec3(0.55, 0.42, 0.5) * (steam(p, vec2(0.6998, 0.704), 1.0) + steam(p, vec2(0.4235, 0.57), 1.3));

  // Fireflies come out with the crickets
  int flies = uv.y < 0.38 || uv.y > 0.98 ? 0 : crickets > 0.0 ? 26 : 5;
  for (int i = 0; i < flies; i++) {
    float k = float(i), a = FLIES[i].x, b = FLIES[i].y;
    vec2 at = vec2(a + 0.035 * sin(time * (0.21 + 0.1 * b) + k * 3.0), 0.47 + 0.42 * b + 0.028 * sin(time * (0.33 + 0.1 * a) + k));
    float r = length((uv - at) * WIDE);
    if (r > 0.06) continue;
    float blink = smoothstep(0.25, 0.9, sin(time * (0.7 + 0.6 * a) + k * 2.4));
    c += vec3(0.85, 1.0, 0.3) * blink * (1.6 * smoothstep(0.003, 0.0008, r) + 0.3 * exp(-r * 130.0));
  }
  c += vec3(0.42, 0.38, 0.62) * falling(uv - look) * 0.9;
  color = film(c, map.r);
}`);
