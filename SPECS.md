# Teledrome specs and working notes

Claude's notebook for this project: what the app is, how it is built, every decision made with Ted so far, and what is still open. Read this fully before changing anything. Keep it up to date in the same commit as any change that alters behaviour or a decision.

## 1. Ground rules (from Ted, always apply)

- **Navidrome only.** Strictly a Navidrome client, like Feishin. Uses the Subsonic API plus Navidrome's own REST API (`/api/...`). No support for other Subsonic servers.
- **Minimum server: Navidrome 0.65.0.** Checked at login (ping `serverVersion`), older servers are refused with "Teledrome needs Navidrome 0.65.0 or newer". **No fallbacks or workarounds for older servers, ever.**
- **Navidrome's own API over Subsonic, via API v1.** No more moving Subsonic calls to the internal API (Ted, Dec 2026): what uses it now stays (sorting, filtering, paging, counts, which Subsonic can't do), everything else stays on Subsonic until API v1 is ready; then move to v1 wherever it can, so Teledrome behaves like Navidrome's web UI. Note: the "own API" used today (`/api/album`, `/api/song`, `/api/artist`, `/api/tag`, `/api/playlist`...) is the unversioned, undocumented internal API behind Navidrome's web UI; it can change with their web UI. The real target is **Navidrome API v1** (`/api/v1/`, OpenAPI spec at `/api/v1/openapi.json`, docs: navidrome.org/docs/developers/api-v1/), still being designed and marked not ready (Dec 2026). Watch Navidrome's release notes: once v1 is announced as ready, move to it in place of both the internal API and Subsonic wherever it can. Currently on Subsonic, e.g.: album / playlist / artist details, playlists list (sorted locally), search, starred, lyrics, similar songs, cover art, streaming, scrobble, folders, radio.
- **Never mention Ted's personal domain** (the one the old app id was built on) anywhere: code, ids, docs, commits. Only `TheoGal` / `theogal` is used. Repo `TheoGal/teledrome`.
- **No long dashes** (em dash or en dash) anywhere, in text or code. Use a plain `-`.
- **No one-time / migration code** (Ted): never add code that only fixes old saved state or a stuck mode once. Tell Ted instead; he deletes the app from the TV and starts fresh.
- **Do not bump the version** while testing. It stays `1.0.0` (appinfo.json and `VERSION` in app.js).
- **No GitHub Actions / CI builds yet.** Claude builds every `.ipk` by hand during the testing phase.
- **README and release notes:** short, user-visible changes only, nothing about internals or expected behaviour. The root README is currently only the title plus "Coming soon...".
- When Ted says "don't build yet" / "discuss", only discuss. Otherwise, after a change: test against the mock, run the regression tests, build, and send the `.ipk` (plus a source zip if useful).
- Ted tests on his **LG C3 (webOS 26)** with the IPK, and sometimes against `demo.navidrome.org` (user `demo`, password `demo`). Claude's sandbox cannot reach the demo server; use the mock.

## 2. Identity

| | |
|---|---|
| Name | Teledrome (formerly "Ichos" during early work) |
| App id | `theogal.teledrome` |
| Vendor | TheoGal |
| Version | 1.0.0 (frozen while testing) |
| Icon | Square PNGs (`icon.png` 80px, `largeIcon.png` 130px), background `#1e2a4f`, white Lucide `disc-3`. **Must be square, no rounded corners**: the TV rounds them itself. Ted rejected an almost-black background. Regenerate with `dev/make-icon.py`. |
| License | MIT (Copyright TheoGal). Third-party: Inter font (OFL 1.1), Lucide icons (ISC, some MIT via Feather), see THIRD_PARTY_NOTICES.md |

## 3. Repo layout and workflow

```
app/                 the webOS app, packaged as is
  appinfo.json       id, version, resolution 1920x1080, disableBackHistoryAPI: true
  index.html         loads the scripts in order (see 4)
  css/app.css        all styles, themes via CSS variables
  js/*.js            plain ES5-style JS, classic scripts over file://, no bundler, no modules
  fonts/             Inter woff2 (latin, latin-ext, greek)
  icon.png, largeIcon.png
dev/
  mock.js            fake Navidrome 0.65 server on port 4533 (Subsonic + native API)
  make-icon.py       renders the icons
  tests/             Playwright (Python) regression scripts, run from dev/tests
SPECS.md, README.md, LICENSE, THIRD_PARTY_NOTICES.md
```

