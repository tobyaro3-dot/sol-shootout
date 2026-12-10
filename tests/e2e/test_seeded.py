"""Seeded Target / Woodwork Head 2 Head rounds played in the game."""
from conftest import open_game, make_player

SHARE_STUB = "navigator.share = (d) => { (window.__shared = window.__shared || []).push(d); return Promise.resolve(); };"

def play_target_round(page):
    page.wait_for_function("G.S.mode==='target' && G.S.phase==='aimDir'", timeout=30000)
    page.evaluate("G.tapAim()")
    page.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    page.evaluate("G.TP.time=0.05")

def test_same_seed_same_round(browser, dev_url):
    vals = []
    for _ in range(2):
        p = open_game(browser, dev_url)
        p.evaluate("G.start('target', {id:'T', mode:'target', seed:42})")
        t = p.evaluate("G.TP.t")
        p.evaluate("G.goMenu(); G.start('wood', {id:'W', mode:'wood', seed:99})")
        winds = p.evaluate("[0,1,2].map(() => (G.newWind(), G.WD.wind))")
        vals.append((t, winds))
        p.evaluate("G.goMenu(); G.start('target')")
        assert p.evaluate("G.S.rand === Math.random && G.S.online === null")
    assert vals[0] == vals[1]

def test_target_head2head_end_to_end(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs, init=SHARE_STUB); a_name = make_player(A)
    A.evaluate("OnlineUI.createAndPlay('target', 'ethan')")
    play_target_round(A)
    A.wait_for_selector('#onMatch.on'); assert 'Score sent' in A.text_content('#onMatch')
    # the share sheet opens by itself after your go, and the big yellow button is right under the message
    A.wait_for_function('(window.__shared || []).length === 1')
    assert A.evaluate("!document.getElementById('omShare').classList.contains('ghost')")
    assert A.evaluate("document.getElementById('omShare').compareDocumentPosition(document.getElementById('omVs')) & Node.DOCUMENT_POSITION_FOLLOWING")
    assert A.text_content('#omShare') == 'Send to a friend'
    A.click('#omShare')
    shared = A.evaluate('window.__shared')
    assert len(shared) == 2 and "I bet you can't beat me Head 2 Head in Sol SC Shootout" in shared[0]['text'] and '/m/' in shared[0]['url']
    link = shared[0]['url'].replace('http://127.0.0.1:8124', '')

    B = open_game(browser, dev_url, errs); make_player(B)
    B.goto(dev_url + link)
    play_target_round(B)
    B.wait_for_selector('#onMatch.on')
    txt = B.text_content('#onMatch')
    assert any(t in txt for t in ['You win!', 'You lose', 'Draw']) and a_name in txt
    ra = A.evaluate("Online.me().then(r => r.body.player)"); rb = B.evaluate("Online.me().then(r => r.body.player)")
    assert ra['w'] + ra['l'] + ra['d'] == 1 and rb['w'] + rb['l'] + rb['d'] == 1
    assert errs == []

def test_score_retry_when_offline(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("OnlineUI.createAndPlay('target', 'colin')")
    A.wait_for_function("G.S.mode==='target' && G.S.phase==='aimDir'", timeout=30000)
    fail = lambda route: route.continue_(headers={**route.request.headers, 'x-test-fail': '1'})
    A.route('**/api/**', fail)
    play_target_round(A)
    A.wait_for_selector("text=Can't send your score. Check your connection.")
    A.unroute('**/api/**', fail)
    A.click('#omRetry')
    A.wait_for_selector('text=Score sent')
    assert errs == []
