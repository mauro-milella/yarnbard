<p align="center"><img src="docs/images/logo.svg" width="160" alt="An open book where the lines of one page are a single red thread, which hangs out as a bookmark"></p>

# Yarnbard

Yarnbard is a workshop for tabletop role-playing games that runs in the browser. You build the rules of your own game out of fields, formulas and actions, you write the world as a folder of notes, and then you play in it with your friends, around the same table or online.

There is no fixed set of rules inside. A character sheet, a monster, a starship or a faction is a template that you put together by clicking, and the app works out the values, rolls the dice and keeps track of the fight.

![The table during a fight, with the turn order at the top, the hero's actions and the dice](docs/images/table.png)

## What it does

- Templates are made of numbers, resources with a bar, calculated values, choices, dice, links and secret text.
- Actions roll dice, compare the result with a defense, spend a resource and change the health of the target. They can repeat for every weapon or spell a character carries.
- The table shows the scene, the turn order, clocks, conditions and a log that every player sees live.
- The random generator mixes your own sets of words into names, places, encounters and treasure, and it reads and writes [Tracery](https://tracery.io) files.
- Secrets can be kept by the Game Master or confided to a single player, and the server never sends them to anybody else.
- Every world is a folder of Markdown files that you can also open with [Obsidian](https://obsidian.md).
- Almost everything can be undone, up to the last hundred changes.
- A guided tour builds a character with you on the real pages, from the first field to the first hit.
- The interface is in English and Italian, and each browser chooses its own.

## Getting started

Yarnbard is written in Blood and needs version 0.0.28 of its compiler, installed in `~/.blood`. The start script is made for Linux and uses `ss` and `ip`, which are part of iproute2.

```sh
./start.sh
```

The first time the script compiles the app, then it prints a link to open as the Game Master. Players receive their own links from the "Players and world" page, and they need to reach your computer over the local network or a VPN.

| To change | Write |
|---|---|
| The folder of the worlds, which is `Worlds` unless you say otherwise | `./start.sh /path/to/worlds` |
| The port, which is 8100 | `YARNBARD_PORT=8101 ./start.sh` |
| The language of new browsers and of the terminal | `YARNBARD_LANGUAGE=it ./start.sh` |

The link of the Game Master opens everything, so keep it to yourself. The app speaks plain HTTP and is meant for people you trust on a private network. Do not expose it to the internet as it is.

## The systems you can start from

| System | What it contains |
|---|---|
| Blank story | Nothing but the pages to build with |
| Blank story with the 5E rules | Ten templates with abilities, skills, attacks, spells and saving throws compatible with fifth edition, and no sheets |
| The Door under Greenhill | The same rules and an adventure for three or four evenings, with heroes, a village, a mine, two factions and a fight already under way |

Each one exists in English and in Italian. You can also start a new world from the rules of one you already have.

## How the project is organized

| Folder | Contents |
|---|---|
| `src` | The server and the pages, in Blood, with the unit tests next to them |
| `static` | The script of the pages, the guided tour, the style, the drawings and the fonts |
| `locales` | The Game Master's and players' guides, and the Italian texts of the interface |
| `presets` | The systems to start from, one folder for each language |
| `tests` | The checks that need a running server or a browser |
| `docs` | Notes on how the code works |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how a click becomes a change on disk, and what to touch to add something. To run every check use `sh tests/run_all.sh`, which needs Python 3.11, Node 22 and Chromium.

## Credits

The systems with the 5E rules include material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at <https://dnd.wizards.com/resources/systems-reference-document> and licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode). The rules have been summarized. The settings, the characters, the creatures and the spells were written for Yarnbard. This project is not affiliated with or endorsed by Wizards of the Coast.

The fonts are Alegreya, Alegreya Sans and IM Fell, distributed under the SIL Open Font License. Their licenses are in `static/fonts`.

## License

Yarnbard is released under the [MIT License](LICENSE). The fonts and the material taken from the SRD 5.1 keep their own licenses, described above.
