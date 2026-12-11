"""Check the field guide, regional papers, saved issues and solo campaign endings."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def run(browser):
    game = (Path(__file__).resolve().parents[1] / 'index.html').as_uri()
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(game)
    page.get_by_role('button', name='Field guide').click()
    guide = page.get_by_role('dialog')
    for image in guide.locator('img').all():
        assert image.evaluate("im => im.decode().then(() => im.currentSrc.includes('portrait.webp'))")
    guide.get_by_role('button', name='Close').click()
    page.locator('[data-imm=enter]').click()
    page.locator('[data-imm=brief]').click()
    page.locator('[data-imm=launch]').click()
    for lane, terrain in enumerate(['village', 'bridge', 'airfield']):
        front = page.locator('.wb-front').nth(lane)
        url = front.evaluate("el => getComputedStyle(el).backgroundImage.slice(5,-2)")
        assert url == (Path(__file__).resolve().parents[1] / 'assets' / 'fronts' / (terrain + '.webp')).as_uri()
        assert page.evaluate("async url => { const im = new Image(); im.src=url; await im.decode(); return im.naturalWidth > 0 }", url)

    def issue(operation, winner, prior_losses=0):
        # Start from legal, settled last-turn positions and use the game's Finish Battle control.
        page.evaluate("""([operation, winner, losses]) => {
          S.battle=operation; S.score=[0,losses]; S.round=7; S.phase='resolved';
          S.board=[[[],[],[]],[[],[],[]]]; S.q=[[],[]]; S.pending=null; S.reviewing=false;
          S.dingosDone=true; S.history=[];
          if (winner !== -1) for (const lane of [0,1]) S.board[winner][lane].push(mk('rifle'));
          render();
        }""", [operation, winner, prior_losses])
        page.locator('[data-act=next]').click()
        paper = page.locator('.gazette')
        expect(paper).to_be_visible()
        assert paper.locator('img').evaluate('im => im.decode().then(() => im.naturalWidth > 0)')
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        return paper

    paper = issue(1, 0)
    expect(paper.locator('.gz-verdict')).to_have_text('Victory')
    expect(paper.locator('.gz-dateline')).to_contain_text('Woodland Outpost')
    source = paper.locator('img').get_attribute('src')
    page.reload()
    page.locator('[data-imm=enter]').click()
    expect(page.locator('.gazette img')).to_have_attribute('src', source)
    page.locator('[data-imm=review]').click()
    page.locator('[data-imm=report]').click()
    page.locator('[data-imm=depot]').click()
    page.locator('[data-act=draft]').first.click()
    page.locator('[data-act=continue]').click()
    expect(page.locator('.mapcanvas')).to_be_visible()

    page.set_viewport_size({'width':844, 'height':390})
    paper = issue(7, 1, 2)
    expect(paper.locator('h2')).to_have_text('Campaign ends in defeat')
    expect(paper.locator('img')).to_have_attribute('src', './assets/gazette/river-bridge-defeat.webp')
    expect(page.locator('[data-imm=new]')).to_be_visible()
    page.set_viewport_size({'width':1280, 'height':800})
    paper = issue(13, -1)
    expect(paper.locator('.gz-verdict')).to_have_text('Stalemate')
    paper = issue(15, 1, 0)
    expect(paper.locator('h2')).to_have_text('Campaign ends in victory')
    expect(paper.locator('.gz-story h3')).to_have_text('Headquarters shutters drawn')
    expect(paper.locator('img')).to_have_attribute('src', './assets/gazette/high-command-victory.webp')
    page.once('dialog', lambda d: d.accept())
    page.locator('[data-imm=new]').click()
    expect(page.locator('.mapcanvas')).to_be_visible()
    assert page.evaluate('S.battle === 0')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--chromium')
    args = parser.parse_args()
    with sync_playwright() as driver:
        with driver.chromium.launch(executable_path=args.chromium) as browser:
            run(browser)
    print('Solo Gazette passed opening, art, outcome, rollover, reload and replay checks.')
