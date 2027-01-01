"""python art/landing/pack.py <folder from make.sh>: paints the renders and saves the small files the landing page loads."""
import glob, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cel import cel, step

src, out = sys.argv[1], "public/shelf"
only = sys.argv[2:]
os.makedirs(out, exist_ok=True)
notes = "src/landing/art.json"
art = json.load(open(notes)) if os.path.exists(notes) else {}
GLOWS = ("fire", "bolt")
STRIP = .8  # Strips can be a little softer than the picture they sit on


def picture(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


strips = {}
for shelf, name, count, piece in re.findall(r"(\w+) (\w+) (\d+) ([\d.,]+)", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "make.sh")).read().split('STRIPS="')[1].split('"')[0]):
    strips.setdefault(shelf, []).append((name, int(count), [float(v) for v in piece.split(",")]))


PAD = 130  # Painted around each piece and thrown away, so light and brush strokes from outside it still reach in


def paint_whole(shelf):
    base = picture(cel(f"{src}/{shelf}/{shelf}.npz")[0])
    base.save(f"{out}/{shelf}.webp", quality=87, method=6)
    base.resize((1280, 720), Image.LANCZOS).save(f"{out}/{shelf}-small.webp", quality=84, method=6)
    return base


def paint_frames(job):
    """A few frames of one moving part, each put back into the whole picture before it is painted."""
    shelf, name, (left, right, top, bottom), frames = job
    whole, painted = np.load(f"{src}/{shelf}/{shelf}.npz"), []
    around = None
    for f in frames:
        piece = dict(np.load(f"{src}/{shelf}-{name}-{f}/{shelf}.npz"))
        ph, pw = next(iter(piece.values())).shape
        if around is None:
            h, w = whole[whole.files[0]].shape
            x, y = round(left * w), round(top * h)
            x0, y0, x1, y1 = max(0, x - PAD), max(0, y - PAD), min(w, x + pw + PAD), min(h, y + ph + PAD)
            around = {k: whole[k][y0:y1, x0:x1].copy() for k in whole.files}
        part = {k: v.copy() for k, v in around.items()}
        for k in piece: part[k][y - y0:y - y0 + ph, x - x0:x - x0 + pw] = piece[k][:h - y, :w - x]
        painted.append(cel(part, w, (x0, y0), h)[0][y - y0:y - y0 + ph, x - x0:x - x0 + pw].astype(np.float32))
    return painted


def save_strip(shelf, name, base, frames, left, top):
    w, h = base.size
    (ph, pw), (x, y), count = frames[0].shape[:2], (round(left * w), round(top * h)), len(frames)
    # Show only what changes, with a soft edge, so the rest of the picture stays perfectly still.
    still = np.asarray(base, np.float32)[y:y + ph, x:x + pw] / 255
    change = np.max([np.abs(cv2.GaussianBlur(f - still, (0, 0), 2)).max(2) for f in frames], 0)
    _, parts = cv2.connectedComponents(cv2.morphologyEx((change > .03).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
    moved = np.isin(parts, [k for k in np.unique(parts[change > .16]) if k]).astype(np.uint8)  # Faint changes on their own are only leftover grain
    mask = cv2.GaussianBlur(cv2.dilate(moved, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))).astype(np.float32), (0, 0), 3)
    edge = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 14, 0, 1)
    mask = np.minimum(mask, np.minimum(edge(ph)[:, None], edge(pw)[None]))
    if name in GLOWS:  # Light spreads past the piece, so it fades out in a circle
        far = np.hypot(np.linspace(-1, 1, pw)[None], np.linspace(-1, 1, ph)[:, None])
        mask = np.minimum(mask, step(1 - far, 0, .45))
    frames = [picture(np.dstack([f, mask])).resize((round(pw * STRIP), round(ph * STRIP)), Image.LANCZOS) for f in frames]
    fw, fh = frames[0].size
    across = next(c for c in range(int(np.ceil(np.sqrt(count * fh / fw))), count + 1) if count % c == 0)
    sheet = Image.new("RGBA", (fw * across, fh * (count // across)))
    for i, f in enumerate(frames): sheet.paste(f, (i % across * fw, i // across * fh))
    sheet.save(f"{out}/{shelf}-{name}.webp", quality=76, alpha_quality=80, method=6)
    return dict(x=round(x / w * 100, 3), y=round(y / h * 100, 3), w=round(pw / w * 100, 3), h=round(ph / h * 100, 3), across=across, down=count // across)


if __name__ == "__main__":
    shelves = only or ("hero", "record", "notes", "mug", "phone", "door", "weather", "awake")
    with ProcessPoolExecutor(6) as pool:
        bases = {s: pool.submit(paint_whole, s) for s in shelves}
        pieces = {(s, name): (box, [pool.submit(paint_frames, (s, name, box, range(f, min(f + 3, count)))) for f in range(0, count, 3)]) for s in shelves for name, count, box in strips.get(s, [])}
        for s in shelves:
            spots = {m[0]: [round(float(m[1]) * 100, 2), round(float(m[2]) * 100, 2)] for m in re.findall(r"ANCHOR (\w+) ([\d.]+) ([\d.]+)", open(f"{src}/{s}.txt").read())}
            art[s] = dict(spots=spots, strips={name: save_strip(s, name, bases[s].result(), [f for j in jobs for f in j.result()], box[0], box[2]) for (where, name), (box, jobs) in pieces.items() if where == s})
            bases[s].result()
            print(s, *(f"{os.path.basename(p)[:-5]} {os.path.getsize(p) // 1000} KB" for p in sorted(glob.glob(f"{out}/{s}*.webp"))), flush=True)
    json.dump(art, open(notes, "w", newline="\n"), indent=1)
