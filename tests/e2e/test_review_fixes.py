"""Fixes from the final review: no replaying a seeded round, waiting for the players to load, the Target toggle."""
from conftest import open_game, make_player

def test_no_replays_of_a_seeded_round(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("OnlineUI.createAndPlay('target', 'ethan')")
    A.wait_for_function("G.S.mode==='target' && G.S.phase==='aimDir'", timeout=30000)
    assert A.evaluate("document.getElementById('pRestart').hidden") is True
    mid = A.evaluate("G.S.online.id")
    A.reload(wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    A.evaluate(f"OnlineUI.openMatch('{mid}')")
    A.wait_for_selector('#onMatch.on')
    assert 'already started' in A.text_content('#onMatch')
    assert A.evaluate(f"Online.getMatch('{mid}').then(r => r.body.match.results[0].hits)") == 0
    A.evaluate("OnlineUI.backHome(); G.start('target')")
    assert A.evaluate("document.getElementById('pRestart').hidden") is False
    assert errs == []

def test_waits_for_players_to_load(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("G.S.ready=false; window.READY=0; OnlineUI.createAndPlay('wood')")
    A.wait_for_timeout(1500)
    assert A.evaluate("G.S.mode") != 'wood'
    A.evaluate("G.S.ready=true; window.READY=1")
    A.wait_for_function("G.S.mode==='wood' && G.S.phase==='aimDir'", timeout=30000)
    assert errs == []

def test_target_toggle_resets(browser, dev_url):
    A = open_game(browser, dev_url)
    A.click('#goTp'); A.wait_for_selector('#tpSel.on')
    A.click('#onTp'); assert A.get_attribute('#onTp', 'aria-pressed') == 'true'
    A.click('#tpBack'); A.click('#goTp'); A.wait_for_selector('#tpSel.on')
    assert A.get_attribute('#onTp', 'aria-pressed') == 'false'

def test_setup_covers_the_menu_and_badge_hides_at_zero(browser, dev_url):
    A = open_game(browser, dev_url)
    assert A.is_hidden('#mBadge')
    A.evaluate("void OnlineUI.ensurePlayer()"); A.wait_for_selector('#onName.on')
    assert A.is_hidden('#menu')
    A.click('#onName .onBack')
    A.wait_for_selector('#menu', state='visible')
