"""Home screen: Play solo + Head 2 Head panel; solo mode screens are solo-only."""
from conftest import open_game, make_player

YELLOW = 'rgb(229, 218, 26)'

def test_panel_without_a_player_and_solo_screens_are_solo_only(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    # closed: just two big buttons
    assert A.is_visible('#openSolo') and A.is_visible('#openH2H')
    assert not A.is_visible('#h2hPanel') and not A.is_visible('#goPen')
    assert 'Make your player' in A.text_content('#openH2H')
    A.click('#openSolo'); assert A.is_visible('#goPen') and A.is_visible('#mrBox') and not A.is_visible('#h2hPanel')
    A.click('#openH2H'); assert A.is_visible('#h2hPanel') and not A.is_visible('#goPen')
    A.click('#openH2H'); assert not A.is_visible('#h2hPanel')
    A.click('#openSolo')
    assert 'Make your player to play your friends' in A.text_content('#h2hPanel')
    assert A.evaluate("getComputedStyle(document.getElementById('goPen')).backgroundColor") != YELLOW
    A.click('#openH2H')
    assert A.evaluate("getComputedStyle(document.getElementById('h2hPanel')).backgroundColor") == YELLOW
    for sel in ['#onPen', '#onWood', '#onTp', '#matchesBtn']:
        assert A.query_selector(sel) is None, sel
    A.click('#h2hMake'); A.wait_for_selector('#onName.on')
    assert errs == []

def test_panel_record_waiting_and_challenge_picker(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); name = make_player(A)
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hName').textContent.length > 0")
    A.click('#openH2H')
    assert A.text_content('#h2hName') == name
    assert [A.text_content(s) for s in ['#h2hW', '#h2hL', '#h2hD']] == ['0', '0', '0']
    assert 'No matches waiting' in A.text_content('#h2hWait')

    A.evaluate("Online.createMatch('wood')")
    A.evaluate("OnlineUI.refreshBadge(true)")
    A.wait_for_function("document.getElementById('h2hWait').textContent.includes('1 match waiting for you')")
    assert '1 match waiting for you' in A.text_content('#openH2H')
    A.click('#h2hWait'); A.wait_for_selector('#onMatches.on')
    A.click('#onListBack'); A.wait_for_selector('#menu.on')

    assert not A.is_visible('#h2hPick')
    A.click('#h2hGo'); A.wait_for_selector('#h2hPick', state='visible')
    assert A.eval_on_selector_all('#h2hPick [data-mode]', 'els => els.map(e => e.dataset.mode)') == ['pen', 'target', 'wood']
    A.click('#h2hPick [data-mode="target"]'); A.wait_for_selector('#tpSel.on')
    assert A.text_content('#tpSel .kick') == 'Head 2 Head'
    A.wait_for_function("[...document.querySelectorAll('#coaches .cb')].every(e => e.textContent === 'Send challenge')")
    A.click('#tpBack'); A.wait_for_selector('#menu.on')
    A.click('#openSolo'); A.click('#goTp'); A.wait_for_selector('#tpSel.on')
    assert A.text_content('#tpSel .kick') == 'Mode'
    assert not any(t == 'Send challenge' for t in A.eval_on_selector_all('#coaches .cb', 'els => els.map(e => e.textContent)'))
    A.click('#tpBack'); A.wait_for_selector('#menu.on')
    A.click('#openH2H'); A.click('#h2hGo'); A.click('#h2hPick [data-mode="target"]'); A.wait_for_selector('#tpSel.on')
    A.click('#coaches [data-coach="ethan"]')
    A.wait_for_function("G.S.mode==='target' && G.S.online && G.S.phase==='aimDir'", timeout=30000)
    assert errs == []

def test_share_text_dare_then_nudge(browser, dev_url):
    A = open_game(browser, dev_url, [])
    make_player(A)
    v = A.evaluate("Online.createMatch('wood').then(r => r.body.match)")
    A.evaluate("v => OnlineUI.showCard(v)", v)
    assert A.text_content('#omShare') == 'Send to a friend'
    dare = A.evaluate("v => { let t; Online.share = (u, x) => { t = x; return 'shared' }; return OnlineUI.shareMatch(v).then(() => t) }", v)
    assert dare.startswith("I bet you can't beat me Head 2 Head")
    v2 = dict(v); v2['players'] = [v['players'][0], {'name': 'Swift Hat Trick 9'}]; v2['yourTurn'] = False
    A.evaluate("v => OnlineUI.showCard(v)", v2)
    assert A.is_visible('#omShare') and A.text_content('#omShare') == "Tell Swift Hat Trick 9 it's their turn"
    nudge = A.evaluate("v => { let t; Online.share = (u, x) => { t = x; return 'shared' }; return OnlineUI.shareMatch(v).then(() => t) }", v2)
    assert nudge.startswith("It's your turn in our H2H")


def test_name_on_one_line_on_the_head_2_head_card(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    A.set_viewport_size({'width': 390, 'height': 844})
    r = A.evaluate("Online.createPlayer('Lightning', 'Volley', 93)"); assert r['ok']
    A.evaluate("Online.api('POST','/api/player',{action:'tag',first:'Tobi',initial:'A'})")
    A.evaluate("G.goMenu()"); A.wait_for_selector('#menu.on')
    A.evaluate("OnlineUI.openDrawer('openH2H')"); A.wait_for_selector('#h2hName .h2hNm')
    A.wait_for_timeout(300)
    box = A.evaluate("(() => { const e = document.querySelector('#h2hName .h2hNm'); return {h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).fontSize), sw: e.scrollWidth, cw: e.clientWidth} })()")
    assert box['h'] < box['lh'] * 1.6                       # a single line
    assert box['sw'] <= box['cw'] + 1                        # the whole name fits, nothing cut off
    assert A.text_content('#h2hName .h2hNm').strip() == 'Lightning Volley 93'
    assert errs == []


def tap_mode(A, sel):
    """tap a home tile; the first time, a How to play screen comes first"""
    A.click(sel)
    try: A.wait_for_selector('#how.on', timeout=1500); A.click('#howGo')
    except Exception: pass


def test_three_cards_solo_pass_and_play_head_2_head(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("document.querySelectorAll('.ov.on').forEach(o => o.classList.remove('on')); G.goMenu()"); A.wait_for_selector('#menu.on')
    assert [t.strip() for t in A.eval_on_selector_all('#menu .drwHead .dT', 'e => e.map(x => x.textContent)')] == ['Play solo', 'Pass & Play', 'Head 2 Head']
    # Play solo: straight into vs CPU penalties and solo Woodwork, no two-player choice
    A.evaluate("OnlineUI.openDrawer('openSolo')"); tap_mode(A, '#goPen')
    A.wait_for_function("G.S.mode === 'cpu' && G.S.phase !== 'menu'", timeout=30000)
    A.evaluate("document.querySelectorAll('.ov.on').forEach(o => o.classList.remove('on')); G.goMenu()"); A.wait_for_selector('#menu.on')
    A.evaluate("OnlineUI.openDrawer('openSolo')"); tap_mode(A, '#goWood')
    A.wait_for_function("G.S.mode === 'wood' && G.S.phase !== 'menu'", timeout=30000)
    assert A.evaluate("G.WD.pvp") is False
    # Pass & Play: two players on one phone
    A.evaluate("document.querySelectorAll('.ov.on').forEach(o => o.classList.remove('on')); G.goMenu()"); A.wait_for_selector('#menu.on')
    A.evaluate("OnlineUI.openDrawer('openPass')"); assert A.is_visible('#goPenPvp') and A.is_visible('#goWoodDuo') and not A.is_visible('#goPen')
    tap_mode(A, '#goPenPvp'); A.wait_for_function("G.S.mode === 'pvp' && G.S.phase !== 'menu'", timeout=30000)
    A.evaluate("document.querySelectorAll('.ov.on').forEach(o => o.classList.remove('on')); G.goMenu()"); A.wait_for_selector('#menu.on')
    A.evaluate("OnlineUI.openDrawer('openPass')"); tap_mode(A, '#goWoodDuo')
    A.wait_for_function("G.S.mode === 'wood' && G.S.phase !== 'menu'", timeout=30000)
    assert A.evaluate("G.WD.pvp") is True
    assert errs == []


def test_play_solo_subtitle(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("G.goMenu()"); A.wait_for_selector('#menu.on')
    assert A.text_content('#soloHint').strip() == '3 game modes vs CPU'
    assert errs == []


def test_head_2_head_card_has_no_record(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("G.goMenu()"); A.wait_for_selector('#menu.on')
    A.wait_for_function("document.getElementById('h2hHint').textContent.trim() !== 'Make your player'", timeout=10000)
    assert A.text_content('#h2hHint').strip() == 'Challenge a friend'
    assert errs == []
