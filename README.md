# Prubix

A rehearsal player for **Kon, Ostrava 2018** — a sequence of rhythms glued with breaks. The band gets one shared video, a map of the form, and a handful of practice controls.

Not a setlist app. One piece, labelled once, looped until it sits.

## How to practice

The strip under the video is the **form**, drawn to scale. A 3-second blocage is a sliver; Demosoni Kelen is a slab. That is the point: you see how the suite is actually glued, not a row of equal buttons.

- Click a block (or press `1`–`0`, `-`, `=`) to jump there.
- **Loop** repeats the part you are in when you press it, until you toggle it off. Clicking another part while loop is on moves the loop there.
- **Loop all** on Opening hits or Break pins the whole phrase group — useful for the 4-part break.
- **Again** (`Enter`) restarts the looped range, or the current region if loop is off.
- In the last 3 seconds of a part (or less, if the part is short), red **3 · 2 · 1 · GO!** sits on the video.
- Speed is `0.5×` / `0.75×` / `0.9×` / `1×`. `,` and `.` step it.

Share a moment with `?t=8:11`. Add `&loop=gbada-2` to open looping that part, or `&loop=break` to loop the whole break.

## Video

HTML5 video, not YouTube — seeking has to be immediate. The file is **not in git**.

The player loads this public Vercel Blob URL:

https://ubxdngob02j7oa8l.public.blob.vercel-storage.com/dunumba-jam.mp4

Replace it by uploading a new object and either editing `VIDEO_BLOB_URL` in `src/lib/cues.ts` or setting `NEXT_PUBLIC_VIDEO_URL` on Vercel.

Until the Blob URL answers, drop a file onto the player, or put a copy at `public/media/kon.mp4` for local work.

## Run

```bash
npm install
npm run dev
```

```bash
npm run build
npm start
```

## Deploy on Vercel

Import **https://github.com/szduda/prubix**. The video is already a public Blob URL in `src/lib/cues.ts`, so you do not need a Blob token or `NEXT_PUBLIC_VIDEO_URL` for the first deploy. Do not commit the `.mp4`.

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

- **section** — a groove you sit in (Demosoni, Konowoulen, Bolokonondo, Gbada)
- **phrase** — a short hit or break
- **group** — Opening hits and Break can be looped as a unit
