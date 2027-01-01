import { useEffect, useRef } from "react";

type Kind = "leaf" | "firefly" | "petal" | "heart" | "note" | "crumb";
interface Bit { kind: Kind; x: number; y: number; vx: number; vy: number; size: number; spin: number; turn: number; age: number; life: number; colour: string; phase: number }

const LEAVES = ["#d98a2f", "#c4602a", "#e0a640", "#a8432f"], PETALS = ["#ffe3c2", "#f7c9a8", "#fff3dc"];
const pick = <T,>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)]!;
const between = (a: number, b: number) => a + Math.random() * (b - a);

const waiting: { kind: Kind; x: number; y: number; count: number }[] = [];
/** Throws a few bits out from the middle of something on the page. */
export function puff(kind: Kind, from: Element, count = 10): void {
  const box = from.getBoundingClientRect();
  waiting.push({ kind, x: box.left + box.width / 2, y: box.top + box.height / 2, count });
}

const shapes = new Map<Kind, Path2D>();
function shape(kind: Kind): Path2D {
  let path = shapes.get(kind);
  if (path) return path;
  path = new Path2D();
  if (kind === "leaf") {
    for (let i = 0; i < 10; i++) {
      const long = i % 2 ? 0.42 : i === 0 ? 1.15 : i === 4 || i === 6 ? 0.82 : 1;
      path.lineTo(Math.sin((i * Math.PI) / 5) * long, -Math.cos((i * Math.PI) / 5) * long);
    }
  } else if (kind === "heart") path.addPath(new Path2D("M0 .9C-1.5-.1-.9-1.1-.1-.55L0-.45.1-.55C.9-1.1 1.5-.1 0 .9Z"));
  else if (kind === "note") path.addPath(new Path2D("M-.15.55A.38.3 0 1 1-.3.3V-.9L.75-1.15V.3A.38.3 0 1 1 .6.05V-.7L-.15-.5Z"));
  else if (kind === "crumb") path.ellipse(0, 0, 0.7, 0.6, 0, 0, 7);
  else path.ellipse(0, 0, 0.5, 1, 0, 0, 7);
  path.closePath();
  shapes.set(kind, path);
  return path;
}

/** Leaves at dusk, fireflies at night and petals at dawn, all drifting slowly. */
export function Dust() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!, pen = canvas.getContext("2d");
    if (!pen) return;
    // One soft glow, drawn once and reused, because drawing blurs over and over is slow
    const glow = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), g = glow.getContext("2d")!;
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [stop, colour] of [[0, "#fff3c4"], [0.12, "#ffd877"], [0.3, "rgb(255 180 80 / 0.35)"], [1, "rgb(255 160 60 / 0)"]] as const) fade.addColorStop(stop, colour);
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);

    const bits: Bit[] = [];
    let width = 0, height = 0, frame = 0, last = 0, scrolled = scrollY;
    const mouse = { x: -999, y: -999 };
    const resize = () => {
      const sharp = Math.min(devicePixelRatio, 1.5);
      width = innerWidth;
      height = innerHeight;
      canvas.width = width * sharp;
      canvas.height = height * sharp;
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    };
    const make = (kind: Kind, x: number, y: number): Bit => ({
      kind, x, y, vx: 0, vy: 0, turn: between(0, 6.3), spin: between(-0.7, 0.7), age: 0, phase: between(0, 6.3),
      life: kind === "firefly" ? between(7, 14) : between(16, 26),
      size: kind === "firefly" ? between(9, 17) : kind === "leaf" ? between(7, 13) : between(4, 7),
      colour: kind === "leaf" ? pick(LEAVES) : kind === "heart" ? "#e0705c" : kind === "note" ? "#ffd894" : kind === "crumb" ? "#c98544" : pick(PETALS),
    });

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const step = Math.min((now - last) / 1000, 0.05);
      if (now - last < 1000 / 40) return; // Slow drifting looks the same at 40 pictures a second
      last = now;
      const moved = scrollY - scrolled;
      scrolled = scrollY;
      const screens = scrollY / height, left = (document.documentElement.scrollHeight - height - scrollY) / height;
      const kind: Kind = screens < 0.75 ? "leaf" : left < 0.8 ? "petal" : "firefly";
      const most = (kind === "firefly" ? 16 : 14) * Math.min(1, Math.max(0.5, width / 1300));
      if (bits.filter((b) => b.life > 5).length < most && Math.random() < 0.08) {
        bits.push(kind === "firefly" ? make(kind, between(0, width), between(height * 0.15, height * 0.95)) : make(kind, between(width * 0.25, width * 1.1), -20));
      }
      for (const { kind: thrown, x, y, count } of waiting.splice(0)) for (let i = 0; i < count; i++) {
        bits.push({ ...make(thrown, x + between(-24, 24), y), vx: between(-90, 90), vy: between(-190, -80), life: between(1.2, 2.4), size: between(8, 15) });
      }
      pen!.clearRect(0, 0, width, height);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.age += step;
        if (b.age > b.life || b.y > height + 40 || b.y < -160) { bits.splice(i, 1); continue; }
        const quick = b.life < 5, sway = Math.sin(b.age * 0.9 + b.phase);
        const wantX = quick ? 0 : b.kind === "firefly" ? sway * 15 : -22 + sway * 26, wantY = quick ? (b.kind === "crumb" ? 260 : -30) : b.kind === "firefly" ? Math.cos(b.age * 0.7 + b.phase) * 11 : 34 + sway * 9;
        b.vx += (wantX - b.vx) * step * 1.4;
        b.vy += (wantY - b.vy) * step * 1.4;
        const dx = b.x - mouse.x, dy = b.y - mouse.y, far = Math.hypot(dx, dy);
        if (far < 110 && far > 1) { b.vx += (dx / far) * step * 190; b.vy += (dy / far) * step * 190; } // The air your mouse moves
        b.x += b.vx * step;
        b.y += b.vy * step - moved * (quick ? 1 : 0.55);
        b.turn += b.spin * step;
        const seen = Math.min(1, b.age * (quick ? 8 : 0.8), (b.life - b.age) * (quick ? 2 : 0.8));
        if (b.kind === "firefly") {
          pen!.globalAlpha = seen * (0.35 + 0.65 * Math.max(0, Math.sin(b.age * 1.7 + b.phase)));
          pen!.drawImage(glow, b.x - b.size, b.y - b.size, b.size * 2, b.size * 2);
          continue;
        }
        pen!.save();
        pen!.globalAlpha = seen * 0.95;
        pen!.translate(b.x, b.y);
        pen!.rotate(quick ? sway * 0.25 : b.turn);
        pen!.scale(b.size * (quick ? 1 : 0.45 + 0.55 * Math.abs(Math.cos(b.age * 1.1 + b.phase))), b.size); // Turning over as it falls
        pen!.fillStyle = b.colour;
        pen!.fill(shape(b.kind));
        pen!.lineWidth = 1.3 / b.size;
        pen!.strokeStyle = "rgb(58 28 22 / 0.7)";
        pen!.stroke(shape(b.kind));
        pen!.restore();
      }
      pen!.globalAlpha = 1;
    }
    const move = (event: PointerEvent) => { mouse.x = event.clientX; mouse.y = event.clientY; };
    resize();
    addEventListener("resize", resize);
    addEventListener("pointermove", move, { passive: true });
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", resize);
      removeEventListener("pointermove", move);
    };
  }, []);
  return <canvas ref={ref} className="dust" aria-hidden="true" />;
}
