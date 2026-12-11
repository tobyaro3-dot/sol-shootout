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
