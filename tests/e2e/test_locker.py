# Ball Locker: open it from the home screen, equip an unlocked ball, and goals count toward the next one
from conftest import open_game

INIT = "localStorage.setItem('solBallLocker',JSON.stringify({p:{goals:9,cur:0,best:2,modes:['cpu']},eq:{id:'classic'}}))"

def test_locker_equip_and_goal_progress(browser, dev_url):
    errs = []
    pg = open_game(browser, dev_url, errs, init=INIT)
    pg.wait_for_function("window.READY===1", timeout=40000)
    assert pg.text_content('#lockSub').strip() == '1 of 6 unlocked'
    pg.click('#lockBtn')
    pg.wait_for_selector('#lkGrid canvas', timeout=20000)
    pg.click('#lkGrid [data-id=sun]')
    assert pg.is_disabled('#lkEquip')                                    # 9 goals: Sol Sun still locked
    pg.click('#lkBack')
    pg.evaluate("G.tipsDone&&G.tipsDone();window.__forceGoal=true;G.start('cpu')")
    pg.wait_for_function("G.S.phase==='aimDir'", timeout=20000)
    pg.evaluate("G.tapAim()"); pg.evaluate("G.S.x=-2.3;G.S.p=.36;G.tapAim()")
    pg.wait_for_function("Balls.load().p.goals===10", timeout=15000)     # the 10th goal
    pg.evaluate("Locker.open()")
    pg.wait_for_selector('#lkGrid canvas', timeout=20000)
    pg.click('#lkGrid [data-id=sun]')
    assert not pg.is_disabled('#lkEquip')
    pg.click('#lkEquip')
    assert pg.evaluate("Balls.load().eq.id") == 'sun'
    assert pg.text_content('#lkEquip').strip().lower() == 'equipped'
    assert not errs
