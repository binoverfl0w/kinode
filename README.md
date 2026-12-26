<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="web/icon.svg" width="112" alt="">
</picture>

# kinode

**[binoverfl0w.github.io/kinode](https://binoverfl0w.github.io/kinode/)**

</div>

Watch a film together, each in their own browser. The film stays on your computer. It sends out one copy, cut
into slices; friends' browsers pass the slices on to each other, so your upload does not have to carry everybody.
Friends need nothing but the link. Written in [Blood](https://github.com/anomalyco/blood).

![A film with subtitles, and beside it the room: five people, and the lines between them](docs/room.png)

> **0.2 is young.** iPhones and Safari are untried, and Windows is new.

kinode has no films and knows no source of them. Show what you may show. It is not connected to Stremio or any service named here.

## Install

You need a 64-bit x86 computer with Linux or Windows, and FFmpeg 5.1 or newer. Downloads for both are in the
[latest release](https://github.com/binoverfl0w/kinode/releases/latest).

### Linux

It has to be from about 2022 or later (glibc 2.34). The FFmpeg in Ubuntu 22.04 is too old. With
`kinode-VERSION-linux-x86_64.tar.gz`:

```sh
tar xzf kinode-*-linux-x86_64.tar.gz
cd kinode-*-linux-x86_64
./kinode                      # pick a film on your page
./kinode "Some Film.mkv"      # or start with one
```

The folder `web` has to stay beside the program; a link to it from `~/.local/bin` works.

### Windows

Windows 10 or 11. Get FFmpeg first, in a terminal, and then open a new one:

```powershell
winget install Gyan.FFmpeg
```

Unpack `kinode-VERSION-windows-x86_64.zip` and double-click `kinode.exe` in it, or give it a film in a terminal:

```powershell
.\kinode.exe "Some Film.mkv"
```

- The program is not signed, so Windows may warn you the first time: **More info**, then **Run anyway**.
- Its firewall asks whether kinode may use the network. Friends only get in if you allow it.
- Closing kinode's window ends the show as well.

### Is it the real one?

GitHub builds the releases from this source. To check that yours is one of those:
`gh attestation verify FILE --repo binoverfl0w/kinode`

### From source

This needs [Blood](https://github.com/anomalyco/blood#install) in `~/.blood/bin` or on the path, and Clang 16 or newer. Blood
fetches the version of itself that kinode asks for.

```sh
git clone https://github.com/binoverfl0w/kinode
cd kinode
./build.sh --install          # builds build/kinode and links it as ~/.local/bin/kinode
```

On Windows it also needs PowerShell 7 and Visual Studio's C++ tools; `./build.ps1` then builds `build\kinode.exe`.

## Use

Your seat opens in your browser. Press **Invite friends** there and send them the link. You have the controls:
play, pause and jump, for everyone at once. Space, arrow keys, F, M and T (chat) work.

**Stop the film** at the top right takes it off for everybody. The room stays open and the link the same, so one start is good for as many
films as you like.

To finish, press **Close kinode** under Films, Settings. Everybody is told, the link stops working and the film's pieces are
cleared away. Closing your tab only takes you out: friends can watch on, and your link takes you back. Once everybody has left, kinode
closes by itself after half an hour. Ctrl-C closes it too, or `systemctl --user stop kinode` after `start.sh`.

**Films** opens the shelves: search and browse Stremio addons, look through this computer, or paste a direct link.
Cinemeta (titles) and OpenSubtitles are there from the start. For the films themselves add an addon set up with your debrid
service, by its link, under Settings. That link holds your key; it is kept in `~/.config/kinode/settings.json`
(on Windows `%APPDATA%\kinode\settings.json`), readable only by you, and never sent to friends. Torrents without a debrid service are left out.

**The room**, behind the button with the number of people, shows who is connected to whom, how far ahead everybody is, and how
much goes where.

- Everyone chooses there whether to pass the film on (and how fast at most), only receive, or have no direct lines at all, in
  which case the others do not learn their address; and can cut the line to one person.
- Friends may pause the film and go on, but not begin it or skip. The host can switch pausing off and skipping on, for all or for
  one. Who may not pause has a button that asks.
- A friend can also *run the show with you*: begin, pause, skip, pick the sound and the picture's size, and put on what is next.
  Your films, folders, addons and settings, and who is in the room, stay with you. That also makes a remote control of your own
  phone: come in there with the friends' link and give yourself that right.
- The host can also stop somebody from passing on, not let the film wait for them, remove them, lock the room, set the upload,
  and have everything sent from the host's own computer. The less friends pass on, the more copies the host sends; it says
  how many.

**Subtitles** are everyone's own choice, and can be moved sooner or later. *Change how they look* sets their
font, size, colours, edge, background and place, for that viewer only; drag the lines on the film to move them. A link
from fonts.google.com, dropped on the film or pasted there, brings that font (the viewer's browser then asks Google for it).
The host can *suggest this look to the room*: friends are asked whether to use it, follow it from then on, and can go back to
their own.

The sound track and the picture's size are for everybody, picked by the host or who runs the show.

**What comes next.** At the end of a film one button puts on the next: the following episode from the same addon, or from a folder
the following file of the same series (names that differ in a number, such as `E01` and `E02`). **Later** beside a film puts it in
line before those; **Next** in the shelves shows the line.

Upload, address, and the servers that help browsers find each other are under Settings and are kept; these do the same for one
evening:

- `--upload 12`: how many Mbit/s of your upload it may use. Set it to about 80 % of what a speed test says.
- `--quality 4`: picture quality in Mbit/s. Every friend also uploads up to about this much times (friends − 1) / friends.
- `--turn turn:HOST:PORT,USER,PASSWORD`: one more TURN server, for friends whose networks allow no direct lines. Without one it
  still works: they get the film straight from you, which costs you one more copy each.

- `--linger 30`: how many minutes kinode stays once everybody has left. 0 is for ever.

`kinode --help` lists the rest.

## Letting friends in

Either one port has to be open to this computer, TCP 8470 (or `--port`): forward it on your router, and let it through a firewall on this
computer if there is one (`sudo firewall-cmd --add-port=8470/tcp` until the next restart).

Or, without access to the router, a tunnel. Give `--address` the beginning of its link. Tailscale Funnel gives friends an `https` link
that works from anywhere, with nothing to install at their end:

```sh
sudo tailscale funnel --bg --https=10000 http://127.0.0.1:8470     # once
./start.sh                                                         # starts kinode in the background, with that link
sudo tailscale funnel --https=10000 off                            # when it is no longer wanted
```

With another port, name it in the first line and give `--port` to `start.sh`. That needs systemd and Python. On Windows there is
no `start.sh`: leave out `sudo`, and start `kinode.exe --address https://YOUR-COMPUTER.ts.net:10000` yourself. Only the friends'
side is reachable that way; the host's page stays on this computer.

Without a tunnel the link is plain `http`, so somebody between you and a friend could see it. Whoever has the link can come in;
it is new each time kinode starts. [SECURITY.md](SECURITY.md) has more, and which services are asked for what.

## On a server

Your page answers only on the computer kinode runs on. From elsewhere you reach it through SSH, which makes your laptop look like that
computer. On the server:

```sh
loginctl enable-linger                       # once, so that it runs on after you log out
./start.sh --address your.server.example     # prints "Your seat:  http://127.0.0.1:8471/…/"
```

On the laptop, and then open that link there as it is:

```sh
ssh -N -L 8471:127.0.0.1:8471 you@your.server.example
```

- The port has to be the same at both ends, as your page answers to no other. With `--port N` it is N + 1.
- Without `--address` the friends' link would show the laptop's address. Friends need TCP 8470 of the server; leave 8471 closed.
- *This computer* under Films is the server. Your own copy of the film now takes some of its upload, which kinode does not count: set
  the upload lower by what `--quality` says.
- kinode ends half an hour after everybody has left. If it should always be there, add `--linger 0`.
- The server fetches the films, but your laptop asks the addons for them. A debrid service that allows only one address may mind.

## Good to know

- It takes about 1.8 GB in `~/.cache` for each hour of film, cleared when kinode stops.
- When it starts, kinode tries what your card and FFmpeg can do and takes the first that works: Vulkan (FFmpeg 7.1 or newer), NVENC,
  VA-API, then the processor. That one makes at most 1080p, and larger sizes are then not offered. VA-API was never tried on a real
  card; if it gives you trouble, please say so in an issue.
- Fedora's own FFmpeg comes without x264 and cannot read many films; the one from RPM Fusion can.
- Old subtitle files do not say how their letters are encoded. kinode goes by the language, so name a file `Film.ru.srt` if its
  letters come out wrong.
- Subtitles that are pictures (PGS, from Blu-rays, and DVD ones) are not offered.
- Dolby Vision without an HDR10 layer (profile 5) was never tried on a real film.

## Working on it

[CONTRIBUTING.md](CONTRIBUTING.md) says what is where and how to test it, [PROTOCOL.md](PROTOCOL.md) what the pages and the
server tell each other.

## Licence

MIT, see [LICENSE](LICENSE). hls.js and the lettering have their own: [THIRD-PARTY.md](THIRD-PARTY.md).
