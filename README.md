# Luft

Play it at https://luft.ekkman.xyz

A chess app: 70 bot characters, a coach who stops your mistakes, 289,829 puzzles, and matchmaking against people.

## Run it

Needs Node 24 or newer.

    npm install
    npm start

Then open http://localhost:4173. Accounts, games and ratings are kept in `data/`. Back that folder up.

The puzzles are too big to keep here. Download `lichess_db_puzzle.csv.zst` from https://database.lichess.org/#puzzles and build them once:

    node tools/build-puzzles.mjs path/to/lichess_db_puzzle.csv.zst

## Put it online

`online/start.cmd` runs Luft on this computer and opens it at https://luft.ekkman.xyz through a Cloudflare Tunnel. The site is up while that window is open and the computer is awake.

It needs `cloudflared.exe` from https://github.com/cloudflare/cloudflared/releases in the `online` folder, and a tunnel of your own: change the address and the tunnel name in `online/start.mjs`.

`cloudflared` keeps its keys in `.cloudflared` in your user folder. Never share them.

## Google sign-in

1. Make an OAuth client ID (type "Web application") at https://console.cloud.google.com/apis/credentials
2. Add `http://localhost:4173/auth/google/callback` as an authorised redirect URI, and later the same path on your own address.
3. Copy `.env.example` to `.env`, paste the client ID and secret, and restart.

Until then the Google button is shown as off and email sign-in works.

## Before letting strangers in

- Matchmaking only pairs people on the same server, so run one server.
- Email addresses aren't verified and there is no password reset yet. Both need a mail sending service.
- Because Stockfish and the piece set are GPL, whoever gets the app must also be able to get its source code.

## Credits

- Engine: Stockfish 19, GPL-3.0, https://stockfishchess.org, in the browser build Stockfish.js by Chess.com and Nathan Rugg, https://github.com/nmrugg/stockfish.js
- Pieces: "Luft" was drawn for this app. "Classic" is by Colin M.L. Burnett ("cburnett"), GPL-2.0-or-later
- Puzzles: Lichess open database, CC0, https://database.lichess.org
- Rules: chess.js, BSD-2-Clause
- Fonts: Archivo and Figtree, SIL Open Font License

Their licence texts are in `licenses/`. Luft itself is under GPL-3.0-or-later, see `LICENSE`.
