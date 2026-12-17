# Technically Correct - automatic local game

Extract the entire ZIP into one folder and double-click **`Start-Game.cmd`**. Keep the terminal open while playing. The launcher opens **http://127.0.0.1:8765/** in your browser. Do not open `index.html` directly: real AI now needs the local Copilot bridge.

## What changed

- The drawing prompt now favors **visible comic consequences** and varied spatial/arrangement jokes over repetitive accessory swaps. It permits **up to two compatible loopholes**, never forces a second joke, and draws clear instructions faithfully. Ordinary sizes remain the default.
- The start page has a **41-second local demo video**, with controls, no autoplay, a poster and a readable transcript. It is a silent, text-led scripted walkthrough using a separate duck-and-balloon tutorial scene, not a live AI result or a competition answer. No extra software or internet connection is needed to play the bundled MP4.
- Six connected comic scenes, rather than repeated piles of props: a cat hijacking a robot vacuum and fairy lights; a melting snowman's dressing room; a teddy wrapping inspector; a gingerbread cocoa spa; a headphone-wearing penguin directing a reindeer runway; and a dog driver meeting a squirrel parking warden.
- **No game-imposed word limit.** The 60-second countdown remains; any nonempty prompt can be submitted manually or automatically. Normal Copilot context and request-size limits still apply.
- Each team has **up to three attempts per picture** (6-18 attempts across six pictures).
- **Only the last submitted attempt counts**, even if an earlier one scored higher. **Next - come back later** moves on without using or discarding remaining tries. Only the third attempt or finishing the team locks a result.
- Submission generates **one drawing and one similarity evaluation**. The first valid drawing is kept: no compliance gate, rejection for interpretation, or automatic redraws.
- The generated drawing appears **while judging is still running**, with the exact submitted prompt always visible. A **0-100% visual similarity estimate** appears when judging finishes.
- There are **no picture-specific scoring conditions or binary checklists**. The vision model directly compares the images and gives partial credit for recognizable matches. The final team score is the mean of the six pictures' last submitted percentages.
- The timer starts automatically when each target becomes visible, including the next try or next picture.
- Click any scenario in the sidebar, in any order. Leaving a scenario keeps its remaining tries, draft and remaining countdown; return later to improve or worsen it.
- **Team gallery** lets you browse saved teams, every scenario, all submitted drawings, exact prompts and percentages between games.
- Every scenario in the sidebar shows its **latest percentage**, including lower scores on later tries; unplayed scenarios show `--`.
- The sidebar shows two **live averages**: latest submitted scores across tried pictures (including unfinished ones), then all six pictures with unstarted ones counting as 0%. After all six are tried, these merge into one number, even before finishing the team. Gallery follows the same display; exports retain both fields for consistency.
- Results-page **Export results** and **Save team & next game** now work independently of their sidebar counterparts.

## One-time Copilot setup

Requires Windows, **Python 3.11 or newer** with the `py` launcher, an internet connection, and a GitHub account with Copilot access.

1. Run `Start-Game.cmd`. First launch creates a local `.venv` and installs the official `github-copilot-sdk` dependency. The SDK downloads its matching Copilot runtime when needed.
2. Open **AI connection**, then **Check Copilot connection**. The SDK reuses your existing Copilot CLI GitHub sign-in; there is no OpenAI API key or separate OpenAI credit balance.
3. If signed out, install the GitHub Copilot CLI if necessary, run `copilot login`, and sign in with the GitHub account you use for Copilot. Check again afterward.
4. Defaults are **`gpt-6.1-sol` for drawing** and **`claude-haiku-5.5` for evaluation**. Choose other available models in AI connection if needed; the judge must support vision.
5. **Test vision** makes one real model request using your Copilot allowance. Save the model choices before playing.

Copilot subscription usage, model access, and organization policies apply. This is not unlimited or offline inference. The existing installed Copilot CLI is not replaced; the pinned SDK uses a protocol-compatible runtime.

The browser sends game requests only to the loopback Python server. GitHub credentials stay in the Copilot runtime, not the browser, settings, exports, or ZIP. The server requires a per-launch page token and rejects foreign origins/hosts. There is no configurable external API endpoint.

The drawing and judging requests use separate, tool-free sessions with no skills, plugins, workspace instructions, or computer-command permissions. Game prompts and judging images are still sent to Copilot for inference; they are not processed entirely on your computer.

If port 8765 is already occupied, close your existing game server, or run `.venv\Scripts\python.exe server.py --port 8766 --open`. Changing ports changes the browser storage origin. Do not expose this personal game server to your network or distribute your sign-in/runtime folders.

## Playing

