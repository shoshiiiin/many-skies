# How Roofrunner is put together

Plain ES modules, three.js from a CDN, no build step. The open world lives in `worlds/roofrunner/src/island/`. It grew out of two smaller games that still work and share code with it: `runner.html` (a chase over the roofs) and `chapter1.html` (a linear chapter).

```
src/
  *.js        shared basics: light (toon.js), noise, input, sound, and the roof chase
  rpg/        rules without graphics: combat, good and evil, techniques, saving; plus the hero model
  scene/      the hero's clothes and cloth, the technique "paper dragon", film look
  chapter/    movement, combat, enemies, UI; used by chapter 1 and by the island
  island/     the open world
  dev/        test tools, loaded only with ?test
```

## The island

| File | What it does |
|---|---|
| `main.js` | builds everything, runs the clock |
| `terrain.js` | heights, paths, trees as pure maths; runs in `terrain-worker.js` |
| `steps.js`, `director.js` | the plan of the story, and the code that walks through it |
| `story-texts.js`, `path-texts.js`, `role-texts.js`, `texts.js` | all visible text, English and German |
| `adventure.js` | camps, rifts, shrines, cranes, levels |
| `skills.js`, `skill-effects.js` | which skills exist and what they cost; what they do |
| `legends.js`, `outfits.js`, `wardrobe.js`, `headgear.js`, `look.js` | legends and the look of characters |
| `loot.js`, `finds.js` | loot rules; chests, animals, drops |
| `pad.js`, `menu.js` | controllers; menus, skill bar, wheel |
| `save.js` | save data; everything that is read is checked first |

Files that contain only data and rules have no three.js in them and are tested with `npm test`.

## German words in the code

The game was first written in German. File names and comments are English now, but some ids are still German because save data uses them:

| Id | Meaning | Id | Meaning |
|---|---|---|---|
| `sonne`, `mond` | sun, moon | `dorf`, `riss`, `frei` | paths: village, rift, own way |
| `glut`, `blitz`, `schatten` | houses: ember, lightning, shadow | `wind`, `wurzel`, `mond` | houses: wind, root, moon |
| `klippe`, `hafen`, `baum` | places: cliff, harbour, tree | `hain`, `gipfel`, `krater`, `inseln` | grove, summit, crater, islands |
| `stirn`, `schal`, `faust`, `siegel` | loot: brow, scarf, fist, seal | `koennen`, `wandel`, `beute`, `figur` | tabs: skills, change, loot, look |
| `ende` | ending | `wahl` | choice |

Renaming them with a migration for old saves is a good task for a patient person.

## Speed

Measured on an M4 Pro at 2304 × 1312: 10 to 13 ms per frame in most places, about 17 ms with three doubles and the giant at once. If the frame rate drops, the game lowers its resolution.
