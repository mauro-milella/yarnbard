<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg"><img src="docs/images/logo.svg" width="340" alt="Yarnbard, with a y and a b that share one stem and are joined by a red thread"></picture></p>

# Yarnbard

Yarnbard runs the campaign of virtually any tabletop role-playing game, including the one you have been inventing in a notebook. You decide what a character sheet contains and how an attack works, and the app does the math, rolls the dice and shows the results to everybody at the table.

You can start from a blank page, from rules compatible with fifth edition, or from a complete adventure called The Door under Greenhill. The interface is in English and Italian.

## Write the story

Your notes link to each other, so a name in the summary of a session opens the sheet of that person. Hide a paragraph as a secret, then reveal it to one player or to the whole group when the moment comes.

<p align="center"><img src="docs/images/notes.png" width="520" alt="The notes of a session, with links to people and places and a secret that only the Game Master can read"></p>

## Keep track of the world

Places, people, factions and quests each have their own sheet, where you can also add a picture. Every sheet lists the others that mention it, which helps when you have forgotten who lives in the mine.

<p align="center"><img src="docs/images/places.png" width="520" alt="The sheet of a mine, with its atmosphere, a danger hidden from the players and the list of sheets that mention it"></p>

## Make things up on the spot

Collect your own sets of words and combine them by clicking. When the group stops a stranger in the street, the random generator gives you a name, a job and something that person wants, and you can turn the result into a sheet.

<p align="center"><img src="docs/images/generator.png" width="520" alt="The random generator, with the sets of words to combine and a list of passers-by it has just invented"></p>

## Build your own game

- Create sheets for characters, monsters, starships or anything else, with values that work themselves out.
- Turn your rules into buttons that roll the dice, compare the result and update the target.
- Follow a fight with the turn order, conditions and clocks.
- Invite the players with a link, and give each of them a sheet to look after.
- Undo almost any change if something goes wrong.

Everything you write is kept in a folder of Markdown files on your computer, which you can also open with [Obsidian](https://obsidian.md).

## Start playing

Yarnbard runs on Linux and needs the Blood compiler. Download the project, open a terminal in its folder and write

```sh
./start.sh
```

Open the link that appears, then choose "Start the tour". It builds a first character with you and takes it into a fight.

## For developers

The [development notes](docs/DEVELOPMENT.md) cover ports and network addresses, how the code works, the tests and how to contribute.

## Credits and license

Yarnbard is released under the [MIT License](LICENSE). The fonts are Alegreya, Alegreya Sans and IM Fell, under the SIL Open Font License, with their licenses in `static/fonts`.

The systems with the 5E rules include material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at <https://dnd.wizards.com/resources/systems-reference-document> and licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode). The rules have been summarized. The settings, the characters, the creatures and the spells were written for Yarnbard. This project is not affiliated with or endorsed by Wizards of the Coast.
