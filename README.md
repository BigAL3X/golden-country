# Golden Country

Private tools for life on Airstrip One.

Named after the field in Orwell's *1984* where Winston Smith dreams nobody is watching.
Every tool runs on your device. Every tool says exactly what it sends. Most send nothing.

## Run it on your computer

The site needs a tiny local web server. Opening `index.html` directly will not work,
because browsers block a page from reading its own files that way.

On a Mac, open Terminal and run:

```
cd ~/path/to/golden-country
python3 -m http.server 8000
```

Then open <http://localhost:8000> in Chrome or Safari. Press `Ctrl + C` in Terminal to stop it.

Tip: after changing files, do a hard reload (`Cmd + Shift + R`). The offline copy can otherwise show you the old version.

## How it is built

```
/                       Home page (index.html), renders the shelf from tools.json
/tools.json             The registry. Add a tool here and it appears on the home page.
/why/                   Why Golden Country: the Orwell behind the names
/shared/                The design system every tool uses
  tokens.css            Colour, type, spacing, motion
  base.css              Reset, type helpers, nav, footer, buttons, network badge
  page.css              Inner pages and tool holding pages
  gc.js                 Request counter, scroll reveals, offline support
  glyphs.js             Line drawings for each tool
  fonts/                Self-hosted fonts (SIL Open Font License)
  icons/                Emblem and app icons
/assets/                Home page only: styles, script, the sky and the field
  sky.js                Time of day from your clock: dawn, day, dusk, night, moon phase
  field.js              The living field, painted from the sky
/chestnut-tree/         Chess: engine, AI worker, lessons, piece set, the Ledger client
/telescreen/ etc.       One self-contained folder per tool
/record/                Record: OpenTimestamps, the device key, the seal
/oldspeak/              Oldspeak: the open rulebook (lexicon.js), the reader (read.js), the page
/netlify/functions/     The one server function: the Chestnut Tree ledger
/package.json           Lists that function's single dependency (@netlify/blobs)
/sw.js                  Service worker. Bump VERSION when files change.
/manifest.webmanifest   Makes the site installable
/netlify.toml           Security headers and per-tool lockdown
/scripts/               Helper to write holding pages from tools.json
```

Plain HTML, CSS and JavaScript. No build step, no frameworks. The site itself has no dependencies.
The Chestnut Tree ledger is the only server code. Netlify installs its one dependency at deploy time.

## Chestnut Tree and its Ledger

Everything in Chestnut Tree runs in the browser: the engine, the five opponents, the lessons and link games.
The Ledger is the exception, and it is off by default. When a player broadcasts a result:

1. The browser signs it with a key that never leaves the device, and mines a 16 bit proof of work stamp.
2. `netlify/functions/chestnut-ledger.mjs` checks the stamp and the signature, replays every move with the same engine,
   confirms the result is on the board, and checks the machine played at the claimed strength.
3. It stores a nickname, a key fingerprint, a rating and W/D/L in Netlify Blobs. No moves, no IPs, no cookies.

Local testing with `python3 -m http.server` runs everything except the Ledger, which shows as offline.
To test the Ledger locally, use `npx netlify-cli dev` instead.

After editing the engine, re-check it with `node scripts/chess-tests/perft.mjs` (move generation against
standard reference counts) and `node scripts/chess-tests/verify-puzzles.mjs` (every lesson puzzle still has its answer).

## Record and OpenTimestamps

Record is the one tool that talks to outside servers, and only to the hosts listed in `record/ots.js`
and in its `netlify.toml` rule. Sealing sends 32 bytes: a fingerprint of the signed certificate,
blinded with 16 random bytes. Never the file, its name or the note.

- `record/ots.js` reads and writes standard OpenTimestamps proofs, stamps, upgrades and verifies.
  It checks a proof against the block header's merkle root, and checks the header hashes to its block.
- `record/core.js` holds the device key (ECDSA P-256, in this browser's storage), the signed certificate,
  and the `.record` file: certificate, public key and the `.ots` proof, in one small JSON file.
- `record/seal.js` draws the seal from the fingerprint. `record/app.js` is the page.

Record reuses Paperweight's drawing code, so a signing key shows the same paperweight and spoken name in both tools.

After editing `ots.js`, run `node scripts/record-tests/ots-tests.cjs`. It checks real example proofs
from the OpenTimestamps project, byte for byte, and one against a pinned Bitcoin block header. No network needed.

## Oldspeak and its rulebook

Oldspeak reads a headline or post on the device and marks three things: facts (named and unnamed sources,
numbers with no baseline), frame (loaded words, labels, Newspeak, borrowed outrage, hedges) and what is missing
(sentences that hide who did it, absent dates, places and voices). It sends nothing.

- `oldspeak/lexicon.js` is the rulebook. Every word it marks is listed there, with its plain version and a one-line note.
  It covers every side's vocabulary on purpose. Add a word to one side, add its mirror to the other.
- `oldspeak/read.js` applies the rulebook and grammar patterns, builds the plain version, the heat score and the questions.
- `oldspeak/app.js` draws the galley proof, the margin notes and Compare.

After editing either file, run `node scripts/oldspeak-tests/oldspeak-tests.cjs`. It checks real sentences for
what should and should not be marked, that both sides' words are listed, and that no em dash has crept in.

## Adding a tool

1. Add an entry to `tools.json`: id, name, path, category, status, reference, description, uses, network.
   `uses` is three short, real situations. They show on the home page under "Use it for".
2. Build the tool in its own folder at that path. Link `/shared/tokens.css` and `/shared/base.css` first.
3. Add a `[[headers]]` block for its path in `netlify.toml`. Default to `connect-src 'none'`.
4. Add its files to `SHELL` in `sw.js` and bump `VERSION`.
5. Set its status to `live`.

## The rules

1. No accounts.
2. No tracking. No analytics, no cookies, no pixels.
3. Your device does the work. Any network use is declared in the tool and enforced by its Content Security Policy.
4. Open source.

Every page sets a Content Security Policy as a meta tag (so it works locally) and as a header on Netlify.
Tool folders get a second, stricter policy. Browsers enforce every policy they receive, so a second one can only tighten.

## Writing

Plain, short, declarative. No em dashes, in copy or in code comments.

#DownWithBigBrother
