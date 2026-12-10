# Leaderboards and Friends Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Individual weekly and all-time leaderboards for Target, Woodwork, and Head 2 Head wins (Everyone or Friends), fed by server-run solo rounds and Head 2 Head results, plus friends (friend links, an "Add friend" button after a match, and one-tap challenges).

**Architecture:**
- **Boards** are Redis sorted sets. Each score is encoded as one number (value plus time, so ties go to the earlier score). Boards are updated whenever a server round or match result is saved.
- **Solo rounds** use a new `api/round` endpoint. It hands out a seed and accepts one result.
- **Friends** are Redis sets, managed through `api/friends`.
- **Board reads** go through `api/board`.
- **Client:** solo rounds go through the server when a player exists; a leaderboard screen and a friends screen live in a new `boards-ui.js`.

**Tech Stack:** Same as Head 2 Head: static game, Vercel Functions (`api/*.mjs`), Upstash Redis (`@upstash/redis`), `node:test`, Python Playwright E2E.

**Spec:** `docs/superpowers/specs/2026-12-10-leaderboards-friends-design.md`

## Global Constraints
- **Boards:** Target = most hits in a round; Woodwork = fewest shots in a *finished* round; Head 2 Head = most wins. All three use the same Target board for every coach.
- **Periods:** This week resets Monday 00:00 America/New_York; weekly data expires after 21 days. There is also an All-time board.
- **Ties:** the earlier score ranks higher.
- **Everyone view:** usernames only.
- **Name tags:** shown only to friends and to the two players in a match.
- **Friends:**
  - Made by a friend link `/f/<code>`, or by **Add <name> as a friend** after a finished Head 2 Head match (one tap from either player).
  - No search, no requests.
  - Removing a friend blocks re-adding via any old link.
  - Players can make a new friend link (the old one dies).
- **Win farming:** a win counts only vs a different player, at most 3 counted wins vs the same opponent per week, and not vs a player created less than 1 hour before.
- **Seeding:** existing wins and bests seed the All-time boards (lazily, the first time the player is seen after launch). Their tie time is the seed time.
- **No-player / offline:** solo plays exactly as today and doesn't count. The 2-players-on-1-phone modes and Penalties vs CPU never count.
- **Hosting:** stay under the Vercel Hobby 12-function limit (this adds 3 → 7). Never return other players' secret keys or recovery codes.

## Review Focus
1. **Solo start when the server is slow or down:** the round must start within ~2.5 s, falling back to a normal local round. It must not hang on the menu.
2. **A solo result sent twice** (double tap, retry after a timeout): it counts once, and the second call doesn't error in a way the player sees.
3. **A forwarded friend link** opened by the link's owner: shows "That's your own friend link"; it never adds yourself.
4. **A removed friend opening an old link:** refused ("This link no longer works"); no friendship is created.
5. **Board view for a player with no scores:** shows the top rows, and "Play a round to get on the board" instead of a rank. It must not throw.

---

### Task 1: Sorted-set and hash support in the DB layer

**Files:** Modify `lib/fakedb.mjs`, `lib/db.mjs`. Test: `tests/db-zset.test.mjs`

**Interfaces — Produces** (added to both `fakeDb` and `realDb`):
- `zadd(k, score, member, {gt?, lt?})` → `void`. `gt`/`lt` only replace when better, like Redis `ZADD GT/LT`.
- `zscore(k, m)` → `number|null`
- `zmscore(k, ms[])` → `(number|null)[]`
- `zrank(k, m, {rev?})` → `number|null`
- `zrange(k, start, stop, {rev?})` → `[{member, score}]`, ordered ascending, or descending with `rev`
- `zcard(k)` → `number`
- `hset(k, field, value)`
- `hmget(k, fields[])` → `(value|null)[]`
- `sismember(k, m)` → `boolean`

- [ ] **Step 1: Write failing tests** in `tests/db-zset.test.mjs` against `fakeDb()`:
  - `zadd` with `gt` keeps 5 when 3 is added; with `lt` it keeps 3 when 5 is added.
  - `zrange(k,0,1,{rev:true})` returns the top two members in descending order; ties come back in insertion order.
  - `zrank` with `rev` gives 0 for the top member; a missing member gives `null`.
  - `zmscore` returns `null` for missing members.
  - `hmget` returns `null` for missing fields.
  - `sismember` returns true and false correctly.
  - Expiry (`ex` through `expire`) also applies to zsets.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL (`db.zadd is not a function`).
