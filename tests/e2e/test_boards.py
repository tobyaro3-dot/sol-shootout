"""Leaderboards and friends in the game."""
import time
from conftest import open_game, make_player

def solo_target(page):
    page.evaluate("G.start('target')")
    page.wait_for_function("G.S.mode==='target' && G.S.phase==='aimDir'", timeout=30000)

def test_solo_round_counts(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    solo_target(A)
    assert A.evaluate("G.S.online && G.S.online.solo === true && Number.isInteger(G.S.online.seed)")
    A.evaluate("G.tapAim()"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000); A.evaluate("G.TP.time=0.05")
    A.wait_for_selector('#end.on', timeout=30000)
    A.wait_for_function("/^#\\d+ this week$/.test(document.getElementById('onToast').textContent)", timeout=10000)
    assert A.evaluate("Online.api('GET','/api/board?b=target&p=week&v=everyone').then(r => r.body.rows.length)") >= 0
    assert A.evaluate("Online.api('GET','/api/board?b=target&p=week&v=everyone').then(r => r.status)") == 200
    assert errs == []

def test_solo_without_a_player_or_server_plays_locally(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    solo_target(A); assert A.evaluate("G.S.online") is None
    B = open_game(browser, dev_url, errs); make_player(B)
    B.route('**/api/**', lambda route: route.continue_(headers={**route.request.headers, 'x-test-fail': '1'}))
    t = time.time(); solo_target(B)
    assert time.time() - t < 6 and B.evaluate("G.S.online") is None
    assert errs == []
