"""Exercise the solo Bunker's choices, power timing, and reload behavior in Chromium.

Run with python tests/solo_bunker.py after installing Playwright and its Chromium
browser, or pass an installed Chromium executable using --chromium.
"""

import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright


def run(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).resolve().parents[1] / "index.html").as_uri() + "?solo=1")
    page.locator('[data-imm="brief"]').click()
    page.locator('[data-imm="launch"]').click()

    def encounter():
        return page.evaluate("""() => {
          S.phase='deploy'; S.round=3; S.enemyCommitted=true; S.pending=null;
          S.q=[[],[]]; S.budget=[12,12]; S.spent=0; S.delayed=[];
          S.destroyed=[[],[]]; S.hand=[[],[]]; S.board=[[[],[],[]],[[],[],[]]];
          const bunker=mk('bunker'), commander=mk('commander'), rifle=mk('rifle'),
            otherRifle=mk('rifle'), jeep=mk('jeep'), enemy=mk('infantry'),
            anotherFront=mk('rifle');
          for (const u of [commander,rifle,otherRifle,jeep,enemy,anotherFront]) u.ready=true;
          S.board[0][1]=[commander,rifle,otherRifle,jeep];
          S.board[1][1]=[enemy]; S.board[0][2]=[anotherFront];
          S.hand[0]=[bunker]; S.selected=bunker.u; deploy(1); reveal();
          return {
            commander:commander.u, rifle:rifle.u, other:otherRifle.u, jeep:jeep.u,
            bunker:bunker.u, enemy:enemy.u, another:anotherFront.u,
            expected:power(commander,0,1)+power(rifle,0,1)
          };
        }""")

    troops = encounter()
    choices = page.locator(".tf-garrison [data-garrison-troop]")
    assert choices.count() == 3
    assert page.locator(".tf-garrison").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.locator("[data-garrison-all]").click()
    assert page.locator("[data-garrison-troop]:checked").count() == 3
    page.locator("[data-garrison-clear]").click()
    assert page.locator("[data-garrison-troop]:checked").count() == 0
    for unit in [troops["commander"], troops["rifle"]]:
        page.locator(f'[data-garrison-troop="{unit}"]').check()
    assert f"+{troops['expected']} bunker power" in page.locator(".tf-garrison output").inner_text()
    page.reload()
    assert page.locator("[data-garrison-troop]:checked").count() == 2
    page.locator("[data-garrison-confirm]").click()

    outcome = page.evaluate("""() => ({
        units:S.board[0][1].map(u=>u.u), bonus:S.board[0][1].find(u=>u.id==='bunker').bonus,
        destroyed:S.destroyed[0].length, enemy:S.board[1][1][0].u, another:S.board[0][2][0].u,
        phase:S.phase
    })""")
    assert outcome == {"units": [troops["other"], troops["jeep"], troops["bunker"]],
                       "bonus": troops["expected"], "destroyed": 0, "enemy": troops["enemy"],
                       "another": troops["another"], "phase": "resolved"}

    encounter()
    page.locator("[data-garrison-confirm]").click()
    assert page.evaluate("S.board[0][1].length===5 && !S.board[0][1].at(-1).bonus")
    encounter()
    page.locator("[data-garrison-all]").click()
    page.locator("[data-garrison-confirm]").click()
    assert page.evaluate("S.board[0][1].map(u=>u.id).join() === 'jeep,bunker' && !S.destroyed[0].length")

    assert page.evaluate("""() => {
        const future=mk('mortar'), support=mk('commander'), bunker=mk('bunker');
        const infantry=[mk('infantry'),mk('rifle')];
        S.board[1][0]=[...infantry,future,support,bunker];
        for (const troop of infantry) troop.ready=true;
        support.ready=true;
        const expected=infantry.reduce((sum,u)=>sum+power(u,1,0),0);
        resolveFieldAbility(bunker,1,0);
        return S.board[1][0].map(u=>u.id).join()==='mortar,commander,bunker'
          && bunker.bonus===expected && !S.destroyed[1].length && !S.pending;
    }""")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", help="Path to a Chromium executable")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        try:
            run(browser)
        finally:
            browser.close()
    print("Solo Bunker passed subset selection, all/none, power snapshot, draft resume, and AI garrison.")
