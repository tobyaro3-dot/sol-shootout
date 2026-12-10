"""Head 2 Head player setup: name, number, recovery code, restore, blocked storage, server down."""
import re
from conftest import open_game

def start_setup(page):
    page.evaluate("void (window.__p = OnlineUI.ensurePlayer().then(v => (window.__done = v)))")
    page.wait_for_selector('#onName.on')

def names(page):
    return page.eval_on_selector_all('#onName .onOpt', 'els => els.map(e => e.textContent)')

def type_number(page, n):
    page.wait_for_selector('#onNum.on')
    page.click('#onNum [data-k="del"]'); page.click('#onNum [data-k="del"]')
    for d in str(n): page.click(f'#onNum [data-k="{d}"]')

def finish_number(page, n):
    type_number(page, n)
    page.click('#onNumGo')

def test_full_setup(browser, dev_url):
    errs = []; page = open_game(browser, dev_url, errs)
    start_setup(page)
    assert 'Pick your name' in page.text_content('#onName')
    first = names(page); assert len(first) == 3 and len(set(first)) == 3
    page.click('text=Show me 3 more')
    second = names(page); assert len(second) == 3 and not set(first) & set(second)
    page.click('#onName .onOpt >> nth=0')
    assert 'Like your jersey. Any number 1–99.' in page.text_content('#onNum')
    keys = page.eval_on_selector_all('#onNum [data-k]', 'els => els.map(e => e.dataset.k)')
    assert sorted(keys) == sorted([str(i) for i in range(10)] + ['del'])
    assert page.is_disabled('#onNumGo')                                   # no number yet
    page.click('#onNum [data-k="0"]'); assert page.text_content('#onJersey') == ''   # no leading zero
    for k in '123': page.click(f'#onNum [data-k="{k}"]')
    assert page.text_content('#onJersey') == '12'                          # two digits max
    page.click('#onNum [data-k="del"]'); assert page.text_content('#onJersey') == '1'
    page.click('#onNum [data-k="0"]'); assert page.text_content('#onJersey') == '10'
    assert not page.is_disabled('#onNumGo')
    finish_number(page, 77)
    page.wait_for_selector('#onTag.on'); page.click('#onTagSkip'); page.wait_for_selector('#onIn.on')
    txt = page.text_content('#onIn')
    assert "You're in" in txt and 'Screenshot it or ask a parent to save it' in txt
    assert f'{second[0]} 77' in txt
    code = re.search(r'[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}', txt).group(0)
    assert page.evaluate("localStorage.getItem('solShootKey')")
    page.click('#onInGo')
    page.wait_for_function('window.__done === true')
    assert page.evaluate("Online.me().then(r => r.body.player.name)") == f'{second[0]} 77'
    assert errs == []

    # same name + number from someone else is taken
    p2 = open_game(browser, dev_url)
    start_setup(p2)
    n0 = names(p2)[0]; adj, noun = p2.eval_on_selector('#onName .onOpt', 'e => [e.dataset.adj, e.dataset.noun]')
    p2.evaluate("([a, n]) => fetch('/api/player', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({adj:a, noun:n, num:77})})", [adj, noun])
    p2.click('#onName .onOpt >> nth=0')
    finish_number(p2, 77)
    p2.wait_for_selector(f'text={n0} 77 is taken. Try another number.')
    finish_number(p2, 78)
    p2.wait_for_selector('#onTag.on'); p2.click('#onTagSkip'); p2.wait_for_selector('#onIn.on')

    # restore on a new phone with the code
    p3 = open_game(browser, dev_url)
    start_setup(p3)
    p3.click('text=I already have a player')
    p3.fill('#onCode', code.lower().replace('-', ''))
    p3.click('#onCodeGo')
    p3.wait_for_function('window.__done === true')
    assert p3.evaluate("Online.me().then(r => r.body.player.name)") == f'{second[0]} 77'

def test_works_with_storage_blocked(browser, dev_url):
    block = "Storage.prototype.setItem = function(){ throw new Error('blocked') }; Storage.prototype.getItem = function(){ throw new Error('blocked') };"
    errs = []; page = open_game(browser, dev_url, errs, init=block)
    start_setup(page)
    page.click('#onName .onOpt >> nth=0')
    finish_number(page, 31)
    page.wait_for_selector('#onTag.on'); page.click('#onTagSkip'); page.wait_for_selector('#onIn.on'); page.click('#onInGo')
    page.wait_for_function('window.__done === true')
    assert page.evaluate("Online.me().then(r => r.status)") == 200
    assert errs == []

def test_server_down(browser, dev_url):
    errs = []; page = open_game(browser, dev_url, errs)
    page.route('**/api/**', lambda route: route.continue_(headers={**route.request.headers, 'x-test-fail': '1'}))
    start_setup(page)
    page.click('#onName .onOpt >> nth=0')
    finish_number(page, 12)
    page.wait_for_selector("text=Can't reach the game server. Check your connection.")
    page.click('#onNum .onBack'); page.click('#onName .onBack')
    page.wait_for_function('window.__done === false')
    assert errs == []
