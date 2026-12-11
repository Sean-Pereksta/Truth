"""First-to-five scenario for ranked_browser.py --campaign (local emulators)."""

import re
from time import monotonic
from playwright.sync_api import expect


def integer_text(page, selector):
    value = page.locator(selector).first.inner_text()
    match = re.search(r'\d+', value)
    assert match, (selector, value)
    return int(match.group())


def battle_number(page):
    return int(page.locator('[data-tf-battle]').first.get_attribute('data-tf-battle'))


def scores(page):
    return [integer_text(page, f'[data-tf-wins="{seat}"]') for seat in range(2)]


def sizes(page):
    return [integer_text(page, f'[data-tf-deck-size="{seat}"]') for seat in range(2)]


def offered_ids(page):
    return page.locator('[data-tfon=reward]').evaluate_all(
        '(elements) => elements.map(e => e.dataset.cardId)')


def choose_reward(page, index):
    page.locator(f'[data-tfon=reward][data-key="{index}"]').click()
    page.locator('[data-tfon=confirm-reward]').click()


def play_campaign(host, guest, take, check_width):
    """Use the two genuine player interfaces through scoring and subsequent reload."""
    pages = [host, guest]
    starting_size = sizes(host)
    draft_count = 0
    previous_score = [0, 0]
    placed = 0
    captured = False
    deployment = [0, 0]
    last_turn = [None, None]
    deadline = monotonic() + 420
    while monotonic() < deadline:
        if all(p.locator('.gazette').count() and not p.locator('[data-tfon=read-edition]').count() for p in pages):
            break
        if all(p.locator('[data-tfon=read-edition]').count() for p in pages):
            datelines = [p.locator('.gz-dateline').inner_text() for p in pages]
            assert datelines[0] == datelines[1]
            for p in pages:
                check_width(p)
                assert p.locator('.gazette img').evaluate('im => im.decode().then(() => im.naturalWidth > 0)')
                p.locator('[data-tfon=read-edition]').click()
            continue
        if all(p.locator('[data-tf-draft]').count() for p in pages):
            expect(host.locator('[data-tfon=reward]')).to_have_count(3)
            expect(guest.locator('[data-tfon=reward]')).to_have_count(3)
            offers = [offered_ids(p) for p in pages]
            assert all(len(set(a)) == 3 and all(a) for a in offers), offers
            current = scores(host)
            assert current == scores(guest), 'Peers disagree on the series score'
            assert max(current) < 5 and sum(current) - sum(previous_score) in (0, 1), current
            assert all(x >= y for x, y in zip(current, previous_score))
            assert sizes(host) == [n + draft_count for n in starting_size]
            draft_count += 1
            old_battle = battle_number(host)
            if draft_count == 1:
                take(host, 'Triple-Frontier-Campaign-Draft.png')
                take(guest, 'Triple-Frontier-Mobile-Draft.png')
            first, second = (draft_count - 1) % 3, draft_count % 3
            choose_reward(host, first)
            expect(host.locator('[data-tf-picked]')).to_have_attribute('data-tf-picked', offers[0][first])
            if draft_count == 1:
                # Opening a room again while one player has drafted must restore
                # both that choice and the other player's original three offers.
                for p in pages:
                    p.reload()
                    expect(p.locator('[data-tf-draft]')).to_be_visible(timeout=20000)
                expect(host.locator('[data-tf-picked]')).to_have_attribute('data-tf-picked', offers[0][first])
            assert offered_ids(guest) == offers[1]
            choose_reward(guest, second)
            for p in pages:
                expect(p.locator('[data-tf-battle]').first).to_have_attribute('data-tf-battle', str(old_battle + 1), timeout=20000)
                assert sizes(p) == [n + draft_count for n in starting_size], 'Expected both drafted cards in new decks'
                assert scores(p) == current
                check_width(p)
            previous_score = current
            print(f'Completed battle {old_battle}, score {current}, decks {sizes(host)}', flush=True)
            continue

        for seat, page in enumerate(pages):
            if page.locator('.gazette, [data-tf-draft]').count():
                continue
            bunker = page.locator('[data-tfon=bunker-confirm]:enabled')
            if bunker.count():
                troops = page.locator('[data-tfon=bunker-troop]')
                for button in troops.all()[:2]:
                    button.click()
                bunker.click()
                continue
            effects = page.locator('[data-tfon=choose]:enabled')
            if effects.count():
                effects.first.click()
                continue
            commit = page.locator('[data-tfon=commit]:enabled')
            if not commit.count():
                continue
            battle = battle_number(page)
            turn = integer_text(page, '.tf-round b')
            if (battle, turn) != last_turn[seat]:
                last_turn[seat] = (battle, turn)
                deployment[seat] = 0

            # Keep the campaign finite with a consistent opponent strategy. Both
            # players take ordinary turns. The guest contests the opening battle.
            allowance = (2 if seat == 0 else int(battle == 1 and turn < 5))
            cards = page.locator('.tf-hand-card:not(.unfunded)')
            if deployment[seat] < allowance and cards.count():
                if cards.first.get_attribute('aria-pressed') != 'true':
                    cards.first.click()
                targets = page.locator('[data-tfon=place]:enabled')
                if targets.count():
                    targets.nth((turn + deployment[seat] + seat) % targets.count()).click()
                    deployment[seat] += 1
                    placed += 1
                    continue
            commit.click()
        if not captured and not host.locator('[data-tf-draft], .gazette').count():
            if host.locator('.tf-forces .tf-unit:not(.tf-order)').count() >= 4:
                check_width(host)
                check_width(guest)
                for p in pages:
                    card = p.locator('.tf-hand-card:not(.unfunded)').first
                    if (p.locator('[data-tfon=commit]:enabled').count() and card.count()
                            and card.get_attribute('aria-pressed') != 'true'):
                        card.click()
                take(host, 'Triple-Frontier-Painted-Board.png')
                take(guest, 'Triple-Frontier-Mobile-Painted-Board.png')
                guest.set_viewport_size({'width': 844, 'height': 390})
                check_width(guest)
                take(guest, 'Triple-Frontier-Landscape-Painted-Board.png')
                guest.set_viewport_size({'width': 390, 'height': 844})
                captured = True
        host.wait_for_timeout(55)
    else:
        raise AssertionError(f'Campaign did not finish. Last score {previous_score}, drafts {draft_count}')

    def printed_score(page, seat):
        figures = page.locator('.gz-ledger dd').all_text_contents()
        score = [int(figures[0]), int(figures[1])]
        return score if seat == 0 else score[::-1]

    final_score = printed_score(host, 0)
    assert max(final_score) == 5 and min(final_score) < 5
    assert printed_score(guest, 1) == final_score
    assert draft_count >= 4 and placed > 0
    assert not any(p.locator('[data-tf-draft]').count() for p in pages)
    for seat, page in enumerate(pages):
        won = final_score[seat] == 5
        expected = '1016' if won else '984'
        expect(page.locator('.gz-verdict')).to_have_text('Victory' if won else 'Defeat')
        assert expected in page.locator('.gz-ledger').inner_text()
        assert page.locator('.gazette img').evaluate('im => im.decode().then(() => im.naturalWidth > 0)')
        check_width(page)
        page.get_by_role('button', name='Return to lobby').click()
        expect(page.locator('.tf-rating')).to_contain_text(expected)
        page.locator('[data-tfon=resume]').first.click()
        expect(page.locator('.gazette')).to_be_visible()
        assert printed_score(page, seat) == final_score
        page.get_by_role('button', name='Return to lobby').click()
        expect(page.locator('.tf-rating')).to_contain_text(expected)
    print(f'PASS: Campaign ended {final_score}, {draft_count} drafts, {placed} deployments, one Elo settlement.', flush=True)
