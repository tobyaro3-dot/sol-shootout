"""Your matches: your turn up top, their turn quieter, finished tucked away; remove finished, cancel unjoined."""
from conftest import open_game, make_player

def rows(page, sel):
    return page.eval_on_selector_all(sel, 'els => els.map(e => e.textContent)')

def test_sections_remove_and_cancel(browser, dev_url):
    errs = []
    A = open_game(browser, dev_url, errs); a_name = make_player(A)
    B = open_game(browser, dev_url, errs); make_player(B)
    A.evaluate("window.confirm = () => { throw new Error('no dialogs') }; 0")
    # your turn: B challenges A at Woodwork and plays first
    yt = B.evaluate("Online.createMatch('wood').then(r => r.body.match.id)")
    B.evaluate("id => Online.act(id, {action:'start'})", yt)
    # their turn: A made a match nobody joined
    open_id = A.evaluate("Online.createMatch('pen').then(r => r.body.match.id)")
    A.evaluate("id => Online.act(id, {action:'shot', x:-2.3, p:.36})", open_id)
    # finished: a Woodwork match both played
    fin = A.evaluate("Online.createMatch('wood').then(r => r.body.match.id)")
    B.evaluate("id => Online.act(id, {action:'join'})", fin)
    for P in (A, B):
        P.evaluate("id => Online.act(id, {action:'start'})", fin)
    import time; time.sleep(1.2)
    A.evaluate("id => Online.act(id, {action:'result', result:{finished:true, prog:3, shots:4}})", fin)
    B.evaluate("id => Online.act(id, {action:'result', result:{finished:true, prog:3, shots:6}})", fin)
    A.evaluate("id => Online.act(id, {action:'join'})", yt)

    A.evaluate("OnlineUI.openList()"); A.wait_for_selector('#onMatches.on')
    assert a_name in A.text_content('#onCard')
    assert [t.split('·')[0].strip() for t in rows(A, '#onList .onSec')][:2] == ['Your turn', 'Their turn']
    assert 'Woodwork' in rows(A, '#onList .onRow.go')[0]
    assert "Nobody's joined yet" in A.text_content('#onList')
    assert A.is_hidden('#onFin .onRow')                      # finished starts tucked away
    assert 'Finished (1)' in A.text_content('#onFinBtn')
    A.click('#onFinBtn'); A.wait_for_selector('#onFin .onRow')

    # remove a finished match: gone from A's list, still on B's
    A.click('#onFin .onRm'); A.wait_for_selector('#onFinBtn', state='detached')
    assert A.evaluate("Online.list().then(r => r.body.matches.map(m => m.id))").count(fin) == 0
    assert fin in B.evaluate("Online.list().then(r => r.body.matches.map(m => m.id))")

    # cancel the unjoined match: asks once more, then the link is dead
    A.click('.onRow[data-id="%s"] .onRm' % open_id)
    assert 'Sure?' in A.text_content('.onRow[data-id="%s"] .onRm' % open_id)
    A.click('.onRow[data-id="%s"] .onRm' % open_id)
    A.wait_for_selector('.onRow[data-id="%s"]' % open_id, state='detached')
    assert B.evaluate("id => Online.getMatch(id).then(r => r.status)", open_id) == 404
    assert errs == []
