# ROM hack catalogue

A public index of ROM hacks, translations and improvements: what they are called, which original game each one changes,
how to recognise the finished file, and where its patch is. Apps read these files instead of visiting every hack site
from every device.

**It holds no ROMs and no patches.** Each record links to the hack's own page and to the patch where its site keeps it.

Address: `https://raw.githubusercontent.com/adamPlusPlus/romhack-catalogue/main/v1/`. Read `index.json` at most once a
day, then only the files whose `sha256` changed. The format is in [FORMAT.md](FORMAT.md).

## Make your own list

Anyone can publish a list of hacks they recommend. A list is one small JSON file:

```json
{
  "format": 1,
  "id": "my-favourites",
  "name": "My favourite hacks",
  "curator": { "name": "Your name", "url": "https://example.com" },
  "about": "Hacks I'd hand to a friend.",
  "items": [
    { "hack": "ra:17530", "note": "Start here." },
    { "title": "A hack this catalogue doesn't have", "system": "gba", "page": "https://example.com/hack" }
  ]
}
```

- **In the catalogue:** open a pull request that adds it as `lists/my-favourites.json`. A check says what is wrong, if anything.
- **On your own site:** put the file at any https address. It has the same format, so an app can open it from its link.

A hack's id is in `v1/hacks/<system>.json`.

## Where it comes from

| Source | What is read | How |
|---|---|---|
| [Romhacking.com](https://romhacking.com) | Super Mario 64 hacks | its API |
| [SMW Central](https://www.smwcentral.net) | Super Mario World hacks | its JSON list only, never its pages |
| [RAPatches](https://github.com/RetroAchievements/RAPatches) | what each patch fits and makes | the patches' own checksums |
| [libretro-database](https://github.com/libretro/libretro-database) | hacks, and the original games' No-Intro names | its DAT files, CC BY-SA 4.0 |

A [monthly job](.github/workflows/refresh.yml) reads each source once, one request at a time with pauses. Sites that
don't allow automated reading are left out; a curator can still link to a hack there.

**Yours, and you want it changed or removed?** Open an issue with the link.

## Work on it

Node 22, no packages: `node scripts/build.js && node scripts/check.js`. `v1/` is built from `sources/` and `lists/`; don't edit it.

## Licence

The index is [CC BY-SA 4.0](LICENSE), as libretro-database asks. Hacks, patches and games belong to their makers.
