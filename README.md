<p align="center"><img src="docs/images/logo.svg" width="360" alt="Yarnbard, with a y and a b that share a needle as their stem and a red thread through its eye"></p>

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
- Show the players a picture or a message, or move the characters together on a shared grid with your own map.
- Share lists of things, such as the inventory of the group and the one of each player, which the players keep up to date.
- Invite the players with a link, and give each of them a sheet to look after.
- Undo almost any change if something goes wrong.

Everything you write is kept in a folder of Markdown files on your computer, which you can also open with [Obsidian](https://obsidian.md).

## Start playing

Yarnbard is written in [Blood](https://github.com/anomalyco/blood), so you need its compiler to build the app. Linux is the system it is developed and tested on. The code also compiles for macOS and Windows, but nobody has tried the app there yet, so please [open an issue](https://github.com/mauro-milella/yarnbard/issues) if something does not work.

When the app starts, it prints a link in the terminal. Open it in your browser and choose "Start the tour", which builds a first character with you and takes it into a fight.

### Linux

Install Clang 16 or newer with your package manager, then install Blood and start the app.

```sh
curl -fsSL https://blood-lang.org/install.sh | sh
git clone https://github.com/mauro-milella/yarnbard.git
cd yarnbard
./start.sh
```

### macOS

You need a Mac with Apple Silicon and macOS 15 or newer. The first command installs the developer tools from Apple, and you should wait for it to finish before you go on.

```sh
xcode-select --install
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
git clone https://github.com/mauro-milella/yarnbard.git
cd yarnbard
blood build --dev -o yarnbard
./yarnbard Worlds
```

The next time, `./yarnbard Worlds` is enough. To play with other people on the same network, start the app with `./yarnbard Worlds $(ipconfig getifaddr en0)` and open the second link it prints, so that the invitations work on their devices too.

### Windows

The easiest way is [WSL](https://learn.microsoft.com/windows/wsl/install), which runs Linux inside Windows. Open PowerShell as an administrator, write `wsl --install` and restart the computer. Then open Ubuntu from the Start menu, install what the app needs with the command below and follow the steps for Linux.

```sh
sudo apt update && sudo apt install -y clang curl git iproute2
```

The link with `localhost` opens in your usual Windows browser. Players on other devices can only connect if you turn on the [mirrored network mode](https://learn.microsoft.com/windows/wsl/networking#mirrored-mode-networking) of WSL, which needs Windows 11.

You can also build a native Windows program, although Blood still considers Windows experimental. Install [Git](https://git-scm.com/download/win), [LLVM](https://github.com/llvm/llvm-project/releases) 16 or newer and the [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the C++ desktop workload, then open PowerShell and write

```powershell
Invoke-WebRequest https://raw.githubusercontent.com/anomalyco/blood/v0.0.28/tools/install/install.ps1 -OutFile install.ps1
powershell -ExecutionPolicy Bypass -File install.ps1 -Version 0.0.28
```

Close PowerShell and open it again, so that it finds the new `blood` command, then build and start the app.

```powershell
git clone -c core.autocrlf=false https://github.com/mauro-milella/yarnbard.git
cd yarnbard
blood build --dev -o yarnbard.exe
.\yarnbard.exe Worlds
```

## For developers

The [development notes](docs/DEVELOPMENT.md) cover ports and network addresses, how the code works, the tests and how to contribute.

## Credits and license

Yarnbard is released under the [MIT License](LICENSE). The fonts are Alegreya, Alegreya Sans and IM Fell, under the SIL Open Font License, with their licenses in `static/fonts`.

The systems with the 5E rules include material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at <https://dnd.wizards.com/resources/systems-reference-document> and licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode). The rules have been summarized. The settings, the characters, the creatures and the spells were written for Yarnbard. This project is not affiliated with or endorsed by Wizards of the Coast.
