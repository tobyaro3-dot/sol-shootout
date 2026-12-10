"""Turn-by-turn Head 2 Head penalties played in the game on two phones."""
import json
from conftest import open_game, make_player

GOAL = (-2.3, 0.36)   # scores unless the keeper dives left
MISS = (4.2, 0.30)    # wide

def shoot(page, xp, double=False):
    page.wait_for_function("G.S.mode==='online' && G.S.phase==='aimDir'", timeout=30000)
    page.evaluate("G.tapAim()")
    page.evaluate(f"G.S.x={xp[0]};G.S.p={xp[1]};G.tapAim();" + ("G.tapAim();" if double else ""))
    page.wait_for_selector('#onMatch.on', timeout=30000)

def keep(page, key):
    page.wait_for_function("G.S.mode==='online' && G.S.phase==='keep'", timeout=30000)
    page.keyboard.press(key)

def test_penalties_head2head(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs); a_name = make_player(A)
    B = open_game(browser, dev_url, errs); b_name = make_player(B)
    shots = []
    A.on('request', lambda r: shots.append(r) if r.method == 'POST' and '"shot"' in (r.post_data or '') else None)

    A.evaluate("OnlineUI.createAndPlay('pen')")
    shoot(A, GOAL, double=True)
    assert 'Shot sent' in A.text_content('#onMatch')
    assert len(shots) == 1
    mid = A.evaluate("G.S.online.id")

    seen = []
    B.on('response', lambda r: seen.append(r) if '/api/' in r.url else None)
    B.goto(f"{dev_url}/m/{mid}"); B.wait_for_function('window.READY===1', timeout=60000)
    B.wait_for_function("G.S.mode==='online' && G.S.phase==='keep'", timeout=30000)
    assert "in goal" in B.text_content('#hint')
    words = a_name.split(); short = words[0][0] + words[1][0] + words[-1]
    assert B.text_content('#n0') == short and B.text_content('#n1') == 'You'
    for r in seen:
        assert '-2.3' not in r.text()
    keep(B, 'ArrowRight')           # wrong way: A scores
    shoot(B, MISS)                  # B misses
    B.click('#omMenu')

    A.click('#omMenu'); A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hWait').textContent.includes('1 match waiting')")

    def a_turn():
        A.evaluate(f"OnlineUI.openMatch('{mid}')"); keep(A, 'ArrowLeft')
    def b_turn():
        B.evaluate(f"OnlineUI.openMatch('{mid}')"); keep(B, 'ArrowRight')

    A.evaluate("window.__shared = []; navigator.share = d => { window.__shared.push(d); return Promise.resolve(); }; 0")
    for i in range(2):
        a_turn(); shoot(A, GOAL)
        if i == 0:
            A.wait_for_function('window.__shared.length === 1')
            assert "It's your turn" in A.evaluate('window.__shared[0].text')
            assert A.text_content('#omShare') == f"Tell {b_name} it's their turn"
            assert A.evaluate("!document.getElementById('omShare').classList.contains('ghost')")
        b_turn(); shoot(B, MISS)
    a_turn()                        # resolves B's 3rd miss: 3-0 after three each, A wins
    A.wait_for_selector('#onMatch.on', timeout=30000)
    assert 'You win!' in A.text_content('#onMatch')
    B.evaluate(f"OnlineUI.openMatch('{mid}')"); B.wait_for_selector('#onMatch.on')
    assert 'You lose' in B.text_content('#onMatch')
    ra = A.evaluate("Online.me().then(r => r.body.player)"); rb = B.evaluate("Online.me().then(r => r.body.player)")
    assert (ra['w'], rb['l']) == (1, 1)
    A.click('#omList'); A.wait_for_selector('#onMatches.on')
    card = A.text_content('#onCard')
    assert a_name in card and '1–0–0' in card
    assert errs == []


def test_replay_of_your_last_shot(browser, dev_url):
    """GamePigeon style: opening your turn first replays your last shot against your friend's real dive."""
    errs = []
    A = open_game(browser, dev_url, errs); make_player(A)
    B = open_game(browser, dev_url, errs); make_player(B)
    A.evaluate("OnlineUI.createAndPlay('pen')"); shoot(A, GOAL)
    mid = A.evaluate("G.S.online.id")
    B.evaluate(f"OnlineUI.openMatch('{mid}')")
    B.wait_for_function("G.S.mode==='online' && G.S.phase==='keep'", timeout=30000)
    assert B.evaluate("G.S.replays") == 0                  # B never shot: nothing to replay
    keep(B, 'ArrowRight'); shoot(B, MISS)                    # A's shot goes in, B shoots wide

    # A opens: watches the replay of the goal, then dives on B's shot
    A.click('#omMenu')
    A.evaluate(f"OnlineUI.openMatch('{mid}')")
    A.wait_for_selector('#rpBar.on', timeout=30000)
    assert 'Replay' in A.text_content('#rpBar')
    assert A.evaluate("G.S.turn === G.S.online.me")        # from the shooter's side
    assert A.evaluate("G.S.k[0].length") == 0              # the score waits for the replay
    A.wait_for_function("G.S.mode==='online' && G.S.phase==='keep'", timeout=30000)
    A.wait_for_selector('#rpBar', state='hidden', timeout=2000)
    assert A.evaluate("G.S.k[0]") == [True]
    assert A.evaluate("G.S.replays") == 1

    # seen once: opening again goes straight to the dive
    A.click('#omMenu') if A.is_visible('#omMenu') else None
    A.evaluate("G.goMenu()"); A.evaluate(f"OnlineUI.openMatch('{mid}')")
    A.wait_for_function("G.S.mode==='online' && G.S.phase==='keep'", timeout=30000)
    assert A.evaluate("G.S.replays") == 1
    keep(A, 'ArrowLeft'); shoot(A, GOAL)

    # B skips the replay of their miss
    B.click('#omMenu'); B.evaluate(f"OnlineUI.openMatch('{mid}')")
    B.wait_for_selector('#rpBar.on', timeout=30000)
    B.click('#rpSkip')
    B.wait_for_function("G.S.mode==='online' && G.S.phase==='keep'", timeout=5000)
    B.wait_for_selector('#rpBar', state='hidden', timeout=2000)
    assert B.evaluate("G.S.k") == [[True], [False]]
    assert errs == []
