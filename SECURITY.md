# Security

The games run entirely in your browser. There are no accounts, and save data stays on your device. The only server is a small counter for visits and players (`services/counter`), described in [docs/PRIVACY.md](docs/PRIVACY.md).

Found a vulnerability? Please report it privately through [GitHub security advisories](https://github.com/shoshiiiin/many-skies/security/advisories/new) instead of a public issue.

## How it is protected

- **Only known code runs.** Every page has a content security policy. The browser refuses inline code, code from other hosts and connections to anywhere but this site and the counter. Library files are allowed one by one, with a fixed version and a hash.
- **Nothing is trusted.** Save data, names and address parameters are checked before use and are only ever shown as text.
- **Pull requests get no secrets**, and the GitHub Actions are pinned to exact commits.

If you change a page, run `npm run policy` once. The tests fail when a page has no policy, an outdated one or one that allows too much.

All worlds share one web address, so a world could read the save data of the others. That is why every new world is read by a person before it is merged.
