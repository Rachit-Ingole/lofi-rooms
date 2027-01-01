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

## How it works

- `worker/room.ts` is the room. Each room is its own Durable Object, which stores the tasks, timers, background sound levels and when the current song started. It sleeps when nobody is doing anything, and deletes itself when nobody opens it for 30 days.
- New people wait outside until someone in the room lets them in (`src/Door.tsx`). The room remembers them by a private key their browser keeps, so there are no accounts. Whoever made the room is its host and can remove people. If they leave, whoever has been there longest stands in for them.
- `shared/playback.ts` works out which song is on, and since when. The room and every browser use the same function.
- `src/player.ts` keeps the music in sync. It downloads each song whole before playing it, because Cloudflare's static files can't be started from the middle.
- `src/voice/` is the voice chat. Voices go straight from browser to browser (WebRTC), so they cost nothing to run. The room only passes on the messages that set up each call. Up to 8 people can be in voice at once.
- `src/connection.ts` keeps the live connection open and measures the room's clock.
- `art/` builds the scene in 3D with Blender, in code. Each light in the room is rendered as its own layer.
- `src/scenes/` puts those layers back together in the browser, which is how the lights can flicker, the rain can run down the glass and the plants can sway.
- `src/ambience/` plays the background sounds. Each is a recording that loops, downloaded the first time it is switched on. The room shares which ones are on and how loud, and each person has their own overall volume.
- `src/People.tsx` is the list of people and their tasks, `src/Timer.tsx` is the timer, stopwatch and break status, and `src/Reactions.tsx` is the emojis people send each other, which are never saved.
- `src/Dock.tsx` is the floating bar with its song, sound and scene panels.
- `src/scenes/pace.ts` draws a smaller picture on computers that can't keep up. `public/_headers` tells browsers how long to keep files.
- `src/landing/` is the front page. `Shelf.tsx` lays out one level of the shelf and plays the parts that move, `Dust.tsx` draws the leaves, fireflies and petals, and rooms never download any of it.
- `about.html` and `privacy.html` are plain pages that search engines and AI tools can read. Keep them true when the site changes, along with `public/llms.txt`.
- `cloudflare.config.ts` limits how often one visitor can make rooms or connect, so nobody can use up the free daily limit.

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
4. Run `python art/pack.py out study` to make the files in `public/scenes/study`.

If you move something, its position in `src/scenes/scenes.ts` and at the top of `src/scenes/study/shader.ts` may need to follow. The render prints the new positions as `ANCHOR` lines.

The campsite has a second version for rain, `art/campsite_rain.py`, with the fire out and everyone in the tent. Render and pack it like a scene, and the page fades between the two.

The front page has its own folder, `art/landing`, with one file for each level of the shelf.

1. Render a level and its moving parts with `sh art/landing/make.sh out record`. Leave the name out to render all of them, which takes about half an hour.
2. Run `python art/landing/pack.py out record` to paint them and make the files in `public/shelf`. It also writes `src/landing/art.json`, which tells the page where the moving parts go.

## Licence

The code is under the [MIT licence](LICENSE). Songs and artwork are listed with their own licences in [CREDITS.md](CREDITS.md).
