# Many Skies

**An open platform for anime-inspired browser games. Many worlds, built together.**

![Infinity: the hero turns the sun into the moon](media/infinity.gif)

[**Play Infinity in your browser**](https://shoshiiiin.github.io/many-skies/) · [Watch the trailer](media/trailer.mp4) · [Pitch a world](https://github.com/shoshiiiin/many-skies/issues/new?template=world.yml) · [Contribute](CONTRIBUTING.md) · [Deutsch](README.de.md)

We grew up with shows about ninja, pirates, sorcerers and hunters. We want games that feel like that, with characters and stories of our own, and we want to build them in the open.

Each world is its own game with its own sky, rules and story. Later, rifts connect them, and your character walks from one story into the next.

## The first world: Infinity

A ninja island, two kilometres wide, with two skies.

- **Two skies.** Turn the sun into the moon at any time. Sun strikes the body, moon strikes the mind. Every enemy has both.
- **Three paths, five endings.** Protect the village, walk with your rival, or find your own way. Good and evil can be reversed.
- **Six houses, thirty skills.** Your character can learn all of them.
- **Shadow change.** Become one of six legends, each with their own look and abilities.
- **Loot, a character creator, fast travel, gliding.**
- **Music and sound that follow you**, composed in code: every sky, fight and village has its own mood.
- **An interface of real glass**, bent and lit by the live picture behind it.
- **Keyboard, touch, and controllers** (Xbox, PlayStation, Luna).
- **English and German**, open for more languages.

It runs on plain JavaScript and three.js. No build step, no install, no account.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/shoshiiiin/many-skies.git
cd many-skies
npm start
```

Open http://localhost:4900. `npm test` runs the tests.

## Where this is going

| Step | What | State |
|---|---|---|
| 1 | One complete world, playable alone | Infinity, playable |
| 2 | Boss fights with their own character, missions, animal companions | open, help wanted |
| 3 | A second world by the community | open, [pitch yours](https://github.com/shoshiiiin/many-skies/issues/new?template=world.yml) |
| 4 | Two players on the same island | open, needs a server design |
| 5 | Rifts between worlds: one character, many stories | the dream |
| 6 | An online world for many players | the big dream |

## Join in

You do not have to be a programmer. We need people who write stories, design characters, model, animate, compose, translate, test, and play until something breaks.

Start with [CONTRIBUTING.md](CONTRIBUTING.md), or look for the label [good first issue](https://github.com/shoshiiiin/many-skies/labels/good%20first%20issue).

**One rule matters most: everything here is our own.** Worlds may share the spirit of the shows we love, but not their characters, names, symbols, music or artwork. Otherwise a rights holder could take down everyone's work.

## How it was made

Infinity was directed by a human and written together with an AI (Claude). That is why this repo has tests and a bot that plays the whole game: check the code, question it, improve it.

## License

Code: [MIT](LICENSE). The hero model and the fonts have their own terms, listed in [CREDITS.md](CREDITS.md).
