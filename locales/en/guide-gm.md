## table | Getting started

Every time you start the app you can choose which world to go back to, or create a new one. During the game you will find the same choice in **My worlds**.

To create a world, choose the system to start from and write a name. When you no longer need a world, you can remove it with **Delete**, which is next to its name.

You can create the world with a small game already under way, which contains characters, monsters, places and a scene in progress and helps you understand how the app works. You can also start from the templates only, which give you the rules and leave the sheets to you.

Every world is a folder that you can also open with Obsidian, and what you write there appears in the app. Players enter with a personal link, which you will find on the **Players and world** page.

If this is your first time using the app, begin with the guided tour, which is at the top of this page and in **My worlds**. A bubble points at the button to click each time, and takes you from choosing a system to the first fight of a character you have built. To go on, you can click the highlighted spot or use **Next**, which lights up once you have made the choice that is needed. If you stop, the tour remembers where you were.

## create | Building a template

A template describes how a type of sheet is made. Characters and monsters are templates, and you can create others for ships, factions or anything your game needs.

To add one, open **Build** and choose **New template**. One of the settings is the role, which decides how the sheet behaves at the table. A hero is given to a player, while an opponent can enter the scene in several copies, each with its own health. Everything else, such as places and items, is simply a sheet to look up.

Once you have created the template you can add its fields. Click one to edit it in the column on the right, and drag it to move it somewhere else or into another section. If you use the keyboard, you can move it with Alt and the arrow keys.

The **Ready-made groups** add several fields at once, such as the six classic abilities with their scores and checks, the values for combat, or the skills with the saving throws.

When you change a template, the sheets you have already written are updated too.

To remove a template you do not need, click **Delete** next to its name in **Build**. The sheets already written stay among the Other notes, and with **Undo** the template goes back to how it was.

## sheet | Types of field

The most common fields are numbers, which are used for scores. If you add a formula to a number, its result becomes the starting value of every new sheet.

A resource has a current value and a maximum, like hit points, and if you do not set the maximum it works like a counter. A calculated value always comes from its formula, so nobody can write it by hand.

With a choice you pick an entry from a list that you prepare. The dice field contains a formula to roll, such as the damage of a weapon, and a link leads to another sheet, such as the weapons of a character.

If you highlight a field, you will also see it at the table and in the lists. If you keep it for the Game Master, the players will not see it.

## rule | Formulas

In formulas you can use dice and the names of the fields, and below every formula you can see the result calculated with a real sheet.

| You write | What happens |
|---|---|
| `2d6 + 3` | Rolls two six-sided dice and adds three |
| `4d6k3` | Rolls four dice and keeps the highest three |
| `2d20l1` | Rolls two dice and keeps the lowest |
| `3d6!` | Rerolls the dice that show their maximum and adds the result |
| `(level)d6` | Rolls as many dice as the level |
| `count(5d6, 5)` | Counts how many dice show 5 or more |
| `1d20 + strength` | Rolls a die and adds the Strength field |
| `if(level > 4, 3, 2)` | Gives 3 if the level is above 4, otherwise 2 |
| `floor(x / 2)`, `ceil(x / 2)` | Rounds down or up |
| `min(a, b)`, `max(a, b)` | Takes the smallest or the largest value |

For the maximum of a resource, add `_max` to its name, as in `hit_points_max`. A dot reads the fields of linked sheets, so if weapons have a field called Weight, `weapons.weight` adds up the weight of all of them.

If you often use the same calculation, you can give it a name in the Functions section of the **Build** page. In the 5E rules, for example, `mod(strength)` is a function that calculates the modifier.

A world created in Italian uses the Italian names of the functions, such as `giu` for `floor` and `se` for `if`. The app understands both languages in every world.

## swords | Actions

An action is a button that appears at the table and can roll dice, compare the result with a defense and change a value of the target.

In the formulas of an action you can write the fields of whoever acts directly, such as `strength`. To read those of the target use `target.`, as in `target.armor_class`, and for the item used write `item.`, as in `item.damage`. The word `roll` contains the result that has just come up. While you write, the app tries the formula on an example sheet and warns you if a name does not exist.

If the roll belongs to whoever suffers the action, turn on "It is a saving throw made by the target". The effect then lands when the roll fails, and the log shows the name of whoever defended.

When an action hits several people at once, `target_count` says how many they are and `target_number` which one you have reached. In the ready-made campaign they are used to share out the three hits of Needle swarm. The field "Halved if the roll fails and" is for effects that do some damage anyway, and you only have to write `1` in it to make it always apply.

An action can repeat for each linked sheet. If you choose the Weapons field, for example, a button for each of the character's weapons will appear at the table.

If you want the button to appear only in certain cases, write a condition in the field "Shown only when".

## table | At the table

The page is divided into sections, which you can reach from the top of the page or from the left column. They hold the characters in the scene, the shared grid, the event stack, the clocks, the pictures with the messages, and the inventories. The dice stay on the right in all of them.

