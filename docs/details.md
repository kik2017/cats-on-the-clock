# The details

What the [README](../README.md) leaves out: every mark in the room, the tall view, the settings, and how it works.

## Using it

- **Move the view** with the arrow keys, or with the four arrows in the lower corner. Hold one and the view goes that way, as you see it on the screen,
  however the room is turned. It slows down and stops a metre past the edge of the floor. The arrow keys are for the view while the keyboard is on the
  room or on nothing: in a card, a list, a panel, the tour or a field, and among the cats, they do what they do there. A click on
  the empty floor gives them back to the view. The four arrows lie in the lower right corner, or the first place left of it where they cover no paper, no ticket and
  not `YOU`; where tickets take all of the lower edge, above them. While a paper takes it, as on a phone, they are away. With reduced motion the view goes in steps.
- Drag to turn, wheel to zoom. A drag with the right button, or with two fingers, moves the view too, up to the same edge. **Whole office** goes back to the home view, **Your door** goes to the
  queue, **Pantry** to the pantry, and a double click on a team's rug goes to that team. Whenever less than the whole room is in the window, or you have moved the view, **Back to the
  whole office** stands in its upper left corner.
- **Names** switches the name plates off, for privacy on screen. State marks, clocks, tool names, and the Claude and Codex
  marks stay.
- **Key** explains the state marks, the two tool marks, the paper and the sounds.
- **Cat CCTV** shows your door alone: the cat at the front of the queue, how many wait, and the first one's clock. In Chrome and
  Edge it stays on top of other programs. In other browsers it is an ordinary small window, and says that it cannot stay on top. Nobody
  waiting is a quiet door. It has the same `SAMPLE`, `LIVE` or `DISCONNECTED` label, and no name when **Names** is off. A click brings
  the office forward; nothing can be answered in it. The time in its corner is the time of day. It closes with the office's page,
  and it makes no sound of its own.
- **Take a photo**, just under the bar, opens a paper with a preview, in two formats: 1600 by 900 and 1080 by 1920. **Save picture** gives the file to your
  browser's downloads. The box for names is empty each time it opens. The lettering on your wall is on the picture too.
- **The paper on a desk is data:** the tokens that session has used, also those read from a cache. One bundle is up to 100
  thousand, two up to 1 million, three up to 10 million, four up to 100 million, five more than that. No paper means no figure yet. The cat's card
  has it in words. No other paper lies in the room.
- **The pantry is where idle cats go,** leads and helpers alike, after 30 seconds in which nothing was heard of the session. It holds six. When it is
  full the others stay idle at their desks. An idle session for which the room has no rug free can be in the pantry too. Whoever
  works again walks back to its desk, and whoever needs you goes to your door, in the same moment. The bubbles hold small pictures and
  mean nothing, and what the machines sell is made up.
- **Press a vending machine** and one thing falls out, by chance: four snacks in the one, four drinks in the other. The page then says what you
  hold, and the next cat you click has it, wherever it is, in place of its card. Its desk or its name counts as the cat, as always. **Put it
  back** or Escape empties your hand, and another press changes what you hold. The cat eats or drinks for three seconds and goes on with what
  it did: whoever waits keeps knocking under its ticket, whoever works keeps typing, and red stays red. It is free, and nothing is counted, kept or sent.
  By keyboard: Tab once more after the cats for the machines, Enter to press, then Enter on a cat. A press on a row of the staff list
  opens the card, also while you hold something. With `DISCONNECTED` nothing in the room moves, so nothing falls out.
- **Small habits mean nothing:** ears twitch, tails flick, a cat stretches after ten minutes of work or more once that work is
  over, and those at their desks look to the door when somebody knocks. A working cat keeps typing through all of it.
- **Click a cat** or its desk for its card. By keyboard: Tab to the cats, arrow keys from one to the next, Enter to open,
  Escape to shut. **Go to this cat** moves the camera there.
- **Staff** (or the S key) opens the list of everyone: by team, the lead first, helpers under whom they report to. It also lists
  those the room has no place for, marked `not in the room`. **Waiting for you** shows only those at your door, longest wait
  first. A press on a row goes to that cat and opens its card. Arrow keys go from row to row.
