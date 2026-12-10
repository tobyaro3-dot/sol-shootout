"""Background music: starts on the first tap, louder on the home screen, quieter in a game, off with the sound button."""
from conftest import open_game

def music(page):
    return page.evaluate("SFX.musicState()")

def test_background_music(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    assert music(A)['playing'] is False                         # nothing before the player taps
    A.evaluate("G.goMenu()"); A.wait_for_selector('#menu.on')
    A.mouse.click(5, 5)                                         # any tap
    A.wait_for_function("SFX.musicState().playing", timeout=15000)
    assert music(A)['level'] == 'menu'
    A.evaluate("G.start('cpu')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    A.wait_for_function("SFX.musicState().level === 'play'")
    assert music(A)['gain'] < 0.4
    A.evaluate("G.goMenu()"); A.wait_for_function("SFX.musicState().level === 'menu'")
    A.click('#mute'); A.wait_for_function("SFX.musicState().muted === true")
    A.click('#mute'); A.wait_for_function("SFX.musicState().muted === false")
    assert errs == []
