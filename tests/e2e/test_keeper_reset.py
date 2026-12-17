# the keeper's goal reaction must not carry over into the next kick (it froze him twisted sideways)
from conftest import open_game

def test_keeper_reaction_cleared_next_kick(browser, dev_url):
    errs = []
    pg = open_game(browser, dev_url, errs)
    pg.wait_for_function("window.READY===1", timeout=40000)
    pg.evaluate("G.tipsDone&&G.tipsDone()")
    pg.wait_for_timeout(2500)
    pg.evaluate("window.__forceClip=true;window.__forceGoal=true;G.start('cpu')")
    pg.wait_for_function("G.S.phase==='aimDir'", timeout=20000)
    pg.evaluate("G.tapAim()"); pg.evaluate("G.S.x=-2.3;G.S.p=.36;G.tapAim()")
    pg.wait_for_function("G.keeperClips().played", timeout=15000)       # the goal reaction did play
    pg.wait_for_function("G.S.phase==='keep'", timeout=20000)             # next kick: the CPU shoots
    pg.wait_for_timeout(1500)
    assert pg.evaluate("G.keeperClips().gx") == 0                          # and the reaction is gone
    assert not errs