- **Sound** is off until you switch it on. Then a knock says that a cat starts waiting for you, also when the tab is in the
  background. Two notes up: one is answered, or done. Two notes down: one failed. The Key has a second set, **Cat**: a meow, a
  short rising trill for answered, a purr for done, a small falling mew for failed. Several at once make one. The vending machines are the only other thing you hear, and
  only when you press them: a soft clunk, and in the set **Cat** small bites from the cat that got something. Both are quieter than the four, and
  stay silent when one of the four has just sounded or is about to. The sample run sounds too. After a reload the browser stays silent until your first click on the page, and
  the switch says so.
- **Tour** shows the room in ten steps, on the sample run. **Connect** shows what is connected.

### The tall view

In a window that is clearly higher than it is wide (narrower than 3 to 4, so at 9:16 too) the room becomes a hall: your door
and the queue in the lower third, one team behind the other above it, and the pantry at the far end. `?tall` shows it in any window, as a 9:16 strip on the left.

- **What a clip covers stays free of words:** the top 10 %, the bottom 20 % and the right 13 %. Only floor and wall are
  there. `SAMPLE`, `LIVE` or `DISCONNECTED` is in the frame at all times, with every sheet open.
- The buttons are behind **Menu**. A cat's card, the staff list, Connect and the tour come up from the bottom, and the room
  moves up so that the cat is not under its card.
- The first four at your door have their tickets at their feet. More of them turn up the aisle, with the clock and the round or
  square mark only; their names are in the staff list.

**For filming:** `?wide` keeps the wide room in a tall window. `/?sample&motion` is the sample run, with movement even where the system
asks for less. In the browser's console `__office` has `seek`, `run`, `hold`, `view`, `stats`, `camera` and `controls`. A camera
plan made for one of the two rooms does not fit the other.

### The figures on a picture

| Figure | What it counts | Period |
|---|---|---|
| Lead sessions | Sessions that no other session started. One counts when it, or anyone it started, was heard from | The last 12 hours, as the engine keeps them no longer |
| Helpers they started | Everyone else, by the same rule: subagents, sessions started by a session, and helpers of helpers. A started session counts once it has shown up | The last 12 hours |
| Times a cat queued | Every wait that began or went on today, also of helpers | Today, from midnight |
| The longest wait of one cat | One wait, as far as it lies in today | Today |
| Total time with a cat at my door | The time in which at least one cat waited. Waits at the same time are in it once. Left off when it reads the same as the longest wait | Today |

- The picture says since when it was recording. The engine measures only while it runs, so with gaps the figures can be too low.
  How long the gaps were is on the picture as well.
- **Waits of Codex are not in the figures,** as the engine does not measure them. The picture says so when Codex is connected.
- A figure that the engine does not give is left off, never guessed.
- A picture of the sample run says `SAMPLE` on the room and right across the figures.

### The line for a terminal

The office gives it at `/line`, and `line.mjs` prints it. It counts as the header does. The time is the longest wait: `47s`, `4m`,
`1h02m` or `2d`; `since 20:41` if the engine was away during it. With nobody working or waiting it is `all quiet`. The script waits
less than half a second, prints nothing when anything is wrong, and passes on nothing that does not look like such a line. The office has
to run, but its page does not have to be open.

### Settings

`settings.json` in the office's folder. It does not have to exist. An environment variable wins over it.

| In `settings.json` | Variable | Without it | What |
|---|---|---|---|
| `"port"` | `OFFICE_PORT` | `58471` | The office's own port, five digits |
| `"engine"` | `OFFICE_DASHBOARD` | `http://127.0.0.1:58431` | Where the engine is, on this computer only |
| `"startEngine"` | `OFFICE_START_ENGINE` (`1` or `0`) | `true` | Whether the office may start its own engine. A file or value that cannot be understood counts as `false`, and the panel says that there is a mistake |
| `"sign"` | `OFFICE_SIGN` | `DEPARTMENT OF CAT AFFAIRS` | The lettering on the wall: one line of at most 32 plain letters, digits and `. , : & ' + ! ? -` |
| | `OFFICE_DATA` | `data/` here | Where its own engine keeps its log |
| | `OFFICE_OPEN` | `1` | `0`: the launcher does not open the browser |

## Connecting, and disconnecting

The panel opens on the first visit, from the **Connect** button, when the engine stays away for three seconds, and
when nothing is connected. It says whether the engine answers and its version, and for each tool whether it was found,
whether it is connected and when something was last heard from it.

