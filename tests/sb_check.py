# Read-only Supabase check: stati ordering, pratica 131 state, and server-side ordering of comune_catasto
import os, sys, requests
URL = "https://abnjvrcsruixbfepbtgz.supabase.co"
KEY = [l.split("=", 1)[1].strip() for l in open("/app/frontend/.env") if l.startswith("VITE_SUPABASE_ANON_KEY")][0]
r = requests.post(f"{URL}/auth/v1/token?grant_type=password", headers={"apikey": KEY},
                  json={"email": "andrea.zucaro10@gmail.com", "password": "Geometra00.gest"}, timeout=90)
tok = r.json()["access_token"]; uid = r.json()["user"]["id"]
H = {"apikey": KEY, "Authorization": f"Bearer {tok}"}
print("stati:", requests.get(f"{URL}/rest/v1/stati_generali?select=id,descrizione,ordinamento&order=ordinamento", headers=H).json())
p = requests.get(f"{URL}/rest/v1/comune_catasto?id=eq.131&select=id,committente,proprieta,stato,comune,catasto,fine_lavori,tipo_incarico,tipo_pratica,updated_at", headers=H).json()
print("131:", p)
if len(sys.argv) > 1 and sys.argv[1] == "order":
    rows = requests.get(f"{URL}/rest/v1/comune_catasto?user_id=eq.{uid}&select=id,stato,created_at,stato_info:stati_generali(descrizione,ordinamento)&order=stato_info(ordinamento).asc,created_at.desc", headers=H).json()
    print("total", len(rows))
    seq = []
    for x in rows:
        d = x["stato_info"]["descrizione"] if x["stato_info"] else None
        if not seq or seq[-1][0] != d: seq.append([d, 0])
        seq[-1][1] += 1
    print("blocks:", seq)
    bad = 0
    for a, b in zip(rows, rows[1:]):
        if a["stato"] == b["stato"] and a["created_at"] < b["created_at"]: bad += 1
    print("created_at desc violations within blocks:", bad)
