# Format 1

A field that isn't known is left out, never guessed. Hashes are lower case hex.

**`index.json`**: `format`, `version`, `updatedAt`, `sources` (id → `name`, `url`, `licence`), `files` (system → `path`,
`version`, `sha256`, `bytes`, `count`) and `lists` (list id → the same, with `name` and `curator`). Paths start at `v1/`.

**`hacks/<system>.json`**: `format`, `system`, `games`, `records`.

`games` names every known release of each original, so an app can say which one someone has: `base.title` → a list of
`name` (No-Intro), `crc32` and, for a Nintendo 64 file in the other byte order, `order` `v64`. Releases under another
title, such as Pocket Monsters - FireRed (Japan), are there too when their serial says so. It may be missing.

A record:

| Field | Meaning |
|---|---|
| `id` | `rhdc:`, `smwc:`, `ra:`, `rap:` or `libretro:` and the source's own number or name. It stays the same between builds |
| `title`, `authors`, `tags` | |
| `kind` | `hack`, `translation` or `improvement` |
| `language` | a translation's language |
| `page` | the hack's page |
| `mature`, `warnings`, `demo`, `exits` | only when the source says so |
| `base` | the original game: `title` and `roms` (`name` in No-Intro, `crc32`). When the patch is for an already patched game, `hack` is that hack's id and `name` its title |
| `versions` | newest first where the source tells |
| `sources` | `id` in `index.json`, and `page` |

A version: `name`; `patch` (`url`, `format` `bps`/`ips`/`ups`/`xdelta`, `archive` `zip`/`7z`, `member`: the file in the
archive); `base` (the `crc32` of each original it fits; with `baseBy` `name` it comes from the patch's file name, not from the patch itself); `result` (`crc32`, `sha1`, `size` of the finished game, any of
them). A version without `patch` only helps to recognise a file. When `format` or `member` is missing, look in the archive.

SMW Central doesn't say which original a patch needs, so its `base` is the usual one, Super Mario World (USA) without a
copier header. 706 of the 718 Super Mario World patches in RAPatches that state it need that file.

**`lists/<id>.json`**: see the [README](README.md#make-your-own-list). An item has `hack` (an id), or `title`, `system`
and `page`; `note` is optional. Treat a list's words and links as untrusted text.

**`cheats/<system>.json`** (optional, listed in `index.json` under `cheats`): `format`, `system`, `records`. A record has
`hack` (an id), `title`, `source`, `page`, `credits`, `versions` and `crc32` (what the codes were made for, when known) and
`cheats`: `desc`, `code`, `type` (`gs`, `ar`, `cb` or `raw`), `tested`, and `needs`: the `desc` of a master code in the same list.
