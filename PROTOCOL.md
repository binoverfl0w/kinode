# What the page and kinode tell each other

One WebSocket at `ws` beside the page. Text messages are JSON with the kind in `t`; their fields are in `server/wire.blood`.
Times are in ms, on the host's clock.

**Coming in.** The page says `hello` with a name and gets `welcome`: its number, the film, who is there, where the film is, and
which pieces went out already. The `key` in `hello` is the page's own secret, kept for as long as its browser tab: when its line
broke or it was loaded anew, it comes back with it and takes over its old seat. `who` in a seat's card is the same person after
that, where `id` is only this seat. It then opens a WebRTC data channel to every friend present who wants one (not to the host's
page), with `signal` carrying the offers, answers and addresses.

**The film** is cut into pieces of 4 s (MPEG-TS), and each piece into slices of 16000 bytes. A slice travels as a
binary message, the same over WebSocket and data channel: piece, slice, number of slices (each 4 bytes, big-endian), one
byte that is 1 when the receiver is to pass it on to everyone it has a line to, one byte for the take, then the bytes. Only slices that
came from the host are passed on. Whoever the chosen friend has no line to is sent the slice by the host.
After the last slice of a piece comes `dealt`.

**Another film** comes as `film`. `show` is its number, 0 when none is on; with a title, that one is being opened. `take`
goes up whenever the pieces change: another film, sound track or picture size. Pieces of an old take are of no use, so
slices and what friends say about them carry the take.

**The encoder** starts wherever the film needs pieces that are not there and will not be soon, so a jump starts it anew.
Each start is a run with its own folder; one piece comes from one run.

**Subtitles.** `subs` asks for a track; `cues` brings it as WebVTT, all there is and then more as the encoder finds it.
After a jump some lines may come twice.

**Pausing.** Who has the right to `pause` may say `play` too, but only to end a pause. From somebody without it, `pause` reaches those who
run the show as `asks`. `by` in `play` is who paused.

**Rights.** What somebody may do is a list of rights, in their seat's card: `pass` slices on, have the film `wait` for them, `pause`,
`jump`, and `run` the show, which takes the two before it and beginning the film, `stop`, `audio`, `quality` and `next`. The host's
page always has all. `grant` with `id` 0 sets what is usual in the room (in `welcome` and `house`), with a seat's `id` what holds for
that one in spite of it. This stays with the page's key. A new page under the name of somebody who left takes over only what was taken
from them, not what they were given. A message somebody has no right to does nothing.

**The picture's size.** `picture` has the rate in use and the sizes this computer can make; `quality` picks one.

**What comes next** only the host's page knows how to get, as addons are asked there. It keeps the line and tells the names with
`queue`. `next` from anybody who runs the show is handed to that page, which then opens the first. `folder` tells it which films lie
beside a local one.

**A look for the room.** The host's page may send `dress` with how its subtitles look, as JSON the server does not read (1000
bytes at most; empty takes it back). It is in `welcome` too. Each page checks it and asks its viewer whether to use it.

**Only from the host's side:** `open`, `links` (more subtitles), `settings`, `grant`, `house`, `remove`, `dress`, `look` (folders), `queue`, `end`.
From a friend any of them ends the connection.

**Missing slices.** Somewhat after `dealt`, a page asks friends who hold the piece (`{n, need: [...]}` over the
data channel; `{have: [...]}` tells who holds what), then the host with `need`. The host sends such a slice to the first
who asks, to be passed on, as the others mostly lack the same one.

**Being slow.** `state` tells the host about once a second what a page holds, who it has lines to, whether it has a
picture, and how many bytes it has yet to pass on (`behind`). Who falls behind gets fewer slices to pass on, and
more again once it keeps up.

**Who does what for whom.** With `sharing` a page says whether it passes slices on (`gives`), at most how many kbit/s (`limit`,
0 for any), and whether it has direct lines at all (`lines`). The host's page says `house` for all (`mesh`: friends pass on at
all; `locked`: only who was here before gets in), `grant` as above, and `remove`. Whoever does not pass on is never sent a slice
to pass on; what was waiting to be sent to them that way goes to the others directly. `signal` is only carried between two who
both want lines. `remove` goes by `key`, so another tab gets in again unless the room is locked. Of two pages the one with the
higher number calls. `gives` over the data channel tells friends whether to ask there for slices. After `watch`, `gauges` come
once a second: what each page says of itself, for show only.

**Keeping together.** `play` says where the film was (`pos`) at which moment (`at`), and whether it runs. Pages learn the host's
clock with `ping` and `pong`, and play up to 3 % faster or slower (pitch and all, as keeping the pitch makes clicks) to be where
the film should be. `epoch` goes up with each jump, so what was said before it is told apart. The film waits up to 15 s for
those who had a picture and lost it; then it goes on and they catch up.

`sorry` is the last thing a page hears, also when the host says `end`, which ends the program. It ends by itself too, once everybody
has been gone for `--linger` minutes.
