import type { SceneId } from "../../shared/scenes.ts";
import { CAMPSITE } from "./campsite/shader.ts";
import { VERTEX } from "./shader.ts";
import { STUDY } from "./study/shader.ts";
import { TRAIN } from "./train/shader.ts";

const IMAGES = ["sky", "lamp", "screen", "fairy", "lantern", "lines", "moves", "city"] as const;
const VALUES = ["time", "rain", "flash", "typing", "keys", "vinyl", "purr", "trains", "nod", "fire", "crickets"] as const;
const FRAGMENTS: Record<SceneId, string> = { study: STUDY, campsite: CAMPSITE, train: TRAIN };
export type Moment = Record<(typeof VALUES)[number], number> & { look: [number, number] };

export interface Painting {
  draw(moment: Moment): void;
  close(): void;
}

/** Loads the painted layers of a scene and draws them, lit and moving. */
export async function openPainting(canvas: HTMLCanvasElement, id: SceneId, signal: AbortSignal): Promise<Painting> {
  const images = await Promise.all(
    IMAGES.map(async (name) => {
      const response = await fetch(`/scenes/${id}/${name}.webp`, { signal });
      if (!response.ok) throw new Error(`Scene picture ${name} is missing`);
      // The numbers in these files are light levels, so the browser must not adjust them.
      return createImageBitmap(await response.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    }),
  );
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

  images.forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, IMAGES[i] === "city" ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, IMAGES[i]!), i);
    image.close();
  });

  const places = VALUES.map((name) => [name, gl.getUniformLocation(program, name)] as const);
  const look = gl.getUniformLocation(program, "look");
  return {
    draw(moment) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const [name, place] of places) gl.uniform1f(place, moment[name]);
      gl.uniform2f(look, ...moment.look);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
