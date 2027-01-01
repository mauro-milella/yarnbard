# Development notes

This file is for people who want to run Yarnbard in a particular way, look inside it or contribute. To simply play, the [README](../README.md) is enough.

## Building and running

Yarnbard is written in Blood and needs version 0.0.28 of its compiler, installed in `~/.blood`. `./start.sh` is made for Linux, and it uses `ss` and `ip` from the iproute2 package. It compiles the app when a source file is newer than the program, then starts it.

| To change                                                            | Write                             |
| -------------------------------------------------------------------- | --------------------------------- |
| The folder of the worlds, which is `Worlds` unless you say otherwise | `./start.sh /path/to/worlds`      |
| The port, which is 8100                                              | `YARNBARD_PORT=8101 ./start.sh`   |
| The language of the terminal and of new browsers                     | `YARNBARD_LANGUAGE=it ./start.sh` |

## Addresses and network

The app listens on every network interface of the computer. When it starts, it prints a link for the Game Master with `localhost` and one for each IPv4 address that `ip` reports. `start.sh` leaves out the virtual interfaces of Docker and of virtual machines, whose names start with `docker`, `br-`, `veth` or `virbr`. If a wrong address shows up or yours is missing, change the filter in the line that sets `ADDRESSES`.

The links for the players repeat the address in the Game Master's browser. When the page was opened with `localhost`, the links only work on that computer, so the app shows a warning. Open the page again with the address of the local network, or with the one given by a VPN, and copy the links from there.

If a player cannot connect, check that the firewall lets the port through and that both computers are on the same network. The app speaks plain HTTP and the link of the Game Master opens everything, so keep it on a private network and do not expose it to the internet.

## Project layout

| Folder    | Contents                                                                                   |
| --------- | ------------------------------------------------------------------------------------------ |
| `src`     | The server and the pages, in Blood, with the unit tests next to them                       |
| `static`  | The script of the pages, the guided tour, the style, the drawings and the fonts            |
| `locales` | The guides for the Game Master and for the players, and the Italian texts of the interface |
| `presets` | The systems to start from, one folder for each language                                    |
| `tests`   | The checks that need a running server or a browser                                         |

Yarnbard is a single web server. It draws every page as HTML, and a small script in the browser keeps the page up to date. The front end has no build step and no dependencies.

## Modules

| File                        | Contents                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| `src/model.blood`           | Data types, the small helpers that read forms, and `Rejected`, the error shown to the user |
| `src/language.blood`        | Translation of the interface                                                               |
| `src/formulas.blood`        | Parser and evaluator for formulas and dice                                                 |
| `src/notes.blood`           | Reading and writing Markdown sheets, front matter, secrets, links and permissions          |
| `src/play.blood`            | `Change`, which is a command in progress, then rolls, actions and the scene                |
| `src/board.blood`           | The commands for the picture, the message and the shared grid                              |
| `src/inventory.blood`       | The commands for the inventories, and who can read and change them                         |
| `src/generator.blood`       | The random generator, which expands `{Set}`, dice and made-up words                        |
| `src/commands.blood`        | Every other command. `run_command` is the entry point                                      |
| `src/widgets.blood`         | Small pieces of HTML such as dropdowns, switches and boxes                                 |
| `src/pages.blood`           | The pages used while playing, and the right column                                         |
| `src/shared_table.blood`    | The sections of the table, and what the Game Master shows to the players                   |
| `src/inventory_views.blood` | The section with the inventories                                                           |
| `src/builder.blood`         | "Build", "My worlds", "Players and world", "Options" and the guide                         |
| `src/web.blood`             | Server, access, worlds in memory, saving, undo and file upload                             |
| `static/app.js`             | Page refresh, forms, saving of fields, dropdowns and the note editor                       |
| `static/tour.js`            | The guided tour, whose steps are in `CHAPTERS`                                             |

The files `widgets`, `pages` and `builder` share the namespace `yarnbard.views`. Every other file has a namespace of its own.

## A world on disk

A world is a folder that also opens as an Obsidian vault.

- Each sheet is a Markdown file in the folder of its type. Fields live in the YAML front matter, next to `type`, `visible` and `author`.
- `system.json` holds the `GameSystem`, which means the types of sheet with their fields and actions, the functions and the word sets.
- `.yarnbard/session.db` is a SQLite database that holds the `Session` as JSON, with the scene, the players, the clocks and the log.
- Deleted sheets go to `.trash` inside the vault. Deleted worlds go to `.trash` inside the folder of the worlds.

The notes are read again from disk for every page, so changes made in Obsidian show up without a restart. `system.json` is reloaded when its fingerprint changes.

## From a click to the disk

1. The browser sends `POST /action` with `command=<name>` and the other values. It adds `X-Yarnbard: 1`, which other sites cannot send, and `X-World`, which says which world this tab is showing.
2. `web.blood` finds out who is asking, takes the lock so that commands run one at a time, and prepares a `Change` with copies of the world and the session.
3. `run_command` picks the handler from the part of the name before the dot and refuses the families reserved to the Game Master.
4. The handler edits the copies and queues files with `Change.write`. To stop, it calls `refuse("text for the user")?`.
5. `web.blood` writes the files, then the system, then the session. If one of these fails it puts the previous contents back.
6. The change goes into the undo history, which keeps the last 100 while the app is running.