1. Enter team/player names and choose automatic AI mode.
2. Study the picture and submit a prompt of any word count.
3. Wait for automatic drawing and evaluation. Improve the prompt using the result.
4. Improve the prompt or choose **Next - come back later**. Sidebar navigation does the same: remaining tries stay available. The third submission automatically closes that scenario.
5. Once every scenario has at least one result, **Finish team** counts the last actual submission for each and skips unused tries. You may instead keep revisiting unfinished scenarios before finishing.
6. **Save team & next game** opens an in-page confirmation. Confirming keeps that team's submitted drawings and prompts in **Team gallery**, then opens setup for the next team. Cancelling leaves the game open. This also works for partial games. Gallery browsing is read-only and available between games or after finishing; it makes no AI calls.
7. **Export results** opens the complete, selectable JSON, with **Download JSON** and **Copy JSON** buttons. Some embedded browsers block file downloads; if no file appears, copy the JSON or select it and save it in a text editor. Download feedback says "requested", not that a file was saved. Export does not clear the game.

The **60-second countdown starts when the target image loads and is displayed**, not while it is loading. It submits any nonempty prompt at zero, without truncating it. Empty prompts remain editable without using a try. Starting the next attempt resets the minute. Pause/resume and rerendering do not reset it; a reload preserves a running deadline. The clock stops during AI processing. Save/finish confirmation and exporting pause the timer; cancel/back leaves it paused for manual resume.

Switching scenarios pauses the outgoing countdown and resumes its remaining time when you return, rather than granting another minute. Manually paused timers remain paused. Per-scenario drafts, pending drawings and attempt limits survive navigation and reload.

Allow up to **20-30 minutes plus model latency** if teams use all 18 submissions; early finishes shorten the stage.

## Generation, judging, and failures

The drawing model creates SVG code from **only the team's current instructions and the general drawing-game rules**. It never receives the target, previous drawings, scores, or judge feedback. Each request uses a fresh SDK session. The browser validates the SVG and immediately displays it, then sends **one labeled side-by-side PNG: reference left, candidate right** to the separate vision judge. No team prompt, target description or scoring checklist is sent.

The drawing AI considers visibly funny gaps in **placement/containment, orientation, arrangement and attachment/ownership**, while keeping ordinary object identities. It may use **zero, one or two compatible loopholes**: a second must add a distinct, readable joke, and both must independently honor every explicit constraint. One strong joke is better than two weak ones. It favors scene-specific comic consequences over repeatedly giving accessories to the wrong owner. If a caption claims something is blocked, trapped, upside down or wrapped shut, the actual drawing must show that physical state; captions cannot manufacture an invisible joke. **Size changes are an occasional fallback, not the default joke.** A loophole applies only when the actual wording leaves that relationship unspecified: "the duck wears the hat" rules out putting it on the balloon. A snowman stays a figure made of snow, gift bows stay ribbon bows, and a Christmas star stays a decoration. No compound-word splitting, alternate dictionary meanings or arbitrary object substitutions. All objects stay visible; explicit counts, sizes and relationships must be respected. Fully specified scenes should be drawn faithfully. The judge still only scores the image: no compliance gate or automatic redraws. The two-loophole cap is a model instruction, not a new rejection or redraw mechanism.

This update applies to new generations. Saved drawings, pending images, scores and team galleries are not rewritten.

The judge returns one integer **similarity percentage from 0 to 100**, considering the whole scene rather than just its biggest character. Calibration 2 asks for the 1-20 range for an isolated matching animal with almost everything else missing, not around 40. Convincing recreations of the principal subjects, interactions and layout with most supporting content can earn 75-89; faithful full scenes can earn 90-100 without matching pixels or artistic style. These are model instructions, not guaranteed exact scores or per-picture checklists. Saved scores remain unchanged; new AI attempts record their calibration version in exports. For fair competition, use the same judge and calibration for every team. This is a subjective semantic visual estimate, **not measured pixel overlap**. During play both averages update immediately after any scored submission, including a lower later attempt. The final team result averages all six. Averages round to one decimal place.

The judge trusts the drawing as it is. It does **not** check instruction compliance, ask for corrections, or regenerate anything. Its only output is a similarity percentage. The judge does not receive the team's prompt. Evaluation retries reuse the saved drawing.

Each successful submission uses two model calls: one drawing and one evaluation. Removing the old compliance/redraw loop cuts its worst-case six calls to two. The shorter judging prompt also requests only a number.

On a small local comparison using the same representative image pair, Haiku 5.5 evaluation took 1.85 and 1.90 seconds; Sol took 4.89 and 4.19 seconds. These are sample end-to-end evaluation timings, not guaranteed latency or total drawing-plus-judging time. Load, account queues, images and model startup can change them. Models can give different percentages: use the **same judge for all teams**.

