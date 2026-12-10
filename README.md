<p align="center"><img src="docs/icon.png" alt="Teledrome icon" width="128"></p>

<h1 align="center">Teledrome</h1>

<p align="center"><img src="docs/home.png" alt="Teledrome homepage"></p>

Teledrome is a [Navidrome](https://www.navidrome.org) client for LG webOS TVs, specifically made for the TV and its magic remote: everything works with the D-pad or the Magic Remote pointer. Attention has been given for an intuitive, easy to use UI. The look and the way lists, sorting and filters behave are heavily inspired by [Feishin](https://github.com/jeffvli/feishin) which I personally admire and use. No rooting needed (Developer Mode is enough).

The app is **vibe-coded** and tested on a C3 with webOS 26 (43.21.96 and 43.22.04 firmwares).

## What you need

- **Navidrome 0.65.0 or newer.** Older servers are refused at login. Other Subsonic servers are not supported.
- An LG TV with **Developer Mode** on.

## Install

Get `io.github.theogal.teledrome_<version>_all.ipk` from the [latest release](https://github.com/TheoGal/teledrome/releases/latest).

**With webOS Dev Manager** (easiest): install [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) on your computer, add your TV, then open its Apps page and install the .ipk file.

**With Homebrew Channel**: open Settings, Add repository, and enter `https://raw.githubusercontent.com/TheoGal/teledrome/main/homebrew.json`. Teledrome then shows up in the app list.

**With the webOS CLI** (`ares-cli`):

```
ares-install --device tv io.github.theogal.teledrome_<version>_all.ipk
```

Open Teledrome, enter your server address, user name and password. Several accounts can be added in Settings.

## What's in it

- **Home** with featured albums and rows: Explore from your library, Recently added, Recently played, Most played.
- **Sidebar**: collapsible sidebar with  menu entries you can hide and reorder.
- **Albums, Artists, Tracks, Genres, Playlists, Folders, Radio** and **Search**, in grid or list view. Long pressing or hovering an item in either grid or list view provides the usual options (add next, add last in queue, etc)
- **Sort and filter** every list the way Navidrome does, then **Play all** to play exactly what you filtered.
- **Favorites** and **Top rated**, each with Albums / Artists / Tracks tabs.
- **Collections**: save a sorted and filtered list under a name and come back to it (like Feishin's).
- **Artist pages** with top tracks, favorite tracks and releases grouped by type: Albums, EPs, Singles, Appears on, Compilations, Live and more.
- **Now playing** with Up next (queue), related tracks and synced lyrics (the lyrics Navidrome provides).
- **Internet radio** from Navidrome, with the current song shown when the station sends it.
- **Multiple servers - users - libraries**: You can register different servers and users and pick libraries in Settings. Selecting "None" shows all your libraries together with a simple sidebar; selecting two or more libraries adds a switcher to the sidebar so you can move between them (or show them all).
- **Hearts and star ratings** can each be hidden from the UI following the user's preference over which rating system they use (or both).
- **Settings**: 12 themes, scrobbling, streaming quality

## Screenshots

<p align="center"><img src="docs/albums.png" alt="Albums"><br><em>Albums in grid view, with sort, filter and Save as collection</em></p>

<p align="center"><img src="docs/album.png" alt="Album"><br><em>An album page with Play, Play next and Add to queue</em></p>

<p align="center"><img src="docs/artists.png" alt="Artists"><br><em>Artists, filtered by role</em></p>

<p align="center"><img src="docs/now-playing.png" alt="Now playing"><br><em>Now playing with Up next, Lyrics and Related</em></p>

<p align="center"><img src="docs/playlists.png" alt="Playlists"><br><em>Playlists, including smart playlists</em></p>

<p align="center"><img src="docs/settings.png" alt="Settings"><br><em>Settings: themes and accounts</em></p>

## Remote

| Button | Does |
| --- | --- |
| **Red** or **Play/Pause** | Play / pause |
| **Green** | Play the selected album, artist or track next |
| **Yellow** | Add the selected album, artist or track to the queue |
| **Blue** | Open / close Now playing |
| **CH +/-** | Next / previous track; hold to fast forward / rewind |
| **Hold OK** | On a cover: Play next / Play / Add to queue buttons. On a list row: its ⋯ menu. D-pad only: with the pointer, hover shows them instead |

## Good to know

- Your server address and login are kept on the TV.
- Lyrics, artist bios and images come from your Navidrome server, so they are as good as its sources and plugins.
- Teledrome is not affiliated with Navidrome and its developers. It is vibe-coded and tested by me on my C3 TV with countless refinements and checks that it works as it should.

## Play all limit

**Play all** queues up to **2000 tracks**: the first 2000 of the list as sorted and filtered, or a random 2000 in shuffle mode. TVs have little memory compared to a computer, and webOS restarts an app when memory runs short, so Teledrome doesn't load a whole library at once. 2000 is also what the queue keeps when you close and reopen the app.

## Build

```
ares-package app
```

## License

MIT. Teledrome bundles the Inter font and Lucide icons, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
