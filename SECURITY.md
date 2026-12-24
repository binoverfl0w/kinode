# Security

## Reporting

Please do not open an issue for something that puts people's computers, films or keys at risk. Use **Report a vulnerability**
under the Security tab of this repository instead; only the maintainer sees it. Say which version it is and how to make it
happen. Leave out links with keys in them, and the links of rooms that are open.

This is a small project without a team behind it: you will get an answer, but not within a promised time. Only the newest
release is fixed.

## What counts

- a friend, or anybody without the link, doing what the host did not allow them, or learning the host's addons, folders or settings
- another web page, open on the host's computer, reaching the host's side of kinode
- a film, subtitle, link or message that makes kinode or FFmpeg read or write files it should not, or run something

## How it is meant to work

- There are two ports. The one for friends (8470) is open to the network; the host's (8471) answers only this computer, and only
  under its own names. Both want a secret in the link that is new each time kinode starts.
- Whoever has the friends' link can come in, until the host locks the room.
- A friend who may *run the show* has the film's buttons and no more: no films, folders, addons, settings, or say about others. That
  right belongs to their browser tab, not to their name.
- Removing somebody holds for their tab. With the link they can come in anew from another, so lock the room as well.
- The link is plain `http` unless a tunnel is used, so somebody between two homes could see it and what is shown.
- Friends with direct lines learn each other's addresses. **Only from the host**, in the sidebar about the room, avoids that.
- An addon's link can hold the key to a debrid service. It is kept in `~/.config/kinode/settings.json`, readable only by you, and
  goes to no friend. Errors are shown without links for the same reason.
- FFmpeg may follow a film's link only to the web, never to a file on this computer.
- `node tools/rude.mjs film.mkv` tries much of this from outside.

## Who is asked for what

- the addons you have: Cinemeta (`v3-cinemeta.strem.io`) and OpenSubtitles (`opensubtitles-v3.strem.io`) unless you remove them,
  from the host's browser; posters from wherever they lie, from everybody's
- `stun.l.google.com` and `stun.cloudflare.com`, from everybody's browser, for direct lines and to find the host's own address, unless
  you name others or none under Settings
- Google Fonts, by a viewer who wears a font from there