- **Claude Code:** the engine adds its hooks to Claude Code's settings file.
- **Codex:** the engine starts reading Codex's own session files, which changes nothing, and adds three hooks to Codex's
  hooks file, so that a cat can come to your door when Codex wants your permission. Codex asks once whether you trust them.
- **Disconnect**, beside a connected tool, takes the same lines out again. For Codex the engine also stops reading its files.
- Both show the file and the text before anything changes, make a backup first, and give the backup's name after. The office
  never opens those files itself: it asks the engine for its own guarded write.
- **An engine that others use too:** if it was already running when the office started, whatever else uses it stops hearing from
  that tool as well when you disconnect. The panel says so before the press.
- **Moving or replacing the office folder after connecting:** disconnect first, move, then connect again. The lines hold the
  path of this folder. If you move first, Disconnect finds all of Claude Code's lines but the one under `SessionStart`, and none of Codex's: those that start the
  small program `hook-forward.mjs` are known by its path only. The README says how to take the rest out.

**The engine it carries.** On start the office looks at the engine's address. If an engine answers, it is used and left
alone. If nothing listens there after three tries, the office starts its own, keeps its log in `data/engine/`, and
stops it when the office stops, however it stops. If its own engine ends after it has run for a minute, the office starts it again by itself. If it
ends sooner, something is wrong with it: close the office and start it again. If another program or an engine older than 0.3.0 answers, nothing is started
and the panel says what to do.

**Who may press.** The press is refused unless the request has the office's own `Host`, exactly its own `Origin`, the token
made at this start, the JSON type and a small body, and names one of the two tools and one of the two actions, `install` or
`remove`. The token is given only to the office's own page. What a browser
marks as coming from another site gets no answer beyond the page's files, also when it only asks.

## What each thing means

| In the room | What drives it |
|---|---|
| `LIVE`, `SAMPLE`, `DISCONNECTED`, top left | What you are looking at. Always there. `CONNECTING` for a moment at the start |
| A rug with desks | One top-level session and everything under it |
| The large dark desk, the ginger cat with a tie, the cream card | The lead: the top-level session |
| Smaller desks, cats with other coats | Its helpers. A coat only tells cats apart |
| Plate on the front of a desk, and the word `Claude` or `Codex` on the card or ticket | Which tool that session runs in, from the engine's `app`. Claude is round and light, Codex square and dark. No plate and no word: the engine does not say, or names a tool the office does not know |
| Pale lines on the rug | Who reports to whom. A helper's own helper has a line to that helper's desk, not to the lead |
| Kerchief, tie, chair and rug colour, and the rug's trim | The project: the same one looks the same every day. So a cat at your door can be matched to its rug |
| Typing, a small green light on the laptop's lid | Working |
| The word over a cat, or under a name | The tool running now: its name, never what it was given |
| A cat at your door with a yellow ticket | It waits for you. The ticket is over the cat, or at its feet where it would cover YOU. Longest wait at the door. The clock counts from the engine's `waitingSince` |
| `since 20:41` instead of a clock | The engine was away during this wait, so its length is not known. After a day it has the date too |
| An empty chair and a large yellow light on the laptop | Whose desk a waiting cat left |
| The green runner | Reaches one place past the last cat waiting |
| Your door opens for a moment | A waiting session went back to work |
| Red cross on the laptop, smoke, a shocked cat, a red card | Failed |
| Laptop shut, cat asleep on it, `done` | Done |
| Small grey light, dark laptop, a cat looking about | Idle: its turn has ended and it can take another prompt |
| A cat in the pantry | The same, for half a minute or longer. A lead's rug keeps its name, with the grey ring. Nobody who works, waits, has failed or is done stays there |
| A cat comes in or leaves by the staff door | A session has appeared, or its desk has been cleared |
| The card of a cat | The session's name, tool, lead or whose helper, state, and times from the engine. For a waiting cat the clock of its ticket and `Answer in Claude` or `Answer in Codex` |
| A row of the staff list | The same, in short. On the right: the wait clock of a waiting cat, how long ago it was done or failed, else its last activity |
| `not in the room` | It works, waits or ended lately, but the room has no place for it. Nothing to go to, so the row does nothing |
| `Tool now`, or `Last used` for Codex | The tool's name. Codex's files do not say what is running at this moment, so its card does not claim it |
| `Last activity` | When the engine last heard from that session. It does not say since when a session has been working or idle, so neither the card nor the list does |
| Counts, top left | All agents the engine sends that work or wait; and failures still fresh enough to show |
| Line beside the counts | What exists but is not in the room. A press on it opens the staff list |

