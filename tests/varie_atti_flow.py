# Playwright body (browser_automation): Varie 'Accesso agli atti' automatic state flow on a TEST_ practice
import asyncio, json, subprocess
await page.set_viewport_size({"width": 1920, "height": 1080})
dlg = []
async def on_dialog(d):
    dlg.append(d.message); print("DIALOG:", d.message.replace('\n', ' | ')[:200]); await d.dismiss()
page.on("dialog", lambda d: asyncio.ensure_future(on_dialog(d)))
BASE = 'https://importa-gestionale.preview.emergentagent.com'
def rest(path):
    return json.loads(subprocess.run(['bash', '/app/tests/sb.sh', 'GET', path], capture_output=True, text=True).stdout)
try:
    await page.fill('[data-testid="login-email"]', 'studio@geometrazucaro.it')
    await page.fill('[data-testid="login-password"]', 'Geometra00.gest')
    await page.click('[data-testid="login-submit"]')
    await page.wait_for_timeout(4000)
    await page.goto(BASE + '/varie')
    await page.wait_for_timeout(4000)
    await page.get_by_role("button", name="Nuova Pratica").first.click()
    await page.wait_for_timeout(1500)
    await page.fill('input[placeholder="Nome proprietario"]', 'TEST_Atti Beta')
    await page.fill('[data-testid="contatti-telefono-input"]', '333 111 2222')
    await page.fill('[data-testid="contatti-mail-input"]', 'delivered@resend.dev')
    cb = page.locator('[data-testid="contatti-rubrica-1-checkbox"]')
    if await cb.is_checked():
        await page.click('label:has([data-testid="contatti-rubrica-1-checkbox"])', force=True)
    print("rubrica cb checked:", await cb.is_checked())
    await page.fill('[data-testid="varie-indirizzo-input"]', 'Via TEST Atti 2'); await page.keyboard.press('Escape')
    await page.fill('[data-testid="varie-citta-input"]', 'TestCity'); await page.keyboard.press('Escape')
    await page.fill('[data-testid="varie-committente-input"]', 'TEST_Comm'); await page.keyboard.press('Escape')
    await page.select_option('[data-testid="varie-stato-select"]', '1')
    await page.select_option('[data-testid="varie-tipo-incarico-input"]', label='Accesso agli atti')
    await page.fill('textarea[name="note"]', 'Inviata in data dodici marzo')
    await page.get_by_role("button", name="Salva", exact=True).click()
    await page.wait_for_timeout(2500)
    if await page.is_visible('[data-testid="conferma-rubrica-dialog"]'):
        await page.click('[data-testid="conferma-rubrica-1-non_aggiungere"]', force=True)
        await page.click('[data-testid="conferma-rubrica-salva"]')
        await page.wait_for_timeout(2500)
    print("dialogs on create (expect 0):", len(dlg))
    rows = rest('varie?select=id,registrazione,note&proprieta=eq.TEST_Atti%20Beta')
    print("CREATED:", rows)
    vid = rows[0]['id']
    open('/tmp/varie_id', 'w').write(str(vid))
    async def edit(note, stato=None, label=''):
        await page.evaluate(f"() => {{ history.pushState({{}}, '', '/varie?apri={vid}'); dispatchEvent(new PopStateEvent('popstate')); }}")
        await page.wait_for_selector('textarea[name="note"]', timeout=8000)
        await page.wait_for_timeout(800)
        await page.fill('textarea[name="note"]', note)
        if stato:
            await page.select_option('[data-testid="varie-stato-select"]', stato)
        await page.get_by_role("button", name="Modifica", exact=True).click()
        await page.wait_for_timeout(2500)
        r = rest(f'varie?select=registrazione,note&id=eq.{vid}')[0]
        print(f"{label}: note={r['note']!r} -> stato {r['registrazione']}")
        return r['registrazione']
    await edit('', label='A clear note (expect 1)')
    await edit('Inviata in data dodici marzo', label='B Inviata free-text (expect 5)')
    await edit('Nota: manca pagamento. Inviata in data dodici marzo', label='C manca not at start (expect 5)')
    await edit('Manca pagamento - Inviata in data dodici marzo', label='D Manca at start (expect 2)')
    await edit('Inviata in data dodici marzo', label='E removed Manca (expect 3)')
    await edit('Manca pagamento', stato='1', label='F manual Da fare + Manca (expect 1)')
    await edit('', label='G removed Manca (expect 3)')
    await edit('Pratica inviata in data 5 maggio', label='H inviata not at start (expect 3)')
    print("dialogs on edit (expect 0):", len(dlg))
except Exception as e:
    print("ERR", e)
