# Leaderboards and friends

Date: 2026-12-10 · Owner: Alexander Arogundade · Status: approved 2026-12-10 (owner approved the shape and delegated the open calls)
Replaces "Phase 2: groups" in `2026-12-08-multiplayer-design.md`. Owner's call: everything individual, no teams.

## Why
Kids asked "what's the point of a leaderboard if no one knows it's you", and the owner had to remember a friend's preset name to find them in Head 2 Head. The goal is a reason to come back and play one more round (especially over the holiday break), where the people you know can see it's you, without exposing kids to strangers.

## Goals
- Three individual boards: **Target** (most hits in a round), **Woodwork** (fewest shots to finish), **Head 2 Head** (most wins).
- Every board has two switches: **This week | All time** (week resets Monday 00:00 Eastern) and **Everyone | Friends**.
- Your own row is always shown and highlighted, with the player just above you, even if you're far down.
- **Friends**: you become friends by tapping **Add <name> as a friend** when a Head 2 Head match between you finishes (one tap from either player), or by opening a friend's personal friend link. Friends see each other's name tag ("Marcus L."), get a Friends view on every board, and can challenge each other with one tap (the match appears as "Your turn" on the friend's phone, no text needed). Either side can remove a friend.
- Solo Target and Woodwork rounds count toward boards when the player has a Head 2 Head player; the round starts and ends through the server so scores can't be faked from the phone.

## Non-goals
- Teams, team boards, Team of the Week, invite codes (dropped by owner).
- Searching players by name, friend requests, chat.
- Penalties vs CPU on any board (only Head 2 Head wins count for penalties).
- Coach/admin moderation screens (later; owner can ask Claude to remove a tag meanwhile).

## Anti-goals
- A stranger being able to find, add, or see the real-name tag of a kid.
- Fake top scores from a modified phone.
- Solo play needing the internet or a player: offline / no-player solo stays exactly as today.
- Blowing through the Upstash free tier (500K commands/month).

## Privacy rules
- The **Everyone** view shows usernames only ("Golden Boot 1").
- Name tags show only to friends and to the two players in a match.
- You can only become friends with someone who sent you their link, or by choosing to add someone you just finished a match with.

## Approaches
| Approach | Trade-off | Decision |
|---|---|---|
| A. Redis sorted sets per board and period (weekly keys + all-time keys), updated when a result is saved | Ranks and "player above me" are single commands; cheap reads; same Upstash DB | **Chosen** |
| B. Store every score, compute boards on read | Flexible, but each board view scans many keys; costly on the free tier | Rejected |
| C. Move to Postgres | Better for complex queries we don't need; new service and migration | Rejected |

## Design
### Scores that count
- **Target**: hits in a valid round (same `validTarget` check as Head 2 Head). A player's board value is their best round in the period.
- **Woodwork**: shots in a finished round (`finished:true`). Board value is the fewest shots in the period. Unfinished runs don't count.
- **Head 2 Head wins**: +1 per Head 2 Head match won (any mode). Draws and losses add nothing.
- Head 2 Head Target/Woodwork rounds also count toward the Target/Woodwork boards (they are server rounds).
- Solo rounds: when a player exists and the server is reachable, starting solo Target/Woodwork asks the server for a round (`seed`, `roundId`); the round plays with that seed; the result is sent at the end. One result per round. Solo boards keep your best, so restarting just starts a fresh round (unlike Head 2 Head, where a restart counts as your go). If the start request fails or there's no player, the round plays locally exactly as today and simply doesn't count.
- The same Target board for all three coaches (coaches are cosmetic).

### Boards
- Board view returns: top 20 rows, your row (rank, value) and the row just above you; each row = username, value, and tag only if that player is your friend.
- Friends view: you + your friends ranked by the same values.
- Weeks: Monday 00:00 America/New_York; weekly data expires after 3 weeks.
- Ties: earlier score ranks higher.

### Friends
- Each player gets a friend link `/f/<code>`. Opening it (after setup if needed) makes both players friends and shows "You and Golden Boot 1 are friends".
- When a Head 2 Head match finishes, both players see **Add <name> as a friend**; one tap from either makes them friends (owner chose this over automatic, because forwarded match links can pair strangers).
- Friends screen: list of friends with tag, a **Challenge** button (pick Penalties / Target / Woodwork) and **Remove**; an **Add a friend** button that shares your friend link.
- One-tap challenge creates a match already addressed to that friend: it appears in their Head 2 Head list and badge when it's their move; no link needs texting. Only that friend can join it.

### Where it lives in the UI
- Head 2 Head card on home: add **Leaderboards** and **Friends** entries.
- Leaderboard screen: mode tabs (Target, Woodwork, Head 2 Head), the two switches, rows with rank, username, stitched tag for friends, value; your row highlighted; existing broadcast style.

## Constraints
- Same stack: static game + Vercel Functions in `api/` + Upstash Redis; Vercel Hobby function limit (12).
- Must keep working offline for single-phone modes.
- Kids' phones: boards must load fast on mobile data.

## Settled after review (builder's calls unless marked)
- **Name tags** already exist (owner decision 2026-12-09, PR #7): optional first name + last initial ("Marcus L."), letters only, bad-word filtered, removable by the player. This overrides the 2026-12-08 "no real names / no free text" rule for tags only.
- **Friend link leaks** (builder's call): a player can make a new friend link from the Friends screen, which kills the old one. Removing a friend blocks that player from re-adding you with any old link; they'd need a new link from you.
- **Farming Head 2 Head wins** (builder's call): a win only counts on the board if it's against a different player, at most 3 counted wins against the same opponent per week. Wins against a player created less than 1 hour ago don't count.
- **Existing records** (builder's call): at launch, All time boards are seeded from players' existing wins and bests; their tie-break time is the launch time.

## Left to the builder
- Exact Redis keys and API routes; how weekly keys are named; how many rows above/below to show beyond the one above you.
- Screen layouts within the existing style; copy for empty states.
