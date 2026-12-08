"""Single-phone modes still play end to end with the shared rules (no network needed)."""
from conftest import open_game

def test_cpu_penalties_reach_end(browser, static_url):
    errs = []; page = open_game(browser, static_url, errs)
    page.evaluate("window.__forceGoal=true;G.start('cpu')")
    for _ in range(14):
        if page.evaluate("G.S.phase")=='over': break
        page.wait_for_function("['aimDir','keep','over'].includes(G.S.phase)", timeout=20000)
        ph = page.evaluate("G.S.phase")
        if ph=='aimDir':
            page.evaluate("G.tapAim()"); page.evaluate("G.S.x=-2.3;G.S.p=.36;G.tapAim()")
        elif ph=='keep':
            page.evaluate("G.playKick({x:2.4,y:1})")
        page.wait_for_function("G.S.phase!=='play'&&G.S.phase!=='wait'", timeout=20000)
    page.wait_for_selector('#end.on', timeout=20000)
    assert errs == []

def test_target_and_wood_play(browser, static_url):
    errs = []; page = open_game(browser, static_url, errs)
    page.evaluate("G.start('target')")
    for _ in range(3):
        page.wait_for_function("G.S.phase==='aimDir'", timeout=20000); page.evaluate("G.tapAim()")
    page.evaluate("G.TP.time=0.05")
    page.wait_for_selector('#end.on', timeout=20000)
    page.evaluate("document.getElementById('end').classList.remove('on');G.WD.pvp=false;G.start('wood')")
    for _ in range(3):
        page.wait_for_function("G.S.phase==='aimDir'", timeout=20000)
        page.evaluate("G.tapAim()"); page.evaluate("G.S.p=.4;G.tapAim()")
        page.wait_for_function("G.S.phase!=='play'", timeout=20000)
    assert page.evaluate("G.WD.shots[0]") == 3
    assert errs == []
