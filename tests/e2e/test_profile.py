"""Player profile: tap your name, see your stats and code, and manage the devices you're signed in on."""
import itertools
from conftest import open_game

_n = itertools.count(1)

def new_player(page):
    i = next(_n)
    r = page.evaluate("([n]) => Online.createPlayer('Fearless', 'Keeper', n)", [i])
    assert r['ok'], r
    return r['body']['player']['name'], r['body']['recovery']

def home(page):
    page.evaluate("G.goMenu()"); page.wait_for_selector('#menu.on')
    page.evaluate("OnlineUI.openDrawer('openH2H')")

def open_profile(page):
    home(page)
    page.wait_for_selector('#h2hName:not(:empty)')
    page.click('#h2hName'); page.wait_for_selector('#pfScreen.on')
    page.wait_for_selector('#pfDev:not(:empty)')

def test_profile_shows_stats_and_code(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("localStorage.setItem('solShootRec', JSON.stringify({w:2,l:1,streak:0,best:2}))")
    name, code = new_player(A)
    open_profile(A)
    assert A.text_content('#pfName').strip().startswith(name)
    assert A.text_content('#pfH2H').strip() == '0W · 0L · 0D'
    assert A.text_content('#pfCpu').strip() == '2W · 1Lthis phone'      # vs CPU is kept on this phone only
    assert A.text_content('#pfDev').strip() == 'Signed in on 1 device'
    assert A.is_hidden('#pfOthers')                          # nothing to sign out yet
    assert A.is_hidden('#pfCode')
    A.click('#pfShow'); A.wait_for_selector('#pfCode:not([hidden])')
    assert A.text_content('#pfCodeBig').strip() == code
    A.click('#pfBack'); A.wait_for_selector('#menu.on')
    assert errs == []

def test_second_device_and_sign_out_others(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); B = open_game(browser, dev_url, errs)
    name, code = new_player(A)
    r = B.evaluate("c => Online.recover(c)", code); assert r['ok']
    assert A.evaluate("Online.me().then(r => r.status)") == 200     # the first device is still signed in
    open_profile(B)
    assert B.text_content('#pfDev').strip() == 'Signed in on 2 devices'
    B.click('#pfOthers'); B.wait_for_selector('#pfAsk:not([hidden])')
    assert 'other device' in B.text_content('#pfAskT')
    B.click('#pfYes'); B.wait_for_function("document.getElementById('pfDev').textContent.trim() === 'Signed in on 1 device'")
    assert A.evaluate("Online.me().then(r => r.status)") == 401
    assert B.evaluate("Online.me().then(r => r.status)") == 200
    assert errs == []

def test_sign_out_this_device_shows_code_first(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    name, code = new_player(A)
    open_profile(A)
    A.click('#pfOut'); A.wait_for_selector('#pfAsk:not([hidden])')
    assert code in A.text_content('#pfAsk')                  # the code is right there before you confirm
    A.click('#pfNo'); A.wait_for_selector('#pfAsk', state='hidden')
    assert A.evaluate("Online.hasPlayer()") is True
    A.click('#pfOut'); A.click('#pfYes')
    A.wait_for_selector('#menu.on')
    A.wait_for_selector('#h2hMake:not([hidden])')
    assert A.evaluate("Online.hasPlayer()") is False
    assert errs == []

def test_full_match_offers_your_player_code(browser, dev_url):
    """Your friend's link opened somewhere you're signed in as someone else (like Safari): use your code there."""
    errs = []
    me_home = open_game(browser, dev_url, errs); friend = open_game(browser, dev_url, errs); safari = open_game(browser, dev_url, errs)
    _, code = new_player(me_home); new_player(friend); new_player(safari)
    mid = friend.evaluate("Online.createMatch('wood').then(r => r.body.match.id)")
    me_home.evaluate(f"Online.act('{mid}', {{action:'join'}})")
    safari.evaluate(f"OnlineUI.openMatch('{mid}')")
    safari.wait_for_selector('#onMatch.on')
    assert safari.text_content('#omT').strip() == 'This match is full.'
    assert 'player code' in safari.text_content('#omS')
    safari.click('#omCode'); safari.wait_for_selector('#onRecover.on')
    safari.fill('#onCode', code); safari.click('#onCodeGo')
    safari.wait_for_function("G.S.mode==='wood' || (document.querySelector('#onMatch.on') && document.getElementById('omT').textContent !== 'This match is full.')", timeout=30000)
    assert safari.evaluate(f"Online.getMatch('{mid}').then(r => r.body.match.you)") == 1
    assert me_home.evaluate("Online.me().then(r => r.status)") == 200   # the Home Screen app stays signed in
    assert errs == []

def test_add_tag_from_profile_comes_back_to_profile(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    new_player(A); open_profile(A)
    assert A.text_content('#pfTagBtn').strip() == '+ Add name tag'
    A.click('#pfTagBtn'); A.wait_for_selector('#onTag.on')
    assert A.text_content('#onTagSkip').strip() == 'Not now'
    A.click('#onTagSkip'); A.wait_for_selector('#pfScreen.on')
    A.click('#pfTagBtn'); A.wait_for_selector('#onTag.on')
    A.fill('#onFirst', 'nia'); A.fill('#onInit', 'b'); A.click('#onTagGo')
    A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfName .ntag')
    assert A.text_content('#pfName .ntag') == 'Nia B.'
    assert A.text_content('#pfTagBtn').strip() == 'Change name tag'
    assert errs == []

def test_signed_out_device_is_offered_the_code_not_a_new_player(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); B = open_game(browser, dev_url, errs)
    _, code = new_player(A)
    B.evaluate("c => Online.recover(c)", code)
    B.evaluate("Online.api('POST','/api/player',{action:'signout_others'})")
    A.evaluate("void OnlineUI.ensurePlayer()")
    A.wait_for_selector('#onRecover.on')
    assert 'signed out on this device' in A.text_content('#onCodeNote')
    A.fill('#onCode', code); A.click('#onCodeGo')
    A.wait_for_function("Online.hasPlayer()")
    assert A.evaluate("Online.me().then(r => r.status)") == 200
    assert errs == []

def test_cancel_a_tag_change_from_profile(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    new_player(A)
    A.evaluate("Online.api('POST','/api/player',{action:'tag',first:'Leo',initial:'M'})")
    open_profile(A)
    A.click('#pfTagBtn'); A.wait_for_selector('#onTag.on')
    assert A.text_content('#onTagSkip').strip() == 'Remove my tag'
    A.click('#onTagCancel'); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfName .ntag')
    assert A.text_content('#pfName .ntag') == 'Leo M.'
    assert errs == []

def test_switching_players_with_a_code_signs_the_old_one_out_here(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); B = open_game(browser, dev_url, errs)
    _, code = new_player(A); new_player(B)
    old = B.evaluate("localStorage.getItem('solShootKey')")
    assert B.evaluate("k => fetch('/api/player', {headers: {'x-player-key': k}}).then(r => r.status)", old) == 200
    B.evaluate("c => Online.recover(c)", code)
    status = lambda: B.evaluate("k => fetch('/api/player', {headers: {'x-player-key': k}}).then(r => r.status)", old)
    for _ in range(20):
        if status() == 401: break
        B.wait_for_timeout(250)
    assert status() == 401                                   # the player this device had before is signed out here
    assert errs == []

def test_profile_button_on_home_screen(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    new_player(A)
    A.evaluate("G.goMenu()"); A.wait_for_selector('#menu.on')
    assert A.is_visible('#profBtn') and A.is_visible('#howBtn')
    assert A.query_selector('#profBtn svg') and A.query_selector('#howBtn svg')
    A.click('#profBtn'); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfDev:not(:empty)')
    assert errs == []

def test_get_a_new_code(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); B = open_game(browser, dev_url, errs)
    _, code = new_player(A); open_profile(A)
    A.click('#pfShow'); A.wait_for_selector('#pfCode:not([hidden])')
    A.click('#pfNewCode'); A.wait_for_selector('#pfAsk:not([hidden])')
    assert 'stop working' in A.text_content('#pfAskT')
    A.click('#pfYes'); A.wait_for_function("t => document.getElementById('pfCodeBig').textContent.trim() !== t", arg=code)
    new = A.text_content('#pfCodeBig').strip()
    assert A.is_visible('#pfCode')
    assert B.evaluate("c => Online.recover(c).then(r => r.status)", code) == 404
    assert B.evaluate("c => Online.recover(c).then(r => r.status)", new) == 200
    assert errs == []

def test_pick_an_avatar(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    new_player(A); open_profile(A)
    assert A.query_selector('#pfAv img')                       # the Sol crest until you pick
    A.click('#pfAv'); A.wait_for_selector('#pfPick:not([hidden])')
    assert len(A.query_selector_all('#pfPick button')) == 9    # crest + 8 avatars
    A.click('#pfPick button[data-av="1"]')
    A.wait_for_function("Online.me().then(r => r.body.player.av === 1)")
    A.wait_for_selector('#pfAv svg'); A.wait_for_selector('#pfPick', state='hidden')
    A.click('#pfBack'); A.wait_for_selector('#menu.on')
    A.evaluate("OnlineUI.openDrawer('openH2H')"); A.wait_for_selector('#h2hName svg.av')
    A.evaluate("Boards.open()"); A.wait_for_selector('#lbScreen.on')
    assert errs == []
