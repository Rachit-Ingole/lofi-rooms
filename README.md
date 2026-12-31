# Lofi Rooms

Study rooms on the web. Friends open the same link, hear the same moment of the same song, and see each other's tasks, timers and breaks.

Runs on Cloudflare's free plan.

## Run it on your computer

You need Node.js 24 or newer.

```
npm install
npm run dev
```

Open the address it prints. To try a room with two people on one computer, open the room link in a second browser or a private window.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site on your computer |
| `npm test` | Runs the tests |
| `npm run build` | Builds the site and checks types |
| `npm run deploy` | Builds the site and puts it on Cloudflare (sign in first with `npx cf auth login`) |
| `npm run audio:placeholder` | Makes the placeholder songs again |

## How it works

- `worker/room.ts` is the room. Each room is its own Durable Object, which stores the tasks, timers, background sound levels and when the current song started. It sleeps when nobody is doing anything.
- `shared/playback.ts` works out which song is on, and since when. The room and every browser use the same function.
- `src/player.ts` keeps the music in sync. It downloads each song whole before playing it, because Cloudflare's static files can't be started from the middle.
- `src/voice/` is the voice chat. Voices go straight from browser to browser (WebRTC), so they cost nothing to run. The room only passes on the messages that set up each call. Up to 8 people can be in voice at once.
- `src/connection.ts` keeps the live connection open and measures the room's clock.
- `art/` builds the scene in 3D with Blender, in code. Each light in the room is rendered as its own layer.
- `src/scenes/` puts those layers back together in the browser, which is how the lights can flicker, the rain can run down the glass and the plants can sway.
- `src/ambience/` makes the background sounds in the browser, so there are no recordings to download. The room shares which ones are on and how loud, and each person has their own overall volume.
- `src/People.tsx` is the list of people and their tasks, and `src/Timer.tsx` is the timer, stopwatch and break status.
- `src/Dock.tsx` is the floating bar with its sound and scene panels.

## Changing the music

1. Check the licence at its source. Only use CC0 or public domain tracks.
2. Put the file in `public/audio`. The limit is 25 MiB per file.
3. Add it to `shared/playlist.ts` with its exact length in milliseconds. If the length is wrong, songs will cut off early or leave a gap.
4. Give its speed as `bpm`, so the capybara nods in time.
5. Add it to `CREDITS.md`.

## Changing the art

You need Blender 5.1, and Python with `numpy`, `opencv-python` and `pillow`.

1. Change the room in `art/study.py`, the view in `art/city.py` or the vacuum in `art/robot.py`. The shared parts, such as plants, books and pillows, are in `art/kit.py`.
2. Try it at a small size: `sh art/preview.sh study out 960 10`. The last two numbers are the width and the quality.
3. Render all three at full size into one folder: `study` and `city` at 1920, `robot` at 480.
4. Run `python art/pack.py out` to make the files in `public/scenes/study`.

If you move something, its position in `src/scenes/scenes.ts` and at the top of `src/scenes/study/shader.ts` may need to follow. The render prints the new positions as `ANCHOR` lines.

## Licence

The code is under the [MIT licence](LICENSE). Songs and artwork are listed with their own licences in [CREDITS.md](CREDITS.md).
