await page.set_viewport_size({"width": 390, "height": 760})

async def block(route):
    if route.request.method in ("POST", "PATCH", "PUT", "DELETE") and "/rest/v1/" in route.request.url and "/rpc/" not in route.request.url:
        print("BLOCKED write", route.request.method, route.request.url[:120])
        await route.abort()
    else:
        await route.continue_()
await page.route("**/*", block)

async def nav(p):
    await page.evaluate("(p) => { window.history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }", p)
    await page.wait_for_timeout(3500)

INFO = """() => {
  const m = document.querySelector('main');
  const t = document.querySelector('table.tabella-mobile, table.tabella-distesa');
  const rows = t ? [...t.querySelectorAll('tbody tr.riga-scheda')] : [];
  const r = rows[0];
  let lab = null, disp = null, w = null;
  if (r) { disp = getComputedStyle(r).display; w = Math.round(r.getBoundingClientRect().width);
    lab = [...r.children].map(td => (td.getAttribute('data-label')||'') + '=' + getComputedStyle(td,'::before').content.slice(0,20) + '|' + getComputedStyle(td,'::before').textTransform + '|' + getComputedStyle(td,'::before').fontSize).slice(0,8); }
  const ox = [...document.querySelectorAll('main *')].filter(e => e.scrollWidth > e.clientWidth + 2 && ['auto','scroll'].includes(getComputedStyle(e).overflowX)).map(e => (e.getAttribute('data-testid')||e.className.toString().slice(0,40)) + ':' + (e.scrollWidth-e.clientWidth));
  return {cls: t && t.className, rows: rows.length, disp, w, lab, mainSW: m.scrollWidth, mainCW: m.clientWidth, docSW: document.documentElement.scrollWidth, vw: innerWidth, innerOverflowX: ox.slice(0,5)};
}"""

try:
    await page.goto("https://importa-gestionale.preview.emergentagent.com/")
    await page.wait_for_selector('input[type="email"]', timeout=15000)
    await page.fill('input[type="email"]', "andrea.zucaro10@gmail.com")
    await page.fill('input[autocomplete="current-password"]', "Geometra00.gest")
    await page.click('button[type="submit"]')
    await page.wait_for_selector("main", timeout=20000)
    await page.wait_for_timeout(2500)
    print("Logged in")

    # ---- Mobile search
    inp = page.locator('[data-testid="ricerca-generale-input"]')
    print("search input visible before tap:", await inp.is_visible())
    await page.click('[data-testid="ricerca-mobile-btn"]')
    await page.wait_for_timeout(500)
    focused = await page.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-testid')")
    box = await inp.bounding_box()
    print("after tap visible:", await inp.is_visible(), "focused:", focused, "box:", box)
    await page.keyboard.type("marrone", delay=50)
    await page.wait_for_timeout(2500)
    res = page.locator('[data-testid^="ricerca-risultato-"]')
    n = await res.count()
    groups = await page.evaluate("() => [...document.querySelectorAll('header .uppercase.tracking-wide')].map(e=>e.textContent)")
    print("results:", n, "groups:", groups)
    await page.screenshot(path="m_search.jpg", quality=40, full_page=False)
    if n:
        dd = await page.evaluate("() => { const b = document.querySelector('[data-testid^=\"ricerca-risultato-\"]').closest('.absolute'); const r=b.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; }")
        print("dropdown rect:", dd)
        await res.first.tap() if False else await res.first.click()
        await page.wait_for_timeout(2500)
        print("navigated to:", page.url, "search still visible:", await inp.is_visible())
        await page.screenshot(path="m_search_nav.jpg", quality=40, full_page=False)
        # close any opened modal
        ann = page.locator(".modal-overlay button, .fixed.inset-0 button").filter(has_text="Annulla")
        if await ann.count():
            await ann.last.click(); await page.wait_for_timeout(600); print("closed modal from search")
    # blur closes
    await page.click('[data-testid="ricerca-mobile-btn"]')
    await page.wait_for_timeout(400)
    print("reopen visible:", await inp.is_visible())
    await page.evaluate("() => document.activeElement.blur()")
    await page.wait_for_timeout(500)
    print("after blur visible:", await inp.is_visible())

    # ---- Mobile cards
    for p in ["/preventivi", "/contabilita", "/spese", "/rubrica", "/comune-catasto", "/ape", "/varie"]:
        await nav(p)
        info = await page.evaluate(INFO)
        print(p, info)
        await page.screenshot(path=f"m{p.replace('/','_')}.jpg", quality=40, full_page=False)
except Exception as e:
    print("ERROR", e)
