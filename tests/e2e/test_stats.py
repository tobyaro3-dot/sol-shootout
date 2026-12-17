"""The owner's stats page: totals load and show, with no names."""
from conftest import open_game, make_player

def test_stats_page(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs); name = make_player(A)
    A.evaluate("fetch('/api/stats',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({e:'local_cpu'})})")
    A.goto(dev_url + '/stats.html'); A.wait_for_function("document.getElementById('nTotal').textContent !== '–'")
    assert int(A.text_content('#nTotal')) >= 1
    assert len(A.query_selector_all('#modes .bar')) == 7 and len(A.query_selector_all('#days .day')) == 7
    assert 'Penalties vs CPU' in A.text_content('#modes')
    assert name not in A.content()
    assert A.is_hidden('#msg')

def test_solo_game_sends_player_key(browser, dev_url):
    """A one-phone game tells the stats who played, so they count as played today."""
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.evaluate("Object.defineProperty(navigator,'webdriver',{get:()=>false})")   # the beacon is skipped for test browsers
    with A.expect_request(lambda r: r.url.endswith('/api/stats') and r.method == 'POST') as req:
        A.evaluate("G.start('cpu')")
    r = req.value
    assert r.headers.get('x-player-key'), 'no player key sent'
    assert '"local_cpu"' in r.post_data

def test_dont_count_me_switch(browser, dev_url):
    """The stats page switch stops this phone's games from counting, and can be undone."""
    errs = []; A = open_game(browser, dev_url, errs); make_player(A)
    A.goto(dev_url + '/stats.html'); A.wait_for_selector('#meBtn')
    A.click('#meBtn')
    assert A.evaluate("localStorage.getItem('solShootNoStats')") == '1'
    assert 'left out' in A.text_content('#meTxt')
    A.goto(dev_url + '/'); A.wait_for_function('window.READY===1', timeout=30000)
    A.evaluate("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
    sent = []
    A.on('request', lambda r: sent.append(r.url) if r.url.endswith('/api/stats') and r.method == 'POST' else None)
    A.evaluate("G.start('cpu')"); A.wait_for_timeout(800)
    assert sent == [], 'a solo game was still counted'
    A.goto(dev_url + '/stats.html'); A.wait_for_selector('#meBtn'); A.click('#meBtn')
    assert A.evaluate("localStorage.getItem('solShootNoStats')") is None