Each character in the scene is a row that opens and closes with a click. Inside you find the actions, the values to change and the button to read the whole sheet. The row of whoever has the turn opens by itself.

To bring somebody into the scene, write their name and, if they are an opponent, choose how many copies you want. The **Initiative** button puts everyone in order in the bar at the top, and with **Next** you pass the turn to the next one.

Opponents who run out of health are marked as down in front of everyone and their turn is skipped, while heroes keep theirs because they may still have something to roll. Under "Initiative and conditions" you can also add a condition, such as poisoned, and say how many turns it lasts.

Advantage, disadvantage and the bonus only count for the next roll, then they go back to normal. The option "Only I can see it" stays on until you turn it off.

Clocks show how close an event is, such as the arrival of the guards, and you can keep them hidden from the players.

## maps | Showing things to the players

In **Pictures and messages** you can show a picture or write a message. The players find it in the same section, and while they are in another section of the table a line at the top tells them that there is something to look at. It stays there until you press **Stop showing**.

In **Shared grid** everybody in the scene has a piece, which you move by dragging it. Each player can move their own character. You can put a map under the grid, add pieces for doors and chests, and hide the grid while you prepare it.

## backpack | Inventories

An inventory is a list of things with their amounts, and it can belong to the whole group or to one player. Everybody reads all the lists, while each player changes only their own and the one of the group. You can change them all.

If you hide the list of a player, only that player and you can see it. If you hide a list of the group only you can see it, which is useful for a treasure that nobody has found yet. When a thing has the same name as a sheet, a click on it opens the sheet.

## trials | Random generator

The generator works with your word sets. A set contains one entry per line, and if you write `3x` at the beginning of a line, that entry will come up three times as often.

To combine several sets, click their names at the top of the page and write the words that join them, for example `{Signs} of {Places}`. When you press **Generate** the results appear, and you can turn each one into a sheet, show it to the players or keep it. The combinations you like can be saved with a name and used inside other combinations.

| What you write | What happens |
|---|---|
| `{Names}` | Draws from the set called Names |
| `{Places}` | If there is no set with that name, draws from your sheets of that type |
| `{2d6}` | Rolls the dice |
| `{red\|black\|}` | Chooses between red, black and nothing |
| `{~Names}` | Makes up a word that resembles those of the set |
| `{^Names}` | Starts with a capital letter |
| `{hero=Names}` | Draws a name and remembers it, so further on `{hero}` writes the same one |

The set called "Names" also gives names to the sheets created at random. If you want a different one for the monsters, call it "Names: Monsters".

At the bottom of the page you can import Tracery files, an open format used by many generators, and download your sets in the same format. Made-up words, choices with a bar and dice do not exist in Tracery, so in that file they stay between curly brackets.

## bonds | Links and secrets

While you write a note you can link another sheet by opening two square brackets, `[[`. If the sheet does not exist yet, clicking the link lets you create it.

If you want to rename a sheet it is best to do it from here, because the app updates the links, the scene and the sheet given to the player. If you rename the file with Obsidian, you will have to give the sheet back to the player by hand on the Players and world page.

Only you can see hidden sheets, together with the player who wrote them when they are not yours. Inside a visible sheet you can still write a secret, which stays between you and nobody else, or between you and a player you choose.

```
> [!secret]
> Only I can read this.

> [!secret|Anna]
> Anna and I can read this.
```

Obsidian comments, written between two pairs of `%%`, also stay hidden from the players. If a player edits a text that contains one of your secrets, they do not see it and do not delete it, because the app keeps it at the end.

## clock | Going back

At the table, in the lists, in the sheets and in Build, the column on the right shows the last change with the button to undo it. If you have opened a detail you may need to close it to see it, and on a phone it is at the bottom of the page. Undo also works with templates and with sheets moved to the trash. The app remembers the last 100 changes for as long as it stays on.

With **Go further back** you choose an earlier change and undo it together with everything that came after it. If you change your mind, use **Redo**. From the keyboard you can use Ctrl+Z and Ctrl+Shift+Z when the cursor is not in a text field.

If a sheet was also changed with Obsidian the app does not overwrite it, and asks whether you want to leave it as it is and move on to the change before it.

## options | Copies and sharing

To delete a world, click **Delete** next to its name in **My worlds**, then write the word you are asked for. Its folder is moved to `.trash`, inside the folder of the worlds. If you want to recover it, put the folder back where it was and remove the number from its name, and the world will return to **My worlds**.

To make a backup of a world, just copy its folder. If you only want to give somebody the rules and the templates, pass them the file `system.json`.

To use the same rules in a second world, create a new one and choose the world you already have as its starting point.

The language is also chosen on the **Options** page, and applies to the browser you are using. The names of the fields and the texts of a world stay in the language they were written in.