The answer is empty, or it holds the address to open next.

| Family                                                             | What it changes                                                  |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `system` `type` `field` `section` `action` `function` `band` `set` | The game system                                                  |
| `sheet`                                                            | Sheets, secrets, copies and trash                                |
| `scene`                                                            | Who is in the scene, initiative and turns                        |
| `show` `board`                                                     | The picture, the message and the shared grid that everybody sees |
| `inventory`                                                        | The lists of things of the group and of the players              |
| `roll`                                                             | Rolls and actions                                                |
| `clock` `player` `log`                                             | Clocks, players and the log                                      |
| `draw` `generate`                                                  | Results of the random generator                                  |

Commands that start with `world.` are handled in `web.blood`, because they act on whole worlds.

## Keeping the page up to date

`app.js` asks for `/view` every second or two and sends the fingerprint of what it already has. When something changed, `children` and `fit` apply the differences to the page without replacing it.

- Elements are matched by `id`, or by position when they have none. Anything that can move or disappear needs an `id`.
- A field being edited is left alone. What the server sent for it waits in `skipped` until the cursor leaves.
- `data-field` marks a field that saves itself, `data-form` a form, `data-command` a button that sends a command, and `data-side` something that opens in the right column.
- `data-was` makes the server check that nobody changed the text in the meantime. If somebody did, the user chooses which version to keep.

## Languages

Each browser chooses its language with a cookie called `language`, set by the buttons in Options and in My worlds. `YARNBARD_LANGUAGE=it` changes the language of the terminal and of the browsers that have not chosen. An invitation copied from the Italian pages carries `&l=it`.

Texts are written in English in the code, between marks, as in `"⸢The cost is {} and {} has {}.⸱$cost⸱$name⸱$have⸣"`. Every answer passes through `language.render`, which looks the text up in `locales/it/texts.json` and puts the arguments in place of `{}`. A translation can use `{1}` and `{2}` to change their order. In English the marks are only removed. The log keeps its marks on disk, so each person reads it in their own language.

`language.without_marks` cleans forms and notes, because a mark typed by a person would be taken for ours. Marks must never reach `system.json` or a note, so a text that is stored goes through `c.say("...")`, which translates it into the language of whoever sent the command.

The browser has its own dictionary in `locales/it/browser.js`, used by the function `tr`.

Formulas accept the names of both languages in every world, for example `floor` and `giu`, or `target` and `bersaglio`. The list is `ITALIAN` in `formulas.blood`. A field or a function that the author gave the same name wins.

## Secrets

A block that starts with `> [!secret]` belongs to the Game Master, and `> [!secret|Anna]` is shared with Anna. The Italian `[!segreto]` means the same in every world. `notes.compose` removes what the reader may not see before any page is drawn, so a page cannot leak it by mistake. When a player saves a text, the hidden parts are put back where they were.

## Tests

`sh tests/run_all.sh` compiles and runs everything in a few minutes, each check on its own server. It needs Python 3.11, Node 22 and Chromium. The folder in `T` receives the logs.

| Check                                       | What it covers                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `src/*_tests.blood`                         | Formulas, notes, translation and the ready-made systems, with `blood test`                                          |
| `tests/server/worlds.py`                    | The life of a world, permissions and secrets over HTTP                                                              |
| `tests/server/actions.py`                   | Every action of the ready campaign and of the 5E field groups on every target, in both languages                    |
| `tests/server/generator.py`                 | The random generator, and no names taken from published manuals                                                     |
| `tests/server/languages.py`                 | Every text has a translation, and no page mixes the two languages                                                   |
| `tests/server/startup.py`                   | First start, choice of the world and restart                                                                        |
| `tests/server/regressions.py`               | One check for each server defect found so far                                                                       |
| `tests/browser/pages.mjs`                   | Every page and the main gestures                                                                                    |
| `tests/browser/editing.mjs`, `notices.mjs`  | One check for each browser defect found so far                                                                      |
| `tests/browser/editing_conflicts.mjs`       | Two people, two tabs or a slow network changing the same thing                                                      |
| `tests/browser/generator.mjs`               | The generator page, with Tracery files                                                                              |
| `tests/browser/tour.mjs`, `tour_next.mjs`   | The guided tour with the mouse and with "Next". `DISASTERS=1` deletes and renames what the tour needs while it runs |
| `tests/browser/words.mjs`                   | Words broken in half and columns too narrow, at twelve widths                                                       |
| `tests/browser/spacing.mjs`, `overflow.mjs` | Text that leaves its box and misaligned buttons, to run by hand                                                     |

## Contributing

Open an issue before a large change, so we can agree on it first. A pull request should pass `sh tests/run_all.sh`.

- A new command needs a branch in the handler of its family, and a check in `tests/server`.
- A new text goes between marks in the code and gets its translation in `locales/it/texts.json`. `languages.py` fails when one is missing.
- A new drawing is a `<symbol>` in `static/drawings.svg`. It uses `--ink` for the lines and `--c` for the only color.
- A change to a ready-made system has to be made in both languages. `blood test` checks that they work, and `languages.py` that the two have the same structure.

## Known limits

- Files and folders whose name contains `⸢`, `⸣` or `⸱` are not listed.
- When two sheets have the same name, a link without a folder leads to the one the players can see.
- The undo history is lost when the app closes.
- Notes reached through a symbolic link are not listed.