State colours and marks are the ones the engine uses. The five bright colours always mean a state. Helpers' names show
when you go closer to a team; the leads' and those at your door always show.

**Decoration, meaning nothing:** the bubbles in the pantry, who talks to whom there and who stands at a machine, what a cat eats or drinks and the heart beside it, the plant, the card drawers, the lettering on the wall, windows, mugs, the worn
boards, the big empty chair in your office. The wall clock tells the computer's real time. Blinking, looking about, washing, tail movements and the front
cat tapping at the door are resting movements. How fast a cat types says nothing about how much is being done.

## Limits

| What | Value |
|---|---|
| Teams in the room | 4. The room starts with one row and grows a second when a third team comes |
| Desks in a team | The lead and 8 more. The lead's name then says `+N not shown` |
| Order when there are too many | Teams: waiting, working, failed, done, idle. Desks: waiting, failed, working, done, idle, then the latest |
| Cats at your door | 8, then `+N more`. A waiting session comes to the door even if it has no desk here |
| Cats in the pantry | 6, after 30 quiet seconds. Those already there stay, then come those with a desk |
| A done desk is cleared after | 3 minutes |
| A failed or idle desk is cleared after | 10 minutes without a sign of life |
| Sessions passed on to the page | 2000, those that wait or work first |
| Live pages at once | 50 in all, but only five or six in one browser: each holds a connection, and browsers make six to one address |
| Looks of a project | 36: twelve pairs of colours, each with three rugs. Two projects can share one |
| Cat CCTV | At most twelve pictures a second, none while nobody waits |
| Sample run | 116 seconds, 20 cats, 4 teams, up to 3 at the door and 5 in the pantry. Two Codex helpers under Claude leads, and one team all in Codex. Its desks are cleared sooner: done after 15 s, failed after 26 s |

These are at the top of `public/model.js`, `public/sample.js` and `server.mjs`.

## Why it is like this

- **Idle** has its own look (above), because most real sessions are idle.
- **An idle cat goes to the pantry only after a while.** The engine calls a session idle when its turn is over, never between two
  tools. Half a minute more and a quick next prompt still finds the cat at its desk.
- **The pantry is out of the way:** a side room on the right, or in the tall view the strip behind the last team. So it covers neither your
  door, a ticket nor a desk. Every place in it opens to a free lane, so a full pantry holds nobody up, and the way to your door is about as long as from a desk.
- **A quiet lead keeps its desk** while any of its helpers is shown. So does a quiet helper between the lead and a
  helper that is shown, so that no line of report has a gap.
- **Workflows are not cats.** The engine calls them a grouping, not an agent. Their agents report to whoever started them.
- **On opening the live page everyone is already seated.** Only sessions that appear afterwards walk in, one after the other.
- **Cats keep out of each other's way.** Each walk is planned in place and time around the walks the others already have. A cat
  that finds no clear way yet stays where it is and asks again a moment later, so a wait can show at the door a second or
  two late. The clock on its ticket never does: it comes from the engine.
- **Your door stands front left and faces you**, so that the queue runs along the front with faces towards you. Helpers get
  one row of four desks first, and the place behind the door last, so that nobody is hidden while there is room.
- **The tool mark is on the front of the desk, not on the laptop's lid.** A cat that is done sleeps on its shut laptop and
  would cover it, and the lid already carries the state. The circle and the square are the same pair the engine uses.
  Far away a helper has only the plate; the word joins it when you go closer. Leads and cats at your door always have both.
- **A waiting cat says `Waiting for you`** everywhere in the office.
- **A project is the folder a session began in,** by its name: capital letters do not count, nor where it lies. A worktree that Claude Code makes
  in `.claude/worktrees` counts as its project. If the office is started while a session is at work in a folder further down, it takes that one's name. A session
  whose folder is not known has a plain grey rug.
- **Cat CCTV is one door and one cat,** not a second room, so the office stays as quick as it was.
- **The staff list has one row for each session, never two.** So those who wait stay in their team, in yellow, and their own list
  is one press away. Teams with someone waiting come first. The order changes only when a state does, not at every sign of life.
- **The list lies on the right,** as your door is on the left, and the room makes place for it. In a narrow window it lies at the
  bottom and gives way to the card.
