# Collaboratore write-permission checks on titolare-only tables (creates only TEST_ rows, removes them as titolare)
import requests, json
exec(open('/app/tests/supabase_rls_check.py').read().split("TABLES =")[0])

ta = login('studio@geometrazucaro.it', 'Geometra00.gest')
tc = login('andrea.zucaro10@gmail.com', 'test123')
H = lambda t: {'apikey': KEY, 'Authorization': f'Bearer {t}', 'Content-Type': 'application/json', 'Prefer': 'return=representation'}

r = requests.get(f"{URL}/rest/v1/scadenze?select=*&limit=1", headers=H(ta)); print('scadenze cols', list(r.json()[0].keys()) if r.json() else r.text)
r = requests.get(f"{URL}/rest/v1/cestino?select=*&limit=1", headers=H(ta)); print('cestino', r.status_code, r.text[:300])

# collab insert in cestino
r = requests.post(f"{URL}/rest/v1/cestino", headers=H(tc), json={'tabella': 'planner_tasks', 'record_id': 'TEST_rls', 'titolo': 'TEST_rls_collab', 'dati': {}})
print('collab insert cestino', r.status_code, r.text[:300])
# titolare view & cleanup
r = requests.get(f"{URL}/rest/v1/cestino?titolo=eq.TEST_rls_collab&select=id", headers=H(ta)); print('titolare sees', r.text)
for row in r.json():
    d = requests.delete(f"{URL}/rest/v1/cestino?id=eq.{row['id']}", headers=H(ta)); print('cleanup', d.status_code)
# collab insert in backup_copie
r = requests.post(f"{URL}/rest/v1/backup_copie", headers=H(tc), json={'dati': {'TEST_': 1}, 'record': 0})
print('collab insert backup_copie', r.status_code, r.text[:200])
for row in (r.json() if r.status_code == 201 else []):
    d = requests.delete(f"{URL}/rest/v1/backup_copie?id=eq.{row['id']}", headers=H(ta)); print('cleanup backup', d.status_code, d.text[:100])
# collab update impostazioni / parametri_azienda (no-op filter that matches nothing)
for t in ['impostazioni', 'parametri_azienda', 'membri']:
    r = requests.patch(f"{URL}/rest/v1/{t}?id=eq.-999", headers=H(tc), json={})
    print('collab patch noop', t, r.status_code, r.text[:150])
r = requests.get(f"{URL}/rest/v1/membri?select=*", headers=H(tc)); print('collab membri', r.text[:300])
r = requests.get(f"{URL}/rest/v1/impostazioni?select=*", headers=H(tc)); print('collab impostazioni keys', list(r.json()[0].keys()) if r.json() else r.text)
