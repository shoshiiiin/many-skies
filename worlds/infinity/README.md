# Infinity

A ninja island with two skies. It starts in English; add `?lang=de` for German.

| Page | What |
|---|---|
| `index.html` | the open world with the story "Two Shadows" |
| `chapter1.html` | chapter 1 "The Bright Sun", a linear fighting chapter |
| `runner.html` | the first version: chase a magpie over the roofs |
| `scene.html` | a short scene, rendered live |

## Controls

| | Keyboard and mouse | Xbox / Luna | PlayStation |
|---|---|---|---|
| Run, look | WASD, mouse | sticks | sticks |
| Jump, hold to glide | Space | A | ✕ |
| Strike | left click or J | X | □ |
| Dodge | Shift | B | ○ |
| Turn the sky | Q | Y | △ |
| Own technique | R | RB | R1 |
| Skills | 1 to 4 | LT + button | L2 + button |
| Shadow change | hold T | hold LB | hold L1 |
| Give back / devour | E / F, hold | hold LB / RB | hold L1 / R1 |
| Skills, loot, look | K, B, C | D-pad | D-pad |
| Map, pause | M, Esc | View, Menu | Create, Options |

Controllers were tested with simulated devices only. Reports from real ones are very welcome.

## Tools

- `tools/make-clips.mjs` builds the animations from the CC0 packs by Quaternius.
- The trailer comes straight from the running game: `tools/scenes.mjs` is the script, `tools/record.mjs` films it, `tools/mix.py` mixes the sound, `tools/cut.mjs` joins everything.
- `tools/snapshots.mjs` takes pictures of many states and compares them with older ones, so a change of code can prove that nothing looks different.
- `tools/skies.mjs` takes the two pictures for the lens on the start page.

How it all fits together: [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).
