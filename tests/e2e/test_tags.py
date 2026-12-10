"""Name tags: optional "Marcus L." step in setup, stitched label next to names, only between players in a match."""
from conftest import open_game, make_player

def setup_to_tag(page, num):
    page.evaluate("void (window.__p = OnlineUI.ensurePlayer().then(v => (window.__done = v)))")
    page.wait_for_selector('#onName.on'); page.click('#onName .onOpt >> nth=0')
    page.wait_for_selector('#onNum.on')
    for d in str(num): page.click(f'#onNum [data-k="{d}"]')
    page.click('#onNumGo'); page.wait_for_selector('#onTag.on')

def test_tag_step_in_setup_and_label_in_matches(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs); setup_to_tag(A, 61)
    assert 'Add your name tag' in A.text_content('#onTag')
    A.fill('#onFirst', 'shit'); A.fill('#onInit', 'x'); A.click('#onTagGo')
    A.wait_for_selector("text=Pick a different first name.")
    A.fill('#onFirst', 'marcus'); A.fill('#onInit', 'l'); A.click('#onTagGo')
    A.wait_for_selector('#onIn.on')
    assert A.text_content('#onIn .ntag') == 'Marcus L.'
    A.click('#onInGo'); A.wait_for_function('window.__done === true')

    B = open_game(browser, dev_url, errs); setup_to_tag(B, 62)
    B.click('#onTagSkip'); B.wait_for_selector('#onIn.on')
    assert B.query_selector('#onIn .ntag') is None
    B.click('#onInGo'); B.wait_for_function('window.__done === true')

    mid = A.evaluate("Online.createMatch('wood').then(r => r.body.match.id)")
    B.evaluate(f"Online.act('{mid}', {{action:'join'}})")
    B.evaluate(f"OnlineUI.openMatch('{mid}')")
    B.wait_for_function("G.S.mode==='wood' || document.querySelector('#onMatch.on')", timeout=30000)
    B.evaluate("OnlineUI.openList()"); B.wait_for_selector('#onMatches.on')
    assert 'Marcus L.' in B.eval_on_selector_all('#onList .ntag', 'els => els.map(e => e.textContent)')

    # add a tag later from the Head 2 Head screen; the opponent sees it
    B.click('#onMeBtn'); B.wait_for_selector('#pfScreen.on'); B.wait_for_selector('#pfDev:not(:empty)')
    B.click('#pfTagBtn'); B.wait_for_selector('#onTag.on')
    B.fill('#onFirst', 'ava'); B.fill('#onInit', 'r'); B.click('#onTagGo')
    B.wait_for_selector('#pfScreen.on'); B.wait_for_selector('#pfName .ntag')
    assert B.text_content('#pfName .ntag') == 'Ava R.'
    A.evaluate(f"OnlineUI.openMatch('{mid}')"); A.wait_for_function("G.S.mode==='wood' || document.querySelector('#onMatch.on')", timeout=30000)
    A.evaluate("OnlineUI.openList()"); A.wait_for_selector('#onMatches.on')
    assert 'Ava R.' in A.eval_on_selector_all('#onList .ntag', 'els => els.map(e => e.textContent)')
    assert errs == []


def test_home_add_tag_button(browser, dev_url):
    """No tag yet: '+ Add name tag' sits under your name on the home Head 2 Head card."""
    errs = []
    P = open_game(browser, dev_url, errs); setup_to_tag(P, 63)
    P.click('#onTagSkip'); P.wait_for_selector('#onIn.on')
    P.click('#onInGo'); P.wait_for_function('window.__done === true')
    P.evaluate("G.goMenu()"); P.wait_for_selector('#menu.on')
    P.evaluate("OnlineUI.openDrawer('openH2H')")
    P.wait_for_selector('#h2hAddTag:not([hidden])')
    assert P.text_content('#h2hAddTag').strip() == '+ Add name tag'
    # Not now closes without changes, back on the home menu
    P.click('#h2hAddTag'); P.wait_for_selector('#onTag.on')
    assert P.text_content('#onTagSkip').strip() == 'Not now'
    P.click('#onTagSkip'); P.wait_for_selector('#menu.on')
    assert P.query_selector('#onTag.on') is None
    # add it: tag shows next to the name, button goes away, still on home
    P.click('#h2hAddTag'); P.wait_for_selector('#onTag.on')
    P.fill('#onFirst', 'jo'); P.fill('#onInit', 'k'); P.click('#onTagGo')
    P.wait_for_selector('#h2hName .ntag')
    assert P.text_content('#h2hName .ntag') == 'Jo K.'
    assert P.is_hidden('#h2hAddTag')
    assert P.query_selector('#menu.on') is not None
    assert P.query_selector('#onMatches.on') is None
    assert errs == []
