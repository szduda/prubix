# Prubix

A rehearsal player for **Kon, Ostrava 2018** — a sequence of rhythms glued with breaks. The band gets one shared video, a map of the form, and a handful of practice controls.

Not a setlist app. One piece, labelled once, looped until it sits.

## How to practice

The strip under the video is the **form**, drawn to scale. A 3-second blocage is a sliver; Demosoni Kelen is a slab. That is the point: you see how the suite is actually glued, not a row of equal buttons.

- Click a block (or press `1`–`0`, `-`, `=`) to jump there.
- **Loop** repeats whichever region you are in, and follows you when you jump (AutoLoop).
- **Loop all** on Opening hits or Break pins the whole phrase group — useful for the 4-part break.
- **Again** (`Enter`) restarts the looped range, or the current region if loop is off.
- From 12 seconds before the next mark, **Coming** counts down so you can prepare the transition.
- Speed is `0.5×` / `0.75×` / `0.9×` / `1×`. `,` and `.` step it.

Share a moment with `?t=8:11`. Add `&loop=1` to open with AutoLoop, or `&loop=break` to loop the whole break.

## Add the video

HTML5 video, not YouTube — seeking has to be immediate.

Put the file at **`public/media/kon.mp4`**. Until then, drop a file onto the player.

Optional:

- `public/__cursor/assets/kon.mp4` for Grok Build asset hosting
- `NEXT_PUBLIC_VIDEO_URL` for a Blob/CDN URL on Vercel

Those `.mp4` paths are gitignored. Copy the file onto the machine that builds, or host it and set the env var.

## Run

```bash
npm install
npm run dev
```

```bash
npm run build
npm start
```

## Shortcuts

| Key | Action |
| --- | --- |
| `1`–`9`, `0`, `-`, `=` | Jump to a labelled mark |
| Space | Play / pause |
| Enter | Again (from the start of the region or loop) |
| `L` | Loop current region on/off |
| `[` `]` | Previous / next region |
| `←` `→` | Skip 2 seconds (`Shift` for 10) |
| `,` `.` | Slower / faster |
| Home | Start of the video |

## Edit marks

Times, labels, and phrase groups live in `src/lib/cues.ts`.

- **section** — a groove you sit in (Demosoni, Bolokonondo, Gbada)
- **phrase** — a short hit or break
- **group** — Opening hits and Break can be looped as a unit
