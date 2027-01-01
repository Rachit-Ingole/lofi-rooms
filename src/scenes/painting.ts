import type { SceneId } from "../../shared/scenes.ts";
import { CAMPSITE } from "./campsite/shader.ts";
import { VERTEX } from "./shader.ts";
import { STUDY } from "./study/shader.ts";
import { TRAIN } from "./train/shader.ts";

/** Every scene has its usual look. The campsite has a second one for when it rains, with everyone inside the tent. */
type Look = "usual" | "rain";
const IMAGES = ["sky", "lamp", "screen", "fairy", "lantern", "lines", "moves", "city"] as const;
/** The view and the firelight don't need a second version. */
const RAIN_IMAGES: readonly string[] = ["sky", "screen", "fairy", "lantern", "lines", "moves"];
const VALUES = ["time", "rain", "flash", "typing", "keys", "vinyl", "purr", "trains", "nod", "fire", "crickets", "inside"] as const;
const FRAGMENTS: Record<SceneId, string> = { study: STUDY, campsite: CAMPSITE, train: TRAIN };
export type Moment = Record<(typeof VALUES)[number], number> & { look: [number, number] };

export interface Painting {
  /** `inside` fades between the two looks, from 0 (usual) to 1 (rain). Both must be ready while it's in between. */
  draw(moment: Moment): void;
  /** Whether a look can be drawn yet. Asking for one that can't starts loading it. */
  ready(look: Look): boolean;
  /** The part of the canvas inside the window, in canvas pixels from its top left. Only this is drawn. */
  show(left: number, top: number, width: number, height: number): void;
  close(): void;
}

const RETRY_MS = 5000;

function fetchImages(id: SceneId, look: Look, names: readonly string[], signal: AbortSignal): Promise<[string, ImageBitmap][]> {
  return Promise.all(
    names.map(async (name) => {
      const response = await fetch(`/scenes/${id}/${look === "rain" && RAIN_IMAGES.includes(name) ? "rain/" : ""}${name}.webp`, { signal });
      if (!response.ok) throw new Error(`Scene picture ${name} is missing`);
      // The numbers in these files are light levels, so the browser must not adjust them.
      return [name, await createImageBitmap(await response.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" })];
    }),
  );
}

/** Loads the painted layers of a scene and draws them, lit and moving. Calls `onReady` when a look that was asked for later can be drawn. */
export async function openPainting(canvas: HTMLCanvasElement, id: SceneId, first: Look, signal: AbortSignal, onReady: () => void): Promise<Painting> {
  const images = await fetchImages(id, first, first === "rain" ? [...RAIN_IMAGES, "city"] : IMAGES, signal);
  signal.throwIfAborted();
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) throw new Error("This browser has no WebGL 2");

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENTS[id]]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  // Compiling can take a while. Where the browser can say when it's done, wait without freezing the page.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    signal.throwIfAborted();
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(program)!.map((s) => gl.getShaderInfoLog(s));
    throw new Error(`Scene shader failed: ${logs.join(" ")} ${gl.getProgramInfoLog(program)}`);
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

  IMAGES.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), i));
  const looks: Partial<Record<Look, Map<string, WebGLTexture>>> = {};
  let city: WebGLTexture | undefined;
  let bound: Look | null = null;
  const keep = (look: Look, pictures: [string, ImageBitmap][]) => {
    const textures = new Map<string, WebGLTexture>();
    gl.activeTexture(gl.TEXTURE0);
    for (const [name, image] of pictures) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, name === "city" ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      image.close();
      if (name === "city") city = texture;
      else textures.set(name, texture);
    }
    looks[look] = textures;
    bound = null;
  };
  keep(first, images);
  const use = (look: Look) => {
    if (bound === look) return;
    bound = look;
    const textures = looks[look]!;
    IMAGES.forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, name === "city" ? city! : (textures.get(name) ?? textures.get("sky")!)); // Firelight is never used in the rain
    });
  };
  const loading = new Set<Look>();
  const load = async (look: Look) => {
    loading.add(look);
    try {
      const pictures = await fetchImages(id, look, look === "rain" ? RAIN_IMAGES : IMAGES.filter((name) => name !== "city"), signal);
      if (signal.aborted || gl.isContextLost()) return;
      keep(look, pictures);
      onReady();
    } catch (error) {
      if (signal.aborted) return;
      console.warn(error);
      setTimeout(() => loading.delete(look), RETRY_MS);
    }
  };

  const places = VALUES.map((name) => [name, gl.getUniformLocation(program, name)] as const);
  const look = gl.getUniformLocation(program, "look");
  const insidePlace = gl.getUniformLocation(program, "inside");
  let part: [number, number, number, number] | null = null;
  gl.enable(gl.SCISSOR_TEST);
  gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
  return {
    ready(wanted) {
      if (looks[wanted]) return true;
      if (!loading.has(wanted)) void load(wanted);
      return false;
    },
    show(...next) {
      part = next;
    },
    draw(moment) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      const [left, top, width, height] = part ?? [0, 0, canvas.width, canvas.height];
      gl.scissor(left, canvas.height - top - height, width, height); // Counted from the bottom
      for (const [name, place] of places) gl.uniform1f(place, moment[name]);
      gl.uniform2f(look, ...moment.look);
      if (moment.inside < 1) {
        use("usual");
        gl.uniform1f(insidePlace, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (moment.inside > 0) { // Laid over the other look while fading
        use("rain");
        gl.uniform1f(insidePlace, 1);
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, moment.inside);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
      }
    },
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
