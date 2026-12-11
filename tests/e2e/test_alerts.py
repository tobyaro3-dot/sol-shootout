"""Your-turn alerts: offered after you take a turn, switchable in the profile. The push service is faked in the browser."""
from conftest import open_game, make_player
from test_pen import shoot, GOAL

FAKE = """(() => {
  window.__subs = [];
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test1', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } } }, unsubscribe: async () => { window.__subs = []; return true } };
  const pm = { getSubscription: async () => window.__subs[0] || null, subscribe: async o => { window.__opts = o; window.__subs = [sub]; return sub } };
  Object.defineProperty(window, 'PushManager', { value: function () {}, configurable: true });
  window.Notification = { permission: 'default', requestPermission: async () => (window.Notification.permission = 'granted') };
  Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => ({}), ready: Promise.resolve({ pushManager: pm }) }, configurable: true });
})()"""

def test_alerts_offer_and_profile_switch(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs, init=FAKE); make_player(A)
    # after taking a turn: a one-time offer
    A.evaluate("OnlineUI.createAndPlay('pen')"); shoot(A, GOAL)
    A.wait_for_selector('#omAlert:not([hidden])', timeout=10000)
    A.click('#omAlertGo')
    A.wait_for_function("window.__subs.length === 1")
    A.wait_for_selector('#omAlert', state='hidden')
    assert A.evaluate("window.__opts.userVisibleOnly") is True
    # the profile shows it on, and can turn it off
    A.click('#omMenu') if A.is_visible('#omMenu') else None
    A.evaluate("Profile.open()"); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfDev:not(:empty)')
    A.wait_for_function("document.getElementById('pfAlert').textContent.includes('Turn off')")
    A.click('#pfAlert'); A.wait_for_function("window.__subs.length === 0")
    A.wait_for_function("document.getElementById('pfAlert').textContent.includes('Turn on')")
    assert errs == []

def test_no_offer_again_after_not_now(browser, dev_url):
    errs = []; A = open_game(browser, dev_url, errs, init=FAKE); make_player(A)
    A.evaluate("OnlineUI.createAndPlay('pen')"); shoot(A, GOAL)
    A.wait_for_selector('#omAlert:not([hidden])', timeout=10000)
    A.click('#omAlertNo'); A.wait_for_selector('#omAlert', state='hidden')
    A.evaluate("G.goMenu()"); A.evaluate("OnlineUI.createAndPlay('pen')"); shoot(A, GOAL)
    A.wait_for_selector('#onMatch.on'); A.wait_for_timeout(800)
    assert A.is_hidden('#omAlert')
    assert errs == []

def test_iphone_in_safari_is_told_to_add_to_home_screen(browser, dev_url):
    errs = []
    ios = "Object.defineProperty(navigator, 'userAgent', {get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'}); delete window.PushManager"
    A = open_game(browser, dev_url, errs, init=ios); make_player(A)
    A.evaluate("Profile.open()"); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfDev:not(:empty)')
    A.wait_for_function("document.getElementById('pfAlertNote').textContent.includes('Home Screen')")
    assert A.is_hidden('#pfAlert')
    assert errs == []

def test_row_hidden_when_alerts_are_not_set_up(browser, dev_url):
    errs = []
    nokey = FAKE + ";(() => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('/api/push') && (!o || !o.method || o.method === 'GET') ? Promise.resolve(new Response(JSON.stringify({key: null}), {headers: {'content-type': 'application/json'}})) : f(u, o) })()"
    A = open_game(browser, dev_url, errs, init=nokey); make_player(A)
    A.evaluate("Profile.open()"); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfDev:not(:empty)')
    A.wait_for_timeout(800)
    assert A.is_hidden('.pfAlert')
    assert errs == []

def test_button_not_stuck_when_the_browser_refuses(browser, dev_url):
    errs = []
    refuse = FAKE + ";navigator.serviceWorker.ready.then(r => { r.pushManager.subscribe = async () => { throw new DOMException('push service error', 'AbortError') } })"
    A = open_game(browser, dev_url, errs, init=refuse); make_player(A)
    A.evaluate("Profile.open()"); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfAlert:not([hidden])')
    A.click('#pfAlert')
    A.wait_for_function("!document.getElementById('pfAlert').disabled && document.getElementById('pfAlert').textContent.includes('Turn on')")
    assert errs == []

def test_row_hidden_in_a_browser_without_alerts_when_not_set_up(browser, dev_url):
    errs = []
    nokey = "delete window.PushManager;(() => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('/api/push') && (!o || !o.method || o.method === 'GET') ? Promise.resolve(new Response(JSON.stringify({key: null}), {headers: {'content-type': 'application/json'}})) : f(u, o) })()"
    A = open_game(browser, dev_url, errs, init=nokey); make_player(A)
    A.evaluate("Profile.open()"); A.wait_for_selector('#pfScreen.on'); A.wait_for_selector('#pfDev:not(:empty)')
    A.wait_for_timeout(800)
    assert A.is_hidden('.pfAlert') and A.text_content('#pfAlertNote') == ''
    assert errs == []
