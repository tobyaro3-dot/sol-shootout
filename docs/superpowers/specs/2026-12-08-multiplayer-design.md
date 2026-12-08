# Sol SC Shootout: Multiplayer Design

Date: 2026-12-08 · Owner: Alexander Arogundade · Status: approved 2026-12-08

## Why

Sol's CEO asked whether players can compete against each other, whether there is an overall scoreboard, and whether traffic can be tracked, and said gamifying it across players and teams could build momentum. The goal is to keep Sol players connected to soccer and their club over the holiday break and beyond. Longer term (someday, not now) the game may open to anyone, so the multiplayer core is built individual-first so it works outside Sol without a rewrite.

## Goals

- Players challenge each other by sending a link, GamePigeon style, and play whenever they are free.
- Each player has a win/loss record.
- Sol teams compete on weekly leaderboards (Phase 2).
- Traffic analytics are on.

## Non-goals (for now)

- Live real-time play on two phones at once.
- Matchmaking with strangers or any public "open match" board.
- Global leaderboards of everyone.
- Push notifications.
- A neutral, non-Sol public version of the game.

## Anti-goals (would be a failure even if it works)

- Storing anything that identifies a child: real names, ages, emails, photos, locations, phone numbers.
- Free-typed names that need moderating.
- Kids able to be contacted by, or see the names of, strangers.
- Cheating that puts fake scores at the top.
- Changing how the existing single-phone game plays.

## Privacy rules (owner's decision, non-negotiable)

- Stored per player: a server-generated id, a nickname built from preset words plus a player-chosen number, group memberships, scores, match records.
- Not stored: real names, ages, emails, photos, locations, accounts or passwords.
- Analytics: Vercel Web Analytics (no cookies, aggregate only).

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| A. Vercel Functions + Upstash Redis | Sorted sets make leaderboards trivial; free tier (256 MB, 500K commands/month) covers Sol scale; same Vercel project; not built for complex queries | **Chosen** |
| B. Vercel Functions + Postgres (Neon/Supabase) | More flexible for future stats; more setup and code; free tiers pause or suspend on limits/inactivity | Rejected |
| C. Firebase | Live sync built in (not needed); separate account outside Vercel | Rejected |

## Phase 1: head-to-head matches

### Player identity (no accounts)
- First time a player goes online, the game offers 3 random nicknames built from preset word lists (adjective + soccer word), and the player picks their own number 1–99 on a scroll wheel (required, like a jersey number), e.g. "Super Striker 77". A "Show me 3 more" option rerolls the names.
- Any number 1–99 is allowed (owner's call: no blocked numbers). Name + number must be unique; if taken, the player is asked to pick another number.
- The server creates the player and returns a long secret key, saved on the phone (localStorage). Every request sends it.
- The player is shown a short recovery code once (e.g. `K7P-29Q`) to restore the player on another device or after clearing the browser.
- Nickname word lists are curated by the owner; no free text anywhere. Approved lists (2026-12-08):
  - Adjectives: Swift, Rapid, Turbo, Lightning, Flash, Rocket, Clever, Silky, Tricky, Slick, Smooth, Magic, Mighty, Fearless, Bold, Iron, Thunder, Titan, Golden, Cosmic, Electric, Neon, Royal, Shadow, Solar, Sunny, Blazing, Radiant, Stellar, Supreme
  - Soccer words: Striker, Keeper, Winger, Captain, Playmaker, Defender, Sweeper, Finisher, Panenka, Nutmeg, Rabona, Volley, Header, Chip, Dribbler, Bicycle, Hat Trick, Golazo, Top Bins, Screamer, Banger, Brace, Cleats, Crossbar, Corner, Net Buster, Boot, Free Kick
- Setup screens and copy as mocked up on 2026-12-08: "Pick your name" (3 options + reroll), "Pick your number" (scroll wheel, "Like your jersey. Any number 1–99.", taken message "… is taken. Try another number."), "You're in" (player card, recovery code, "Screenshot it or ask a parent to save it").

### Challenge links
- **Target and Woodwork:** the challenger plays a round; the round's random seed (target movement path, wind values) is saved with their score. The link opens the same seeded round for the opponent. Target: more hits wins; equal hits is a draw. Woodwork results, in order (approved 2026-12-08):
  1. Finished beats not finished (ran out of lives), regardless of shots.
  2. Both finished: fewer shots wins.
  3. Both ran out of lives: further progress wins (2 of 3 targets beats 1 of 3).
  4. Same progress: fewer shots used wins.
  5. Still identical: draw (counts as neither a win nor a loss).
- **Penalties, turn by turn:** one match link holds the whole game. Each turn the player whose move it is opens the link, saves the incoming shot (their dive is compared against the stored shot) and takes their own shot. Standard rules: 5 kicks each, then sudden death. A shot is stored as the same direction/power/height values the game already uses; the server decides goals using the existing outcome rules so the result can't be faked from the phone.
- Sending uses the phone's share sheet (iMessage etc.) with a link like `sol-shootout.vercel.app/m/ABC123`.
- A match nobody has touched for 7 days expires.

### Record and match list
- Player card: nickname, wins, losses, all-time bests.
- "Matches" screen: active matches with a "Your turn" badge, and finished ones.

### Anti-cheat (basic)
- Server validates scores against what is possible (e.g. Target hits cannot exceed shots possible in 30 s; Woodwork shots ≥ 3).
- Rate limit per player key and per device.
- Penalty outcomes computed on the server.

## Phase 2: groups

- Anyone can create a group and get an invite code/link. For Sol, each team is a group and the coach shares the link.
- A player can be in several groups.
- Weekly leaderboards per group: Target (best hits), Woodwork (fewest shots, finished runs only), match wins. Reset every Monday 00:00 Eastern. All-time bests stay on the player card.
- Club board (Sol): ranks groups by the average of each group's top 5 players' weekly bests, per mode; a group needs at least 3 scored players to appear. Weekly winner shown as "Team of the Week".
- Leaderboards only ever show people inside your groups.
- Owner admin page (secret link) to create Sol team groups, reset a code, and remove a nickname from a group.

## Later (someday)

- Neutral public look with Sol as a "club edition"; generic targets instead of Sol coaches' faces.

## Constraints

- Game is a static site (index.html, game.js, looks.js, audio.js, vendor/) deployed on Vercel Hobby from GitHub `tobyaro3-dot/sol-shootout`.
- Server code goes in Vercel Functions in the same project (`/api/...`), Upstash Redis connected through the Vercel dashboard (env vars injected automatically).
- Must keep working offline for single-phone modes; online features fail gracefully.
- Mobile-first; existing broadcast visual style.

## Left to the builder

- Exact Redis key layout and API routes.
- Screen layouts within the existing visual style.
- Seeded random generator for Target/Woodwork rounds.
- Exact nickname word lists (draft for owner approval).

## Setup needed from owner

1. Web Analytics enabled (started 2026-12-07, needs confirming).
2. Upstash Redis (free) created and connected to the sol-shootout project.
3. ~~Approve the nickname word lists~~ (done 2026-12-08).
4. Phase 2: list of Sol teams to create as groups.
