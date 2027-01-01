# Changelog

## 1.1.2 (2027-01-02)

- Rugs no longer show flickering patches when you zoom far out, and the edges of walls and doors no longer flicker.
- At the closest zoom, nothing near the camera is cut away any more. So a cat right in front of the camera is now drawn, and can cover part of the view.
- Checked on Windows. Not tried on a real Mac or Linux computer.

## 1.1.1 (2026-12-30)

- `Back to the whole office` and `Take a photo` stay inside a narrow window, also while the picture or `Connect` is open.
- Every button of the bar can be reached in a narrow window. `Key` and `Connect` could run out of it.
- In the tall view, a name beside a desk uses the free floor next to it before it is cut short.

## 1.1.0 (2026-12-30)

- `Cat CCTV` puts your door in a small window that stays on top of your other programs: the cat that has waited longest, how many wait, and its clock. A click on it brings the office forward. In a browser that cannot keep a window on top, it is an ordinary small window and says so.
- `Take a photo`, just under the bar, makes a picture of your office to share, wide or tall, with today's figures: how often a cat queued, the longest wait of one cat, and the total time with a cat at your door. Lead sessions and the helpers they started are two figures of their own. It is saved on your computer and sent nowhere. Names are left out unless you tick the box.
- A pantry with two vending machines. A cat whose session is idle goes there after half a minute, has a chat in pictures with the others, and leaves the moment its session works again or needs your answer. `Pantry` in the bar goes there.
- The two vending machines can be pressed. A snack or a drink falls out, and the next cat you click has it. Escape puts it back. It is free, nothing is counted, and it changes nothing about a session. With the sound on there is a soft clunk, and with the `Cat` set small bites.
- The view can be moved left, right, up and down: with the arrow keys, or with four arrows in the lower corner, for mouse and touch. It stops at the edge of the floor, so the office is never lost.
- `Back to the whole office` stands in the corner of the room whenever you look at one cat or one part of it, and as soon as you have moved the view.
- One line for your terminal, such as `2 working · 1 at door 4m`. The README shows how to add it to a status line.
- The same project always has the same rug and the same colour at the neck, so you know your cats again the next day.
- A second set of sounds, `Cat`, beside the notes: a meow, a trill, a purr and a small falling mew. The choice is in the Key. Sound is still off until you switch it on.
- For the source: `node bin/try.mjs` starts the sample run only. It asks no engine and cannot connect to anything.

## 1.0.0 (2026-12-28)

The first release.

- Every Claude Code and Codex session on your computer is a cat at a desk. Its helpers sit in front of it, and lines on the rug show who reports to whom.
- A cat whose session needs your answer walks to your door and queues there. The one that has waited longest is first, with a clock over its head.
- You see at a glance who works, waits, is idle, is done or has failed, and which tool each session runs in.
- Click a cat for its card: name, state, the tool it is using, times and tokens used. The staff list has everyone, also those the room has no desk for.
- The paper on a desk grows with the tokens that session has used.
- `Connect` shows exactly what it adds to Claude Code's or Codex's settings, makes a backup first, and `Disconnect` takes it out again.
- A sample run with made-up sessions, a tour in eight steps, and a Key that explains every mark. All of it works before anything is connected.
- Sound, off until you switch it on: a knock when a cat starts waiting, two notes up for answered or done, two notes down for failed.
- A tall view for narrow windows and phone-shaped clips.
- Names can be hidden, and the lettering on the wall can be your own.
- Runs on your own computer only. Nothing is sent anywhere, and nothing is fetched while it runs.
- Downloads for Windows, macOS and Linux with everything inside. The Windows one for ordinary PCs (x64) was tried. The Linux x64 one was started in a Linux subsystem on Windows, not on a Linux desktop. The others were built but never run.