- **Build:** `ares-package app -o <outdir>` (from `@webos-tools/cli`; in Claude's sandbox it lives in `/home/claude/deps/node_modules/.bin/ares-package`). Output: `theogal.teledrome_1.0.0_all.ipk`. Install with webOS Dev Manager or `ares-install`.
- **Claude's sandbox:** `/home/claude/teledrome` is a symlink to `/home/claude/repo/app`; builds go to `/home/claude/outNN` (last one: out22). Never package `dev/` into the IPK.
- **Mock server:** `cd dev && node mock.js`. It dies now and then; restart it. Env: `NDVER='0.64.1 (x)'` to test the version refusal. Data: 16 named artists + 300 "Test Artist NNN", 90 albums, genres incl. Greek names, moods (tags), ratings, favorites, playlists (pl3 is smart), folders, two libraries (Music, Classical: every third album). `/api/_artistlog` returns the artist requests it received (test helper). `role=albumartist` only returns artists with albums.
- **Tests:** `cd dev/tests && python3 <name>.py` with the mock running. They print state lines and end with `no errors` (page errors are collected). Needs Chrome (`CHROME` env, default `/usr/bin/google-chrome`). Screenshots go to `/tmp/teledrome-shots/`. Key scripts: `test2` (general flow), `sort`, `filt`, `genre`, `gf`, `views2`, `virt` (virtual lists), `vgrid` (virtual grids), `vart` (artists paging), `role` (role filter), `ptr` (pointer mode), `pb` (scroll edges, card buttons, Back), `ver` (version check), `radio`, `navset`, `navset2` (sidebar settings), `acct` (accounts and libraries), `genlib` (genres per library), `favs` (favorites tabs), `topr` (sorts with built-in filters), `home` (Home rows and View all), `rowdown` (Up/Down between rows, row reset), `pbrate` (player bar stars), `artph` (artist placeholder), `vchunk` (row changes and coverage during a strip glide), `cols` (columns on every page in all four stars / hearts modes, list ⋯ menu; Up next / Related checked separately), `obs3` (pointer row reset, list hearts), `batch` (sort order, visible sort filters, sidebar tick boxes, genre cards, album header), `toprated` (Top rated page, hiding stars / hearts), `upnext` (Up next list, queue menu, X, Related header), `reshuf` (reshuffle on repeat all, empty radio), `fold` (folding sidebar), `strip` (row hover strips), `qsave` (slim saved queue, restore, unshuffle after restart), `radiobg` (radio artwork, radio Now playing background, Radio name, hide Folders), `obs`, `obs2` (TV test round 1: focus, rows, arrows, header buttons, queue), `shuf` (shuffle only as a mode, Play all, player bar buttons), `npback`, `tile`, `accent` (accent fill per theme, White, filled shuffle/repeat), `spacing`, `themes2`, `perf`. Scripts log in by setting `teledrome.accounts` / `teledrome.current` in localStorage (user `ted`/`pw`, server `http://localhost:4533`).
- Remote keys in tests: dispatch `keydown` with `keyCode` (Back = 461). Pointer: dispatch `CustomEvent('cursorStateChange', {detail: {visibility: true|false}})`.

## 4. Architecture

Script order in index.html: `md5, icons, themes, api, nav, player, ui, views, filters, app`. Each file is an IIFE exposing one global.

- **md5.js** - md5 for Subsonic token auth.
- **icons.js** - `ICONS` map of Lucide inner SVG markup; `icon(name, cls)` helper. To add an icon, copy the inner elements of the Lucide SVG into the map.
- **themes.js** - `THEMES`, `themeById`, `applyTheme(themeId, accent)` sets CSS variables, computes `--on-primary` / `--on-fill` from luminance.
- **api.js** (`API`)
  - **Saved accounts:** `teledrome.accounts` = `[{id, server, user, pass}]` (id = md5 of lowercased server|user, first 10 chars), `teledrome.current` = id used last; the app opens with it at launch, no login prompt. `API.save(c)` adds/updates and makes it current; `switchTo(id)` + reload; `removeAccount(id)` also drops that account's queue and library choice.
  - **Libraries:** `getMusicFolders` = the user's libraries (Navidrome 0.58+: folder id = library id). Choice per account in `teledrome.libs.<id>` (null = all). Native `album`, `song`, `artist`, `tag` requests get `library_id` (repeated param for several, like Navidrome's web UI). Subsonic calls: one library -> `musicFolderId`; several -> search3 / getStarred2 / getIndexes run once per library and are merged, getAlbumList2 and getRandomSongs go to the native API instead (`NATIVE_LIST` maps list types to sorts). `genre` requests are scoped too. The Genres page reads genres from `/api/tag?tag_name=genre` (counts summed over the picked libraries; `/api/genre` has no counts and Subsonic getGenres ignores libraries), genres with no music in the picked libraries are hidden. Playlists and radio are not scoped.
  - Subsonic `call(endpoint, params)`: token auth with **one salt per session** (so cover URLs stay identical and cacheable).
  - Native API: `ndLogin()` -> `POST /auth/login` -> token, sent as `x-nd-authorization: Bearer <token>`; refreshed from response headers; on 401 logs in again once. `ndLogin` resolves `{ok, reason}` with reason `auth | notnd | old | network`, and also checks `ping` (`type === 'navidrome'`, version >= 0.65.0).
  - Native lists use `_sort`, `_order` (ASC/DESC), `_start`, `_end` + filter params; total from `x-total-count`.
  - Mappers turn native objects into Subsonic-shaped ones (`ndSong`, `ndAlbum`, `ndArtist`) so the UI only knows one shape. Artist covers use `ar-<id>`.
  - **In-memory cache, 5 minutes** for list/detail calls (`CACHEABLE`, `ndGet`). Random lists are never cached. Starring and rating clear the cache.
  - Calls: `ndSongs`, `ndAlbums`, `ndArtists` (role in filters), `ndGenres`, `ndTags`, `ndArtistSearch`, `ndPlaylists`, `ndSmartPlaylists`, `ndCount`, `musicFolders` (getIndexes), `musicDirectory`, `setRating`, `star/unstar`, `albumList` (getAlbumList2, used by Home), `album`, `artist`, `artistInfo`, `topSongs`, `similarSongs`, `randomSongs`, `scrobble`, `lyrics` (getLyricsBySongId only, synced preferred), `coverUrl`, `streamUrl`.
- **nav.js** (`Nav`) - spatial D-pad navigation and pointer mode (see 6).
- **player.js** (`Player`) - HTML5 audio, queue, shuffle, repeat (off/all/one), scrobbling, queue persistence (`teledrome.queue`). Events: `track`, `queue`, `state`, `time`.
- **ui.js** (`UI`) - rendering helpers: cards, grids, rows, item tables, track tables, virtual rendering, stars, overlays, toast, list registry (`UI.register(items)` -> list id; elements carry `data-list` + `data-i`).
- **views.js** (`Views`) - one function per page, per-page sort/filter/view prefs, paging helpers.
- **filters.js** (`Filters`) - filter definitions per page, the filter panel and pickers, `toParams`.
- **app.js** (`App`) - router (stack), sidebar, player bar, Now playing, queue drawer, rating picker, actions map (`data-act`), key handler, settings, login, boot.

Conventions: focusable elements have class `f` and `tabindex="-1"`; clicks are handled by one document listener that runs `actions[data-act]` of the closest `[data-act]`; groups (`data-group`) give focus memory per row/section; `data-region` = sidebar / main / playerbar.

## 5. Navidrome API details (verified from Navidrome source)

