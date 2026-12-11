"""Play a two-player ranked match using ONLY local Firebase Auth and Firestore.

From the game directory, start both emulators with the same project ID used
by the web client (magic-servers-1ca0c), then run:

  python -m pip install playwright
  python -m playwright install chromium
  python tests/ranked_browser.py
  python tests/ranked_browser.py --campaign

The browser allows only the local test server, the two emulators, and the
official Firebase JavaScript CDN. No production requests or credentials.
"""

import argparse
from contextlib import ExitStack
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright

PROJECT = 'magic-servers-1ca0c'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def http(method, url, body=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    data = json.dumps(body).encode() if body is not None else None
    try:
        response = urlopen(Request(url, data, headers, method=method), timeout=10)
    except HTTPError as error:
        response = error
    with response:
        return response.status, json.load(response)


def viewport_ok(page):
    widths = page.evaluate('({viewport:innerWidth,page:document.documentElement.scrollWidth})')
    assert widths['page'] == widths['viewport'], f'Page overflows horizontally: {widths}'


def main(options):
    errors, blocked = [], []
    site = Path(__file__).resolve().parents[1]
    pictures = Path(options.screenshots).resolve() if options.screenshots else None
    if pictures:
        pictures.mkdir(parents=True, exist_ok=True)

    def take(page, filename):
        if pictures:
            page.evaluate('''async () => {
                await document.fonts.ready;
                await Promise.all([...document.querySelectorAll('.tf-online img')].map(im => im.decode().catch(() => {})));
            }''')
            page.screenshot(path=str(pictures / filename), animations='disabled')

    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(site)))
    Thread(target=server.serve_forever, daemon=True).start()
    with ExitStack() as stack:
        stack.callback(server.server_close)
        stack.callback(server.shutdown)
        play = stack.enter_context(sync_playwright())
        browser = play.chromium.launch(executable_path=options.chromium)
        stack.callback(browser.close)

        def handle_request(route):
            url = urlparse(route.request.url)
            if url.hostname == '127.0.0.1' and url.port in (server.server_port, 8080, 9099):
                return route.continue_()
            if url.hostname == 'www.gstatic.com' and url.path.startswith('/firebasejs/'):
                # The same official SDK can be supplied from a local CDN cache in CI.
                path = Path(options.sdk_cache) / Path(url.path).name if options.sdk_cache else None
                if path and path.is_file():
                    return route.fulfill(path=path, headers={'Access-Control-Allow-Origin':'*',
                                                           'Content-Type':'application/javascript'})
                return route.continue_()
            blocked.append(url.hostname)
            return route.abort()

        def commander(name, deck, mobile):
            context = browser.new_context(
                viewport={'width':390 if mobile else 1220, 'height':844 if mobile else 760},
                is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1)
            context.route('http**://**/*', handle_request)
            page = context.new_page()
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            page.on('response', lambda response: errors.append(f'HTTP {response.status} {response.url}')
                    if response.status >= 400 and any(ext in response.url for ext in ('/assets/','/engine/','/client/')) else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/?online=1&emulators=1')
            expect(page.locator('.tf-rating')).to_be_visible(timeout=20000)
            expect(page.locator('[data-tfon=deck]')).to_have_count(6)
            page.locator('[data-tf-input=name]').fill(name)
            page.locator(f'[data-tfon=deck][data-key={deck}]').click()
            viewport_ok(page)
            return page

        host = commander('Northstar', 'vanguard', False)
        guest = commander('Ironclad', 'siege', True)
        if options.custom_decks:
            from public_decks import public_decks_before_room, revise_host_deck, check_starting_hands
            public_id = public_decks_before_room(host, guest)
        if options.campaign:
            host.locator('[data-tfon=mode][data-key=campaign]').click()
        host.locator('[data-tf-input=server]').fill('River Crossing')
        host.get_by_role('button', name='Create room').click()
        code = host.locator('.tf-code')
        expect(code).to_be_visible(timeout=15000)
        room = code.inner_text().strip()
        entry = guest.locator(f'[data-tfon=join][data-key="{room}"]')
        expect(entry).to_be_visible(timeout=15000)
        if pictures:
            guest.set_viewport_size({'width':1220,'height':760})
            take(guest, 'triple-frontier-online-lobby.png')
            guest.set_viewport_size({'width':390,'height':844})
            take(guest, 'triple-frontier-online-lobby-mobile.png')
        if options.custom_decks:
            revise_host_deck(host, guest, public_id)
        entry.tap()

        for page in (host, guest):
            expect(page.locator('.tf-round')).to_be_visible(timeout=15000)
        guest.reload()
        expect(guest.locator('.tf-round')).to_be_visible(timeout=15000)
        if options.custom_decks:
            check_starting_hands(host, guest)
        check_outsider(room)
        print('Both anonymous players connected. Guest resumed after reload. Outsider checks passed.', flush=True)

        host.locator('[data-tfon=commit]').click()
        expect(host.locator('[data-tfon=commit]')).to_have_text('Locked')
        expect(guest.locator('.tf-orders')).to_contain_text('Opponent ready')
        host.reload()
        expect(host.locator('.tf-round')).to_be_visible(timeout=15000)
        expect(host.locator('[data-tfon=commit]')).to_be_disabled()
        if options.campaign:
            from campaign_browser import play_campaign
            play_campaign(host, guest, take, viewport_ok)
            assert not errors, errors
            assert not blocked, f'Client attempted external non-SDK traffic: {set(blocked)}'
            return

        captured_match, placements = False, 0
        for cycle in range(150):
            for seat, page in enumerate((host, guest)):
                if page.locator('.tf-results').count():
                    continue
                bunker = page.locator('[data-tfon=bunker-confirm]:enabled')
                if bunker.count():
                    bunker.click()
                    continue
                choices = page.locator('[data-tfon=choose]:enabled')
                if choices.count():
                    choices.first.click()
                    page.wait_for_timeout(200)
                    continue
                commit = page.locator('[data-tfon=commit]:enabled')
                if not commit.count():
                    continue
                cards = page.locator('.tf-hand-card:not(.unfunded)')
                if cards.count():
                    cards.first.click()
                    targets = page.locator('[data-tfon=place]:enabled')
                    if targets.count():
                        targets.nth((cycle + seat) % targets.count()).click()
                        placements += 1
                        page.wait_for_timeout(200)
                        continue
                commit.click()
                page.wait_for_timeout(200)
            if host.locator('.tf-results').count() and guest.locator('.tf-results').count():
                break
            rounds = host.locator('.tf-round b').all_text_contents()
            if not captured_match and rounds and rounds[0].startswith(('3','4','5','6')):
                if host.locator('.tf-front .tf-unit').count() >= 4:
                    take(host, 'triple-frontier-online-match.png')
                    take(guest, 'triple-frontier-online-match-mobile.png')
                    captured_match = True
            host.wait_for_timeout(150)
        else:
            raise AssertionError('Match did not reach results for both players')
        assert placements >= 2, 'Could not verify deployment and locked-turn reconnect'
        headings = [p.locator('.tf-results h2').inner_text() for p in (host,guest)]
        assert sorted(headings) in [['Defeat','Victory'],['Stalemate','Stalemate']], headings
        for p in (host,guest):
            viewport_ok(p)
            p.get_by_role('button',name='Return to lobby').click()
            expected_rating = {'Victory':'1016', 'Defeat':'984', 'Stalemate':'1000'}[headings[0 if p==host else 1]]
            expect(p.locator('.tf-rating')).to_contain_text(expected_rating)
            # Reopening a completed game must not issue another rating adjustment.
            p.locator('[data-tfon=resume]').first.click()
            expect(p.locator('.tf-results')).to_be_visible()
            p.get_by_role('button',name='Return to lobby').click()
            expect(p.locator('.tf-rating')).to_contain_text(expected_rating)
        assert not errors, errors
        assert not blocked, f'Client attempted external non-SDK traffic: {set(blocked)}'
        print(f'PASS: {placements} cards queued, seven turns, two players, outcomes {headings}, Elo settled once, no missing artwork.')


def check_outsider(room):
    status, visitor = http('POST', 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=local',
                           {'returnSecureToken':True})
    assert status == 200, 'Auth emulator sign-in failed'
    db = f'http://127.0.0.1:8080/v1/projects/{PROJECT}/databases/(default)/documents'
    room_url = db + '/threeFrontsRooms/' + room
    for token in (None, visitor['idToken']):
        assert http('GET', room_url, token=token)[0] == 403, 'Outsider can read a playing room'
        changes = {'fields':{'winner':{'integerValue':'0'}}}
        assert http('PATCH', room_url + '?updateMask.fieldPaths=winner', changes, token)[0] == 403, 'Outsider can decide result'
    profile_url = db + '/threeFrontsPlayers/' + visitor['localId']
    spoof = {'fields':{'elo':{'integerValue':'9000'}}}
    assert http('PATCH', profile_url, spoof, visitor['idToken'])[0] == 403, 'Player can assign arbitrary Elo'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--campaign', action='store_true', help='Play a first-to-five online Campaign')
    parser.add_argument('--chromium', help='Path to an existing Chromium executable')
    parser.add_argument('--sdk-cache', help='Optional directory of unmodified Firebase CDN modules for restricted CI')
    parser.add_argument('--screenshots', help='Optional folder for screenshots of the actual game')
    parser.add_argument('--custom-decks',action='store_true',help='Play with published custom deck snapshots')
    main(parser.parse_args())
