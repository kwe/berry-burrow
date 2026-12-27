# Berry Burrow

**[Play Berry Burrow in your browser](https://kwe.github.io/berry-burrow/)**

Dig through the soil, gather strawberries and lure the mushrooms into a trap. A well-timed shot can turn the first pursuer into a boulder that crushes the whole pack.

![Berry Burrow gameplay showing a rabbit with a power orb, three pursuing mushrooms and the centre crystal](docs/gameplay.png)

## Controls

Use the arrows or WASD to move and dig. Space throws a bouncing orb. Press it again to recall a miss. A returning orb passes harmlessly through walls and enemies. P pauses or resumes and M toggles sound. Phones and tablets have directional buttons and a throw button. The game waits for input at the beginning of each stage and after you lose a heart.

## Digging and boulders

Every berry starts in solid soil. Dig to connect the patches, then use the faster tunnels to double back or funnel enemies into a trap.

To set a trap on stage one, run four squares right from the start and dig up once. Stay there to hold the boulder. When the first mushroom is one square from the bend below, step right into fresh soil.

A boulder that falls one square lands intact. You can push it sideways into an empty tunnel or dig underneath it for another drop. A fall of two or more squares breaks it on impact. Even a one-square drop can crush a mushroom or cost you a heart, including during respawn protection.

## The central nest

The rabbit starts over the nest. Each purple light represents a waiting mushroom. Watch for yellow eyes just before the next one emerges. The first appears after 1.5 seconds of play. On stage one, the others follow at least 2.6 seconds apart. The interval shortens on later stages, down to 1.8 seconds. A frozen wave or occupied exit pauses releases.

Mushrooms follow the shortest open path to you, including tunnels you just dug. Once every 12 seconds at most, one mushroom can turn orange and cut through a single tile to save at least two steps or reconnect a blocked route. They leave the soil supporting a boulder alone.

## Bonus crystal

When the last original mushroom finishes emerging, a crystal appears at the centre. You can leave it there or return to collect it for 500 points. It appears once per stage. Respawning on the nest won't collect it for you.

The crystal summons three blue mushrooms and one carrying a gold letter. The first blue starts emerging after a second. The letter mushroom comes second, followed by the other two blues, at least 1.4 seconds apart. All four stick to tunnels and hurt on contact unless frozen in ice.

When the first blue emerges, the regular mushrooms freeze in place. Run through them to shatter them for 500 points each. Defeating the letter mushroom immediately clears every remaining blue mushroom, cancels any still waiting underground and ends this freeze. Vanishing blues award no points and leave no rocks. A six-berry freeze still lasts its full four seconds and affects every mushroom.

## Spell EXTRA

Hit the letter mushroom with the orb, crush it with a boulder or shatter it while frozen. The matching letter lights up immediately. Each stage offers one letter. Miss it and the next crystal wave carries the same letter.

Letters carry over when you lose a heart or change stages. Completing EXTRA grants an extra life, even at full health, then the next wave starts again with E. Starting a new game clears your letters.

## Two routes to a stage clear

- Collect all 24 strawberries to regain one missing heart. Grab six berries less than three seconds apart to freeze the mushrooms for four seconds. Run through ice blocks to shatter them.
- Eliminate the whole wave. An orb hit turns any mushroom into a boulder. Aim above a shaft to drop it onto pursuers. If the ground underneath is solid, push the rock sideways or dig beneath it later. Rocks made from blue mushrooms stay after the wave ends.

Picking up a berry speeds up your orb recharge.

| Action | Points |
| --- | ---: |
| Strawberry | 100 |
| Bonus crystal | 500 |
| Six-berry streak | 600 extra |
| Orb hit | 300 plus 50 per bounce |
| Shattered mushroom | 500 |
| Boulder hit | 750 for the first mushroom, 1,500 for the second, 2,250 for the third in one drop |
| Stage clear | 1,000 |

Four distinct layouts rotate, reversing left and right each cycle, as the mushrooms become more numerous and faster. High scores and sound preferences are stored locally when browser storage is available.

## Run locally

Open `index.html` in a modern browser with the `assets` directory beside it. The game runs offline without a server or install. For a single portable file, run `node bundle.cjs` and open the resulting `Berry-Burrow.html`.

## Development

Edit `engine.js` for the 120 Hz game simulation, `game.js` for rendering, input and sound effects, and `index.html` and `style.css` for the interface. Run `node --test engine.test.js` for gameplay tests and `node bundle.cjs` to rebuild the portable edition. No packages are required.
