#!/bin/bash
# usage: sb.sh METHOD path [data]  -- Supabase REST helper using captured headers
H=/tmp/hdrs.json
AK=$(python3 -c "import json;print(json.load(open('$H'))['apikey'])")
AU=$(python3 -c "import json;print(json.load(open('$H'))['authorization'])")
curl -s -X "$1" "https://jmpzkrmuzjawpvdepkve.supabase.co/rest/v1/$2" -H "apikey: $AK" -H "Authorization: $AU" -H "Content-Type: application/json" -H "Prefer: return=representation" ${3:+-d "$3"}
echo
