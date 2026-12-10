# Player profile and multi-device sign-in

## Why
On iPhone the Home Screen app and Safari keep separate storage. A friend's Head 2 Head link opens in Safari,
where the player isn't signed in, so the match says "This match is full". Using the player code in Safari
today signs the Home Screen app out. The owner also wants a player profile.

## Decided with the owner
- One player code that never changes. It signs the player in on another device.
- Up to 3 devices at once. A 4th sign-in signs out the oldest. Using the code no longer signs other devices out.
- Profile screen, opened by tapping your name on the Head 2 Head card:
  - Sol crest avatar (avatar picker later), name, name tag with Change/Add.
  - Head 2 Head W-L-D, vs CPU W-L (this phone), Target best (hits), Woodwork best (fewest shots), this-week rank.
  - Devices: "Signed in on N devices", Show my code, Sign out other devices, Sign out of this device.
- Sign out of this device shows the code first and asks to confirm.
- Sign out other devices does not change the code.
- Not now: all-time totals, avatar picker.

## Builder calls
- Server stores key hashes as `p.keys = [{h, at}]` (newest last, max 3). Old players with `p.kh` are read as one key.
- `p.rc` stores the code. Players made before this have no `p.rc`; Show my code gives them a new code
  (their old code keeps working).
- GET /api/player?profile=1 adds `devices`, `code`, `week: {target, wood, h2h}` (rank or null).
- POST /api/player `{action:'signout_others'}` and `{action:'signout'}`.
- "This match is full" for someone not in it adds a hint and a "Use my player code" button that signs in and reopens the match.
