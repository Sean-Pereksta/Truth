"""Two independent commanders publish, search, equip and revise the same public deck."""
from playwright.sync_api import expect


def builder(page):
    page.locator('[data-tfon=deckbuilder]').click()
    expect(page.get_by_role('dialog')).to_be_visible()


def public_decks_before_room(host, guest):
    builder(host)
    add = host.locator('[data-dk=add][data-key=infantry]')
    for _ in range(16):
        add.click()
    host.locator('[data-dk-input=name]').fill('Northern Bridge Guard')
    host.locator('[data-dk=close]').click()
    builder(host)
    expect(host.locator('[data-dk-input=name]')).to_have_value('Northern Bridge Guard')
    host.locator('[data-dk=publish]').click()
    equipped = host.locator('[data-tfon=deck][aria-pressed=true]')
    expect(equipped).to_contain_text('Northern Bridge Guard', timeout=15000)
    deck_id = equipped.get_attribute('data-key')

    builder(guest)
    guest.locator('[data-dk=tab][data-key=library]').click()
    guest.locator('[data-dk-input=search]').fill('BRID')
    guest.locator(f'[data-dk=preview][data-key="{deck_id}"]').click()
    expect(guest.locator('.dk-detail')).to_contain_text('Northstar')
    expect(guest.locator('[data-dk=edit]')).to_have_count(0)
    guest.locator('[data-dk=copy]').click()
    guest.locator('[data-dk=roster]').click()
    guest.locator('[data-dk-input=name]').fill('Bridge Reserve')
    guest.locator('[data-dk=publish]').click()
    expect(guest.locator('[data-tfon=deck][aria-pressed=true]')).to_contain_text('Bridge Reserve')
    builder(guest)
    guest.locator('[data-dk=tab][data-key=library]').click()
    guest.locator('[data-dk-input=search]').fill('nort')
    guest.locator(f'[data-dk=preview][data-key="{deck_id}"]').click()
    guest.locator('[data-dk=equip]').click()
    return deck_id


def revise_host_deck(host, guest, deck_id):
    # The host's reserved seat already holds v1. Editing the listing must not change it.
    host.locator('[data-tfon=lobby]').first.click()
    builder(host)
    host.locator('[data-dk=tab][data-key=mine]').click()
    host.locator(f'[data-dk=preview][data-key="{deck_id}"]').click()
    host.locator('[data-dk=edit]').click()
    for _ in range(16):
        host.locator('[data-dk=remove][data-key=infantry]').click()
    for _ in range(16):
        host.locator('[data-dk=add][data-key=rifle]').click()
    host.locator('[data-dk=publish]').click()
    expect(host.get_by_role('dialog')).to_have_count(0)
    host.locator('[data-tfon=resume]').first.click()
    expect(host.locator('.tf-code')).to_be_visible()

    guest.locator('[data-tfon=join]').first.click()
    expect(guest.locator('.tf-notice')).to_contain_text('selected deck has changed')
    builder(guest)
    guest.locator('[data-dk=tab][data-key=library]').click()
    guest.locator(f'[data-dk=preview][data-key="{deck_id}"]').click()
    guest.locator('[data-dk=equip]').click()


def check_starting_hands(host, guest):
    for page, card in [(host,'Infantry'),(guest,'Rifle-Man')]:
        expect(page.locator('.tf-card-title')).to_have_text([card]*5)
    print('Published and copied a public deck, found it by partial name, verified ownership, refreshed a stale selection, and played independent seat snapshots.',flush=True)
