await page.set_viewport_size({"width": 390, "height": 760})
BASE = "https://importa-gestionale.preview.emergentagent.com"

async def nav(p):
    await page.evaluate("(p) => { window.history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }", p)
    await page.wait_for_timeout(3500)

CHECK = """(label) => {
  const ov = document.querySelector('[data-testid="preventivo-form"]') || [...document.querySelectorAll('.modal-overlay, .fixed.inset-0')].pop();
  if (!ov) return {err: 'no overlay'};
  const box = ov.matches('[data-testid="preventivo-form"]') ? ov : ov.firstElementChild;
  const sc = [box, ov].find(e => e.scrollHeight > e.clientHeight + 2) || box;
  const br = box.getBoundingClientRect();
  const h2 = box.querySelector('h2, h3');
  const hr = h2 ? h2.getBoundingClientRect() : null;
  const res = {boxTop: Math.round(br.top), boxBottom: Math.round(br.bottom), vh: innerHeight, headerTop: hr ? Math.round(hr.top) : null, header: h2 ? h2.textContent.trim() : null, scrollable: sc.scrollHeight - sc.clientHeight};
  sc.scrollTop = sc.scrollHeight;
  return res;
}"""

BTN = """() => {
  const ov = document.querySelector('[data-testid="preventivo-form"]') || [...document.querySelectorAll('.modal-overlay, .fixed.inset-0')].pop();
  const btns = [...ov.querySelectorAll('button')].filter(b => /^(Annulla|Salva|Modifica)$/.test(b.textContent.trim()));
  return btns.map(b => { const r = b.getBoundingClientRect(); const cx = r.left + r.width/2, cy = r.top + r.height/2;
    const hit = document.elementFromPoint(cx, cy); return {t: b.textContent.trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, clickable: !!hit && (hit === b || b.contains(hit))}; });
}"""

cases = [
    ("/comune-catasto", "Nuova Pratica"),
    ("/ape", "Nuova Pratica APE"),
    ("/varie", "Nuova Varia"),
    ("/rubrica", "Nuovo Contatto"),
    ("/contabilita", "Nuova Fattura"),
    ("/spese", "Nuova Scadenza"),
    ("/preventivi", "Nuovo Preventivo"),
]
try:
    await page.wait_for_selector('input[type="email"]', timeout=15000)
    await page.fill('input[type="email"]', "andrea.zucaro10@gmail.com")
    await page.fill('input[autocomplete="current-password"]', "Geometra00.gest")
    await page.click('button[type="submit"]')
    await page.wait_for_selector("main", timeout=20000)
    print("Logged in")
    for vp in VPS:
        await page.set_viewport_size({"width": vp[0], "height": vp[1]})
        for path, txt in cases:
            try:
                await nav(path)
                btn = page.locator("main button", has_text=txt).first
                await btn.click(timeout=8000)
                await page.wait_for_timeout(1200)
                info = await page.evaluate(CHECK, txt)
                await page.wait_for_timeout(400)
                btns = await page.evaluate(BTN)
                ok = info.get('headerTop') is not None and info['headerTop'] >= 0 and info['boxBottom'] <= info['vh'] + 1 and any(b['t'] == 'Annulla' and b['inView'] and b['clickable'] for b in btns) and any(b['t'] == 'Salva' and b['inView'] and b['clickable'] for b in btns)
                print(f"{vp} {path} [{txt}] OK={ok} info={info} btns={btns}")
                if SHOT and path in SHOT:
                    await page.screenshot(path=f"modal{cases.index((path, txt))}.jpg", quality=40, full_page=False)
                ann = page.locator('[data-testid="preventivo-annulla"]') if path == "/preventivi" else page.locator(".modal-overlay button, .fixed.inset-0 button").filter(has_text="Annulla").last
                await ann.click(timeout=5000)
                await page.wait_for_timeout(800)
                still = await page.evaluate("() => !!document.querySelector('[data-testid=\"preventivo-form\"]') || document.querySelectorAll('.modal-overlay').length")
                print(f"   closed via Annulla: {not still}")
            except Exception as e:
                print(f"{vp} {path} ERROR {e}")
                await page.keyboard.press("Escape")
except Exception as e:
    print("ERROR", e)
