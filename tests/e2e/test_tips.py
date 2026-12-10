"""First-time hints: a finger shows how to dive (keeper) and how to tap (kicker), once per phone."""
from conftest import open_game

def tip(page):
    return page.evaluate("(() => { const t = document.getElementById('tip'); return t && t.classList.contains('on') ? t.textContent.trim() : '' })()")

def test_first_kick_and_first_dive_show_the_finger_once(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("window.__forceGoal = true; G.start('cpu')")
    A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == 'Tap to aim'
    A.evaluate("G.tapAim()"); assert tip(A) == 'Tap for power'
    A.evaluate("G.S.x=-2.3;G.S.p=.36;G.tapAim()"); assert tip(A) == ''

    A.wait_for_function("G.S.phase==='keep'", timeout=30000)
    assert tip(A) == 'Hold and slide to dive'
    assert A.evaluate("G.ghostDemo()") is True              # the faded keeper is acting out the dive
    box = A.evaluate("(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * .6] })()")
    A.mouse.move(*box); A.mouse.down()
    assert tip(A) == '' and A.evaluate("G.ghostDemo()") is False
    A.mouse.move(box[0] - 120, box[1]); A.mouse.up()

    A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == ''                                       # second kick: no finger
    A.evaluate("G.tapAim()"); A.evaluate("G.S.x=-2.3;G.S.p=.36;G.tapAim()")
    A.wait_for_function("G.S.phase==='keep'", timeout=30000)
    assert tip(A) == ''                                       # second dive: no finger

    A.reload(wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    A.evaluate("G.start('cpu')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == ''                                       # remembered on this phone
    assert errs == []

def test_tips_work_when_storage_is_blocked(browser, dev_url):
    block = "Storage.prototype.setItem = function(){ throw new Error('blocked') }; Storage.prototype.getItem = function(){ throw new Error('blocked') };"
    errs = []; A = open_game(browser, dev_url, errs, init=block)
    A.evaluate("G.start('target')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == 'Tap to shoot'
    A.evaluate("G.tapAim()"); assert tip(A) == ''
    assert errs == []

def test_tip_seen_once_even_if_not_done(browser, dev_url):
    """A hint that was shown counts as seen, even if the player never did the move."""
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("G.start('target')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == 'Tap to shoot'
    A.evaluate("G.goMenu()")                                  # left without shooting
    A.reload(wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    A.evaluate("G.start('target')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == ''
    assert errs == []

def test_no_tips_if_already_played_on_this_phone(browser, dev_url):
    """Games already played here (old record, from before the hints existed): no hints."""
    seed = "try{localStorage.setItem('solShootRec', JSON.stringify({w:1,l:1,streak:0,best:1}))}catch(e){}"
    errs = []; A = open_game(browser, dev_url, errs, init=seed)
    A.evaluate("window.__forceGoal = true; G.start('cpu')")
    A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == ''
    assert errs == []

def test_no_tips_for_a_player_with_games_on_their_account(browser, dev_url):
    """New browser, but the player's account has games: no hints."""
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("OnlineUI.sawPlayer({w:1,l:0,d:0,best:{}})")
    A.evaluate("G.start('target')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(A) == ''
    B = open_game(browser, dev_url, errs)                      # account with no games yet: hints still show
    B.evaluate("OnlineUI.sawPlayer({w:0,l:0,d:0,best:{}})")
    B.evaluate("G.start('target')"); B.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert tip(B) == 'Tap to shoot'
    assert errs == []
