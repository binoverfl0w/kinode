# Contributing

Bug reports, fixes and ideas are welcome. For anything large, open an issue first, so that nobody writes for nothing.

## Where things go

| | |
|---|---|
| `server/room.blood` | the rules: who is sent what, when the film waits. It knows no clock or network, so it is what to test first |
| `server/serve.blood` | the one loop round it, and all connections |
| `server/stand.blood` | the film that is on: where the encoder works, subtitles, settings |
| `server/film.blood` | what FFmpeg is told, and what it says |
| `server/head.blood` | reading requests, and who is let near the page |
| `server/wire.blood` | what pages and server tell each other; [PROTOCOL.md](PROTOCOL.md) explains it |
| `server/main.blood` | the command line, and starting up |
| `server/system.blood` | what differs between Linux and Windows: paths, places, starting programs |
| `web/` | the page, served as it is: no build step. All files lie side by side, as the server reads no folders in it |
| `tools/` | whole evenings in real browsers; `tools/rig.mjs` has what they share |
| `windows/` | the name and icon `build.ps1` gives the program there |
| `site/` | the landing page, put on GitHub Pages as it is. It never scrolls, so look at it wide, upright and small after a change. `card.png` is its picture for links |

`web/hls.mjs` is hls.js as it is published. Replace it, do not change it.

## Building and testing

The [README](README.md#from-source) says what it takes to build. Then:

    ./build.sh                        # on Windows ./build.ps1
    blood check && blood test .
    node tools/rude.mjs film.mkv      # bad input on the open port; needs only a short film
    node tools/sources.mjs            # links that fail, no graphics card, old subtitles

The rest need Chrome and puppeteer-core, which lives outside this folder because Blood takes no links inside a package:

    npm install --prefix ~/.cache/kinode-tools puppeteer-core

    node tools/evening.mjs            # a made-up addon, a series, subtitles, sound, jumps, chat, a broken line
    node tools/circle.mjs             # the room's switches, by the bytes that then go where
    node tools/pause.mjs              # who may pause, asking, and the chat key
    node tools/clicks.mjs             # clicks, taps and keys in the player: closing what is open, or pausing
    node tools/rights.mjs             # loading anew, being shown out, running the show, what comes next
    node tools/ending.mjs            # the host's button, closed tabs, and an empty room
    node tools/looks.mjs              # the subtitles' looks, with real Google Fonts; FIREFOX=/usr/bin/firefox for that
    node tools/party.mjs film.mkv     # simulated friends: all well, one blocked, one slow, one late, one leaving, a jump

`KINODE=/path/to/kinode` tries another build, `PORT` moves them (each takes the port after it too), `SHOTS=folder` keeps
pictures, and `CHROME` is for another browser than the installed Chrome. They are timed, and about 15 simulated
viewers at once is what a desktop computer carries.

GitHub runs the tests, `rude.mjs`, `sources.mjs` and the build for each change on both systems, but of those with browsers only
`rights.mjs` and `ending.mjs`, on Windows. Say in the pull request which you ran.

## Changes

- One thing per pull request, with a test where one is possible. Fixes come with a test that fails without them.
- A new message goes into `wire.blood` and `PROTOCOL.md`. `Said.gate` there says who may send it; if that is only the host, `rude.mjs`
  tries it as a friend.
- Another encoder is another row in `engines` in `film.blood`. It is tried when kinode starts, so it need not work everywhere.
- Something people will notice gets a line in [CHANGELOG.md](CHANGELOG.md).
- What you send is under the licence of this project, MIT. New libraries, letters and pictures go into
  [THIRD-PARTY.md](THIRD-PARTY.md) with theirs.

## Releasing

Set the version in `package.blood`, give it a part in `CHANGELOG.md`, and push the tag `vX.Y.Z`. GitHub builds it, starts it on a few
systems, and makes the release.
