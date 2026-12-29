# Lofi Rooms

Study rooms on the web. Friends open the same link, hear the same moment of the same song, and see each other's tasks.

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

- `worker/room.ts` is the room. Each room is its own Durable Object, which stores the tasks and when the current song started. It sleeps when nobody is doing anything.
- `shared/playback.ts` works out which song is on, and since when. The room and every browser use the same function.
- `src/player.ts` keeps the music in sync. It downloads each song whole before playing it, because Cloudflare's static files can't be started from the middle.
- `src/connection.ts` keeps the live connection open and measures the room's clock.
- `src/Scene.tsx` is the artwork.

## Changing the music

1. Check the licence at its source. Only use CC0 or public domain tracks.
2. Put the file in `public/audio`. The limit is 25 MiB per file.
3. Add it to `shared/playlist.ts` with its exact length in milliseconds. If the length is wrong, songs will cut off early or leave a gap.
4. Add it to `CREDITS.md`.

## Licence

The code is under the [MIT licence](LICENSE). Songs and artwork are listed with their own licences in [CREDITS.md](CREDITS.md).
