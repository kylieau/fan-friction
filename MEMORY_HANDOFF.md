# Fan/Friction: handoff snapshot

Overwritten each session. Deferred work and history live in `BACKLOG.md` (its **Next** section leads with the newest work). Product rules live in `AGENTS.md` (CLAUDE.md points at it), `docs/product/direction.md` and `docs/product/product-decisions.md` (newest at the bottom). Each build's history is in its gap report (`docs/build-7-3/gap-report-7-3.md`, newest row on top).

_Last synced: Dec 14, 2026 (evening Pacific), Claude Code (Opus 5.5), at `main`'s head after the sync commit, pushed. Kylie's standing instructions: build straight on `main`, pushed, no branches or PRs; `git fetch` first (the nightly pushes a "Save the schedule" commit most nights), then `git status -sb`; stage files by name; every tweak is judged for UX and for conflicts with earlier decisions, and a conflict goes back to her as a question; mock first for anything new on screen; multiple choice with the builder's lean marked; she signs up for nothing beyond a plain free API key. When she answers "fine with your leans" she is deferring, not deliberating: record it that way._

## Current state
**Plans moved to You, built Dec 14, 2026** (Kylie: "keep faves on the main tab and then move plans onto You"; "ok let's execute the decisions we've made"; gap report row 7; `docs/product/product-decisions.md`, bottom). Upcoming is the faves by month, friends' upcoming plans, the plan marks on fave rows and the home playoff card. **Your Plans** is a new page (`src/screens/PlansScreen.tsx`, `/you/plans`), reached from a row on You right under Your Stubs; the playoff card is shared (`src/components/SeasonPlayoffCard.tsx`). Home's "Your Next Event ›" and Log an Event's future date open Your Plans. The tab bar is unchanged; round 2's bar options (B, C, D in `docs/build-7-3/mockups/round2/`) are parked. `npm run build` passes; walked headless at 393 (screens in `docs/build-7-3/mockups/round2/after/`). Codex reviewed it before the push; its three findings are fixed (Quick Add's landing, You's row at zero plans, the Resume Setup nudge; gap report row 7).

**Builder's calls she hasn't seen yet** (BACKLOG, "Plans moved to You"): You has no tabs, so Plans is a row plus its own page (the Your Stubs pattern), not a tab as first described to her; friends' plans stay on Upcoming because Activity is backward only (her M24 lock), which reverses the lean she said "ok" to; Upcoming's filter is Dates and Faves now, the plan kinds are a pill row on Your Plans. Show her the three screens and ask.

**Build 7.3 is otherwise complete:** groups 1–4 (far-out plan rows, Again?, milestones, one identity per game) and B2, the school box-score attendance reader (`scripts/attendance-sidearm.mjs`, a nightly step), with its two gaps fixed Nov 25 (a city-only hockey box takes the program's one rink; SIDEARM's older layout is read). **B2 in the nightly (checked Dec 14):** green every night; 137 programs on 74 sites; the Dec 14 run read 244 pages, kept 11 crowds, 9 sites stopped early; 14 programs log "no stats page" (BACKLOG has the next step).

**The nightly:** green every run since Nov 26. **No run on Dec 1** (the list jumps from Nov 30 to Dec 2; no snapshot for that date; nothing to backfill under the missing-read rule). Nov 25's run failed (before the box-score fold landed; the next night was green). The app's Supabase reads answered 500 for some `schedule_snapshots` and `weather_hours` queries during the Dec 14 headless check; a reload filled the rows. Supabase does this now and then; if it persists, check the project's status page (🚩 the free plan pauses idle projects).

The working tree has two untracked `.agents/skills/source-command-*` folders that aren't ours: leave them unstaged.

## Key decisions in force (newest first)
- **Dec 14 (Kylie):** plans live on You, Upcoming is faves (above). Supersedes build 7's Oct 21 "plans on top of faves" in one tab.
- **Nov 25 (Kylie, "I agree with your lean"):** a box score naming only a city takes the room the game's own listing shows, else the program's one home rink that season; SIDEARM's older layout is read.
- **Nov 23 (Kylie, "go with your defaults for each"):** round 1's boards (A2, D10, D5) approved.
- **Nov 19 (Kylie, "fine with leans for now", a default decision):** the 7.3 notes.
- **Process rules:** every changed `scripts/*.mjs` gets `node --check` as its own command, result read, before staging (a Nov 13 syntax error cost six nightly snapshots). Read `npm run build`'s exit code (`npm run build > "$TMPDIR/ff-build.log" 2>&1; echo build=$?`), never a grep of its output. A Codex review (read-only) after each group and before pushing any change to the nightly; check `git status` after any Codex run.
- **Working notes:** the headless phone's state is patched in localStorage (`fan-friction:your-nights` **needs `version: 1`**, `hiddenSeedIds`, `added`, `plans`, `order`; favorites as `{kind:'team', id, label, teamId}`; a plan as `{id, date, metroId, eventId, title, venue}` plus `watch` or `interested`). The Playwright browser loses its storage on restart; re-seed. Rows that read from the listings need up to 12 s on a cold load. Ports 3001 and 3003 belong to other sessions; a dev server runs on 3004 from this checkout (`kill $(lsof -ti:3004)` when done). Never `pkill -f vite`, `npm i --no-save` or `prettier --write`. The production bundle must name the dev feed 0 times.

## Kylie's manual steps (remind her every session)
1. 🚩 **SeatGeek:** still no free client id (the nightly logs "no SEATGEEK_CLIENT_ID, skipped"). Then the `SEATGEEK_CLIENT_ID` Actions secret and SeatGeek's logo attribution.
2. 🚩 **Caltrans PeMS (E13):** she applies for the free account; the offline check then sets Getting There's cut points. Nothing to spend.
3. **The UCLA schedule recheck, due since Dec 1** (BACKLOG): read the spring schedules once; not done yet.
4. **Phone checks:** the new Upcoming, You's Your Plans row and the Your Plans page (with a season ticket on, if she has one); plus the older list in BACKLOG (Build 7.2 and 7.1 follow-ups).
5. **The M15 seed, when she wants test account A filled:** `docs/reference/test-account-seed.md` (dry run first; agents never run its write path or open her export).

## Next
1. Show Kylie the Plans move (the three screens in `docs/build-7-3/mockups/round2/after/`) and the builder's calls above; take her UX notes first (AGENTS.md: ask at the start of a resumed session).
2. The 14 "no stats page" programs (BACKLOG, the box-score reader entry).
3. Open calls from 7.3 (BACKLOG): a plan's notes on follower cards; keeping a plan's review across an Interested round trip; a "went for" side.
4. Still 🚩, waiting on her OK: the story spot-check script and anything reading X by program.

**Next command to run:**
```bash
git fetch && git status -sb && git log --oneline -5 && gh run list --workflow=schedule-archive.yml -L 3
```
