# Home screen redesign: Solo + Head 2 Head

Date: 2026-12-08 · Owner: Alexander Arogundade · Status: approved (mockup approved in chat; owner handed all design calls to the builder)

## Why
The owner found the menus dull and unclear: nothing showed which part of the screen is for playing alone and which is for Head 2 Head, and Head 2 Head was a different control on every mode screen (an extra button on Penalties and Woodwork, a toggle on Target). Kids should answer one question per screen: first "alone or vs a friend?", then "which game?".

## Goals
- Home screen split into two clearly colored sections: **Play solo** (navy) and **Head 2 Head** (yellow).
- Head 2 Head lives in one place: a yellow panel on the home screen showing the player, their W–L–D record, matches waiting, and a **Challenge a friend** button that opens a 3-game picker.
- Solo mode screens go back to solo-only (no Head 2 Head buttons/toggle). 2 players on 1 phone stays where it is.
- "EA level" polish within the existing broadcast style.

## Non-goals
- Changing gameplay, the game HUD, or the in-game screens.
- Phase 2 groups/leaderboards.

## Approaches
| Approach | Trade-off | Decision |
|---|---|---|
| A. Solo / Head 2 Head switch inside each mode screen | Keeps home unchanged; Head 2 Head stays one screen deep and easy to miss; two decisions on one screen | Rejected |
| B. Home screen split with a Head 2 Head panel | One decision per screen; "Your turn" visible on open; solo screens untouched | **Chosen** |

## Design (builder's calls)
- **Tokens:** existing palette (navy `#09202D`, deep `#061520`, panel `#123247`, sol yellow `#E5DA1A`, sea `#7ECAC9`, sand `#ECE5DD`), existing type (Barlow Condensed italic display, Barlow body), existing cut-corner shape.
- **The one bold element:** the Head 2 Head panel, styled like a matchday scoreboard card: yellow, cut corner, player name in display type, record as three big scoreboard numerals (W / L / D), a navy "N matches waiting" strip with a pulsing dot, and a navy **Challenge a friend** button. Everything else stays quiet.
- **Hierarchy change:** the Penalties tile turns navy (it was yellow) so yellow means one thing on the home screen: Head 2 Head.
- **Panel states:** no player → "Make your player to play your friends" + "Make my player"; player, 0 waiting → "No matches waiting" + "Your matches"; player, N waiting → "N matches waiting for you"; server unreachable → panel still shows, Challenge shows the existing "Can't reach the game server…" toast.
- **Challenge picker:** tapping Challenge a friend expands Penalties / Target / Woodwork in the panel. Target opens the coach picker in Head 2 Head mode (kicker reads "Head 2 Head", coach cards read "Send challenge"), then plays.
- **Removed:** the Head 2 Head buttons on the Penalties and Woodwork screens, the Target toggle, and the separate "Head 2 Head" home link (the panel replaces it).
- **Motion:** only the pulsing dot when matches are waiting, and the picker expanding on tap. Respects reduced motion.
- **Quality floor:** tap targets ≥ 44px, readable contrast on yellow (navy text), works at 360–430px widths.

## Left to the builder
Exact spacing, copy for secondary lines, icon shapes.
