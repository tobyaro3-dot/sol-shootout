"""Home screen: Play solo + Head 2 Head panel; solo mode screens are solo-only."""
from conftest import open_game, make_player

YELLOW = 'rgb(229, 218, 26)'

def test_panel_without_a_player_and_solo_screens_are_solo_only(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    assert A.is_visible('#h2hPanel')
    assert 'Make your player to play your friends' in A.text_content('#h2hPanel')
    assert A.evaluate("getComputedStyle(document.getElementById('goPen')).backgroundColor") != YELLOW
    assert A.evaluate("getComputedStyle(document.getElementById('h2hPanel')).backgroundColor") == YELLOW
    for sel in ['#onPen', '#onWood', '#onTp', '#matchesBtn']:
        assert A.query_selector(sel) is None, sel
    A.click('#h2hMake'); A.wait_for_selector('#onName.on')
    assert errs == []

def test_panel_record_waiting_and_challenge_picker(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); name = make_player(A)
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hName').textContent.length > 0")
    assert A.text_content('#h2hName') == name
    assert [A.text_content(s) for s in ['#h2hW', '#h2hL', '#h2hD']] == ['0', '0', '0']
    assert 'No matches waiting' in A.text_content('#h2hWait')

    A.evaluate("Online.createMatch('wood')")
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hWait').textContent.includes('1 match waiting for you')")
    A.click('#h2hWait'); A.wait_for_selector('#onMatches.on')
    A.click('#onListBack'); A.wait_for_selector('#menu.on')

    assert not A.is_visible('#h2hPick')
    A.click('#h2hGo'); A.wait_for_selector('#h2hPick', state='visible')
    assert A.eval_on_selector_all('#h2hPick [data-mode]', 'els => els.map(e => e.dataset.mode)') == ['pen', 'target', 'wood']
    A.click('#h2hPick [data-mode="target"]'); A.wait_for_selector('#tpSel.on')
    assert A.text_content('#tpSel .kick') == 'Head 2 Head'
    A.wait_for_function("[...document.querySelectorAll('#coaches .cb')].every(e => e.textContent === 'Send challenge')")
    A.click('#tpBack'); A.wait_for_selector('#menu.on')
    A.click('#goTp'); A.wait_for_selector('#tpSel.on')
    assert A.text_content('#tpSel .kick') == 'Mode'
    assert not any(t == 'Send challenge' for t in A.eval_on_selector_all('#coaches .cb', 'els => els.map(e => e.textContent)'))
    A.click('#tpBack'); A.wait_for_selector('#menu.on')
    A.click('#h2hGo'); A.click('#h2hPick [data-mode="target"]'); A.wait_for_selector('#tpSel.on')
    A.click('#coaches [data-coach="ethan"]')
    A.wait_for_function("G.S.mode==='target' && G.S.online && G.S.phase==='aimDir'", timeout=30000)
    assert errs == []
