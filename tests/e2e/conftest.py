import os, socket, subprocess, sys, time, pytest
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

def _wait_port(port, t=15):
    end = time.time() + t
    while time.time() < end:
        try:
            socket.create_connection(('127.0.0.1', port), 0.5).close(); return
        except OSError: time.sleep(0.2)
    raise RuntimeError(f'port {port} never opened')

@pytest.fixture(scope='session')
def static_url():
    p = subprocess.Popen([sys.executable, '-m', 'http.server', '8123'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    _wait_port(8123); yield 'http://127.0.0.1:8123'; p.terminate()

def _free(port):
    try: socket.create_connection(('127.0.0.1', port), 0.3).close(); raise RuntimeError(f'port {port} already in use: stop the old server')
    except OSError: pass

@pytest.fixture(scope='session')
def dev_url():
    _free(8124)
    env = dict(os.environ, PORT='8124')
    p = subprocess.Popen(['node', 'scripts/dev.mjs'], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    _wait_port(8124); yield 'http://127.0.0.1:8124'; p.terminate()

@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        yield b; b.close()

_open = []

@pytest.fixture(autouse=True)
def _close_contexts():
    # every open game page renders 3D; close them after each test so the machine isn't swamped
    yield
    while _open:
        try: _open.pop().close()
        except Exception: pass

def open_game(browser, url, errors=None, init=None):
    ctx = browser.new_context(viewport={'width': 400, 'height': 820}); _open.append(ctx)
    if init: ctx.add_init_script(init)
    page = ctx.new_page()
    if errors is not None: page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='domcontentloaded', timeout=60000)
    page.wait_for_function('window.READY===1', timeout=60000)
    return page

import itertools
_n = itertools.count(1)
NOUNS = ['Striker', 'Keeper', 'Winger', 'Captain', 'Playmaker', 'Defender', 'Sweeper', 'Finisher']

def make_player(page):
    """Create a player straight through the client (skips the setup screens). Returns the player name."""
    i = next(_n)
    r = page.evaluate("([n, k]) => Online.createPlayer('Bold', k, n)", [i % 99 + 1, NOUNS[i // 99 % len(NOUNS)]])
    assert r['ok'], r
    return r['body']['player']['name']