- [ ] **Step 3: Implement in `fakedb.mjs`** (Map-backed). **In `db.mjs`**, map to `@upstash/redis`: `r.zadd(k,{gt|lt},{score,member})`, `r.zscore`, `r.zmscore`, `r.zrank`/`r.zrevrank`, `r.zrange(k,start,stop,{rev,withScores:true})` (pairs come back flat: convert them), `r.zcard`, `r.hset(k,{[f]:v})`, `r.hmget(k,...fs)` (it returns an object, so map it to an array), `r.sismember` (→ boolean).
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "DB layer: sorted sets and hashes"`

### Task 2: Boards: scoring, farming rules, lazy seeding, board read API

**Files:** Create `lib/boards.mjs`, `api/board.mjs`. Test: `tests/boards.test.mjs`

**Interfaces — Produces:**
- `weekId(ms)` → `"2026-12-07"`: the America/New_York date of that week's Monday.
- `recordScore(db, pid, mode:'target'|'wood', result, ms=Date.now())`: Target counts `result.hits`. Wood counts only if `result.finished`, using `result.shots`. It writes to the week and the all-time board.
- `recordWin(db, winnerId, loserId, ms=Date.now())`: applies the farming rules, then adds a win.
- `seedPlayer(db, p)`: one-time. It writes `p.w`, `p.best.target` and `p.best.wood` to the all-time boards, sets `p.seeded=true` and saves `p`. It always writes `hset('pn', p.id, p.name)` and `hset('pt', p.id, p.tag||'')`.
- `boardRoute(db, req)`: `GET ?b=target|wood|h2h&p=week|all&v=everyone|friends` → `{rows:[{rank,name,value,me?,tag?}], me:{rank,value}|null, above:{rank,name,value,tag?}|null}`.
  - `everyone` = the top 20.
  - `friends` = you plus your friends, sorted.
  - `tag` appears only on rows of your friends and on your own row.
  - The route needs a key (401 without one).

**Keys and encoding (decided here):**
- Boards: `lb:<b>:<weekId>` (expire 21 days) and `lb:<b>:all`.
- Win counter per pair: `wv:<weekId>:<winner>:<loser>` (expire 21 days).
- Encoding, with `T = Math.floor(ms/1000)`:
  - Higher-is-better boards (target, h2h): `value*1e10 - T`. Store with `gt`; decode with `Math.ceil(score/1e10)`; read with `rev:true`.
  - Wood (lower is better): `shots*1e10 + T`. Store with `lt`; decode with `Math.floor(score/1e10)`; read ascending.
  - h2h wins: read the current score, then `zadd` with `(wins+1)*1e10 - T` (not `gt`).

- [ ] **Step 1: Write failing tests** in `tests/boards.test.mjs`. Use `world()` from `tests/helpers.mjs` plus `seedPlayer` for named players.
  - `weekId(Date.parse('2026-12-10T14:00:00Z'))==='2026-12-07'`, and `weekId(Date.parse('2026-12-14T04:30:00Z'))==='2026-12-07'` (still Sunday night in NY).
  - **Target:** A scores 6 hits then 4 hits → A's week value stays 6. B scores 6 later → A ranks above B (the tie goes to the earlier score).
  - **Wood:** an unfinished result is ignored; finished 9 then 7 → value 7; the ascending order ranks fewer shots higher.
  - **Wins:**
    - A beats B 4 times in one week → A has 3 counted wins.
    - A beats a player created 30 minutes earlier → 0 counted.
    - A beats themself (same id) → 0 counted.
  - **Week rollover:** a score at `Date.parse('2026-12-15T12:00:00Z')` lands on `lb:target:2026-12-14`, not on the previous week.
  - **boardRoute everyone:** returns the top rows with names. My row has `me:true`. `above` is the player one rank above me. There is no `tag` on non-friends.
  - **boardRoute friends:** contains only me plus friends (from `sadd fr:<me>`), with tags.
  - **Player with no scores:** `me:null`, `above:null`, still `200` (Review Focus 5).
  - **Seeding:** a player with `w:2, best:{target:5, wood:0}` → the all-time h2h value is 2, the all-time target value is 5, wood is absent. Seeding twice doesn't double the wins.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement** `lib/boards.mjs` and `api/board.mjs` (`vercelHandler(boardRoute)`), and add the `board` route to `scripts/dev.mjs`'s ROUTES.
  - `weekId` uses `Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'})`.
  - `boardRoute` calls `seedPlayer` for the viewer if `!p.seeded`.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Boards: weekly and all-time leaderboards with farming rules"`

### Task 3: Results feed the boards: Head 2 Head and server-run solo rounds

**Files:** Create `lib/rounds.mjs`, `api/round.mjs`. Modify `lib/matches.mjs` (`finish`, `seededResult`), `lib/players.mjs` (create, `setTag`, GET), and `scripts/dev.mjs` (route `round`). Test: `tests/rounds.test.mjs`

