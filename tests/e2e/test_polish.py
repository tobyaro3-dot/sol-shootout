"""Small polish: a 'Getting your round' note while a solo round starts; your own leaderboard row has your name."""
from conftest import open_game, make_player

def test_getting_your_round_message(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("Online.round = () => new Promise(r => setTimeout(() => r({ok:false}), 1500)); 0")
    A.evaluate("G.start('target')")
    A.wait_for_selector('#grBar.on', timeout=3000)
    assert 'Getting your round' in A.text_content('#grBar')
    A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    A.wait_for_selector('#grBar', state='hidden', timeout=3000)
    assert errs == []

def test_quick_round_shows_no_message(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("window.__seen = false; new MutationObserver(() => { if (document.querySelector('#grBar.on')) window.__seen = true }).observe(document.body, {subtree:true, attributes:true}); 0")
    A.evaluate("G.start('target')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert A.evaluate("window.__seen") is False
    assert errs == []
