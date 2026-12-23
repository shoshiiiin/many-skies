# Contributing

Thank you for being here. Issues and pull requests are welcome in English or German.

## The rules that matter

1. **Only your own work, or work you may share.** No characters, names, logos, music, artwork or ripped assets from existing shows, games or manga. "In the spirit of" is fine, "a copy of" is not. If you add an asset, add its source and license to `CREDITS.md` in the same pull request.
2. **Suitable for ages 12 and up.** Anyone can open the link.
3. **AI tools are allowed.** Say so in the pull request, and only submit what you have read, run and understood.
4. **Be kind.** See the [Code of Conduct](CODE_OF_CONDUCT.md).

By contributing you agree that your code is released under the MIT license.

## Ways to help

| You like to | Good places to start |
|---|---|
| play | Play a full path and report where it was boring, unfair or broken |
| write | Village voices, missions, new branches: `worlds/roofrunner/src/island/story-texts.js`, `path-texts.js` |
| design | Hairstyles, hats, outfits: `headgear.js`, `outfits.js`, `look.js` |
| code | Skills (`skills.js`, `skill-effects.js`), bosses (`chapter/keeper.js`, `chapter/foes.js`) |
| translate | Every text exists in English and German side by side. A third language needs a small refactoring first, help is welcome |
| test hardware | Real controllers and phones. So far controllers were only simulated |

## Your first change

```bash
npm start      # http://localhost:4900
npm test       # rules, story paths, texts, controllers
npm run format # formats the code
```

There is no build step. Change a file, reload the page.

Add `?test` to the address to stop the clock and open the toolbox. In the browser console:

```js
await boot();                              // skip the title
await at(60, 560, 0);                      // stand somewhere: x, z, direction
await castSkill('feuer', 20);              // see a skill
await playPath(['riss', 'sturz'], true);   // the test bot plays a whole path
```

`?test` never saves anything. How the game is put together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Pull requests

- Keep them small, one idea each. For anything big, open an issue first.
- `npm test` passes, and you have played what you changed.
- For visible changes, add a screenshot or a short clip.
- Every text needs English and German. If you only speak one of them, say so, someone will help.
- Aim for 60 frames per second. New objects should be instanced or merged.

## A new world

Read [docs/ADD-A-WORLD.md](docs/ADD-A-WORLD.md) and [pitch it](https://github.com/shoshiiiin/many-skies/issues/new?template=world.yml). A pitch needs no code.