**Interfaces:**
- **Consumes:** `recordScore`, `recordWin`, `seedPlayer` (Task 2).
- **Produces:** `roundRoute(db, req)`:
  - `POST {mode:'target'|'wood', coach?}` → `201 {round:{id, mode, seed}}`. Stored as `rd:<id>` with `{pid, mode, seed}`, expiring after 3600 s.
  - `POST ?id {result}` → `200 {saved:true, week:{rank,value}|null}`.
  - A repeat result on the same id → `200 {saved:false}`. That makes a retry harmless (Review Focus 2).
  - An invalid result → `400 bad_result`. Another player's round → `404 gone`.
- Head 2 Head hooks:
  - `finish()` calls `recordWin(db, seats[winner], seats[1-winner])` when there's a winner.
  - `seededResult()` calls `recordScore` for the submitting player.
- Player create and `setTag` call `hset('pn'|'pt', …)`. Player GET and create call `seedPlayer` when not seeded.

- [ ] **Step 1: Write failing tests** in `tests/rounds.test.mjs`:
  - **Solo target round:** a round with result `{hits:5,shots:7,score:6}` puts the player on the target week board with value 5, and the response has `week.rank===1`. A second POST of the same result returns `{saved:false}`, and the board still shows 5.
  - **Wood round:** `{finished:false,prog:2,shots:9}` → `saved:true`, but no wood board entry.
  - **Validation:** a bad result → 400. Player B posting a result to A's round → 404. No key → 401.
  - **Head 2 Head:** a finished Head 2 Head Target match puts both players' hits on the target board, and the winner gets 1 win, provided the opponent is older than 1 h. Use a test helper that sets `p.created` in the past: `await w.age(p, 7200)`, added to `tests/helpers.mjs` (it rewrites `p:<id>.created`).
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement.** `roundRoute` rate-limits 60 writes per minute per player, and deletes `rd:<id>` on the first valid result.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS (the existing 52 included).
- [ ] **Step 5: Commit** `git commit -m "Solo rounds and Head 2 Head results feed the boards"`

### Task 4: Friends API, one-tap challenges, "friend" flag on match views

**Files:** Create `lib/friends.mjs`, `api/friends.mjs`. Modify `lib/matches.mjs` (create with `to`, `oppFriend` in single-match responses), `vercel.json` (redirect `/f/:code` → `/?f=:code`), and `scripts/dev.mjs` (`/f/` redirect and `friends` route). Test: `tests/friends.test.mjs`

**Interfaces — Produces:** `friendsRoute(db, req)`:
- `GET` → `{link:"/f/<code>", friends:[{id, name, tag}]}`. The code is created on first use and stored at `fc:<code>`→id and on `p.fc`.
- `POST {action:'link', code}` → `200 {friend:{id,name,tag}}`. Errors:
  - `409 own_link` (Review Focus 3)
  - `409 link_dead`: an unknown code, or you're in their block set `fb:<owner>` (Review Focus 4)
- `POST {action:'match', matchId}` → `200 {friend}`. It needs a finished match with both players seated, one of them you. `409 blocked` if the other player has blocked you.
- `POST {action:'remove', id}` → `200`. It removes both directions and adds `sadd fb:<me> <id>`.
- `POST {action:'newlink'}` → `200 {link}`. The old `fc:` code is deleted.
- Adding someone you had blocked unblocks them (removes them from your `fb`).
- `matchRoute` POST create accepts `to:<friendId>`:
  - The friend must be in `fr:<me>`, or `409 not_friend`.
  - The match is created with `seats[1]=friendId`, `names`/`tags` filled in, `status:'active'`, and `sadd pm:<friend>`.
- Single-match GET/POST responses add `match.oppFriend:boolean`. List views don't.

- [ ] **Step 1: Write failing tests** in `tests/friends.test.mjs`:
  - **Friend link:** B redeems A's link → each appears in the other's `GET` friends list with tags. A redeeming their own link → `own_link`.
  - **Remove and block:** A removes B → B redeeming A's old link → `link_dead`. After `newlink`, the old code → `link_dead` for anyone, and the new link works for C.
  - **Add after a match:** before the match is finished → 409. After it finishes, either player's tap makes them friends, and `oppFriend` becomes true on the match view.
  - **Challenge a friend:** `create {mode:'wood', to:B}` → B's `/api/matches` lists it with `yourTurn:true` without B joining. `to:` someone who isn't a friend → `409 not_friend`.
  - **Privacy:** the `GET` friends list never includes `key` or `recovery`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Friends: links, add after a match, remove/block, one-tap challenges"`

### Task 5: Client: solo rounds through the server

