# Playing together

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

## Two people on one device

Choose a starter in **Library** and inspect **Multiplayer**. The selector only lists modes the pack implements.

| Mode | What it runs |
| --- | --- |
| solo | One player. Selected games include bots. |
| local | Public turn-based play with a shared device. |
| couch | Two players on the same screen. P1 uses WASD, Space and left Shift. P2 uses arrows, Enter and slash. Supported real-time games also read two gamepads. |
| room | A separate server session for each human seat. |
| hub | A same-origin Family Hub component and its generated client. |

## First room on this Mac

1. Start Studio and open **Library → Crown & Current**. Select **Room** and two seats. Click **Create room**.
2. Use **Settings → Copy join link**, then open the URL in a separate browser profile or private window. Two regular tabs in the same profile normally share an account. An invite URL opens a standalone client with the right game version.
3. Both players click **Ready**. Click one card each. The next trick starts when both cards have been placed. For a spectator, open the same design in a third profile, enter the code and click **Watch**.
4. For action, try Crystal Caverns and set **Seats** to the actual number of players. A fixed-step match generally pauses for up to 30 seconds after a dropped connection. Port Meridian allows continuing with an absent player. The leave button explicitly ends most active matches.

![Two-client trick game in Studio](cards.png)

**Quick match** pairs compatible waiting rooms on this server. A six-character invite code is shareable. Anyone with access to the server and code may attempt to join a free seat. **Invite only** prevents spectating and queue admission. Use **Disable signals** for the room, or mute signals under Account to keep a personal preference across devices. Keep the local service private. The default address works only on this computer.

## Dedicated game process

```sh
npm run build -- content/examples/cards.json dist/card-room
npm run serve -- dist/card-room
```

Open [the served game](http://127.0.0.1:4180) on this Mac. The directory supplies both the client and matching blueprint. The server checks designs on admission. Building a standalone client with the Studio button alone does not include a server. Studio stays on port 4177 and has generation and export endpoints. The separate game process has neither. Set `PORT` to change the port.

The implementation uses a single Node process, SQLite and WebSockets. It sends full per-seat snapshots at about 15 Hz for fixed-step games and broadcasts accepted turns on change. Fixed-step logic runs at 60 Hz. Selected action packs predict the local character visually. Duel rooms can replay axes up to eight ticks late. The server remains authoritative on score and results. Account rewards are recorded once per match or per first pack win. Hidden hands, reserve cards, unrevealed tricks and ballots are filtered per viewer. The room path also filters distant opponents in the tactics and lane games. Hub turns use shared public state. Quiz questions and answers belong to the shared blueprint, so quiz results should be treated as casual play. Some games are cooperative. Rankings are for a pack across designs and settings, so scores can reflect different difficulty.

## Identity and storage

A guest is created when needed. Use **Account → Register** to retain that identity and its saves. Usernames accept 3–24 letters, numbers, underscores or hyphens. Use a unique 12–128 character password. A registered username can create a single-use recovery code by confirming its current password under **Account**. Save it privately. A replacement code invalidates the old one. Redeem the code while signed out to change the password and revoke existing sessions. No email reset service is connected. Leaving a guest session without upgrading can lose access. Authentication uses a server-issued HTTP-only cookie. Servers on the same hostname can replace each other's cookie even across ports. Use separate browser profiles for independent local installations.

New offline games support three browser checkpoints per design. Use **Settings → Export** to keep a copy. Use **Server save** and **Load server** when connected to a Waystone server. A conflicting revision is refused. **Older saves** lists up to three earlier revisions of that slot on the same account. Restoring opens the old checkpoint locally. Save again to create a new revision. Export local progress before loading a different copy. Multiplayer sessions keep their own state. A registered identity can reconnect to a saved seat after a server restart when the other required players return.

The default databases are `.local/waystone.sqlite` for Studio and `.local/game.sqlite` for the separate server. Set `WAYSTONE_DB` to choose another path. Use a different database per title. Backups contain private identities, room contents, scores and reports. Store them privately.

```sh
npm run backup -- .local/game.sqlite .local/backups/cards-001.sqlite
WAYSTONE_DB=.local/backups/cards-001.sqlite PORT=4190 npm run serve -- dist/card-room
```

The copy command checks database integrity and refuses an existing destination. The second command starts a process that writes to that copy. Keep another untouched backup for recovery.

## Integration boundaries

**Google** is optional. Set `WAYSTONE_FIREBASE` to JSON containing the Firebase web config fields `apiKey`, `authDomain`, `projectId`, and `appId`. Configure Google sign-in, the approved hostname and server-side application default credentials for the matching project. Only public web config belongs in that variable. The browser passes a provider token to the Node verifier. The route was built with a synthetic configuration. No live Google account was used.

**Family Hub** samples are in [dist/hub](../dist/hub/). Run `npm run hub -- lines` or `npm run hub -- runner`. A Hub-profile JSON path also works. Each output has metadata, a public iframe client, a React component and shared rules. A Hub maintainer can review and integrate the generated paths, register the metadata and mount the exported HubGame in the game's route. The parent uses Hub auth context, MultiplayerRoomBar, Firestore transactions for public turns and signals for ghost positions. Use the standalone room authority for private hands. The generated parent is designed for trusted family play. The local harness tests the browser bridge. The React files passed a separate type check against the local Hub source.

The local rules test expects a disposable Firestore emulator on 127.0.0.1 port 8190, or `EMULATOR_PORT`. It clears only the demo-waystone test namespace on that emulator. Run `node tests/hub-rules.js /path/to/firestore.rules` with the Hub rules. This release passed ten synthetic permission checks. No changes were made to the live Hub, its members or its rules.

**Hosting** remains a project-specific step. The Dockerfile builds one game, selected with build argument GAME, and stores its database in /data. The image needs a matching HTTPS `WAYSTONE_ORIGIN` without a trailing slash and a reverse proxy forwarding Host, Origin and WebSocket upgrades. The process itself speaks plain HTTP. Keep Studio off public networks. No public service was deployed. Docker, live OAuth, real-device networking, abuse handling, data retention, child and family controls, capacity and failure recovery under load still require operational review.

## Version 0.4 operations

The game server exposes aggregate counts and readiness at `/health`. A SIGTERM or SIGINT to the game service closes admission to new rooms and new matches. The route returns HTTP 503 during drain. Existing play can continue for up to 30 seconds, then the service saves its rooms and closes. Launch the same version against the same database for recovery. Studio checkpoints and closes immediately on termination. The health endpoint contains no invitation codes or player names.

Each pack awards at most one daily win per account per UTC date, in addition to first-win and clear rewards. Only the room authority grants awards. For shared islands, uncollected relics are regenerated from the seed and the saved per-region masks. Travel moves the whole party and has a 45-tick room cooldown. At most nine active map summaries plus the current terrain are needed at once.

For an offline pass-and-play game, select **local** in the card or party pack. The current player hands over the device at the pass screen. The next player selects **Reveal**. Checkpoints and diagnostic command logs are disabled for these handoffs. A person inspecting memory or reproducing the seed can see hidden information. Use separate clients with room authority for private play.

![Local handoff](pass.png)

For supported 3D couch games turn on **Split cameras** in Settings. Player one uses WASD, Space and Shift. Player two uses the arrows, Enter and slash. Each camera follows a different player.

![Two local cameras](couch.png)