Network errors, invalid/unsupported SVG and malformed percentages show an error and **do not consume an attempt**. A generated drawing is saved before evaluation so retrying does not redraw it. Existing pending drawings from the old compliance-gated version can now be scored directly. Editing the prompt discards that pending drawing. Reload interrupts processing and requires an explicit retry; an interrupted request may still count toward your Copilot usage.

There is no per-picture checklist to display or copy into a prompt. The drawing model receives no target image, target description, or judge results. As a local client-side game, source and storage are not a security boundary against a participant inspecting them.

## Offline demo

Offline mode is **scripted, not AI**. Its fixed results per picture are 72%, 100%, then 72%. Completing all tries records 72%; finishing early keeps the latest result. Typed instructions do not affect these examples. The new-scene demos now mix a size gag, reversed comb/stamp orientations, an inconvenient ladder location, headphones on the wrong character, and a map across the windscreen. Original packs retain their original demos. Previously saved demo drawings are not rewritten.

## Storage and tests

The current game and saved team gallery use browser local storage. Starting a new team archives the previous game's actual submitted drawings, prompts and scores before clearing the active game. If storage is full or an archive is damaged, the app shows an error and keeps the current game open instead of discarding it. Export results before clearing browser data or moving to another browser/computer; the gallery is not a cloud backup.

New games use **picture pack 3**, with coherent comic scenes and less prop repetition. Existing games and archives retain **pack 1 or 2**, including pack 1 for saves without a marker: playing, judging and gallery browsing all use that team's original reference. Start a new team to use the redesigned scenes. Old active games' early-closed scenarios regain any unused tries; completed teams stay completed.

Export contains the picture-pack version, actual reference SVGs, submissions, percentages and AI judge calibration versions, the current tried-picture average (`total`), all-six average (`allPicturesAverage`), counts of tried and finished pictures, and unused tries. Latest attempts have `countsTowardCurrentAverage`; only the last submitted attempt of each finished picture has `counts` for the final score. It excludes credentials.

Percentage scoring uses a new `technically-correct-v4` save key so checklist points cannot be mixed with visual percentages. Earlier `v2` and `v3` progress remains untouched in older-version storage. Refresh and start a new team for percentage scoring; old checklist scores are **not converted or retroactively rejudged**. File-based saves remain at their old browser origin. Model preferences contain only the two model names.

The faster-judge update keeps the existing `v4` game and does not reset progress. On the first refresh it migrates the former Sol judge setting to Haiku 5.5 while preserving the drawing model and other custom judge selections. Choices explicitly saved afterward are respected, including switching back to Sol.

`tests.js` contains browser regression tests using mocked AI responses; it never sends real requests. To run them, load the game, then in browser developer tools run:

```js
const tests = document.createElement("script");
tests.src = "tests.js";
tests.onload = async () => console.log(await runGameTests());
document.head.appendChild(tests);
```

Tests preserve the current game, gallery and settings and restore them afterward. They cover long manual/timed prompts without truncation, richer-scene additions and unchanged legacy references, matching target versions in judging/gallery/export, non-locking Next navigation, latest per-level percentages, drafts/countdowns, attempt caps, in-page save/finish confirmation, selectable exports, download content, clipboard fallback, archive quota failures, SVG safety, no compliance redraws and credential-free local transport.

The same suite also exercises **six sequential teams, all six pictures and three submissions per picture** (108 successful submissions). It drives the actual setup, scenario, submission, results, export, save and gallery controls with mocked AI transport and distinct full-scene SVGs. It checks player rotation, fresh timers, draft detours, reload recovery, duplicate team names, latest-not-best averages, the merged average, every archived prompt/drawing, and isolation between teams. One generation failure, one evaluation retry and a save-quota failure are injected; prior teams and the current game must survive. Gallery browsing must make no AI requests. The returned `sixTeams` summary includes request and archived-attempt counts. This tests single-browser team rotation, not simultaneous devices or live Copilot output/latency; allow a few minutes for the full suite.

Run backend tests from this folder using `.venv\Scripts\python.exe -m unittest -q test_server`. These use a fake SDK and do not send real model requests. They cover tool-free session setup, attachment conversion, authentication/model failures, cleanup, and loopback HTTP access restrictions.


## Shareable media

- [Narrated demo video](demo-with-voice.mp4): separate English voice-over version. The game's embedded `demo.mp4` remains the original silent walkthrough.
- [Prompt-writing screen](sample-prompt-writing.png): the target, countdown and team draft.
- [Round-results screen](sample-game-round.png): a scripted example with an illustrative score.

The screenshots use a separate duck-and-balloon tutorial picture, not a competition image. Neither screenshot is evidence of a real AI evaluation.

Download this repository using **Code > Download ZIP**, extract the folder, and run `Start-Game.cmd` on Windows. Each operator uses their own Copilot sign-in and allowance. Keep local runtime folders, credentials and team-result exports out of commits.