**Files:** Modify `game.js`:
- `start()`: for solo `target`/`wood` with no `online` argument, call `window.OnlineRound.begin(mode, TP.coach.id)` when it exists. Then start again with the returned online object, or with `false` for a local round. `false` means "local, don't ask again".
- `tpEnd`/`wdEnd`/`wdOut`: when `S.online&&S.online.solo`, run the normal end screen **and** call `OnlineRound.finish(result)`.
- `pRestart`: when the round is solo, call `start(S.mode)` so the restart gets a fresh round.

Modify `online.js` (add `round(mode,coach)` and `roundResult(id,result)` to the API). Create `boards-ui.js`, loaded after `online-ui.js`, containing `OnlineRound`. Test: `tests/e2e/test_boards.py::test_solo_round_counts`.

**Interfaces — Produces:**
- `OnlineRound.begin(mode, coach)` → `Promise<{id, mode, seed, solo:true}|false>`. It resolves `false` within 2500 ms when there's no player, the server is offline, or the request is slow.
- `OnlineRound.finish(result)`: sends the result. On success it shows the toast `"#<rank> this week"`. Failures are silent.

- [ ] **Step 1: Write the failing E2E test:**
  - With a player, `G.start('target')` → `G.S.online.solo===true` and `seed` is a number. Play a round with `G.TP.time=0.05` → the end screen shows (`#end.on`) and the toast text matches `/^#\d+ this week$/`. Then `Online.api('GET','/api/board?b=target&p=week&v=everyone')` shows a `me` row.
  - With no player: `G.start('target')` → `G.S.online===null` and the round plays.
  - With the API failing via the `x-test-fail` route: the round starts within 3 s with `G.S.online===null` (Review Focus 1).
- [ ] **Step 2: Run `python3 -m pytest tests/e2e/test_boards.py -q -k solo`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it again, plus `tests/e2e/test_smoke_offline.py`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Solo Target and Woodwork rounds count when you have a player"`

### Task 6: Client: leaderboard screen

**Files:**
- Modify `boards-ui.js`: add an overlay `#lbScreen`, built by JS like the other online screens.
- Modify `online-ui.js`: add **Leaderboards** (`#h2hBoards`) and **Friends** (`#h2hFriends`) buttons to the Head 2 Head card, visible when a player exists.

Test: `tests/e2e/test_boards.py::test_board_screen`.

**Layout and copy:**
- Mode tabs: `Target` / `Woodwork` / `Head 2 Head`.
- Switches: `This week` / `All time` and `Everyone` / `Friends`.
- Each row: rank, username, stitched `.ntag` (when present), and a value: `6 hits` / `7 shots` / `3 wins`.
- My row has class `me` (highlighted). When I'm outside the top 20: a divider, then the row above me, then my row.
- Empty board: "No scores yet. Play a round to get on the board." Me unranked: "Play a round to get on the board."

- [ ] **Step 1: Write the failing E2E test:**
  - Three players post solo target rounds through the API (hits 3, 5, 7).
  - Open the board through `#h2hBoards` → rows show `7 hits` first, and my row has class `me`.
  - Switch to `All time` → still listed.
  - Switch to `Friends` → only me plus friends.
  - `Woodwork` with no scores → the empty copy above.
- [ ] **Step 2: Run the test.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Leaderboard screen"`

### Task 7: Client: friends screen, friend links, Add friend after a match, challenge a friend

**Files:** Modify `boards-ui.js` (overlay `#frScreen`; handle `?f=` on boot) and `online-ui.js` (add `#omFriend` to the match card). Test: `tests/e2e/test_boards.py::test_friends_flow`.

**Copy:**
- Friends screen title: "Friends".
- Buttons: "Add a friend" (shares the link with the text `"Add me on Sol SC Shootout:"`), "New friend link", and per friend "Challenge" (opens the Penalties/Target/Woodwork picker; Target uses the coach picker in Head 2 Head mode) and "Remove".
- After a match: the button "Add <name> as a friend"; once friends, "You're friends".
- Link results:
  - "You and <name> are friends"
  - "That's your own friend link"
  - "This link no longer works"

- [ ] **Step 1: Write the failing E2E test:**
  - **Friend link:** A shares their link (`navigator.share` stubbed). B opens `/f/<code>` → B goes through setup → toast "You and <A name> are friends". B's Friends screen lists A with A's tag.
  - **Own link:** A opens their own link → "That's your own friend link".
  - **Challenge:** B taps "Challenge" → "Woodwork" on A → A's Head 2 Head card shows "1 match waiting for you".
  - **Add after a match:** after a finished match between A and C (seeded via the API), C's match card shows "Add <A name> as a friend". Tapping it → "You're friends".
- [ ] **Step 2: Run the test.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full suite** (`npm test` plus every E2E file). Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "Friends screen, friend links, add after a match, challenge a friend"`
