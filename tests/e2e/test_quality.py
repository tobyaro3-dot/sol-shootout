"""Automatic quality: when frames drop, the game renders at lower sharpness and remembers it on this phone."""
from conftest import _open

def test_slow_frames_lower_the_sharpness_and_it_is_remembered(browser, dev_url):
    errs = []
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3); _open.append(ctx)
    A = ctx.new_page(); A.on('pageerror', lambda e: errs.append(str(e)))
    A.goto(dev_url, wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    A.evaluate("localStorage.removeItem('solShootQ2')"); A.reload(wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    before = A.evaluate("G.quality()")
    assert before['pr'] == 2
    A.evaluate("G.qFeed(40, 90)")                     # 90 frames at 40 ms ≈ 25 fps
    after = A.evaluate("G.quality()")
    assert after['lv'] == before['lv'] + 1 and after['pr'] < before['pr'] or before['lv'] == 3
    assert A.evaluate("localStorage.getItem('solShootQ2')") == str(after['lv'])
    A.evaluate("G.qFeed(12, 90)")                     # smooth frames never push it back up or further down
    assert A.evaluate("G.quality()")['lv'] == after['lv']
    A.reload(wait_until='domcontentloaded'); A.wait_for_function('window.READY===1', timeout=60000)
    assert A.evaluate("G.quality()")['lv'] >= after['lv']
    assert errs == []
