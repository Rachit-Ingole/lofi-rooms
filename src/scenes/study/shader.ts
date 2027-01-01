import { fragment, GLASS } from "../shader.ts";

export const STUDY = fragment(GLASS, `
const vec2 HEAD = vec2(0.447, 0.545), CAT = vec2(0.905, 0.63);

vec3 outside(vec2 p, float blurry) {
  vec4 b = textureLod(city, p, blurry);
  vec3 c = vec3(0);
  if (b.a < 0.999) { // Behind solid buildings there is no sky to paint
  float up = clamp(1.0 - p.y / 0.5, 0.0, 1.0);
  c = mix(vec3(0.075, 0.095, 0.27), vec3(0.008, 0.014, 0.07), pow(up, 0.7));
  c += vec3(0.15, 0.06, 0.09) * exp(-up * 6.0);
  float clear = 1.0 - 0.75 * rain;
  vec2 g = p * vec2(150.0, 85.0), cell = floor(g);
  float star = step(0.972, hash(cell)) * smoothstep(0.32, 0.0, length(fract(g) - 0.5));
  c += star * clear * (0.55 + 0.45 * sin(time * (1.0 + 2.0 * hash(cell + 1.0)) + hash(cell) * 60.0)) * smoothstep(0.1, 0.5, up) * 1.6;
  float moon = length((p - vec2(0.595, 0.195)) * WIDE);
  c += vec3(1.0, 0.93, 0.78) * (smoothstep(0.034, 0.0315, moon) * (0.95 - 0.3 * noise(p * 90.0)) + 0.16 * exp(-moon * 11.0));
  vec2 w = vec2(p.x * 3.2 - time * 0.006, p.y * 7.0);
  float cloud = smoothstep(0.42 - 0.12 * rain, 0.78, fbm(w + fbm(w * 1.7 - time * 0.004)));
  float lit = clamp(fbm(w + vec2(-0.12, 0.2)) * 1.5 - 0.35, 0.0, 1.0);
  c = mix(c, mix(vec3(0.018, 0.024, 0.085), vec3(0.085, 0.09, 0.22), lit) * (1.0 + 0.4 * exp(-moon * 6.0)), cloud * 0.85);
  c += flash * vec3(0.75, 0.82, 1.3) * (0.4 + cloud);

  }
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

  c += vec3(0.3, 0.37, 0.6) * falling(p);
  return c;
}

void main() {
  vec2 p = alive(turned(), 1.0, HEAD, CAT, vec2(0.497, 0.6));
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
    vec3 wet = rain > 0.0 ? drops(p * WIDE, rain) : vec3(0);
    float mist = rain * 1.7 * (1.0 - clamp(wet.z, 0.0, 1.0));
    vec3 view = outside(far - wet.xy * 0.09, mist);
    view += wet.z * vec3(0.025, 0.032, 0.06);
    vec2 pane = p - vec2(0.42, 0.2);
    view += vec3(0.05, 0.045, 0.06) * smoothstep(0.03, 0.0, abs(pane.x + pane.y * 0.55 - 0.03)) * 0.5;
    c = mix(c, view, map.g);
  }

  c += vec3(0.3, 0.2, 0.16) * shine(p, vec2(0.0894, 0.6715), vec2(0.0325, 0.0), vec2(-0.0023, -0.0092));
  c += vec3(0.5, 0.5, 0.62) * steam(p, vec2(0.5772, 0.572), 1.0);
  // Dust in the lamplight
  bool lamplit = uv.x > 0.24 && uv.x < 0.6 && uv.y > 0.41 && uv.y < 0.75;
  for (int i = 0; lamplit && i < 9; i++) {
    float k = float(i), a = hash(vec2(k, 2.0)), b = hash(vec2(k, 7.0));
    vec2 m = vec2(0.27 + 0.3 * a + 0.02 * sin(time * 0.13 + k * 2.0), 0.42 + 0.32 * fract(b - time * 0.006 * (0.5 + a)));
    c += vec3(1.0, 0.68, 0.36) * 0.35 * smoothstep(0.0021, 0.0004, length((uv - m) * WIDE)) * (0.5 + 0.5 * sin(time * 0.6 + k * 1.7));
  }
  color = film(c, map.r);
}`);
