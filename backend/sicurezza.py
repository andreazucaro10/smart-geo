import logging
import os
import re
import time
import uuid
from datetime import datetime, timedelta, timezone
from html import escape
from typing import Literal, Optional

import httpx
from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel

from emailer import nome_mittente, send_email

logger = logging.getLogger(__name__)
TipoEvento = Literal["accesso", "apertura", "uscita", "uscita_ovunque", "download_dati"]
_cache_token: dict[str, tuple[dict, float]] = {}


class Evento(BaseModel):
    tipo: TipoEvento


class Tentativo(BaseModel):
    email: str


def _ip(request: Request) -> str:
    inoltrato = request.headers.get("x-forwarded-for", "")
    return (inoltrato.split(",")[0].strip() if inoltrato else "") or (request.client.host if request.client else "")


def _dispositivo(ua: str) -> str:
    sistemi = [("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"), ("Windows", "Windows"), ("Mac OS X", "Mac"), ("CrOS", "ChromeOS"), ("Linux", "Linux")]
    browser = [("Edg/", "Edge"), ("OPR/", "Opera"), ("SamsungBrowser", "Samsung Internet"), ("Firefox/", "Firefox"), ("CriOS", "Chrome"), ("Chrome/", "Chrome"), ("Safari/", "Safari")]
    so = next((n for k, n in sistemi if k in ua), "Sconosciuto")
    br = next((n for k, n in browser if k in ua), "Browser sconosciuto")
    return f"{br} su {so}"


def _autorizzati() -> set[str]:
    return {e.strip().lower() for e in os.environ["ALLOWED_EMAILS"].split(",") if e.strip()}


async def _utente(authorization: Optional[str]) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Accesso richiesto")
    token = authorization[7:]
    in_cache = _cache_token.get(token)
    if in_cache and in_cache[1] > time.time():
        return in_cache[0]
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(f"{os.environ['SUPABASE_URL']}/auth/v1/user",
                             headers={"apikey": os.environ["SUPABASE_ANON_KEY"], "Authorization": f"Bearer {token}"})
    if r.status_code != 200:
        raise HTTPException(401, "Sessione non valida")
    utente = r.json()
    _cache_token[token] = (utente, time.time() + 60)
    return utente


async def _avvisa(db, chiave: str, oggetto: str, righe: list[tuple[str, str]]):
    adesso = datetime.now(timezone.utc)
    if await db.sicurezza_avvisi.find_one({"chiave": chiave, "data": {"$gte": (adesso - timedelta(minutes=30)).isoformat()}}):
        return
    await db.sicurezza_avvisi.insert_one({"chiave": chiave, "data": adesso.isoformat()})
    celle = "".join(f'<tr><td style="padding:4px 12px 4px 0;color:#737373">{escape(k)}</td><td style="padding:4px 0;color:#171717"><strong>{escape(v)}</strong></td></tr>' for k, v in righe)
    html = (f'<table role="presentation" width="100%"><tr><td style="padding:24px;font-family:Arial,sans-serif;font-size:14px">'
            f'<p style="font-size:16px;color:#171717"><strong>{escape(oggetto)}</strong></p>'
            f'<table role="presentation">{celle}</table>'
            f'<p style="color:#525252">Se non sei stato tu, apri il gestionale, vai in «Sicurezza e accessi» e premi «Esci da tutti i dispositivi», poi cambia la password.</p>'
            f'<p style="font-size:12px;color:#888">Avviso automatico di {escape(nome_mittente())}. Non ti chiederemo mai la password per email.</p>'
            f'</td></tr></table>')
    try:
        await send_email(to=[os.environ["BACKUP_EMAIL_TO"]], subject=f"{nome_mittente()}: {oggetto}", html=html,
                         idempotency_key=f"sicurezza-{uuid.uuid4()}")
    except Exception as e:  # l'avviso non deve mai bloccare l'accesso
        logger.warning("Avviso di sicurezza non inviato: %s", e)


def crea_router(db) -> APIRouter:
    router = APIRouter(prefix="/api/sicurezza")

    @router.post("/evento")
    async def registra_evento(evento: Evento, request: Request, authorization: Optional[str] = Header(None)):
        utente = await _utente(authorization)
        email = (utente.get("email") or "").lower()
        ua = request.headers.get("user-agent", "")[:400]
        ip, dispositivo = _ip(request), _dispositivo(ua)
        autorizzato = email in _autorizzati()
        tipo = evento.tipo if autorizzato else "non_autorizzato"
        nuovo = tipo in ("accesso", "apertura") and not await db.sicurezza_eventi.find_one(
            {"email": email, "ip": ip, "dispositivo": dispositivo, "tipo": {"$in": ["accesso", "apertura"]}})
        adesso = datetime.now(timezone.utc).isoformat()
        await db.sicurezza_eventi.insert_one({"id": str(uuid.uuid4()), "data": adesso, "tipo": tipo, "email": email,
                                              "ip": ip, "dispositivo": dispositivo, "user_agent": ua, "nuovo_dispositivo": nuovo})
        dettagli = [("Email", email), ("Quando", adesso[:19].replace("T", " ") + " UTC"), ("Dispositivo", dispositivo), ("Indirizzo IP", ip)]
        if not autorizzato:
            await _avvisa(db, f"nonaut-{email}", "Accesso bloccato di un utente non autorizzato", dettagli)
        elif nuovo:
            await _avvisa(db, f"nuovo-{email}-{ip}-{dispositivo}", "Nuovo accesso da un dispositivo o IP mai visto", dettagli)
        return {"autorizzato": autorizzato}

    @router.post("/tentativo-fallito")
    async def tentativo_fallito(t: Tentativo, request: Request):
        ip = _ip(request)
        da = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat()
        if await db.sicurezza_eventi.count_documents({"ip": ip, "tipo": "tentativo_fallito", "data": {"$gte": da}}) >= 30:
            raise HTTPException(429, "Troppi tentativi")
        email = re.sub(r"[^\w.@+-]", "", t.email.strip().lower())[:120]
        ua = request.headers.get("user-agent", "")[:400]
        dispositivo = _dispositivo(ua)
        await db.sicurezza_eventi.insert_one({"id": str(uuid.uuid4()), "data": datetime.now(timezone.utc).isoformat(), "tipo": "tentativo_fallito",
                                              "email": email, "ip": ip, "dispositivo": dispositivo, "user_agent": ua, "nuovo_dispositivo": False})
        recenti = await db.sicurezza_eventi.count_documents({"tipo": "tentativo_fallito", "data": {"$gte": da}, "$or": [{"ip": ip}, {"email": email}]})
        if recenti >= 3:
            await _avvisa(db, f"falliti-{ip}", f"{recenti} tentativi di accesso falliti negli ultimi 15 minuti",
                          [("Email usata", email), ("Dispositivo", dispositivo), ("Indirizzo IP", ip)])
        return {"ok": True}

    @router.get("/eventi")
    async def elenco_eventi(authorization: Optional[str] = Header(None)):
        utente = await _utente(authorization)
        if (utente.get("email") or "").lower() not in _autorizzati():
            raise HTTPException(403, "Non autorizzato")
        return await db.sicurezza_eventi.find({}, {"_id": 0, "user_agent": 0}).sort("data", -1).to_list(1000)

    return router
