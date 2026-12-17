# Technically Correct

A local party game where teams describe pictures to a deliberately literal AI.
The AI exploits genuine ambiguity; a separate vision model scores the drawing.

## Run the game

1. Download this repository using **Code > Download ZIP** and extract it.
2. Open the **game** folder.
3. Double-click **Start-Game.cmd** and keep its terminal open.

Requires Windows, Python 3.11+ with the `py` launcher, an internet connection,
and your own GitHub Copilot access/sign-in. First launch installs the official
Copilot SDK. The local server opens http://127.0.0.1:8765/.
Do not open `index.html` directly for AI play.

See the [full setup, rules and testing instructions](game/README.md).

## Source code

The complete editable application source is included in **game/**.
There is no separate compiled application or omitted source build.

| File | Purpose |
|---|---|
| [index.html](game/index.html) | Page layout and styles |
| [game.js](game/game.js) | Game UI, prompts, timers, scoring, saves and exports |
| [pictures.js](game/pictures.js) | SVG reference artwork and offline examples |
| [server.py](game/server.py) | Loopback HTTP server and Copilot SDK integration |
| [tests.js](game/tests.js) | Browser regression tests, including six-team simulation |
| [test_server.py](game/test_server.py) | Backend tests using a fake SDK |
| [pyproject.toml](game/pyproject.toml) | Python project and dependency declaration |
| [Start-Game.cmd](game/Start-Game.cmd) | Windows setup and launch script |

The source files sit beside their assets so relative paths and the launcher
work without modification.

## Demo and screenshots

- [Demo with English narration](game/demo-with-voice.mp4)
- [Original silent demo](game/demo.mp4)
- [Prompt-writing screen](game/sample-prompt-writing.png)
- [Round-results screen](game/sample-game-round.png)

The screenshots and video use a separate duck-and-balloon tutorial picture.
Their drawings and scores are scripted illustrations, not real AI evaluations.

## Sharing and privacy

Each operator uses their own Copilot account and allowance. Prompts and judging
images are sent to Copilot for inference. Team progress stays in that browser's
local storage; export results for a backup.

Credentials, installed dependencies, runtime folders and team-result exports
are not included. Do not commit generated `.venv/`, `.copilot-runtime/`,
credentials or team data. Keep the authenticated server local; it is not a
hosted multiplayer service or a GitHub Pages backend.
