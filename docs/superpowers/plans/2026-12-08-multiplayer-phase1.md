# Multiplayer Phase 1 (Head-to-Head Matches) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players get a nickname-and-number player card and challenge each other by link in Penalties (turn by turn), Target and Woodwork (same seeded round), with a win/loss record and a Matches screen.

**Architecture:** The game stays a static, no-build site. The game rules that decide results (`makeShot`, `outcome`, the shootout winner, the tie-breaks, a seeded random generator, the nickname word lists) move into one shared file, `rules.js`, which both the browser and the server load. That way the server decides every result with the same code the phone uses. Four Vercel Functions in `api/` store players and matches in Upstash Redis. They call pure handler modules in `lib/`, which tests and a local dev server drive with an in-memory fake database.

**Tech Stack:** Plain browser JS (classic scripts, globals), three.js r147 (existing), Vercel Functions (Node, ESM), `@upstash/redis`, `node:test` for unit and API tests, and Python Playwright 1.63 for end-to-end tests.

**Spec:** `docs/superpowers/specs/2026-12-08-multiplayer-design.md` (Phase 1 only; approved 2026-12-08)

## Global Constraints

- Mode name (owner's call, 2026-12-08): **Head 2 Head**. Entry buttons read "Head 2 Head"; the Matches screen is titled "Head 2 Head" and its menu link reads "Head 2 Head"; share text: "{Name} wants a Head 2 Head in Sol SC Shootout: {url}".

- Store per player only: server-generated id, nickname (preset adjective + preset soccer word + number), scores, match records. Never real names, ages, emails, photos, locations, accounts or passwords.
- No free text anywhere a player can type. Names come only from the approved lists in the spec, copied verbatim into `rules.js`.
- Number: any integer 1–99, required, no blocked numbers. Name + number must be unique (case-insensitive).
- Recovery code shown once, format `XXX-XXX` from alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Setup copy verbatim: "Pick your name", "Show me 3 more", "Pick your number", "Like your jersey. Any number 1–99.", "{Name} {number} is taken. Try another number.", "You're in", "Screenshot it or ask a parent to save it".
- Target: more hits wins, equal hits is a draw. Woodwork order: finished beats not finished; both finished → fewer shots; both out of lives → more progress; same progress → fewer shots; else draw. Draw counts as neither win nor loss.
- Penalties: 5 kicks each then sudden death; the server computes every goal with `SolRules.outcome`.
- A match untouched for 7 days expires (Redis TTL 604800 s, refreshed on every write).
- Links look like `https://sol-shootout.vercel.app/m/ABC123`, sent through the phone share sheet.
- Single-phone modes must play exactly as before and work offline. Online features fail with a friendly message, and boot never waits on the network.
- Env vars: `KV_REST_API_URL`, `KV_REST_API_TOKEN` (already connected). Never log or return them.
- Mobile-first, existing broadcast style (Barlow/condensed type, navy `#09202D`, yellow `#E5DA1A`, team colors from `Looks.TEAMS`).

## Review Focus

1. **Peeking at a pending penalty.** No API response may contain the stored shot's `x`/`p` until the keeper's dive is submitted. A player reading the network tab must not be able to see where the shot is going.
2. **Double taps and two tabs.** Submitting the same action twice, or two actions at once, must leave the match unchanged after the first succeeds. The second gets `409 {error:'not_your_turn'}` and the client recovers by re-reading the match.
3. **No network or server down.** Single-phone modes boot and play normally. "Play a friend" shows "Can't reach the game server. Check your connection." It must not hang or throw.
4. **Who opens a link.**
   - If the creator opens their own link, they see their own match and never become the opponent.
   - If a third player opens a full match, they see "This match is full."
   - An unknown or expired id shows "This match expired or doesn't exist."
5. **Link opened before having a player.** The link opens the setup screens first, then continues straight into that match. If `localStorage` is blocked (Safari private mode), the player still works for the session.

---

## File Structure

| File | Responsibility |
|---|---|
| `rules.js` (new) | UMD shared rules: shot model, outcome, shootout winner, clamps, tie-breaks, result validation, seeded RNG, word lists. `window.SolRules` in browser, `module.exports` in Node. |
| `game.js` (modify) | Delegates to `SolRules`; seeded randomness for Target/Woodwork; small `S.mode==='online'` hooks that call `Online*` globals. |
| `package.json` (new) | `"type":"module"`, dependency `@upstash/redis`, `npm test`. |
| `lib/db.js` (new) | `realDb()`: thin wrapper over `@upstash/redis` exposing the DB interface below. |
| `lib/fakedb.js` (new) | `fakeDb({now})`: in-memory DB with the same interface plus TTL. |
| `lib/util.js` (new) | `HttpError`, id generators, `rateLimit`, `authPlayer`. |
| `lib/players.js` (new) | Player create, me, recover, record updates. |
| `lib/matches.js` (new) | Match create, view, join, result, shot, dive, list. |
| `lib/http.js` (new) | `vercelHandler(routeFn)`: Vercel `(req,res)` adapter. |
| `api/player.js`, `api/recover.js`, `api/match.js`, `api/matches.js` (new) | One-line adapters to `lib/` route functions. |
| `scripts/dev.mjs` (new) | Local server: static files + `/api/*` on `fakeDb`, `/m/:id` redirect. Used by E2E. |
| `online.js` (new) | Browser API client, key storage, share helper. Global `Online`. |
| `online-ui.js` (new) | Setup screens, Matches screen, link opening, end-of-round comparison. |
| `index.html` (modify) | Script tags, overlay markup for new screens, entry buttons, analytics tag. |
| `vercel.json` (modify) | Add `/m/:id` → `/?m=:id` redirect. |
| `.vercelignore` (new) | Exclude `tests/`, `scripts/`, `docs/`. |
| `tests/*.test.js` | `node:test` unit/API tests. |
| `tests/e2e/*.py` | Playwright tests against `scripts/dev.mjs`. |

### Shared interfaces (used across tasks)

**DB interface** (both `realDb()` and `fakeDb()`; values are JSON-serialisable and returned parsed):
`get(k)→value|null`, `set(k, v, {nx?:boolean, ex?:seconds})→boolean` (false only when `nx` and key exists), `del(k)`, `incr(k)→number`, `expire(k, s)`, `sadd(k, m)`, `srem(k, m)`, `smembers(k)→string[]`.

**Route function shape** (every `lib` route): `async (db, req) → {status:number, body:object}` where `req = {method, query, body, key, ip}`. `key` comes from header `x-player-key`; `ip` from the first `x-forwarded-for` entry.

**Redis keys:** `p:{id}` player JSON; `pk:{sha256(key)}` → id; `rc:{code}` → id; `nm:{adj}|{noun}|{num}` (lowercase) → id; `m:{matchId}` match JSON (ex 604800); `pm:{playerId}` set of match ids; `lk:m:{matchId}` lock (nx, ex 5); `rl:{scope}:{who}:{window}` counters.

**Player JSON:** `{id, adj, noun, num, name:"Swift Striker 77", w:0, l:0, d:0, best:{target:0, wood:0}, created}` (`best.wood` 0 = no finished run). Public player view = `{name, num, w, l, d, best}` (never `id` of others, never keys).

**Match JSON:** `{id, mode:'pen'|'target'|'wood', coach:'giancarlo'|'ethan'|'colin'|null, seed:uint32|null, seats:[playerId, playerId|null], results:[r|null, r|null], kicks:[[bool],[bool]], pending:{by:0|1, x, p}|null, winner:0|1|-1|null, status:'open'|'active'|'done', updated}`.

**Match view** (`viewMatch(match, viewerId, names)`): `{id, mode, coach, seed, status, players:[{name}|null, {name}|null], you:0|1|null, yourTurn:boolean, results, kicks, incoming:boolean, winner, link:"/m/{id}"}`. `pending` is never included.

---

### Task 1: Shared rules module

**Files:**
- Create: `rules.js`, `package.json`, `tests/rules.test.js`
- Modify: `game.js:291-345` (`makeShot`, `outcome`, `winner`), `index.html:318` (add `<script src="rules.js"></script>` before `game.js`)

**Interfaces:**
- Produces (`SolRules`):
  - Shot model: `XMAX=4.6`, `tyOf(p)`, `makeShot(x,p)→{d,q,band,T:{x,y}}`, `outcome(sh,k)→{goal,save?,finger?,t,s}`, `penWinner(k0:boolean[], k1:boolean[])→0|1|-1`.
  - Clamps: `clampShot({x,p})→{x,p}` (x to ±4.6, p to [0,1], non-numbers → 0), `clampKeep({x,y})→{x,y}` (x to ±3.5, y to [0.25,2.4]).
  - Seeded random: `rng(seed:uint32)→()=>number in [0,1)` (mulberry32).
  - Tie-breaks: `cmpTarget(a,b)` and `cmpWood(a,b)` → `1|-1|0` (1 = a wins).
  - Validation: `validTarget(r)`, `validWood(r)` → boolean.
  - Names: `ADJ:string[]`, `NOUN:string[]`, `nickname(adj,noun,num)→"Adj Noun num"`.

- [ ] **Step 1: Create `package.json`**: `{"name":"sol-shootout","private":true,"type":"module","scripts":{"test":"node --test tests/"},"dependencies":{"@upstash/redis":"^1.34.0"}}`, then run `npm install`. Add `node_modules` to `.gitignore`.

- [ ] **Step 2: Write the failing tests** in `tests/rules.test.js` (load with `createRequire(import.meta.url)('../rules.js')`):

```js
test('makeShot classes match the game', () => {
  assert.equal(R.makeShot(4.0, .5).q, 'miss');
  assert.equal(R.makeShot(3.7, .5).q, 'post');
  assert.equal(R.makeShot(1.5, .9).q, 'over');      // ty = 0.2+0.9*2.75 = 2.675
  assert.equal(R.makeShot(0.2, .2).q, 'panenka');
  assert.equal(R.makeShot(3.1, .7).q, 'bins');
  assert.deepEqual(R.makeShot(-2, .3), {d:'L', q:'normal', band:'low', T:{x:-2, y:0.2+.3*2.75}});
});
test('outcome', () => {
  assert.equal(R.outcome(R.makeShot(-2.3,.36), {x:-2.2,y:1.2}).goal, false); // same side, close: saved
  assert.equal(R.outcome(R.makeShot(-2.3,.36), {x:2.2,y:1.2}).goal, true);   // wrong way
  assert.equal(R.outcome(R.makeShot(0.2,.2), {x:0,y:1}).goal, false);        // panenka vs standing keeper
  assert.equal(R.outcome(R.makeShot(0.2,.2), {x:2,y:1}).goal, true);
});
test('penWinner', () => {
  assert.equal(R.penWinner([true,true,true],[false,false,false]), 0);  // 3-0 after 3 each: unreachable
  assert.equal(R.penWinner([true,true],[true]), -1);
  assert.equal(R.penWinner([1,1,1,1,1].map(Boolean),[1,1,1,1,1].map(Boolean)), -1);
  assert.equal(R.penWinner([...Array(6)].map((_,i)=>i!==5),[...Array(6)].map(()=>true)), 1); // sudden death
});
test('rng is deterministic', () => { const a=R.rng(42), b=R.rng(42); for(let i=0;i<5;i++) assert.equal(a(), b()); });
test('cmpTarget', () => { assert.equal(R.cmpTarget({hits:5,shots:9},{hits:4,shots:4}), 1); assert.equal(R.cmpTarget({hits:4,shots:9},{hits:4,shots:4}), 0); });
test('cmpWood order', () => {
  const F=(s)=>({finished:true,prog:3,shots:s}), O=(p,s)=>({finished:false,prog:p,shots:s});
  assert.equal(R.cmpWood(F(20), O(2,5)), 1);
  assert.equal(R.cmpWood(F(5), F(7)), 1);
  assert.equal(R.cmpWood(O(2,9), O(1,4)), 1);
  assert.equal(R.cmpWood(O(1,4), O(1,6)), 1);
  assert.equal(R.cmpWood(O(1,4), O(1,4)), 0);
});
test('validation', () => {
  assert.ok(R.validTarget({hits:3,shots:5,score:5}));
  assert.ok(!R.validTarget({hits:6,shots:5,score:6}));
  assert.ok(!R.validTarget({hits:3,shots:41,score:3}));
  assert.ok(!R.validTarget({hits:3,shots:5,score:10}));     // score <= 3*hits
  assert.ok(R.validWood({finished:true,prog:3,shots:3}));
  assert.ok(!R.validWood({finished:true,prog:2,shots:5}));
  assert.ok(!R.validWood({finished:false,prog:1,shots:3}));  // out of lives needs >= prog+3 shots
  assert.ok(!R.validWood({finished:true,prog:3,shots:81}));
});
test('word lists are the approved ones', () => { assert.equal(R.ADJ.length, 30); assert.equal(R.NOUN.length, 28); assert.equal(R.nickname('Swift','Hat Trick',7), 'Swift Hat Trick 7'); });
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL, because `rules.js` doesn't exist yet.

- [ ] **Step 4: Implement `rules.js`.**
  - Wrap it in UMD: `(function(root){ const R={...}; if(typeof module!=='undefined'&&module.exports) module.exports=R; else root.SolRules=R; })(this)`.
  - Move `makeShot` (minus `V3`, returning `T` as plain `{x,y}`), `outcome`, `isCentral` and the `winner` logic verbatim from `game.js:291-345`. Keep the constants GW=3.66, GH=2.44, PR=0.06.
  - Validation limits: `validTarget` takes integers with 0 ≤ hits ≤ shots ≤ 40 and 0 ≤ score ≤ 3·hits. `validWood` takes an integer prog from 0–3 and an integer shots ≤ 80, where `finished === (prog===3)`, shots ≥ prog, and `!finished ⇒ shots ≥ prog+3`.

- [ ] **Step 5: Run `npm test`.** Expected: PASS.

- [ ] **Step 6: Make `game.js` delegate.**
  - `function makeShot(x,p){const s=SolRules.makeShot(x,p);s.T=V3(s.T.x,s.T.y,0);return s}`
  - `const outcome=SolRules.outcome`
  - `function winner(){return SolRules.penWinner(S.k[0],S.k[1])}`
  - Delete the moved bodies.

- [ ] **Step 7: Regression check.** Serve the repo with `python3 -m http.server 8123`. Run a Playwright smoke script, `tests/e2e/smoke_offline.py` (`page.goto('http://localhost:8123')`):
  - Wait for `#goCpu:not([disabled])`.
  - Start each of CPU penalties, Target and solo Woodwork, and take 3 shots each through `page.keyboard.press('Space')` timed against `S.phase`.
  - Assert no `pageerror` events, and that the end screen appears for Penalties when `window.__forceGoal=true`.
  - Expected: PASS. Keep this file; later tasks re-run it.

- [ ] **Step 8: Commit**: `git add rules.js package.json package-lock.json .gitignore game.js index.html tests/ && git commit -m "Move game rules into shared rules.js"`

---

### Task 2: Server foundation (DB, fake DB, utilities, HTTP adapter, dev server)

**Files:**
- Create: `lib/db.js`, `lib/fakedb.js`, `lib/util.js`, `lib/http.js`, `scripts/dev.mjs`, `.vercelignore`, `tests/util.test.js`
- Modify: `vercel.json` (add `"redirects":[{"source":"/m/:id","destination":"/?m=:id","permanent":false}]`)

**Interfaces:**
- Produces:
  - DB: `realDb()` and `fakeDb({now?:()=>ms})` (DB interface above).
  - Errors: `class HttpError(status, code)`.
  - Ids: `newId(len, alphabet=ALPHA)`, `newKey()` (32 random bytes, base64url), `newRecovery()` (`XXX-XXX`), `sha256(s)`.
  - `rateLimit(db, scope, who, max, windowSec)`: throws `HttpError(429,'slow_down')`.
  - `authPlayer(db, key)`: returns the player JSON, or throws `HttpError(401,'no_player')`.
  - HTTP adapter: `vercelHandler(routeFn)`.
  - Dev server: `scripts/dev.mjs` with `PORT` env, default 8124.

- [ ] **Step 1: Write the failing tests** in `tests/util.test.js`:
  - `fakeDb` `set` with `nx` returns false the second time.
  - `ex` expires once the injected clock passes it.
  - `incr`, `sadd`, `smembers` and `srem` round-trip.
  - `newRecovery()` matches `/^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/`.
  - `rateLimit` allows `max` calls, then the next call rejects with `{status:429, code:'slow_down'}`.
  - `authPlayer(db, 'nope')` rejects with status 401.

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.

- [ ] **Step 3: Implement the modules.**
  - `realDb()` uses `new Redis({url:process.env.KV_REST_API_URL, token:process.env.KV_REST_API_TOKEN})`. Map `set` options to `{nx:true, ex}` and return `res==='OK'`.
  - `rateLimit` uses a fixed window: `incr` on `rl:{scope}:{who}:{floor(now/window)}`, and `expire` on the first increment.
  - `vercelHandler` builds `req` from Vercel's `req`, then calls `routeFn(realDb(), req)`.
    - It catches `HttpError` and returns `{error: code}`.
    - Any other error is logged with `console.error` and returned as `500 {error:'server'}`.
    - It sets `Cache-Control: no-store` on every response.
  - `scripts/dev.mjs` uses `node:http`.
    - It serves repo files statically, with the right content types for js, json, html, png, woff2 and webmanifest.
    - It sends `/m/:id` → 302 `/?m=:id`.
    - It routes `/api/{player,recover,match,matches}` to the same route functions, using one shared `fakeDb()`.
    - It treats any `/api/*` request with header `x-test-fail: 1` as "server down" and returns 503.
  - `.vercelignore` contains `tests/`, `scripts/` and `docs/`.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit**: `git add lib scripts .vercelignore vercel.json tests && git commit -m "Server foundation: db wrapper, fake db, utilities, dev server"`

---

### Task 3: Player identity API

**Files:**
- Create: `lib/players.js`, `api/player.js`, `api/recover.js`, `tests/players.test.js`

**Interfaces:**
- Consumes: Task 1 `SolRules.ADJ/NOUN/nickname`; Task 2 utilities.
- Produces:
  - `playerRoute(db, req)`:
    - `POST {adj, noun, num}` → `201 {player:publicPlayer, key, recovery}`.
    - `GET` (auth) → `200 {player}`.
  - `recoverRoute(db, req)`: `POST {code}` → `200 {player, key}`.
  - `publicPlayer(p)`.
  - `recordResult(db, playerId, 'w'|'l'|'d')`.
  - `recordBest(db, playerId, mode, result)`. Target: keep the max hits. Wood: keep the min shots of finished runs.

- [ ] **Step 1: Write the failing tests** in `tests/players.test.js`, using `fakeDb()` and calling routes directly:

```js
test('create player', async () => {
  const r = await playerRoute(db, {method:'POST', body:{adj:'Swift', noun:'Striker', num:77}, ip:'1.1.1.1'});
  assert.equal(r.status, 201); assert.equal(r.body.player.name, 'Swift Striker 77');
  assert.match(r.body.recovery, /^[A-Z2-9]{3}-[A-Z2-9]{3}$/); assert.ok(r.body.key.length >= 40);
  assert.equal(r.body.player.id, undefined);
});
test('name+number taken, case-insensitive', ...)          // second create → 409 {error:'taken'}
test('rejects words not on the lists and bad numbers', ...)  // adj:'Poop' → 400 bad_name; num 0, 100, 7.5, '7' → 400 bad_number
test('GET me needs the key', ...)                          // no key → 401; right key → player
test('recovery gives a new key and kills the old one', ...) // old key → 401 afterwards; code works again later
test('recovery code is case/dash tolerant', ...)           // 'k7p29q' finds 'K7P-29Q'
test('rate limits', ...)                                   // 6th create from one ip in an hour → 429; 11th recover attempt → 429
```

- [ ] **Step 2: Run `node --test tests/players.test.js`.** Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Create:
    - Rate limit `create` at 5 per IP per 3600 s.
    - Validate the words with exact `ADJ.includes(adj)` / `NOUN.includes(noun)` matches, and the number with `Number.isInteger(num) && num>=1 && num<=99`.
    - Reserve `nm:` with `set nx`; on failure, return `409 taken`.
    - Write `p:{id}`, `pk:{sha256(key)}` and `rc:{code}`.
  - Recover:
    - Rate limit `recover` at 10 per IP per 3600 s.
    - Normalise the code to uppercase, strip non-alphanumerics and re-insert the dash.
    - Delete the old `pk:` (track it as `p.kh` inside the player JSON), then issue a new key.
  - `api/player.js`: `export default vercelHandler(playerRoute)`. Same pattern for `api/recover.js`.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Commit**: `git add lib/players.js api tests/players.test.js && git commit -m "Player identity API: nickname, number, key, recovery"`

---

### Task 4: Seeded challenge API (Target and Woodwork)

**Files:**
- Create: `lib/matches.js`, `api/match.js`, `tests/matches-seeded.test.js`

**Interfaces:**
- Consumes: Task 3 `recordResult`, `recordBest`, `publicPlayer`; Task 1 `cmpTarget`, `cmpWood`, `validTarget`, `validWood`.
- Produces:
  - `matchRoute(db, req)`:
    - `POST` with no `query.id`, body `{mode, coach?}` → `201 {match:view}`.
    - `GET ?id` (auth optional) → `{match:view}`.
    - `POST ?id` with `{action:'join'|'result'|'shot'|'dive', ...}`.
  - `viewMatch(match, viewerId, db)`.
  - `withLock(db, matchId, fn)`: on lock failure, throws `HttpError(409,'busy')`.
  - Error codes:
    - `404 gone`: unknown or expired.
    - `409 full`, `409 own_match`, `409 not_your_turn`, `409 busy`.
    - `400 bad_result`, `400 bad_mode`.

- [ ] **Step 1: Write the failing tests**, with two players A and B created through `playerRoute`:
  - **A creates a target match.** The response has `status:'open'`, a `seed` (uint32), `coach` echoed (`'ethan'`), `you:0` and `yourTurn:true`.
  - **A submits a result.** `{action:'result', result:{hits:6,shots:9,score:8}}` → A now has `yourTurn:false`, and `best.target` is 6.
  - **A tries to join their own match.** `join` → `409 own_match`.
  - **B joins and plays.** B sees A's result. After B submits `{hits:6,shots:12,score:6}`, the status is `done` and `winner:-1`; both players have `d:1`.
  - **A third player tries to join.** C joining → `409 full`.
  - **Woodwork.** A has `{finished:false,prog:2,shots:9}` and B has `{finished:true,prog:3,shots:15}` → `winner:1`, B gets `w:1` and A gets `l:1`.
  - **Bad result.** `{hits:50,...}` → `400 bad_result`. A second `result` from the same seat → `409 not_your_turn`. The stored result is unchanged.
  - **Expiry.** Advancing the fake clock by 604801 s → `GET` gives `404 gone`.
  - **Peek-free view.** For target/wood, `JSON.stringify(view)` has no `pending` key.

- [ ] **Step 2: Run the tests.** Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Create:
    - The match id is `newId(6)`.
    - `seed = crypto.randomInt(2**32)` for target/wood.
    - `coach` must be one of `giancarlo`, `ethan` or `colin` for target; otherwise it is `null`.
    - Store with `ex:604800` and `sadd pm:{A}`.
    - Rate limit `write` at 60 per minute per player.
  - Wrap every mutating action in `withLock`, which re-reads the match inside the lock.
  - Join: sets `seats[1]`, `status:'active'` and `sadd pm:{B}`.
  - Result: requires the viewer's seat and `results[seat]===null`. When both results exist, compute the winner with `cmp*`, then call `recordResult` for both players.
  - Every write re-sets the match with `ex:604800`.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Commit**: `git add lib/matches.js api/match.js tests/matches-seeded.test.js && git commit -m "Seeded Target/Woodwork challenge API"`

---

### Task 5: Turn-by-turn penalty API

**Files:**
- Modify: `lib/matches.js`
- Create: `tests/matches-pen.test.js`

**Interfaces:**
- Consumes: `SolRules.makeShot`, `outcome`, `clampShot`, `clampKeep`, `penWinner`.
- Produces:
  - `action:'shot'` `{x,p}` → `{match}`.
  - `action:'dive'` `{x,y}` → `{match, kick:{x, p, goal}}`. This is the only response that reveals a shot, and only after the dive.
  - Turn rule:
    - With a `pending` shot, it is seat `1-pending.by`'s turn: first `dive`, then `shot` if the match isn't over.
    - Otherwise the shooter is seat 0 if `kicks[0].length <= kicks[1].length`, else seat 1.
  - The opponent joins on their first `dive` (`seats[1]` empty and viewer ≠ seat 0).

- [ ] **Step 1: Write the failing tests.**
  - **First shot.** A creates a `pen` match; `shot {x:-2.3,p:.36}` → A gets `yourTurn:false`.
  - **No peeking.** `JSON.stringify(viewForB)` contains neither `-2.3` nor `"pending"`, and `incoming:true` for B.
  - **B dives.** `dive {x:2.2,y:1.2}` → `kick.goal===true`, `kicks[0]` equals `[true]`, and B's `yourTurn` is still `true` (B must shoot next).
  - **Wrong order.** B calling `shot` before `dive` → `409 not_your_turn`. A calling `shot` twice → `409 not_your_turn`.
  - **Clamping.** `shot {x:99, p:'a'}` is stored as `x:4.6, p:0`, which is a miss.
  - **Full game.** Script a full game where A scores 5 and B misses 3, then assert the match ends as early as `penWinner` says.
    - The winning resolution sets `status:'done'` and `winner:0`.
    - The resolving player gets no shot turn (`yourTurn:false` for both).
    - The records update.
  - **Sudden death.** 5–5, then B scores and A misses → `winner:1`.
  - **Race.** Two dives fired at once with `Promise.all` → exactly one succeeds; the other gets `409` (`busy` or `not_your_turn`).

- [ ] **Step 2: Run the tests.** Expected: FAIL.

- [ ] **Step 3: Implement.**
  - The goal is decided with `SolRules.outcome(SolRules.makeShot(x,p), clampKeep(dive)).goal`.
  - Push the result to `kicks[pending.by]` and clear `pending`.
  - `w = penWinner(...)`; if `w >= 0`, finish the match and record the results.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Commit**: `git add lib/matches.js tests/matches-pen.test.js && git commit -m "Turn-by-turn penalty match API with server-decided goals"`

---

### Task 6: Matches list API

**Files:**
- Create: `api/matches.js`, `tests/matches-list.test.js`
- Modify: `lib/matches.js` (export `listRoute`)

**Interfaces:**
- Produces: `listRoute(db, req)`: `GET` (auth) → `{player, matches:view[]}`.
  - Sort order: `yourTurn` first, then active, then done, each by `updated` descending.
  - At most 30 matches.
  - Expired ids are pruned from `pm:`.

- [ ] **Step 1: Write the failing tests.**
  - After the Task 4/5 style setup, A's list shows the B match with `yourTurn` in the right order.
  - An expired match is gone from the list, and `smembers pm:A` no longer has it.
  - Without a key → 401.

- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement**, then add `api/matches.js` = `vercelHandler(listRoute)`.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit**: `git add -A lib api tests && git commit -m "Matches list API"`

---

### Task 7: Browser API client and setup screens

**Files:**
- Create: `online.js`, `online-ui.js`, `tests/e2e/test_setup.py`
- Modify: `index.html`. Add script tags after `game.js`: `rules.js` is already loaded, then `online.js`, then `online-ui.js`. Add overlays `#onName`, `#onNum`, `#onIn`, `#onRecover`, styled with the existing `.ov .card` classes.

**Interfaces:**
- Produces (`Online`):
  - `Online.api(method, path, body?) → Promise<{ok, status, body}>`.
    - Times out after 8 s.
    - Never throws: on a network failure it returns `{ok:false, status:0, body:{error:'offline'}}`.
  - Player: `Online.me()`, `Online.createPlayer(adj, noun, num)`, `Online.recover(code)`, `Online.hasPlayer()`.
  - Matches: `Online.createMatch(mode, coach?)`, `Online.getMatch(id)`, `Online.act(id, body)`, `Online.list()`.
  - `Online.share(url, text)`: `navigator.share`, falling back to clipboard plus a toast "Link copied".
  - Key storage: `localStorage['solShootKey']`, falling back to an in-memory variable when storage throws.
- Produces (`OnlineUI`):
  - `OnlineUI.ensurePlayer() → Promise<boolean>`: runs the setup if needed and resolves `true` once a player exists.
  - `OnlineUI.toast(msg)`.
  - `OnlineUI.serverDown()`: shows "Can't reach the game server. Check your connection."

- [ ] **Step 1: Write the failing E2E test** `tests/e2e/test_setup.py`. It starts `node scripts/dev.mjs` (PORT 8124) as a fixture, then:
  1. **Setup screens.** Calls `page.evaluate('OnlineUI.ensurePlayer()')`. Asserts that `#onName` shows "Pick your name" with 3 name buttons, and that "Show me 3 more" changes all 3 names.
  2. **Pick a name and number.** Picks the first name. Asserts `#onNum` shows "Like your jersey. Any number 1–99." and a scroll wheel whose 99 options run 1…99. Selects 77 and continues.
  3. **You're in.** Asserts `#onIn` shows "You're in", a code matching `[A-Z2-9]{3}-[A-Z2-9]{3}`, and "Screenshot it or ask a parent to save it". `localStorage.solShootKey` is set.
  4. **Taken number.** A second context creates the same name with 77 and sees "{Name} 77 is taken. Try another number."
  5. **Recovery.** A third context restores with the code from step 3 through the "I already have a player" link → `Online.me()` returns the same name.
  6. **Storage blocked.** With an init script that makes `localStorage.setItem` throw, setup still completes and `Online.me()` works in that page.
  7. **Server down.** With `x-test-fail` set via `page.route` adding the header, `ensurePlayer()` resolves `false` and the "Can't reach the game server…" toast appears.

- [ ] **Step 2: Run `python3 -m pytest tests/e2e/test_setup.py -q`.** Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Names are random `ADJ` + `NOUN` pairs, 3 per screen, without duplicates on a screen.
  - The number wheel is a vertical `scroll-snap` list of 1–99 with the centred item selected, defaulting to 10.
  - Copy is verbatim from Global Constraints.
  - Builder's call on any other copy: recovery entry title "Got a player code?", button "Restore".
  - Clicking "Continue" on `#onIn` resolves `ensurePlayer`.

- [ ] **Step 4: Run the test.** Expected: PASS. Also re-run `tests/e2e/smoke_offline.py` → PASS.
- [ ] **Step 5: Commit**: `git add online.js online-ui.js index.html tests/e2e/test_setup.py && git commit -m "Online client and player setup screens"`

---

### Task 8: Entry points, Matches screen, and opening links

**Files:**
- Modify: `index.html`:
  - Add a "Challenge a friend" button (`#onPen`, `#onWood`) to `#penSel` and `#woodSel`.
  - Add a "Challenge a friend" toggle chip (`#onTp`) on `#tpSel`, which makes the next coach tap create a challenge.
  - Add a `#matchesBtn` "Matches" link beside `#howBtn`, with a badge `#mBadge` counting `yourTurn`.
  - Add a `#onMatches` overlay.
- Modify: `online-ui.js`
- Create: `tests/e2e/test_links.py`

**Interfaces:**
- Consumes: `Online.*`, `OnlineUI.ensurePlayer`, and the game's `start(mode)` / `TP.coach` / `COACHES`.
- Produces:
  - `OnlineUI.openMatch(id)`: loads the match and routes as follows.
    - If it's `yourTurn`, it starts play: `OnlinePlay.startSeeded(view)` for target/wood (Task 9), `OnlinePlay.startPen(view)` for pen (Task 10).
    - If `status:'open'` and you're not seated, it calls `join` first (pen joins on dive, so it skips join).
    - Otherwise it shows a match card with both players and the result.
  - `OnlineUI.createAndPlay(mode, coach?)`.
  - `OnlineUI.refreshBadge()`.

- [ ] **Step 1: Write the failing E2E test** `tests/e2e/test_links.py`, with A and B as two contexts:
  - **Home screen.** The Matches link is visible on the menu, and the menu tiles are unchanged (count is still 3).
  - **Opening the link.** A creates a target challenge through the API. B, who has no player yet, opens `/m/{id}` and is redirected to `/?m={id}`. B goes through the setup screens and then lands in that match: the end-of-setup Continue leads to the match card or play.
  - **Own link.** A opens their own `/m/{id}` → sees their own match card with "Waiting for a friend" and is not seated twice (API `seats[1]` is still B's or null).
  - **Full match.** C opens a full match → "This match is full." Unknown id `ZZZZZZ` → "This match expired or doesn't exist."
  - **Matches screen.** It lists matches with "Your turn" badges first, and `#mBadge` shows the count.

- [ ] **Step 2: Run the test.** Expected: FAIL.
- [ ] **Step 3: Implement.** On boot, `online-ui.js` reads `new URLSearchParams(location.search).get('m')`. Once `S.ready`, it removes `m` from the URL with `history.replaceState` and calls `openMatch` after `ensurePlayer`. `refreshBadge` runs on boot (only if `hasPlayer()`) and whenever the menu opens. It is silent on network failure.
- [ ] **Step 4: Run the test.** Expected: PASS. Re-run `smoke_offline.py` → PASS.
- [ ] **Step 5: Commit**: `git add index.html online-ui.js tests/e2e/test_links.py && git commit -m "Challenge entry points, Matches screen, link opening"`

---

### Task 9: Seeded Target and Woodwork rounds in the game

**Files:**
- Modify: `game.js`:
  - `tpStart` (line 648) and `newWind` (line 655): take randomness from `S.rand`, a new field that defaults to `Math.random`.
  - `tpEnd` (639) and `wdEnd`/`wdOut` (763, 777): when `S.online` is set, call `OnlinePlay.finish(result)` instead of showing the normal end card.
- Modify: `online-ui.js` (add `OnlinePlay.startSeeded`, `OnlinePlay.finish`)
- Create: `tests/e2e/test_seeded.py`

**Interfaces:**
- Consumes: `SolRules.rng`, `Online.act`.
- Produces:
  - `OnlinePlay.startSeeded(view)`:
    - Sets `S.rand = SolRules.rng(view.seed)` and `S.online = {id:view.id, mode:view.mode}`.
    - For target, sets `TP.coach` to the view's coach, then calls `start('target')`.
    - For wood, sets `WD.pvp=false` and calls `start('wood')`.
  - `OnlinePlay.finish(result)`:
    - Result shape: target `{hits, shots, score}`; wood `{finished, prog, shots}`.
    - It POSTs the result, then shows the end card.
    - If the opponent has already played: "You win!", "You lose" or "Draw", with both lines (for example "You 6 hits · Swift Striker 77 5 hits").
    - Otherwise: "Score sent", with a "Send to a friend" button that calls `Online.share(location.origin+view.link, "I challenged you in Sol SC Shootout. Beat this: {line}")`.
  - It clears `S.online` and resets `S.rand=Math.random` when leaving.

- [ ] **Step 1: Write the failing E2E test** `tests/e2e/test_seeded.py`.
  - **Same seed, same round.** With the same seed, two pages report the same `TP.t` after `tpBegin`, and the same first three `WD.wind` values.
    - Drive this through `page.evaluate` by calling `newWind()` 3 times after setting `S.rand`.
  - **Normal play stays random.** In normal solo play, `S.rand===Math.random`.
  - **Full target challenge.** A plays a target challenge to the end, using `TP.time=0.1` to finish fast, then sees "Score sent" and a share button (`navigator.share` stubbed to record its call). B opens the link, plays, and sees a "You win!"/"You lose"/"Draw" card that names A.
  - **Records.** `Online.me()` records update for both players.
  - **Offline round.** A seeded round played offline (`x-test-fail` set) shows "Can't send your score. Check your connection." with a "Try again" button that re-POSTs the same result after the route is restored.

- [ ] **Step 2: Run the test.** Expected: FAIL.
- [ ] **Step 3: Implement the `game.js` hooks.** Each hook is a single guarded line. Solo end-screen behaviour must not change when `S.online` is unset.
- [ ] **Step 4: Run the test.** Expected: PASS. Re-run `smoke_offline.py` → PASS.
- [ ] **Step 5: Commit**: `git commit -am "Seeded Target/Woodwork challenges in game"`

---

### Task 10: Turn-by-turn penalties in the game

**Files:**
- Modify: `game.js`:
  - `human` (line 279): in online mode, true only for `S.online.me`.
  - `tapAim` (366), the pointerup handler (877), keyboard `playKick` calls (884) and `next` (557): route through `OnlinePlay` when `S.mode==='online'`.
  - `resetScene` (349): keeper visible in online mode too.
- Modify: `online-ui.js` (add `OnlinePlay.startPen`)
- Create: `tests/e2e/test_pen.py`

**Interfaces:**
- Consumes: `Online.act`, and the game's `startKick`, `keepPhase`, `aimPhase`, `playKick`, `makeShot` and `end`.
- Produces:
  - `OnlinePlay.startPen(view)`:
    - Sets `S.mode='online'`, `S.online={id, me:view.you ?? 1}`, `S.names` from `view.players` (yours shown as "You"), `S.k` from `view.kicks`, and `S.turn`.
    - If `view.incoming`: `S.turn = 1-me`, then `keepPhase()`.
    - Otherwise: `S.turn=me`, then `startKick()`.
  - `OnlinePlay.dive(k)`:
    - POSTs the dive, sets `S.shot = makeShot(kick.x, kick.p)` from the response, then calls `playKick(k)`.
    - If the server's `kick.goal` differs from the local outcome, the server wins.
  - `OnlinePlay.shot(x,p)`: POSTs the shot, then shows the cover "Shot sent. Your friend's turn" with "Send to a friend" (share) and "Matches" buttons. The shooter's own shot is not animated.
  - `OnlinePlay.next()`:
    - When the server says `done`, calls `end(winnerLocalIndex)`.
    - Otherwise sets `S.turn=me` and calls `startKick()`.

- [ ] **Step 1: Write the failing E2E test** `tests/e2e/test_pen.py`, with A and B as two contexts:
  - **A's first shot.** A creates a penalty challenge and shoots, using keyboard Space twice with the aim forced by setting `S.x`/`S.p` before the second tap. A then sees "Shot sent".
  - **B dives and shoots.** B opens the link and is in goal ("You're in goal" hint). B dives with ArrowLeft, watches the kick, then shoots. Then it's A's turn: A's badge count is 1.
  - **No peeking.** While B is in goal, none of B's network responses captured by `page.on('response')` contain A's `x` value.
  - **Full match.** Loop the turns until the match ends. Both pages show the end card with the same winner, and `Online.me()` records are `w:1` for one player and `l:1` for the other.
  - **Double tap.** Tapping twice on the power tap sends exactly one `shot` request (count requests).
  - **Offline is untouched.** CPU and 2-player-one-phone penalties still pass `smoke_offline.py`.

- [ ] **Step 2: Run the test.** Expected: FAIL.
- [ ] **Step 3: Implement.** Guard the in-flight state with `S.phase='wait'` before every POST, so repeated taps do nothing. If a request fails, show "Can't reach the game server…" with "Try again", which re-sends the identical body.
- [ ] **Step 4: Run the test.** Expected: PASS. Run `npm test` and the whole E2E folder → all PASS.
- [ ] **Step 5: Commit**: `git commit -am "Turn-by-turn online penalties in game"`

---

### Task 11: Player card, analytics, deploy and live check

**Files:**
- Modify: `index.html`:
  - Add `<script defer src="/_vercel/insights/script.js"></script>` in `<head>`.
  - Show the player card at the top of `#onMatches`: name, `W–L–D`, best target hits, best woodwork shots.
- Modify: `README.md`: one paragraph on `npm test`, `node scripts/dev.mjs`, and the env vars.

**Interfaces:**
- Consumes: `Online.list()` → `{player}`.

- [ ] **Step 1: Add a test.** Extend `test_links.py` so it asserts the Matches screen shows the player card name and a record such as `1–0–0` after a finished match.
- [ ] **Step 2: Run it.** Expected: FAIL. **Then implement**, and run again → PASS.
- [ ] **Step 3: Run everything.** `npm test` and `python3 -m pytest tests/e2e -q` → all PASS.
- [ ] **Step 4: Copy to the deploy repo and push.** Push from `/home/claude/sol-shootout-repo` to `tobyaro3-dot/sol-shootout` main. Wait for the Vercel deployment to be Ready.
- [ ] **Step 5: Live check (read-only, no test data left behind beyond one player).**
  - `curl -s -o /dev/null -w '%{http_code}' https://sol-shootout.vercel.app/api/matches` → `401`.
  - `curl -sI https://sol-shootout.vercel.app/m/ABC123` → a `30x` to `/?m=ABC123`.
  - `https://sol-shootout.vercel.app/` loads with no console errors in Chrome, and `/_vercel/insights/script.js` returns 200.
  - The owner creates one real player on their phone and plays one challenge against a second device.
- [ ] **Step 6: Commit**: any fixes, `git commit -am "Phase 1 multiplayer: player card, analytics, docs"`