- **The list is not a history.** It keeps a session as long as the room would, and says how many more there are.
- **What Disconnect shows is the office's own wording of the engine's text.** The engine tells only what connecting adds. The same
  entries are what it takes out, for the events that have one now.
- **Disconnecting Codex is one press for two things** as well: its lines in the hooks file, then the reading.
- **Connect for Codex is one press for two things,** reading and approval alerts, and the panel says so before.
- **The first visit opens on the sample** with the welcome beside it, so that the room is never empty. The browser remembers that
  it was closed, or that a tool was connected in it, and opens the live room from then on; the tour comes back only from its button.
- **The tour holds the sample at its 40th second,** where every state is in the room. Only the clocks go on.
- **The name is in the header, but not in the two views made for clips** (the tall view and `?wide`), so that nothing but the
  source label and the counts stands over the room. The tall view has it at the end of its menu.
- **When labels would overlap**, the more important one stays. A card moves up a little or is left out until you go
  closer; a wait clock is never left out or cut short.
- **Disconnected**: the last picture stays, grey and still, without clocks, and the staff list and an open card say that it is as last seen.
  Their times stop at the last contact. An engine that ends is noticed at once. One that hangs still shows `LIVE` for up to 32 seconds,
  as it gives a sign every 15 seconds and two of them have to be missing.
- Reduced motion in the system settings: cats are at their places at once, also when they start waiting or leave, and sit still.

## How it reads the engine

`server.mjs` opens one connection to `GET /api/stream` at the engine's address, only while a live page is open, and lets go
five seconds after the last one closes. `lib/engine.mjs` reads `GET /api/setup` once at the start and while the Connect panel is
open, and `GET /api/setup/preview` when you press Connect or Disconnect. The only things it can ever send are the two requests
behind the second press: `POST /api/setup/hooks` with `install` or `remove`, and for Codex `POST /api/setup/config` with
`codex` on or off. Nothing in the page leads to a page of the engine.
For a picture it reads `GET /api/state` and `GET /api/stats` once, when the paper opens; for the terminal line `GET /api/state`, at most once a
second, if no live page is open.

The page gets a fixed list of fields: name, state, kind, Claude or Codex, tool name, times, the token total as one number, scrambled ids, and a number from 0 to 35 for the look, made from the name of the project's folder. The card and the
staff list show nothing else. Tool details, folders, reasons, models, what the token total is made of and real ids do not reach it. The one exception is the
preview you ask for with Connect or Disconnect, which shows the settings file's path and what will be added or taken out.

## The look

An old public office: plaster, oak, walnut, petrol paint, muted rugs, quiet light, few objects. Bright colour is kept for
states, and yellow is largest, so that the queue is seen first. All colours are in `public/theme.js`.

## Files

| Path | What |
|---|---|
| `start-office.cmd`, `.command`, `.sh` | The launchers |
| `settings.json` | Your settings, if you make one. Not part of the repository or a download |
| `data/` | The log of its own engine, made at the first start. Not part of the repository or a download either |
| `server.mjs` | The server. No packages, 127.0.0.1 only |
| `line.mjs` | Prints the line for a terminal |
| `bin/try.mjs` | The sample run only, with no engine and nothing to connect |
| `lib/settings.mjs`, `lib/engine.mjs` | The settings, and everything that has to do with the engine |
| `lib/facts.mjs`, `lib/look.mjs` | The figures for a picture and the terminal line; which look a project has |
| `public/card.js`, `connect.js`, `tour.js`, `marks.js` | A cat's card, the staff list and the keyboard, the Connect panel and welcome, the tour, small shared things |
| `public/model.js` | Which teams, desks and queue places are shown, and the rows of the staff list |
| `public/sample.js` | The made-up run |
| `public/door.js`, `door.css` | Cat CCTV |
| `public/share.js` | The picture to share |
| `public/sound.js` | What is worth a sound, the two sets of sounds and the two of the vending machines, made in code |
| `public/office.js`, `nav.js` | Who sits where, who walks where, and the ways round furniture and other cats |
| `public/cat.js`, `desk.js`, `room.js`, `shapes.js`, `theme.js` | What things look like |
| `public/labels.js`, `main.js`, `index.html`, `style.css` | Words over the picture, camera, page |
| `vendor/three/` | three.js 0.188.0 (MIT) from the npm registry: two build files, three add-ons, licence. Unchanged |
| `vendor/engine/` | The engine, all 66 files of its release, unchanged: see `NOTICES.md`. `vendor/engine.json` holds the seal the checks compare it with |
| `docs/details.md` | This page |
| `package.json` | Name, version and the three commands. No dependencies. Two of the commands need `tools/` |

