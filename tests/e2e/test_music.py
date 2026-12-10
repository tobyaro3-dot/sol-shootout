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

def test_music_switch_separate_from_sound(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs)
    A.evaluate("G.goMenu()"); A.wait_for_selector('#menu.on')
    A.mouse.click(5, 5); A.wait_for_function("SFX.musicState().playing", timeout=15000)
    assert A.is_visible('#musicBtn')
    A.click('#musicBtn'); A.wait_for_function("SFX.musicState().musicOff === true")
    assert A.evaluate("SFX.muted") is False                     # sound effects stay on
    assert A.get_attribute('#musicBtn', 'aria-pressed') == 'false'
    # remembered after a reload
    A.reload(wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    assert A.evaluate("SFX.musicState().musicOff") is True
    # in a game: the pause menu has the switch too
    A.evaluate("G.start('cpu')"); A.wait_for_function("G.S.phase==='aimDir'", timeout=30000)
    assert A.is_hidden('#musicBtn')
    A.evaluate("document.getElementById('pauseBtn') ? document.getElementById('pauseBtn').click() : G.S && 0")
    A.evaluate("document.getElementById('pause').classList.add('on')")
    assert 'Music: Off' in A.text_content('#pMusic')
    A.click('#pMusic'); A.wait_for_function("SFX.musicState().musicOff === false")
    assert 'Music: On' in A.text_content('#pMusic')
    assert errs == []
