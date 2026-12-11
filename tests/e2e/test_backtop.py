"""Every Back button sits in the top right of its screen; the sound buttons stay off the screens."""
from conftest import open_game, make_player

def corner(page, sel):
    return page.evaluate("""s => { const b = document.querySelector(s).getBoundingClientRect();
      return {top: b.top, right: innerWidth - b.right, w: b.width, h: b.height} }""", sel)

def test_back_buttons_top_right(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.set_viewport_size({'width': 390, 'height': 844})
    screens = [("Profile.open()", '#pfScreen', '#pfBack'), ("Boards.open()", '#lbScreen', '#lbBack'),
               ("Boards.openFriends()", '#frScreen', '#frBack'), ("OnlineUI.openList()", '#onMatches', '#onListBack'),
               ("G.goMode && G.goMode('target')", '#tpSel', '#tpBack')]
    for open_js, screen, back in screens:
        A.evaluate("document.querySelectorAll('.ov.on').forEach(o => o.classList.remove('on')); G.goMenu()"); A.wait_for_selector('#menu.on')
        A.evaluate(open_js) if 'goMode' not in open_js else A.evaluate("document.getElementById('menu').classList.remove('on'); document.getElementById('tpSel').classList.add('on')")
        A.wait_for_selector(screen + '.on')
        c = corner(A, back)
        assert c['top'] < 90 and c['right'] < 40, (back, c)
        assert c['w'] >= 44 and c['h'] >= 44, (back, c)
        assert A.get_attribute(back, 'aria-label') == 'Back'
        assert A.is_hidden('#mute') and A.is_hidden('#pauseBtn'), screen
    A.click('#tpBack'); A.wait_for_selector('#menu.on')
    assert errs == []
