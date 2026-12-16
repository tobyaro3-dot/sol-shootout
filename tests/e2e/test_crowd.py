from conftest import open_game

def test_full_crowd_until_the_phone_runs_slow(browser, dev_url):
    errs = []
    page = open_game(browser, dev_url, errs, init="try{localStorage.removeItem('solShootQ2')}catch(e){}")
    c = page.evaluate("G.crowd()")
    assert c['shown'] == c['count'] and c['count'] > 1000          # a fast phone gets everyone
    page.evaluate("G.qFeed(40, 120)")                              # frames take 40 ms: quality steps down
    page.evaluate("G.qFeed(40, 120)")
    page.evaluate("G.qFeed(40, 120)")
    assert page.evaluate("G.quality().lv") >= 2
    c = page.evaluate("G.crowd()")
    assert c['shown'] == int(c['count'] * 0.5 + 0.5)    # JS Math.round                  # a slow one gets half
    assert errs == []
