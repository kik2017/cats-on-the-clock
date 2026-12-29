# cats on the clock

i thought i was timing them.

Watch your Claude Code or Codex sessions as cats in a small 3D office, in your browser. They work at their desks, and when one
needs your answer, it queues at your door with a clock over its head.

![The office from above: four teams of cats at their desks, three cats queuing at a door marked YOU, each with a yellow ticket that says how long it has waited, and three idle cats in a pantry with vending machines](shots/office-whole.png)

This is the built-in sample run, with made-up names. The three cats at the door marked YOU are waiting for an answer, and the
yellow tickets count how long. You give the answer in Claude Code or Codex, as always.

Everything runs on your own computer, and nothing is sent anywhere. Once you connect a tool, the office keeps a log on your
computer with commands, file paths and the first line of each prompt, so [it can contain secrets](#what-stays-on-your-computer-and-who-can-see-it).

## Install

**[Open the latest release](https://github.com/kik2017/cats-on-the-clock/releases/latest)** and, under **Assets**, download the one
file with the ending for your computer. Everything it needs is inside.

| Your computer | File ending | Tried? |
|---|---|---|
| Windows, Intel or AMD (most PCs) | `-win-x64.zip` | Yes |
| Windows on ARM | `-win-arm64.zip` | Built, not yet tried |
| Mac with an Apple chip (M1 or later) | `-darwin-arm64.tar.gz` | Built, not yet tried |
| Mac with an Intel processor | `-darwin-x64.tar.gz` | Built, not yet tried |
| Linux, Intel or AMD | `-linux-x64.tar.gz` | In a Linux subsystem on Windows, not on a Linux desktop |
| Linux on ARM | `-linux-arm64.tar.gz` | Built, not yet tried |

Not sure which? On Windows look under Settings, System, About, at **System type**; on a Mac in the Apple menu, **About This Mac**.
Connect and Disconnect have so far been tried only on copies of settings files, not on real ones.

1. **Unpack the whole file** into a place inside your own user folder where it can stay. You get one folder, `cats-on-the-clock`.
   - **Windows:** right-click the file and choose **Extract All**. Windows suggests a new folder with the version in its name. Take
     that last part off the path, so that it says, for example, `C:\Users\you\Downloads`. The folder `cats-on-the-clock` appears inside it,
     and a later version can go to the same place.
   - **Mac and Linux:** open a terminal where the file is and run `tar -xzf` followed by the file's name.

   **Your system may warn you,** because the downloads are not signed. On Windows choose **More info**, then **Run anyway**. On a
   Mac, try to open it once, then go to **System Settings**, **Privacy & Security**, and press **Open Anyway**. Or open Terminal in the
   unpacked folder and run `xattr -dr com.apple.quarantine .`, which removes the mark that says the files were downloaded. We have not yet
   tried either way on a Mac.
2. **Start it:** double-click `start-office.cmd` on Windows or `start-office.command` on a Mac, or run `sh start-office.sh` on
   Linux. The office opens in your browser with the sample run. You can look around and take the tour without connecting anything.
   Keep the other window open: closing it closes the office.
3. **Optional: connect your tools.** Press **Connect** beside Claude Code or Codex, read what will be added, and press **Back up
   and connect**. Then press **Show my sessions**, which changes the room from the sample to your own. The next time that tool does
   something, its cat walks in.

**If it says that its port is taken,** another program uses the number 58471. Make a text file named `settings.json` in the folder
`cats-on-the-clock`, beside `server.mjs`, with this in it, and start again. Any free five-digit number up to 65535 will do.
In Notepad, choose **All files** when you save, or it becomes `settings.json.txt`.

```json
{ "port": 58480 }
```

**If Connect says that another program is using 127.0.0.1:58431,** that is the address of the engine, the part that listens to your tools.
Give it another number in the same way, and connect again. Both settings can stand in the file; leave out the one you do not need:

```json
{ "port": 58480, "engine": "http://127.0.0.1:58490" }
```

<img src="shots/office-tall.png" alt="The same office in a tall window: the teams one behind the other, your door and the queue in front" width="300">

## What Connect changes

Nothing changes until you press the second button, and the panel shows you the exact lines first.

| Tool | File | What is added |
|---|---|---|
| Claude Code | `settings.json` in the `.claude` folder of your home folder | Hooks: entries that make Claude Code tell the office what a session is doing |
| Codex | `hooks.json` in the `.codex` folder of your home folder | Three hooks, so that a cat can come to your door when Codex wants your permission. Codex asks you once whether you trust them. The office also starts reading Codex's own session files, which changes nothing in them |

- **A backup is made first,** beside the file, with `.bak-ccdash-` and the date and time added to its name. The time is UTC, so it can
  differ from your clock, and so can the day.
- **Your other settings keep their values.** The file is written anew, so its line breaks and spacing may change.
- **To undo it, press Disconnect.** It takes out those entries only. If you changed nothing else in the file since, it is again
  exactly as it was.
- **The hooks never approve or refuse anything.** While the office is closed they find nobody at its address and give up, and your
  tools go on. What Claude Code does in that time does not show up later.
- **Disconnect before you move, rename or delete the folder.** The entries hold its path.
- **Codex on Windows cannot be connected** from a folder with `%` in its path, or with `&` in some places. The panel says so. A plain
  folder name avoids it.

## A newer version

1. Close the office.
2. Unpack the newer file to the same place as the old one, and let it replace the files. On a Mac use `tar` as above, as a double-click
   would make a second folder.
3. Start it as before.

The path stays the same, so you stay connected. Your `settings.json` and the log in `data/` are in no download and are kept.

## Moved or replaced the folder

If you moved or renamed the folder while connected, or unpacked a newer version somewhere else, the entries still point to the old
place. What the panel shows:

| What happened | Claude Code | Codex |
|---|---|---|
| You moved or renamed the folder | Partly connected | Partly connected |
| You unpacked a newer version somewhere else | Partly connected | Found on this computer, as if it had never been connected |

**Take the old entries out first,** also Codex's in the second case, where the panel does not mention them. **Finish connecting**, **Connect**
and **Disconnect** do not do it from the new place: they leave Claude Code's entry under `SessionStart` and all of Codex's in the file.

- **The simplest way:** put the folder back where it was, or start the older version where it still is. Press **Disconnect** for each tool and
  close the office. Then move the folder, or start the newer version.
- **If the old place is gone:** delete the entries by hand, in the files named in the table above. Copy each file first. The ones to
  delete have the old folder's path and `hook-forward.mjs` in them, one in Claude Code's file and all of Codex's. The example below shows how.
- **Or restore the backup** that Connect made beside the file: the one from the day and time you **first** connected, not a later one, as every
  Finish connecting and Disconnect makes one too, and those can hold the old entries. What you changed in the file since then is lost.
  If Codex had no `hooks.json` before, there is no such backup. Then delete `hooks.json`, if nothing else is in it.

Then press **Connect** or **Finish connecting**.

By hand, an entry goes with both its outer brackets and the comma that joined it to the one before. Before:

```json
"SessionStart": [
  { "hooks": [ { "type": "command", "command": "one-of-your-own" } ] },
  { "hooks": [ { "type": "command", "command": "C:/old/cats-on-the-clock/runtime/node.exe",
      "args": [ "C:/old/cats-on-the-clock/vendor/engine/hook-forward.mjs" ], "async": true, "timeout": 5 } ] }
]
```

After:

```json
"SessionStart": [
  { "hooks": [ { "type": "command", "command": "one-of-your-own" } ] }
]
```

If the old entry was the only one there, `"SessionStart": []` is left, which is fine.

## Stop it, and remove it

- **Stop:** close the window that opened at the start, or press Ctrl+C in it.
- **Remove:** press **Disconnect** for each connected tool, close the office, and delete the folder. The office keeps its own files
  in that folder only. The backups beside your settings files stay until you delete them. Your browser keeps a few small choices, such as
  whether the sound is on.

## What stays on your computer, and who can see it

- **Nothing leaves it.** The office answers on `127.0.0.1` only, has no account, and fetches nothing while it runs.
- **It keeps a log** in `data/engine/` in its folder. For each session the log holds commands, file paths, the first line of
  each prompt, session titles and error messages, but not the replies. Passwords and keys are filtered out where they can be recognised,
  **but one can still get through.** The log grows until you delete it.
- **The page shows less:** names, states, tool names, times and token totals. **Names** hides the names, for a screenshot.
- **There is no password.** Another program, or another person signed in to the same computer, can open the page too, and press
  Connect or Disconnect. Keep the folder inside your own user folder: on Windows the log can be read by whoever can read the folder it lies in.
- **Up to five live tabs.** Each live tab holds one of the six connections a browser makes to one address, so a seventh does not load.

## In the room

- **A rug is one session** and everything it started. The ginger cat at the large desk is the lead, the others are its helpers.
- **A new session has a number for a name,** such as `session 1a2b3c4d`, until its first prompt.
- **Your door** is where cats wait for your answer, longest wait first. The answer itself you give in Claude Code or Codex.
- **The same project always has the same rug** and the same colour at the neck, also tomorrow. Two projects can share a look.
- **A round plate** on a desk means Claude, **a square one** Codex.
- **The paper on a desk** grows with the tokens that session has used.
- **Red and smoking** has failed. **Asleep on the laptop** is done.
- **The pantry** is for idle cats: their turn is over and they are ready for your next prompt. Back at work, a cat returns to its desk.
- **Just for fun,** press a vending machine in the pantry, then click a cat: it gets what fell out. That is free and says nothing about the session.
- **Look around** with the arrow keys, or with the four arrows in the lower corner: hold one and the view goes that way. A drag turns the room, the wheel goes closer.
- **Click a cat** for its card. **Back to the whole office** brings you back from a cat, your door or the pantry.
- **Staff**, or the S key, lists everyone. **Key** explains every mark.
- **Cat CCTV** puts your door in a small window on top of your other programs: the first cat, how many wait, and the clock.
  A click on it brings the office forward. The browser has to stay open.
- **Take a photo** makes a picture of your office with today's figures, wide or tall. It is made on your computer and sent nowhere.
  Names are left out unless you tick the box.
- **Sound** is off until you switch it on. The **Key** has two sets, notes and a cat.
- `SAMPLE`, `LIVE` or `DISCONNECTED` at the top left always says what you are looking at.

[docs/details.md](docs/details.md) has the rest: every mark, the tall view, the settings, and how it works.

## One line in your terminal

`line.mjs` prints how the office stands, such as `2 working · 1 at door 4m`: how many work, how many wait at your door, and the
longest wait. No names. If the office is not running, it prints nothing.

It uses the Node.js that came with the office. On Windows, with your own folder in it:

```sh
C:/cats-on-the-clock/runtime/node.exe C:/cats-on-the-clock/line.mjs
```

On a Mac or Linux it is `~/cats-on-the-clock/runtime/node ~/cats-on-the-clock/line.mjs`. From the source it is `node line.mjs`.

**In Claude Code's status line:** put this into its `settings.json` yourself. The office never changes that setting.

```json
"statusLine": {
  "type": "command",
  "command": "C:/cats-on-the-clock/runtime/node.exe C:/cats-on-the-clock/line.mjs",
  "refreshInterval": 10
}
```

`refreshInterval` asks again every ten seconds, also while Claude Code is quiet. If a path has a space in it, put `\"` before and after it. If you have a status line already, keep it and call
`line.mjs` at the end of your own script: the line then stands under yours. In tmux it is `set -g status-right '#(…)'` with the same
command between the brackets.

## What has been tried, and what has not

- **Tried:** the Windows x64 download, started by its launcher on Windows 11; and the live view with real sessions
  on that computer.
- **Tried in part:** the Linux x64 download, in a Linux subsystem on Windows: the page, and Connect and Disconnect against test files.
  Not on a Linux desktop.
- **Not yet tried:** the downloads for Mac, Windows on ARM and Linux on ARM, which were built but never run; Connect and Disconnect against a real Claude Code or Codex
  (only against copies of their settings); a real session that waits, fails or is answered while you watch (only made-up ones); a phone, a touch screen,
  a screen reader; and any browser other than Chrome.
- **New in 1.1, tried by script only,** with made-up sessions, in a Chrome without a window: Cat CCTV, the picture, the line
  for a terminal and the looks. The line was not yet tried inside a real Claude Code or tmux.
- **It cannot see** cloud sessions, or what Claude Code did while the office was closed.

## Run it from the source

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install with npm. The commands in the table and the folder
`tools/` are in the repository only, not in the downloads.

```sh
git clone https://github.com/kik2017/cats-on-the-clock.git
cd cats-on-the-clock
node server.mjs --open
```

| Command | What it does |
|---|---|
| `npm run check` | Runs all checks, in a few minutes. They never touch your own settings files. Without Chrome or Edge, or on another system than Windows, some are left out, and each says so |
| `node bin/try.mjs` | Starts the sample run only. It asks no engine, connects to nothing and writes nothing |
| `npm run shots` | Takes the pictures in `shots/` again, from the sample run. Needs Chrome or Edge |
| `node tools/package.mjs` | Builds the six downloads into `dist/`. It fetches Node.js from nodejs.org and compares it with the checksums kept in that file |

## Licence

MIT, see [LICENSE](LICENSE). What is carried from elsewhere is in [NOTICES.md](NOTICES.md), and what changed in
[CHANGELOG.md](CHANGELOG.md). Published by @waitingonthecat.

This is an unofficial project, not affiliated with or endorsed by Anthropic or OpenAI.
