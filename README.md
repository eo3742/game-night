# Game night score sheet

A scorekeeper for Flip 7, Flip 7 Liquid Death, Uno, Five Crowns, Farkle, High Stakes Farkle, Phase 10, Yahtzee, Catan, Setback, Pass the Pigs, Skip-Bo, Ticket to Ride, Golf, Rummikub, Hearts, Spades, Cribbage, Gin Rummy, Rummy 500, Euchre, Canasta, Mexican Train, Skyjo, Dutch Blitz, Scrabble, Qwirkle and Cornhole, plus games you make yourself, that runs in any modern browser. It has no build step: these files are the full source.

## Put it online (free)

It must be served over https for offline use and installing. Any static host works, for example:

- **Netlify Drop**: go to app.netlify.com/drop and drag this folder in.
- **GitHub Pages**: put these files in a repository, then Settings > Pages > deploy from the main branch.

On iPhone, open the address in Safari, tap Share, then Add to Home Screen. After the first visit it opens without internet.

## Bring your games over

In the old copy: Menu > Save a copy to a file. In this copy: Menu > Bring in a file, then "Bring back missing games".

## Live sharing and sync (optional)

Without this, everything saves on one device only. To sync phones and TVs you need a Google Firebase project. Its free plan is ample for a family.

1. At console.firebase.google.com, create a project (Analytics isn't needed).
2. Open Build > Authentication > Get started > Sign-in method, and turn on **Anonymous**. Nobody has to make an account; it just gives each device its own id.
3. Open Build > Realtime Database > Create database, and start in locked mode.
4. On the Rules tab, paste everything in `database.rules.json` and publish.
5. In Project settings > General > Your apps, add a web app and copy the `firebaseConfig` block.
6. In the score sheet: Menu > Cloud sync > First time setting this up, paste the block, Turn on. **Do this on one device only.** Every other device, and the Home Screen icon on the same phone, joins with the Help score link: Menu > Cloud sync, paste the link, Open my games here.
7. Menu > Share the live scoreboard shows QR codes for viewers, a TV, and people who help score.

**Who can do what:** the device that turns sync on is the owner. Anyone with a link can watch. Someone who opens the Help score link has to be allowed by the owner, on the owner's device, before they can change anything. The database checks this itself, so changing the page's code doesn't get around it. To skip the OK, turn on **Let helpers in without asking** (Menu > Let people help score): the Help score link then carries a secret that the database checks, so it works with the owner's phone closed. Turning it off, or **Stop them all**, ends that link. This needs the rules in `database.rules.json` from version 33 on. To let several people score at once, choose **All editors** in the Share menu. If a link gets out, Menu > Cloud sync > Make new links moves everything to a new address.

The owner is that one browser. If its data is cleared, bring your scores back from a file or another device and turn sync on again.

## Files

| File | What it does |
|---|---|
| `core.js` | Flip 7 rules, card checks, statistics, checks on imported data |
| `games.js` | Rules, house rules and statistics for every game except Flip 7 |
| `motion.js` | Everything that moves: redrawing without flicker, counting numbers, confetti and pop-ups |
| `fun.js` | Tournaments, lately stats and the how-to-score steps |
| `insight.js` | Finish scores, comebacks, close games, seats and game nights |
| `personal.js` | My numbers (Standard, Advanced, Expert) and achievements, one person at a time |
| `store.js` | Saving, backups, upgrades of old data, sync, Claude and Firebase connections |
| `database.rules.json` | Who may read and write in Firebase |
| `base.js` | What every screen shares: this device, saved games, undo, players, sound |
| `screens.js` | The player boxes, score sheet, TV, leaderboard and history |
| `pads.js` | Where scores go in, for every game |
| `setup.js` | Starting a game, house rules, making a game, menu, sharing |
| `data.js` | Files, backups, save status, cloud sync |
| `help.js` | The Rules page and questions |
| `pages.js` | Players, tournaments, Stats, My numbers, game nights |
| `app.js` | What every button does, and starting up. Loaded last |
| `style.css`, `fonts.css`, `index.html` | Look, typefaces and page |
| `config.js` | The two addresses you may want to change |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | Offline use and home screen icon |
| `qrcode.js` | QR code maker by Kazuhiko Arase (MIT licence) |
| `tests/` | Automatic checks of every game's scoring, syncing, and the Firebase rules |

## Checking your changes

Run `npm install` once, then `npm test`. `screens` tries the real page in Chrome (set CHROME to its path if it isn't found), `shared` and `chaos` try many phones on one game, and `personal` checks My numbers against a slower count. Run it before every update. It checks every game's scoring (`every`, `rules`, `games`, `more`), that old games keep the rules they were played with (`locked.json`), undo and redo, many phones scoring at once with some of them offline (`phones`, `merge`), who may change scores (`security`), and the statistics (`insight`, `lately`). If you change a usual rule on purpose, run `node tests/every.test.js --lock` afterwards. On GitHub this runs by itself on every change.

If you change a file, raise the number in `NAME` at the top of `sw.js`.

This is a fan-made score sheet and isn't connected with the makers of any of these games.

## Asking about the rules

The Rules page can answer questions only when the score sheet is open in Claude, because it asks Claude on the reader's own account. In a copy you host yourself, it shows the rules without the question box.
