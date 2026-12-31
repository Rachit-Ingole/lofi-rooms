import { fragment, GLASS } from "../shader.ts";

export const TRAIN = fragment(GLASS, `
/** One strip of scenery, repeating for ever. foot is where it stands in the picture, row which strip it is, from the top. */
vec4 strip(vec2 p, float along, float foot, float size, float row, float blurry) {
  float up = (foot - p.y) / size;
  if (up < 0.0 || up > 0.326) return vec4(0);
  vec4 s = textureLod(city, vec2(fract(along + p.x / size), (row + 1.0) / 3.0 - up), blurry);
  return vec4(decode(s.rgb), s.a);
}

vec3 outside(vec2 p, float blurry) {
  float up = clamp(1.0 - p.y / 0.44, 0.0, 1.0);
  vec3 c = mix(vec3(0.05, 0.15, 0.3), vec3(0.006, 0.02, 0.085), pow(up, 0.6));
  float clear = 1.0 - 0.85 * rain;

  // Stars, and the pale band of the galaxy
  vec2 g = p * vec2(190.0, 107.0), cell = floor(g);
  float band = exp(-pow((p.x * 0.55 + p.y * 1.5 - 0.68) * 5.5, 2.0)) * (0.35 + fbm(p * vec2(14.0, 9.0)));
  float star = step(0.955 - 0.05 * band, hash(cell)) * smoothstep(0.34, 0.0, length(fract(g) - 0.5));
  c += vec3(0.055, 0.085, 0.17) * band * clear * smoothstep(0.0, 0.5, up);
  c += star * clear * (0.5 + 0.5 * sin(time * (0.8 + 2.0 * hash(cell + 1.0)) + hash(cell) * 60.0)) * smoothstep(0.05, 0.4, up) * (0.5 + 1.6 * hash(cell + 4.0));
  vec2 m = (p - vec2(0.655, 0.232)) * WIDE; float moon = length(m);
  float shape = smoothstep(0.031, 0.029, moon) * smoothstep(0.026, 0.029, length(m - vec2(-0.012, -0.007)));
  c += vec3(1.0, 0.95, 0.8) * (shape * 1.7 + 0.2 * exp(-moon * 13.0) * clear);
  vec2 w = vec2(p.x * 2.6 + time * 0.012, p.y * 9.0);
  float cloud = smoothstep(0.5 - 0.22 * rain, 0.85, fbm(w + fbm(w * 1.6)));
  c = mix(c, vec3(0.035, 0.065, 0.14) * (1.0 + 2.2 * exp(-moon * 7.0)), cloud * 0.85);
  c += flash * vec3(0.6, 0.8, 1.3) * (0.4 + cloud);
  vec3 storm = flash * vec3(0.1, 0.14, 0.26);

  vec4 s = strip(p, time * 0.0022, 0.434, 0.74, 0.0, blurry + 0.5);
  c = mix(c, s.rgb * 0.95 + storm, s.a);
  c = mix(c, vec3(0.035, 0.1, 0.22), smoothstep(0.12, 0.0, abs(p.y - 0.43)) * 0.45); // Mist in the valley

  if (p.y > 0.434) { // A lake, then fields
    float d = p.y - 0.434, away = 0.012 + d;
    float ripple = noise(vec2((p.x + time * 0.004) * 1.3 / away, 1.0 / away + time * 0.7)) - 0.5;
    vec3 lake = mix(vec3(0.03, 0.085, 0.19), vec3(0.012, 0.035, 0.1), smoothstep(0.0, 0.05, d));
    lake += vec3(0.75, 0.72, 0.6) * smoothstep(0.12, 0.4, ripple) * exp(-abs(p.x - 0.655) * 24.0) * clear * 0.6;
    c = mix(c, lake + storm * 0.6, smoothstep(0.0, 0.012, d));
  }
  s = strip(p, time * 0.0105, 0.487, 1.02, 1.0, blurry + 0.3);
  float lit = smoothstep(0.35, 0.8, s.r);
  s.rgb *= 1.0 + lit * 0.9;
  c = mix(c, s.rgb + storm, s.a);
  if (p.y > 0.487) {
    float d = p.y - 0.487;
    vec3 field = mix(vec3(0.02, 0.055, 0.1), vec3(0.008, 0.02, 0.05), smoothstep(0.0, 0.08, d));
    field += vec3(0.012, 0.025, 0.035) * noise(vec2((p.x + time * (0.02 + d * 1.5)) * 1.2 / (0.03 + d), d * 160.0)) + storm * 0.6;
    c = mix(c, field, smoothstep(-0.004, 0.03, d + 0.012 * (noise(vec2((p.x + time * 0.0105) * 9.0, 2.0)) - 0.5)));
  }

  // Trees beside the line rush past, so they smear
  vec4 near = vec4(0);
  for (int i = 0; i < 6; i++) near += strip(p, time * 0.098 + float(i) * 0.0011, 0.592, 1.55, 2.0, blurry + 1.0);
  near /= 6.0;
  c = mix(c, near.rgb / max(near.a, 0.01) + storm * 0.5, near.a);

  // Telegraph poles and their wires
  float post = p.x + time * 0.29, gap = 1.45, n = fract(post / gap) * gap;
  float wire = 0.0;
  for (int i = 0; i < 3; i++) wire = max(wire, smoothstep(0.0017, 0.0005, abs(p.y - 0.222 - 0.022 * float(i) - 0.115 * (n / gap) * (1.0 - n / gap))));
  float pole = smoothstep(0.0095, 0.004, abs(n - 0.02)) * step(0.19, p.y) + smoothstep(0.034, 0.028, abs(n - 0.02)) * smoothstep(0.004, 0.002, abs(p.y - 0.212));
  c = mix(c, vec3(0.004, 0.01, 0.03), clamp(max(wire * 0.55, pole * 0.8), 0.0, 1.0));

  c += vec3(0.24, 0.34, 0.52) * falling(vec2(p.x + p.y * 0.55, p.y)); // Slanting, because the train is moving
  return c;
}

/** Lights beside the track sweep through the cabin now and then. */
float passing() { float t = mod(time, 23.0); return exp(-pow((t - 6.0) * 2.3, 2.0)) + 0.7 * exp(-pow((t - 7.3) * 2.6, 2.0)) + 0.5 * exp(-pow((t - 17.0) * 2.0, 2.0)); }

void main() {
  // The whole cabin rocks a little, more so with the sound of the rails
  float rock = 0.55 + 0.45 * trains, clack = exp(-fract(time / 1.55) * 9.0) + 0.7 * exp(-fract(time / 1.55 - 0.16) * 9.0);
  vec2 p = turned() + rock * vec2(0.0007 * sin(time * 1.7) + 0.0003 * sin(time * 4.3), 0.0007 * sin(time * 2.3) + 0.0005 * clack);
  p.x += texture(lines, p).b * 0.0021 * sin(time * 1.7 + 0.8) * rock;
  p = alive(p, 0.35, vec2(0.224, 0.552), vec2(0.8107, 0.745), vec2(0.3533, 0.6622));
  vec3 map = texture(lines, p).rgb;

  float bulb = 0.75 + 0.4 * noise(vec2(p.x * 21.0, time * 0.7));
  float lampglow = 0.97 + 0.03 * noise(vec2(time * 5.0, 3.0));
  float glow = 0.92 + 0.08 * noise(vec2(time * 0.8, 5.0)) + 0.1 * typing * keys;
  float sweep = passing() * smoothstep(0.5, 0.0, abs(p.x - 1.25 + fract(time / 23.0 * 3.0) * 1.2));
  vec3 c = decode(texture(sky, p).rgb) * (1.0 + flash * vec3(2.6, 3.2, 4.4) + sweep * vec3(1.6, 1.15, 0.6));
  c += decode(texture(lamp, p).rgb) * lampglow;
  c += decode(texture(screen, p).rgb) * glow;
  c += decode(texture(fairy, p).rgb) * bulb;
  c += decode(texture(lantern, p).rgb) * lampglow;

  if (map.g > 0.01) {
    vec3 wet = rain > 0.0 ? drops(vec2(p.x * 1.778 + p.y * 0.35, p.y), rain) : vec3(0);
    vec3 view = outside(p - look * 0.6 - wet.xy * 0.09, rain * 1.5 * (1.0 - clamp(wet.z, 0.0, 1.0)));
    view += wet.z * vec3(0.022, 0.034, 0.055) + passing() * vec3(0.5, 0.3, 0.1) * 0.1;
    // The room, faintly, in the glass
    vec2 shade = (p - vec2(0.497, 0.5)) * WIDE;
    view += vec3(0.32, 0.15, 0.05) * exp(-dot(shade, shade) * 55.0) * 0.55;
    vec2 pane = p - vec2(0.36, 0.3);
    view += vec3(0.03, 0.036, 0.05) * (smoothstep(0.03, 0.0, abs(pane.x + pane.y * 0.55 - 0.02)) + smoothstep(0.012, 0.0, abs(pane.x + pane.y * 0.55 - 0.075))) * 0.6;
    c = mix(c, view, map.g);
  }

  c += vec3(0.24, 0.2, 0.18) * shine(p, vec2(0.5975, 0.6237), vec2(0.0349, 0.0), vec2(-0.0039, -0.0083));
  c += vec3(0.6, 0.48, 0.42) * steam(p, vec2(0.4956, 0.641), 1.1);
  for (int i = 0; i < 8; i++) { // Dust in the lamplight
    float k = float(i), a = hash(vec2(k, 2.0)), b = hash(vec2(k, 7.0));
    vec2 m = vec2(0.4 + 0.2 * a + 0.018 * sin(time * 0.15 + k * 2.0), 0.42 + 0.24 * fract(b - time * 0.006 * (0.5 + a)));
    c += vec3(1.0, 0.7, 0.4) * 0.3 * smoothstep(0.0021, 0.0004, length((uv - m) * WIDE)) * (0.5 + 0.5 * sin(time * 0.6 + k * 1.7));
  }
  color = film(c, map.r);
}`);
