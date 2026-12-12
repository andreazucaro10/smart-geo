# helper: python3 sb.py METHOD path [json] [as=collab]
import sys, json, requests
exec(open('/app/tests/supabase_rls_check.py').read().split("TABLES =")[0])
who = 'collab' if 'as=collab' in sys.argv else 'tit'
args=[a for a in sys.argv[1:] if not a.startswith('as=')]
tok = login(*(('andrea.zucaro10@gmail.com','test123') if who=='collab' else ('studio@geometrazucaro.it','Geometra00.gest')))
h={'apikey':KEY,'Authorization':f'Bearer {tok}','Content-Type':'application/json','Prefer':'return=representation'}
r=requests.request(args[0], f"{URL}/rest/v1/{args[1]}", headers=h, data=args[2] if len(args)>2 else None)
print(r.status_code, r.text[:3000])