In the repository only, not in the downloads:

| Path | What |
|---|---|
| `tools/check-walks.mjs`, `headless.mjs` | Runs the room without a browser and measures every cat at every step, in the sample run and with a full house |
| `tools/check.mjs`, `check-connect.mjs` | Checks of the rules, the staff list, that the page leads nowhere else, the sample, the server, the settings, the guard, the engine, the archives and the launcher of this system. They use ports 58475 to 58477 and 58492, and temporary folders, and compare your real settings files before and after |
| `tools/check-page.mjs` | Measures the tall view in a browser: no word where a clip is covered, the source label always in the frame, no ticket on YOU, no card on its cat. And that sounds are made only when switched on, and in a hidden tab too, that the wait clock is right after a reload, that the Key fits every window, and where the keyboard is. And Cat CCTV, the picture in both formats, the way back to the whole office, and that the two buttons on the room cover nothing. And the vending machines and moving the view, by mouse, finger and keyboard. And that nothing flickers where things lie close together, and nothing is cut away, near or far. Part of the checks; left out where there is no Chrome or Edge |
| `tools/check-try.mjs` | Packs `bin/try.mjs` as npm would and runs it, without a network. Left out where there is no npm |
| `tools/standin.mjs` | A made-up engine for the checks and the pictures |
| `shots/` | Pictures of the sample run. The two in the README are in the downloads too |
| `tools/shots.mjs` | Takes the pictures in `shots/`, in sample mode, with an office and a made-up engine of its own, and measures that a long tool name stays inside its card. Needs Chrome or Edge |
| `tools/try-package.mjs` | Opens a finished download as a user would: unpacks it, starts its launcher with no other Node.js in reach, asks for the page |
| `tools/release-notes.mjs` | The text of a release, from the changelog |
| `.github/workflows/` | The checks on Linux, Windows and macOS at every push, and the draft of a release at a tag |
| `tools/package.mjs` | Builds the six downloads into `dist/`, with Node.js 24.24.0 inside. It fetches that from nodejs.org and compares it with the checksums kept in this file. What goes in is what git keeps, so it needs a clone, and it stops at a change that is not committed. The only thing here that uses the network |

## Not built

- Clip recording, replay of past runs.
- An icon, a signed program or an installer. Windows and macOS will warn about a downloaded launcher.
- A button to start the engine again. The office does that by itself, except in the engine's first minute: then close the office and start it again.

## Not checked

- A real session waiting, failing or being answered, seen live, and so a real Codex session at your door. None did while this was tested; those states were seen in
  the sample and with made-up nodes only.
- The change from a started session's placeholder to its real id (the same cat should stay) with real data.
- Connect and Disconnect against a real Claude Code or Codex. They were tried on the real engine with every folder moved to a temporary
  one, and on a stand-in. No session of either tool has been started afterwards to see its cat walk in, or stay away. Codex reading its files, on and off,
  was seen with the stand-in only.
- The downloads for Mac, Windows on ARM and Linux on ARM. They were built, never run. The Linux x64 one was started in a Linux subsystem on Windows
  (the page, and Connect and Disconnect against test files), not on a Linux desktop. The Windows x64 download was unpacked and
  started by its launcher, on the Node.js inside it, but by a script and not by a real double click.
- What Claude Code and Codex show when an entry points to a folder that is gone, or while the office is closed.
- What is new in 1.1 with real sessions: the figures on a picture against a real day, the looks of real projects, the terminal line inside
  Claude Code's status line or tmux. All of it was tried with made-up sessions, the figures also with the real engine and made-up signals.
- Cat CCTV on a real desktop. It opened in headless Chrome, where nobody can see whether it stays on top. In Edge, Firefox and Safari it was not
  tried; the ordinary window was tried in Chrome with the other kind taken away.
- How the sounds sound on other computers. The cat was listened to on one. The clunk and the bites of the vending machines were measured, not listened to.
- The checks for 1.1 on Linux and macOS. Those for 1.0.0 passed on GitHub on all three systems.
- A screen reader. Names, roles and keyboard were checked by script only.
- Any browser other than headless Chrome, a phone, a touch screen, a slower computer, and a run of many hours.
- That drawing stops in a hidden tab. It relies on the browser pausing animation frames there.