- Sort keys are snake_case (camelCase gets converted by Navidrome).
- **Songs filters:** `starred`, `has_rating`, `genre_id`, `artists_id`, any tag name with the tag id as value, `path`, `title`.
- **Albums filters:** `starred`, `has_rating`, `played`, `compilation`, `year` (single year only), `genre_id`, `artist_id`, tag filters, `name`.
- **Albums sorts used:** `name`, `artist`, `recently_added`, `play_date`, `play_count`, `rating`, `max_year`, `random` (+ `starred_at` on Favorites). Like the web UI's album lists, some sorts bring a filter (`SORT_FILTER` in views.js): Top rated (`rating`) adds `has_rating=true`, Recently played / Most played add `recently_played=true` (= play_count > 0, not a time window). No fixed result size, all paged.
- **Artists:** filters `name` (full text), `starred`, `has_rating`, `role` (artist, albumartist, composer, conductor, lyricist, arranger, producer, director, engineer, mixer, remixer, djmixer, performer, maincredit), `missing`, `library_id`. Sorts `name` (order_artist_name, ignores "The"), `album_count`, `song_count`, `size`, `starred_at`, `rated_at` (rating, then rated date), plus `random`. Teledrome uses Name, Most albums, Most tracks, Top rated (`rated_at` + `has_rating=true`), Random. Counts and album_count sorting follow the role.
- **Playlists:** `smart`, `starred`, `q`. Smart = has `rules`.
- Picker sources: `/api/genre`, `/api/tag` (`tagName` / `tagValue`), `/api/artist?name=`.
- Multi-library (Navidrome 0.58+): users only see libraries they are granted; Teledrome lets them pick all or some in Settings > Libraries (shown only with 2+ libraries).

## 6. Navigation and input

- **Regions:** sidebar, main, playerbar. Left from main -> sidebar, Down -> playerbar, etc. Region and group memory restore the last focused item.
- **Spatial rules:** Up/Down go to the nearest row; Left/Right only to items on the same line; 8px tolerance for "in that direction".
- **Drawing cost on the TV (measured with Chrome traces while holding Down):** big soft shadows under every card were the main raster cost in grids (artists grid ~4x), so covers get a tight shadow (0 4px 10px) and round artist photos none; the blurred header / banner backgrounds get `will-change: transform` (their own layer, blurred once instead of for every newly scrolled tile: ~2-4x less raster). Avoid large box-shadow blur on repeated items and CSS blur on scrolled content.
- **Scrolling:** keep focus about 140px from the edges; **the first focusable item in a scroller scrolls it fully to the top, the last one fully to the bottom** (banner on Home, notes under the last Settings control). Smooth on single presses, instant when keys repeat (< 180ms apart) so lists keep up.
- **Back:** closes overlay -> pops the stack (restoring focus with `focusKey [data-act, data-i]`) -> goes Home -> focuses sidebar -> exits (`webOS.platformBack`).
- **Remote keys:**
  - Red: play / pause. Blue: Now playing (toggle).
  - Green: play focused item next. Yellow: add focused item to the end of the queue. (Earlier Green/Yellow were rewind/FF; moved to CH.)
  - CH +/-: tap = next / previous track; hold = fast forward / rewind (keyup or key-repeat detection).
  - Play key on a focused card / row: plays it right away. FF / RW keys seek 10s.
  - Seek bar: Left/Right seek 10s.
  - Down on the last loaded row of a list still loading waits for the next page instead of jumping to the player bar.
