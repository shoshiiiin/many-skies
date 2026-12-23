# Add a world

A world is a folder in `worlds/` that runs as a web page. That is the only hard requirement: you may use any engine or library, as long as the result opens in a browser from static files.

## 1. Pitch

[Open a world pitch](https://github.com/shoshiiiin/many-skies/issues/new?template=world.yml). Three questions: What do you do in the first minute? What can only this world do? Which story does it tell? People who want to build it with you will answer there.

## 2. Build a small first piece

```
worlds/your-world/
  index.html     the game
  README.md      controls, structure, how to test
  src/  data/  test/
```

- Load libraries with a fixed version and an integrity hash, or put them in the folder with their license.
- Use relative paths. The site does not run at the root of its domain.
- Start in English. Take the language from `?lang=…` with `pickLanguage` in `assets/language.js`, and never write visible text directly into the code.
- You may use the look of the platform: link `assets/tokens.css` and override what should be different in your world.
- Tests named `worlds/your-world/test/*.test.mjs` run automatically.
- Respect `prefers-reduced-motion`, and start with sound off.

## 3. Put it on the start page

Add an entry to `worlds.json` and a 16:9 cover to `media/`.

Then run `npm run policy`. It writes a security rule into every page, so the browser runs only your files and the libraries listed with a hash in your import map. Keep code and styles in files, not in HTML attributes.

## Towards connected worlds

One day a rift should lead from one world into the next. Nothing about this is fixed yet. The idea: worlds hand over a small, open description of a character (name, look, level, good or evil), and each world translates it into its own rules. If you care about this, join the discussion in the issues.
