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
    B.click('#onTagEdit'); B.wait_for_selector('#onTag.on')
    B.fill('#onFirst', 'ava'); B.fill('#onInit', 'r'); B.click('#onTagGo')
    B.wait_for_selector('#onMatches.on')
    assert B.text_content('#onCard .ntag') == 'Ava R.'
    A.evaluate(f"OnlineUI.openMatch('{mid}')"); A.wait_for_function("G.S.mode==='wood' || document.querySelector('#onMatch.on')", timeout=30000)
    A.evaluate("OnlineUI.openList()"); A.wait_for_selector('#onMatches.on')
    assert 'Ava R.' in A.eval_on_selector_all('#onList .ntag', 'els => els.map(e => e.textContent)')
    assert errs == []