- **Magic Remote pointer mode** (`cursorStateChange` event, `body.pointer` class):
  - Pointer appears -> current focus is blurred; only hovering focuses; moving off an item leaves nothing focused.
  - Pointer hides -> the last hovered item (or wherever the app moved focus meanwhile, e.g. a new page's default) gets focus; if it is gone, the first item on screen.
  - The arrow press that hides the pointer only restores focus, it does not move (also if the hide event came < 150ms before the key).
  - Text inputs keep focus when the pointer appears (on-screen keyboard).
  - Programmatic `Nav.focus()` while the pointer is visible only records the target.
- Text inputs: Left/Right move the caret until the ends; Enter submits. Virtual keyboard state is tracked (`kbVisible`).

## 7. Pages

Default sidebar order: Home, Search, Favorites, Top rated, Albums, Artists, Tracks, Genres, Folders, Radio, Playlists, then Settings at the bottom (fixed). The user can reorder the entries and hide some in Settings > Sidebar (see Settings below). Spelling is US "Favorites" (Ted's choice). **No individual playlists in the sidebar** (that option was removed for good).

**Folded sidebar:** the logo is the fold button (`data-act=side-fold`, first focus stop of the sidebar: Up from Home). Focused / hovered it turns into a chevron (left = fold, right = unfold; filled-button rule: plain + ring + zoom). Folded = icons only, `body.side-mini` sets `--side-w: 96px`; the focused / hovered item shows its name in a tag to the right, floating over the page (`.nav-item:focus span`). Focus stays on the logo after toggling. Remembered in settings (`sideMini`). Grids / long lists re-measure on toggle (`UI.vRelayout`), e.g. Albums 5 -> 6 columns. Ted rejected the TV-style auto-expanding sidebar. Folded also counts as "stars and hearts both hidden" for the extra columns (decision 20ad).

- **Home:** hero banner of 5 random albums (Play, Open album, prev / next, dots, auto-advance paused while focused), then rows of 20 in the same order as the web UI's album lists: Explore from your library (random, the 15 after the banner), Recently added, Recently played, Most played (getAlbumList2 random / highest / newest / recent / frequent; native API for several libraries). Each row's "View all" opens Albums with the matching sort (random, rating, recently_added, play_date, play_count) and no user filters, without changing the saved Albums prefs.
- **List pages** (Albums, Album artists, Artists, Tracks, Playlists, Genres) have controls in this order: **Sort - Ascending/Descending - Filter (with count) - Grid/List**. Sort default is Name. Prefs per page `{sort, dir, view, filters}` saved in `teledrome.sorts`. Tracks has no grid view; Genres has no filter. Tracks also has "Play all".
- **Albums:** native paged list (60 per page), virtual grid/list.
- **Artists:** one page (like Navidrome's web UI and Feishin), native paged list (60 per page). Sorts: Name, Most albums, Most tracks, Top rated, Random. Filters: **Role** (picker: Album Artists [default, stored as ''], All [no role param], Artists, Composers, Lyricists, Arrangers, Conductors, Performers, Producers, Engineers, Mixers, Remixers, DJ Mixers, Directors), Favorites, Rating, Name contains. Subtitle shows count and role. A non-default role counts as a filter. (Earlier there were separate Album Artists and Artists pages; merged on Ted's request.)
- **Tracks:** native, first page 50 then pages of 100, virtual table. Columns include Genre (Format was removed). Sort "Top rated" (rating) shows only rated tracks, like albums and artists.
- **Playlists / Genres:** loaded in full, filtered/sorted locally (playlists filter: Type smart/regular, Favorites, Name contains).
- **Genre page:** Back button, Albums / Tracks tabs, Play, sort/filter per tab (`genre-albums`, `genre-tracks`; Genre filter hidden).
- **Folders:** getIndexes / getMusicDirectory, breadcrumbs, subfolders list, tracks, Play (collects up to 500 songs through subfolders). Back button inside folders. Replaced the old Folder filter.
- **Album / Artist / Playlist pages:** header with blurred cover background, round **Back button top-left**, actions Play (landing focus) / Favorite / **Play next** / **Add to queue** (no ⋯ menu any more; the artist name in the header is the link to the artist). Same on playlist and artist pages. Artist page: bio clamped to 3 lines with a **More** button opening the full bio; top songs; albums; related artists. Album page track table has a Genre column.
- **Radio:** Navidrome internet radio stations (`getInternetRadioStations`), list with Website column, sorted by name. Station artwork (`coverArt`, "ra-..." ids via getCoverArt, uploaded in Navidrome's web UI) is used wherever a station is shown; the radio icon when there is none. OK plays the station. Stations are added/edited in Navidrome's web UI (no editing on the TV). Playback: `Player.playRadio(station)` plays the stream URL directly, outside the queue (queue untouched, not persisted while radio plays); anything from the library ends radio. While radio plays: player bar shows the station image (or a radio icon), "Internet radio" and LIVE; shuffle, prev/next, repeat, seek, favorite and lyrics are hidden; CH/FF/RW do nothing; no scrobbling; a failing stream shows "Could not play <name>". Now playing shows the station (its image blurred as background like tracks; the theme's page background when there is no image), LIVE, play/pause and a Stations list to switch. Stream URLs must be something the TV plays directly (MP3/AAC/HLS); .pls/.m3u playlist links are not resolved.
- **Favorites:** tabs Albums / Artists / Tracks (last tab remembered in `teledrome.favtab`). Each tab is the normal paged list with `starred=true` fixed (pages `fav-albums`, `fav-artists`, `fav-tracks`, own prefs), with Sort / Ascending-Descending / Filter, and Grid/List on Albums and Artists. Tracks is always a track list (no toggle, Ted's rule). Default sort "Recently favorited" (`starred_at`, supported by Navidrome for albums, songs and artists). The Favorites filter is not offered there; on the Artists tab the Role filter defaults to All. Play tracks fetches up to 500 favorite tracks from the server (newest favorites first; random in shuffle mode).
- **Settings:** Theme tiles, **Accounts** (one row per saved account: user + server; current one marked In use with Sign out; others have Switch and Remove; Add account opens the login card with Cancel, Back also cancels; adding or switching reloads the app), **Libraries** (All libraries + one chip per library, multi-select; picking every library = All), Streaming quality (Original/320/256/192/128), Transcode format (Server default/MP3/Opus/AAC), Scrobbling On/Off, **Sidebar** (Radio: Show / Hide; Folders: Show / Hide; Order: list with up/down buttons per entry, moving among visible entries, Reset to default order), Accent color, Remote shortcuts list, version line. Settings changes that re-render the page keep the scroll position (`relist(..., keepScroll)`).
- **Now playing:** round Back button top-left (closes it, like album/artist pages); left half (art, info, rating, seek, controls) and right half (tabs, lists) are separate `data-col` columns, so Up/Down stay in their half (Up from the controls reaches Back). Big art, ratings, controls (play button in the theme's fill color like the player bar, other controls round icon buttons); tabs Up next / Lyrics (synced when available) / Related.
- **Queue = Now playing > Up next** (the separate queue drawer was merged into it): the whole queue as a track list like Related (`UI.trackTable(q, {queue: true, noAlbum, noHead})`: #, cover, title, artist, duration, stars, heart, ⋯, plus an **X**; virtual, so any queue length draws as you scroll; the playing row is the queue position, played rows dimmed); its ⋯ is the queue menu (`queueMenu`): Play next (moves that track right after the current one, `Player.moveNext`), Start radio, Go to album, Go to artist (no Play now: selecting the row plays it; no Add to queue); above it a bar with the track count and Clear (only on Up next). The player bar's right side: rating stars of the playing track (same picker as elsewhere; hidden for radio / nothing playing), heart, lyrics, Now playing. The player bar has no separate queue button (it opened the same screen): one Now playing button (opens on the last tab used), plus the lyrics shortcut and the art. Blue key = Now playing. Each row: jump to it, remove it. **Clear** keeps the playing track (it keeps playing) and removes everything before and after it (`Player.clearOthers`). While a radio station plays, Now playing has tabs Stations / Up next (the music queue, Clear empties it; picking a track resumes the music); it opens on Stations, or on Up next from the queue button.

## 8. Lists, cards, ratings

- **Virtual rendering** for big lists and all paged grids/lists: fixed row heights (track rows 76px, item rows 84px; grid row height measured), spacer elements (`.v-pad`) or padding, only visible rows + buffer drawn (tables BUFFER 14, grids 2 rows), incremental edge updates so the focused row is never replaced, focused row always kept in range. `VIRTUAL_MIN` = 120 for non-paged lists.
- **Focus style (Ted's rule):** buttons keep their own background when focused and get the accent ring (`--focus`, accent = `--primary`) plus a slight zoom. Accent-filled buttons (Play pills, round play buttons, selected chips) turn plain (`--surface-2`) while focused, so nothing is ever "filled yellow because focused". Exceptions with their own look: sidebar items, cards (frame), track/item rows (band), menu and filter-panel rows.
- **Row hover strips (pointer):** no arrows. Each row has an invisible strip at each end, 50px wide (100px tried first, too wide) and the cover's height (208px), flush with where the row is cut off (`left/right: -60px`). Only active where the row can scroll that way; hovering glides the row at 12 px a frame, stops when the pointer leaves or the row reaches its end (the strip goes and the cover under it gets the pointer). No click action; it may sit over part of an edge cover (Ted: the moving row makes the user move inward). Strips are kept up to date on pointer moves (`hsAll`).
- **Page hover strips: removed (20aa).** Vertical page scrolling with the pointer is the Magic Remote's scroll wheel; only the row strips (left / right) remain.
- **Rows (Home, artist page...):** "View all" is only a last tile at the end of the row (no header link, Ted removed it); the tile's square is top-aligned with the covers. Up/Down always moves row to row and lands on the row's first cover (row scrolled back to the start, never the View all tile); the row being left also resets to its start. With the pointer, invisible hover strips at the row ends glide the row (see Row hover strips). No screen-edge scrolling (sidebar/player bar sit on the edges; the remote wheel scrolls vertically).
- **Active shuffle / repeat** buttons (player bar, Now playing) are filled with the accent so they stand out; plain while focused like every filled button.
- **Cards:** focus = frame + slight scale, no play icon. With the pointer on a card: dimmed cover with three round icon buttons (48/76/48px, fixed size, never squeezed): Add next (left), Play (middle), Add to end of queue (right). Clicking elsewhere on the card opens its page.
- **Ratings:** 5 stars via `setRating`; stars drawn with CSS masks. Shown in track tables, album/artist list rows, detail pages, Now playing. In lists the stars are a focusable button: OK opens the rating picker (Left/Right change, OK saves); pointer click on a star rates directly, clicking the current rating clears it.
- Track table extra column (`c-x`, 300px; 362px in Up next with the X): rate button, heart, ⋯ menu. **No column header in Now playing** (Up next, Related: `noHead`).
- **Track ⋯ menu:** Play now, Play next, Add to queue, Start radio, Go to album, Go to artist (no favorites: the heart button sits next to it).
- **Start radio:** getSimilarSongs2 (50) for the track: replaces the queue with the track + similar ones from the library and plays (Ted: wipe and start). Nothing similar found -> toast "No similar tracks found", queue untouched. Spacing: grid gap 36px/28px, row main padding-right 36px.
- Format/bitrate badges were removed everywhere (Ted's call).

## 9. Themes

Six built-ins, CSS variables, optional accent override (Blue, Violet, Pink, Orange, Green, Cyan, White = `#d8d8d8`, softer than pure white). In every theme the accent (the theme's own or the override) is the fill of filled buttons (Play, selected chips, active shuffle/repeat): `--fill` = `--primary`, text on it computed from luminance.

| id | Name | Base | Accent |
|---|---|---|---|
| default | Default (formerly "Plexy") | Gruvbox dark backgrounds, white text (`#fff`, secondary 70% / 45% white, like Now playing) | `#fabd2f` |
| dark | Dark | near black | `#3574fc` |
| light | Light | dark-ish Nord blue-gray (Ted wanted it darker twice) | `#5e81ac` |
| green | Green | dark green ("Green b") | `#a3be8c` |
| blue | PurpleBlue | Catppuccin Mocha | `#cba6f7` |
| greyblue | GreyBlue | Dracula | `#bd93f9` |

## 10. Storage keys

`teledrome.auth` (server, user, password), `teledrome.settings` (maxBitRate, format, scrobble, theme, accent, navOrder [ids or null = default; unknown ids like the old `album-artists` are dropped], showRadio), `teledrome.sorts` (per-page prefs), `teledrome.queue.<account id>` (queue + position, per account; **songs saved slim**: only the fields in player.js `KEEP` - the app's song shape: id, title, artist, artistId, album, albumId, coverArt, duration, track, discNumber, year, genre, starred, userRating, suffix, bitRate, samplingRate, playCount. **A new field read from queue tracks must be added to `KEEP`**, or it is missing after a restart. localStorage is capped by the web engine at ~5 MB per app), `teledrome.accounts`, `teledrome.current`, `teledrome.libs.<account id>`.

## 11. Player behaviour

- **Shuffle + repeat all:** each new round is a new random order (the queue is reshuffled when it starts over; the track just played never comes first).
- **Shuffle is only a mode (Ted's rule):** the player bar / Now playing shuffle toggle. There are NO one-time shuffle buttons anywhere (album, playlist, artist, genre, folder, favorites, Tracks, queue): removed as confusing. Play buttons follow the mode: with shuffle on, the list plays in random order (`original` keeps the list order, so switching shuffle off restores it); lists fetched from the server (Tracks Play all, genre Play, favorites Play tracks; up to 500) are fetched with `random` sort in shuffle mode. Tracks page has **Play all** (as sorted and filtered, up to 500).
- **Single track rule (Ted, firm):** clicking / OK / Play key on a single track anywhere (Tracks, album, playlist, search, favorites, genre, folder, song menu "Play now") plays ONLY that track now: it is inserted right after the current position and played; the rest of the existing queue stays and continues after it (`Player.playNow`). It never loads the surrounding list. Whole lists are played only with the Play buttons.
- Scrobbling: "now playing" at track start, submission after half the track or 4 minutes. Setting On by default.
- **No pause when the app goes to the background.** webOS decides (Ted: Plex stops, but let the system handle it; must not interfere with screensaver / screen off).
- Streams with `maxBitRate` / `format` from settings; FLAC plays fine on the C3.

## 12. Decision log (chronological highlights)

1. Feishin look and feature set as the reference for everything.
2. Credentials and server URL remembered on the TV.
3. Smart playlist creation on the server: discussed, left out for now.
4. Background playback: no app-side pause, webOS decides.
5. Moved from Subsonic-only to Navidrome's native API for lists, sorting, filtering, totals (like Feishin). Navidrome only.
6. Name changed to Teledrome, id `theogal.teledrome`.
7. Icon: square, `#1e2a4f`.
8. Formats: badges removed; Genre column instead of Format on Tracks and album pages.
9. Color keys remapped (see 6); CH hold for FF/RW; bio "More" button.
10. Sort / direction / filter / view controls on every list; rating display and rating from lists; all Navidrome filters that apply.
11. Folders page added; Genres page without filter; genre page with tabs.
12. Performance: caching, smaller blurred backgrounds, virtual lists and grids, lighter stars.
13. Artists paged by the server like Feishin, split into Album artists and Artists.
14. Navidrome 0.65.0 minimum, all old-server fallbacks removed.
15. Sidebar playlists removed (no option).
16. Pointer mode, card hover buttons, Back buttons, full scroll at list edges. Play stays the landing focus on detail pages.
17. Radio page for Navidrome internet radio stations (like Navidrome and Feishin), play only.
18. New default sidebar order; sidebar order and Radio visibility configurable in Settings.
19. Album Artists and Artists pages merged into one Artists page with a Role filter (default Album Artists).
20ac. **Column makeover (fixed per page, no user column settings; Ted decided against configurable columns).** Extra columns fill the room when stars / hearts are hidden: A when either is hidden, A + B when both are (`opts.extra = [A, B, order]` in `UI.trackTable`, 'ba' = B drawn first; `marks()` reads `body.no-stars / no-hearts`; tables are drawn after the setting changes, so it's decided at render time). Extras used: Year, Plays, Last played (and Duration on the Albums list view); Date added and Format were dropped for consistency. Up next / Related show the album next to the artist under the title (`subAlbum`) instead of an Album column (too narrow).
20ad. **Folded sidebar = both hidden, for columns.** When the sidebar is folded, track tables and list views show the same extra columns as when stars and hearts are both hidden (`marks()` returns A + B on `body.side-mini`); stars / hearts themselves stay visible if enabled. Folding / unfolding redraws the current page, focus stays on the logo. Up next / Related ignore the fold (`noFold`: they're in the full-screen Now playing).
20ae. **Album header year range.** When an album's tracks carry different years, the album page header shows the range ("1998 - 2004"), like Navidrome's own album header; worked out from the track tags. Cards, the Albums list Year column and year sorting keep the single (latest, `maxYear`) year.
20af. **Code clean-up (no visible change).** Removed what nothing used any more: unused API calls (artists, genres, ndCount, savePlayQueue, randomSongs), the orphan genre-radio action, the single-track card (the old Home Top rated tracks row), starsStatic, unused Nav / App / Filters helpers, 3 unused icons, 11 unused CSS rules, the old Show / Hide sidebar chip handling (eyes replaced it), the unknown-theme guard (the theme lookup already falls back to Default). Tidied: duplicate Back key cases, double filtering in Start radio, shadowed names, stale comments; login no longer pings the server twice. Fixes: a delayed search no longer writes into the page you went back to; memory no longer grows over long sessions (lists no longer on screen are dropped after each page change, expired cache entries are deleted). 
20ag. **Playlists: no Favorites filter.** Like Feishin, playlists show no hearts or stars, and you can't favorite one in Teledrome (nor in Navidrome's web UI), so the Playlists page's "Favorites only" filter is gone, and playlist favorite / rating data isn't read any more. Filters left: Type (smart / regular), Name contains. If Navidrome adds playlist favorites to its UI later, revisit.
20ah. **Album / Genre cells wrap to two lines** (like Feishin): in track tables a long album or genre name uses up to 2 lines, then "..." (`.c-a, .c-g` line-clamp 2); row height unchanged (76px), short names look as before. Title stays 1 line (artist under it). Mock: one album name made long for testing.
20ai. **Original year (remasters, reissues).** Albums use the original year when tagged (ORIGINALDATE / ORIGINALYEAR; Mp3tag ORIGYEAR), like Navidrome: its Subsonic API already gives albums `year = maxOriginalYear or maxYear`, and the native album shape now does the same (`ndAlbum`), so cards, the Albums list Year column and Discography order agree with Navidrome's Year sort (original date first). Album page header: original year first, then the release year(s) from the track tags when different: "1994 • Released 2011" (OpenSubsonic `originalReleaseDate.year`); no original year = as before (year or track-year range). Track lists keep the plain track Year (Navidrome sorts tracks by it too). No full dates (Ted). Navidrome's album Year filter matches release years only (min_year / max_year), so a remaster sorts under its original year but filters under its release year: Navidrome's behaviour, kept. Mock: al5 is a remaster. Known quirk, kept on purpose (Ted): a compilation whose tracks carry different original years (e.g. released 2004, tracks 1965-1999) has no album original date (Navidrome keeps a date only when all tracks agree) but maxOriginalYear = 1999, so its cards show 1999 (Navidrome's Subsonic API does the same) while the Year sort and the album header use 2004. Per-track original years are not shown.
20aj. **Disc subtitles.** On multi-disc albums the disc heading shows the disc subtitle when tagged (DISCSUBTITLE in FLAC / Ogg, TSST in MP3, Mp3tag SETSUBTITLE): "Disc 2 - Live at the Roundhouse"; from OpenSubsonic `discTitles` in getAlbum. No subtitle = "Disc 2" as before; single-disc albums still show no heading. Mock: al11 has disc titles.
20ak. **Now playing lag fixed.** Cause: the full-screen blurred cover (`filter: blur(50px)`) behind Now playing was re-drawn on every change on top of it (playing animation, progress bar, clock); measured with CPU slowed 6x: 19 fps (album page 52). Fixes: (1) background = the cover at 8px (`getCoverArt size=8`) stretched to full screen, no blur: the stretching smooths it into soft colour patches that look like the blur (saturate / brightness filter kept, it costs nothing); (2) the playing track's animated bars are now a static play icon in the accent (Ted), so nothing animates; playing or paused look the same. Result: Now playing 53 fps, album page 60. Album / Home banners keep their blur (smaller, measured fine). Making the blur its own layer was tried and was worse (6 fps).

| Page | Fixed columns | Either hidden (A) | Both hidden |
|---|---|---|---|
| Tracks (+ Favorites / Top rated tracks) | #, Title, Album, Genre, Duration | Year | Year, Plays |
| Genre page, Tracks tab | #, Title, Album, Year (in Genre's place), Duration | Plays | Plays, Last played |
| Album page | Track no., Title, Genre, Duration | Plays | Plays, Last played (no Year: the banner shows it) |
| Playlist page, artist Top songs, Search tracks | #, Title, Album, Duration | Year | Year, Plays |
| Related | #, Title (artist · album underneath), Duration | Year | Year |
| Up next | #, Title (artist · album underneath), Duration | (none) | (none) |
| Albums list view (+ Favorites / Top rated albums, genre page Albums tab) | #, Name, Year, Tracks | Duration | Duration, Plays |
| Artists list view (+ Favorites / Top rated artists) | #, Name, Albums, Tracks | Plays | Plays, Last played |
| Playlists list view | #, Name (comment underneath, sparkle icon for smart), Tracks, Duration, Public, Last updated | n/a | n/a |

Rows end with stars, heart, ⋯ (Up next + X; playlists ⋯ only). Album lists have no Genre column at all (Ted). Owner was dropped from playlists (single-user servers would repeat it). **List view ⋯ menu** (`menu-item`): Play, Play next, Add to queue (+ Start radio for albums / artists = similar to the artist via `radioFrom`, wipes the queue; + Go to artist for albums). Data: ndSong `played` (= playDate), ndAlbum / ndArtist `playCount`, `played`, ndArtist `songCount`; playlists `comment`, `public`, `changed` (Subsonic). Dates shown as "2 Oct 2026" (`UI.shortDate`).
20ab. Pointer: a row of covers resets to its start when the pointer moves to another row or elsewhere in the page (same as the D-pad; the row's own strips count as the row; the player bar doesn't reset it). List views of albums / artists show stars and a heart (`star-item`; stars and hearts always visible in every list, track rows included, when enabled in Settings; ⋯ / X show on focus). Lyrics text 30px (was 40).
20aa. **Page hover strips (top / above the player bar) removed** at Ted's call: still laggy on the TV after the chunked lists (JS-driven per-frame scrolling of the whole page runs on the TV's main thread, unlike the wheel's native scrolling). The Magic Remote's wheel covers it. Row strips stay (short rows, smooth). The chunked virtual lists stay (they help wheel and D-pad scrolling too). Don't bring page strips back without asking.
20z. **Virtual lists change in chunks** (track tables, list views): BUFFER 24 rows above / below the screen, nothing changes until fewer than MARGIN 8 are left on a side, then ~16 rows are added / removed at once. While scrolling the position comes from arithmetic (fixed row height + offset cached on full renders, `el._off`), so no forced layout every frame; markPlaying only on full redraws; rows get `contain: layout style`. Measured during a 3.7s hover-strip glide on Tracks: 1 row change instead of 20, screen always covered. (Row-by-row updates were laggy on the TV with the page strips.) **Settings sidebar eyes:** the show / hide toggle is an eye before the arrows (accent eye = shown, grey eye-off = hidden; always-shown entries keep an empty space so the arrows line up). D-pad on the album page: Up from Play -> stars -> artist -> Back.
20y. **Batch:** one sort order everywhere (Name, Artist, Album, Year, Most albums / Most tracks, Duration, Recently added, Recently played, Most played, Top rated, Recently favorited, Random; Random added to Tracks; Favorites / Top rated tabs put their own sort first). **Recently favorited** on Albums / Artists / Tracks. **Sort-implied filters are visible** (`IMPLIED` + `impliedFor` in views.js, merged in `prefs()` so the Filters panel shows them and counts them): Top rated -> Rating: Rated, Recently favorited -> Favorites only, Albums' Recently / Most played -> Played; only where that filter exists on the page (not on Favorites / Top rated tabs, where it's built in). The implied value isn't saved (it comes with the sort; another sort drops it); changing it in the panel (to the opposite or Any) resets the sort to the page's first one (`Filters.apply`). `SORT_FILTER` still sends the matching API params. **Settings > Sidebar:** Show/Hide pairs replaced by eye toggles in the order list (`nav-show`, see 20z; optional: Favorites, Top rated, Genres, Folders, Radio, `NAV_OPTIONAL`; Home, Search, Albums, Artists, Tracks, Playlists always shown); unticked entries stay in the list (dimmed) and can still be moved; moving now uses the full order. **Page hover strips:** 250ms delay, also on Genres and Settings. **Genre cards** 96px tall. **Album header:** title, then the artist on its own row (34px link, `o.sub`), then the info row (year, genre, tracks, length), then the stars on their own row (`o.rate`, hidden with stars off) - easier D-pad.
20x. **Redesign (replaces 20w and Home's Top rated row):** sidebar **Top rated** page (star icon, below Favorites, movable / hideable in Settings > Sidebar; Favorites can be hidden there too, so users pick Favorites, Top rated or both): tabs Albums / Artists / Tracks like Favorites, each a normal list with `has_rating=true` fixed (unrated items never appear), default sort Top rated (best first), other sorts and filters available (the Rating filter is dropped there), Grid / List on Albums and Artists, Play tracks = top rated tracks (500, best first; random in shuffle). Home lost its Top rated album row. **Settings > Ratings and favorites:** Stars Show / Hide, Hearts Show / Hide, independent of the sidebar pages (`body.no-stars` / `body.no-hearts` hide `.rate` / `.fav` everywhere: track rows, list rows, headers, player bar, Now playing). Hidden only from view: rating / favoriting still works and sorts / filters by them stay (tucked in menus). The extra track column shrinks (300 -> 150 / 238 / 88px) and the freed room goes to the other columns for now; what to put there is still open.
20w. (replaced by 20x) Home: "Top rated tracks" row after Top rated: /api/song sorted by rating (has_rating), 20 track cards (album cover, title, artist); selecting a card or its Play button plays only that track (single track rule), Play next / Add to queue add it; View all -> Tracks sorted by Top rated. Home options in Settings to come later.
20v. Icons: Lyrics = mic-vocal (as Feishin), Artists / Go to artist = user, Playlists = list; custom `queue-next` (Play next: Lucide list-start mirrored, arrow on the left) and `queue-last` (Add to queue: arrow on the right pointing down to the last line, Lucide list-end shape); unused icons removed from icons.js. Icons are Lucide names unless custom (queue-next / queue-last live in icons.js only).
20u. Up next as a full track list (no header; Related lost its header too), queue menu (Play next = move), favorites out of the ⋯ menu, Start radio keeps the queue when nothing similar comes back, reshuffle on each repeat-all round. Ted: a track cut off by radio starts from the beginning (no resume); lyrics shortcut stays.
20t. Accounts note says accounts can be on the same or different servers; View all tile uses a chevron.
20s. Folding sidebar: the logo turns into a chevron when focused / hovered and folds the sidebar to icons, with name tags.
20r. Page strips 30px high, 500ms hover delay before they scroll (row strips: no delay).
20q. Row strips narrowed to 50px; page strips (top / above the player bar) on Home, Albums, Artists, Tracks.
20p. Row arrows replaced by invisible 100px hover strips at the row ends.
20n. Row arrows moved inside the row (16px in), click jump removed (hover glides only).
20m. Cheaper card shadows (none on round artist photos), blurred backgrounds on their own layer, slim saved queue. A glide scrolling attempt (own per-frame animation, then speed cap, then slowed focus) was tried and reverted at Ted's request: D-pad scrolling is the original (smooth scrollBy per press, instant jumps for fast repeats). Don't retry without asking.
20l. Artist placeholder: Navidrome's own (light grey, white star, always 300x300, never resized) is detected by size (artist images are never requested at 300; cards ask 320) and replaced by a themed person icon; the artist page drops its blurred background too. A real artist image that is exactly 300x300 would also be treated as missing.
20k. Player bar: rating stars before the heart for the playing track (OK opens the rating picker, pointer click on a star rates right away; hidden for radio and when nothing plays).
20j. Radio station artwork (Navidrome 0.61+ `coverArt` on internetRadioStation, uploaded in the web UI) in the station lists, player bar, Now playing (blurred background like tracks); radio icon and the theme's page background when a station has none.
20i. White accent toned down to #d8d8d8; radio Now playing uses the theme's page background (no cover to blur); Radio Stations renamed Radio; Folders can be hidden.
20h. Accent fills buttons in every theme, White accent, filled active shuffle/repeat; Up/Down on rows always goes to the first cover and resets rows; Blue theme renamed PurpleBlue.
20g. Migration code removed (no one-time code rule); Now playing Back button; View all tile aligned.
20f. All one-time shuffle buttons removed; shuffle is only the player's mode; Tracks gets Play all.
20e. Single track rule; page Shuffle buttons no longer switch shuffle mode; one Now playing button in the player bar; no header View all.
20d. Ted's TV test round 1: unified button focus (ring, filled buttons turn plain), View all tile + D-pad into rows at the first cover, pointer row arrows, round card buttons, album/playlist/artist ⋯ menu replaced by Play next / Add to queue buttons, tracks Top rated, queue drawer merged into Now playing Up next with Shuffle/Clear, Clear keeps the current track, themed Now playing controls.
20c. Home: Top rated row, rows ordered like the web UI album lists, View all links fixed (they used old Subsonic sort names and fell back to Name).
20b. Top rated sort for albums and artists, Most tracks for artists, and sort-implied filters matching the web UI (Top rated = rated only, Recently/Most played = played only).
20a. Favorites page: tabs, each one the normal list with favorites-only fixed (like genre pages), instead of a separate getStarred2 page.
20. Saved accounts (several users, opens with the last one used) and library selection (all or some), both in Settings.
21. Principle (Ted): Teledrome works as close to how Navidrome itself works as possible. No client-side reinterpretation of tags: the Compilations filter uses Navidrome's compilation flag only (not release type), and the Tag filter lists the server's tags as they are (no album-level-only trimming on Albums, even though Navidrome only filters albums by album-level tags). Tag splitting, separators and compilation flags are fixed on the server / in the files, not in the app.

## 13. Open items and ideas

- **Idea: scrolling long titles (Feishin-style marquee).** Too-long title waits a moment, slides to show its end, pauses, slides back. Candidates: Now playing title (+ artist / album line), maybe player bar; list rows stay truncated (at most the focused row). Ted: leave as is for now, maybe later.
- **Revisit: merge Favorites and Top rated pages' code.** `views.favorites` and `views.toprated` are nearly identical (tabs, saved tab, fixed filter, Play button); could be one function with a small config. Low risk but not zero, so left for later (Ted, 20af).
- **Revisit: D-pad hold speed (Netflix-style throttle).** Current (original) behaviour: each press moves focus one row; presses >180ms apart scroll with native smooth scrollBy, faster ones jump instantly. Holding a key: one smooth step, the TV's key-repeat delay (~0.5 s), then rapid repeats = instant jumps at the repeat rate, which Ted feels as "acceleration" (Teledrome has none of its own). Netflix instead throttles: repeats are ignored while a move is still animating, so focus moves at a constant ~4-6 steps a second with small visible steps. Idea for later: keep native smooth scroll per step, accept a held-key move only every ~150-250ms (tune on the TV; maybe faster on Tracks, slower on cover grids), single presses unchanged. Do NOT bring back the custom glide animation / speed cap (tried and reverted, 20m). Ted: "we will work on other stuff, then revisit it".
- **Next up (Ted's order):** 1) which columns list views show, 2) then revisit the D-pad hold speed (below).
- Navidrome notes for Ted's server: album filters only exist for album-level tags (default: genre, mood, grouping, releasetype, recordlabel, media, releasecountry, releasestatus, albumversion, tracktotal, disctotal); releasetype splits on "," only by default (`Tags.releasetype.Split` in navidrome.toml); artists split on " / ", feat./ft., "; " (override per tag with `Tags.artist.Split` / `Tags.albumartist.Split`, protect names with `Scanner.ArtistSplitExceptions`); compilation = the COMPILATION/TCMP flag, album artist falls back to Various Artists only when the file has none. Plex ignores the compilation flag.
- **Verify on a real server:** library selection with 2+ libraries (library_id on native lists, musicFolderId on Subsonic calls, the `recently_played` filter for the Home row), radio streams of different formats on the C3 (MP3, AAC, HLS, http vs https), Navidrome album list sorts and tag filters, which tags are actually filterable, folder browsing, artists role split counts, pointer events on the TV (hide event timing vs first arrow press).

- **Later:** GitHub repo README content and screenshots, release process, GitHub Actions IPK builds (only when Ted asks), webOS Homebrew Channel, LG Content Store submission.
