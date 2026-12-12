# Supabase RLS check: compares what titolare vs collaboratore can read (read-only, no writes)
import os, requests

env = {}
for line in open('/app/frontend/.env'):
    if '=' in line:
        k, v = line.strip().split('=', 1)
        env[k] = v.strip('"').strip("'")
URL = env['VITE_SUPABASE_URL'].rstrip('/')
KEY = env['VITE_SUPABASE_ANON_KEY']

def login(email, pw):
    r = requests.post(f"{URL}/auth/v1/token?grant_type=password", headers={'apikey': KEY}, json={'email': email, 'password': pw})
    r.raise_for_status()
    return r.json()['access_token']

TABLES = ['scadenze', 'planner_tasks', 'fatture', 'rubrica', 'ape', 'comune_catasto', 'varie', 'preventivi', 'cestino',
          'backup_copie', 'membri', 'sessioni', 'attivita_log', 'impostazioni', 'parametri_azienda', 'parametri_fatturazione',
          'profiles', 'committenti_nascosti', 'prestazioni', 'stati_scadenze']

def counts(tok):
    h = {'apikey': KEY, 'Authorization': f'Bearer {tok}', 'Prefer': 'count=exact', 'Range': '0-0'}
    out = {}
    for t in TABLES:
        r = requests.get(f"{URL}/rest/v1/{t}?select=*", headers=h)
        out[t] = (r.status_code, r.headers.get('content-range'))
    rr = requests.post(f"{URL}/rest/v1/rpc/mio_ruolo", headers={'apikey': KEY, 'Authorization': f'Bearer {tok}'}, json={})
    out['rpc mio_ruolo'] = (rr.status_code, rr.text[:200])
    return out

a = counts(login('studio@geometrazucaro.it', 'Geometra00.gest'))
b = counts(login('andrea.zucaro10@gmail.com', 'test123'))
for t in a:
    print(f"{t:25s} TITOLARE {a[t]}   COLLAB {b[t]}")
