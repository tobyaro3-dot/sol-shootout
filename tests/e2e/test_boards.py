"""Leaderboards and friends in the game."""
import time
from conftest import open_game, make_player

def solo_target(page):
    page.evaluate("G.start('target')")
    page.wait_for_function("G.S.mode==='target' && G.S.phase==='aimDir'", timeout=30000)

def test_solo_round_counts(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    # one quick shot may miss, and a 0-hit round doesn't count, so make sure it lands
    A.evaluate("(() => { const f = Online.roundResult; Online.roundResult = (id, r) => f(id, {...r, hits: Math.max(1, r.hits), score: Math.max(1, r.score), shots: Math.max(1, r.shots)}) })()")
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

def post_round(page, hits):
    page.evaluate("h => Online.round('target','ethan').then(r => Online.roundResult(r.body.round.id, {hits:h, shots:h, score:h}))", hits)

def test_board_screen(browser, dev_url):
    errs = []
    B = open_game(browser, dev_url, errs); make_player(B); post_round(B, 5)
    C = open_game(browser, dev_url, errs); make_player(C); post_round(C, 7)
    A = open_game(browser, dev_url, errs); make_player(A); post_round(A, 3)
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_selector('#h2hBoards', state='attached')
    A.evaluate("document.getElementById('h2hBoards').click()")
    A.wait_for_selector('#lbScreen.on')
    rows = lambda: A.eval_on_selector_all('#lbRows .lbRow', 'els => els.map(e => [e.querySelector(".lbV").textContent, e.classList.contains("me")])')
    A.wait_for_function("document.querySelectorAll('#lbRows .lbRow').length >= 3")
    r = rows(); assert r[0][0] == '7 hits' and any(me for _, me in r)
    A.click('#lbScreen [data-p="all"]'); A.wait_for_function("document.querySelector('#lbScreen [data-p=\"all\"]').getAttribute('aria-pressed') === 'true'")
    assert any(me for _, me in rows())
    A.click('#lbScreen [data-v="friends"]'); A.wait_for_function("document.querySelectorAll('#lbRows .lbRow').length === 1")
    assert rows() == [['3 hits', True]]
    A.click('#lbScreen [data-b="wood"]')
    A.wait_for_function("document.getElementById('lbRows').textContent.includes('No scores yet. Play a round to get on the board.')")
    A.click('#lbBack'); A.wait_for_selector('#menu.on')
    assert errs == []

SHARE = "window.__shared=[]; navigator.share = d => { window.__shared.push(d); return Promise.resolve(); };"

def test_friends_flow(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs, init=SHARE); a_name = make_player(A)
    A.evaluate("Online.api('POST','/api/player',{action:'tag',first:'Marcus',initial:'L'})")
    A.evaluate("OnlineUI.refreshBadge(true)"); A.wait_for_selector('#h2hFriends', state='attached')
    A.evaluate("document.getElementById('h2hFriends').click()"); A.wait_for_selector('#frScreen.on')
    A.click('#frAdd'); A.wait_for_function('window.__shared.length === 1')
    link = A.evaluate('window.__shared[0].url'); assert '/f/' in link and 'Add me on Sol SC Shootout' in A.evaluate('window.__shared[0].text')
    path = link.replace('http://127.0.0.1:8124', '')

    # own link
    A.goto(dev_url + path); A.wait_for_function('window.READY===1', timeout=60000)
    A.wait_for_function("document.getElementById('onToast').textContent === \"That's your own friend link\"")

    # a new kid opens it: setup, then friends
    B = open_game(browser, dev_url + path, errs)
    B.wait_for_selector('#onName.on'); B.click('#onName .onOpt >> nth=0')
    B.click('#onNum [data-k="5"]'); B.click('#onNum [data-k="8"]'); B.click('#onNumGo')
    B.wait_for_selector('#onTag.on'); B.click('#onTagSkip'); B.wait_for_selector('#onIn.on'); B.click('#onInGo')
    B.wait_for_function(f"document.getElementById('onToast').textContent === 'You and {a_name} are friends'")
    B.evaluate("Boards.openFriends()"); B.wait_for_selector('#frScreen.on')
    B.wait_for_function("document.querySelectorAll('#frList .frRow').length === 1")
    assert 'Marcus L.' in B.text_content('#frList')

    # challenge from the friends list: shows up on A's phone with no link
    B.click('#frList .frChal'); B.wait_for_selector('#frPick', state='visible')
    B.click('#frPick [data-mode="wood"]')
    B.wait_for_function("G.S.mode==='wood' && G.S.online && !G.S.online.solo", timeout=30000)
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hWait').textContent.includes('1 match waiting')")

    # add a friend after a finished match
    C = open_game(browser, dev_url, errs); make_player(C)
    mid = A.evaluate("Online.createMatch('wood').then(r => r.body.match.id)")
    A.evaluate(f"Online.act('{mid}',{{action:'start'}}).then(() => Online.act('{mid}',{{action:'result',result:{{finished:true,prog:3,shots:4}}}}))")
    C.evaluate(f"Online.act('{mid}',{{action:'join'}}).then(() => Online.act('{mid}',{{action:'start'}})).then(() => Online.act('{mid}',{{action:'result',result:{{finished:true,prog:3,shots:6}}}}))")
    C.evaluate(f"OnlineUI.openMatch('{mid}')"); C.wait_for_selector('#onMatch.on')
    assert C.text_content('#omFriend') == f'Add {a_name} as a friend'
    C.click('#omFriend'); C.wait_for_function(f"document.getElementById('omFriend').textContent === 'Waiting for {a_name} to add you too'")
    A.evaluate(f"OnlineUI.openMatch('{mid}')"); A.wait_for_selector('#onMatch.on')
    assert 'added you. Add them back' in A.text_content('#omFriend')
    A.click('#omFriend'); A.wait_for_function("document.getElementById('omFriend').textContent === \"You're friends\"")
    assert errs == []
