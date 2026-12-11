"""Head 2 Head entry points, the Head 2 Head screen, and opening links."""
import re
from conftest import open_game, make_player

def test_links_and_list(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs)
    assert A.eval_on_selector_all('#menu .tile', 'els => els.length') == 5   # 3 solo + 2 Pass & Play
    assert not A.is_visible('#h2hPanel') and not A.is_visible('#goPen')
    A.click('#openH2H'); assert A.is_visible('#h2hPanel')
    a_name = make_player(A)
    m = A.evaluate("Online.createMatch('target','ethan').then(r => r.body.match)")
    A.evaluate("id => Online.act(id, {action:'start'}).then(() => Online.act(id, {action:'result', result:{hits:4, shots:7, score:5}}))", m['id'])

    # the creator opening their own link sees their match, not a second seat
    A.goto(f"{dev_url}/m/{m['id']}"); A.wait_for_function('window.READY===1', timeout=60000)
    A.wait_for_selector('#onMatch.on')
    assert 'Waiting for a friend' in A.text_content('#onMatch')
    assert '?m=' not in A.url
    assert A.evaluate("id => Online.getMatch(id).then(r => r.body.match.players[1])", m['id']) is None

    # a friend with no player goes through setup, then straight into the match
    B = open_game(browser, f"{dev_url}/m/{m['id']}", errs)
    B.wait_for_selector('#onName.on')
    B.click('#onName .onOpt >> nth=0'); B.click('#onNum [data-k="4"]'); B.click('#onNum [data-k="4"]'); B.click('#onNumGo')
    B.wait_for_selector('#onTag.on'); B.click('#onTagSkip'); B.wait_for_selector('#onIn.on'); B.click('#onInGo')
    B.wait_for_function("document.querySelector('#onMatch.on') || (window.G && G.S.mode === 'target' && G.S.phase !== 'menu')")
    assert B.evaluate("id => Online.getMatch(id).then(r => r.body.match.you)", m['id']) == 1

    # a third player sees it's full; unknown ids are gone
    C = open_game(browser, dev_url, errs); make_player(C)
    C.goto(f"{dev_url}/m/{m['id']}"); C.wait_for_function('window.READY===1', timeout=60000)
    C.wait_for_selector('text=This match is full.')
    C.goto(f"{dev_url}/m/ZZZZZZ"); C.wait_for_function('window.READY===1', timeout=60000)
    C.wait_for_selector("text=This match expired or doesn't exist.")

    # Head 2 Head screen: your turn first, badge counts it
    A.click('#omMenu')
    A.evaluate("Online.createMatch('wood').then(r => r.body.match)")
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hWait').textContent.includes('1 match waiting')")
    A.click('#openH2H') if not A.is_visible('#h2hWait') else None
    A.click('#h2hWait'); A.wait_for_selector('#onMatches.on')
    rows = A.eval_on_selector_all('#onMatches .onRow', 'els => els.map(e => e.textContent)')
    assert len(rows) == 2 and 'Your turn' in rows[0] and 'Woodwork' in rows[0]
    assert a_name in A.text_content('#onMatches')
    assert errs == []
