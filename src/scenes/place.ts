/** Where the picture sits in the window, in pixels. It's often larger than the window, so its edges are cut off. */
export interface View {
  left: number;
  top: number;
  width: number;
  height: number;
  windowWidth: number;
  windowHeight: number;
}

const EDGE = 34;
/** Half a label, plus a little space. */
const LABEL = 84;
/** Things cut off by more than this much of the picture's width aren't really in view. */
const NEARBY = 0.08;

/** Puts a ring on its thing in the picture, or just inside the window if the thing is barely cut off. Null when it's out of view. */
export function place(x: number, y: number, view: View): { left: number; top: number; above: boolean; slide: number } | null {
  const bar = view.windowWidth > 760 ? 130 : 190;
  const wantX = view.left + x * view.width;
  const wantY = view.top + y * view.height;
  const left = Math.min(Math.max(wantX, EDGE), view.windowWidth - EDGE);
  const top = Math.min(Math.max(wantY, EDGE), view.windowHeight - bar);
  if (Math.hypot(left - wantX, top - wantY) > NEARBY * view.width) return null;
  // The label and volume open towards the middle of the window, where there's room for them.
  const slide = Math.min(Math.max(left, LABEL), view.windowWidth - LABEL) - left;
  return { left, top, above: top > view.windowHeight / 2, slide };
}
