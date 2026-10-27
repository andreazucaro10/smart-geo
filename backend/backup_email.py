import asyncio
import base64
import hmac
import io
import json
import logging
import os
from datetime import date, datetime
from decimal import Decimal
from html import escape

import httpx
import psycopg2
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from openpyxl import Workbook

logger = logging.getLogger(__name__)
router = APIRouter()

EMAIL_BASE_URL = "https://integrations.emergentagent.com"
_runs_visti: set[str] = set()


def _assert_safe_email(subject: str, html: str) -> None:
    low = html.lower()
    if any(t in low for t in ("<form", "<input", "<textarea", "<select")):
        raise ValueError("No forms or input fields in email (G2)")
    if "href=" in low or "src=" in low:
        raise ValueError("Backup email must not contain links or assets (G3)")


def _valore(v):
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    if isinstance(v, (dict, list)):
        return json.dumps(v, ensure_ascii=False)
    return v


def leggi_dati() -> dict[str, list[dict]]:
    con = psycopg2.connect(os.environ["SUPABASE_DB_URL"])
    try:
        cur = con.cursor()
        cur.execute("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1")
        tabelle = [r[0] for r in cur.fetchall()]
        dati = {}
        for t in tabelle:
            cur.execute(f'select * from public."{t}"')
            colonne = [c[0] for c in cur.description]
            dati[t] = [{c: _valore(v) for c, v in zip(colonne, r)} for r in cur.fetchall()]
        return dati
    finally:
        con.close()


def crea_excel(dati: dict[str, list[dict]]) -> bytes:
    wb = Workbook()
    wb.remove(wb.active)
    for t, righe in dati.items():
        ws = wb.create_sheet(t[:31])
        if not righe:
            ws.append(["(nessun dato)"])
            continue
        colonne = list(righe[0].keys())
        ws.append(colonne)
        for r in righe:
            ws.append([r.get(c) if not isinstance(r.get(c), str) or len(r.get(c)) < 32000 else r.get(c)[:32000] for c in colonne])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


async def invia_copia() -> str | None:
    dati = await asyncio.to_thread(leggi_dati)
    oggi = date.today().isoformat()
    file_json = json.dumps({"creato_il": datetime.now().isoformat(), "tabelle": dati}, ensure_ascii=False, indent=1).encode()
    file_xlsx = crea_excel(dati)
    totale = sum(len(r) for r in dati.values())
    nome = os.environ["EMAIL_FROM_NAME"]
    subject = f"Copia settimanale dei dati del gestionale - {oggi}"
    righe = "".join(f"<tr><td style='padding:2px 12px 2px 0'>{escape(t)}</td><td align='right'>{len(r)}</td></tr>" for t, r in dati.items() if r)
    html = (
        "<table role='presentation' width='100%'><tr><td style='padding:24px;font-family:Arial,sans-serif;color:#171717'>"
        f"<p>Ecco la copia di sicurezza del gestionale del {escape(oggi)}: {totale} record in totale.</p>"
        "<p>In allegato trovi il file Excel (un foglio per ogni tabella) e il file completo .json per un eventuale ripristino.</p>"
        f"<table style='font-size:13px'>{righe}</table>"
        f"<p style='font-size:12px;color:#888'>Inviato in automatico da {escape(nome)} ogni luned\u00ec alle 9:00.</p>"
        "</td></tr></table>"
    )
    _assert_safe_email(subject, html)
    payload = {
        "to": [os.environ["BACKUP_EMAIL_TO"]],
        "subject": subject,
        "html": html,
        "from_name": nome,
        "attachments": [
            {"filename": f"copia-gestionale-{oggi}.xlsx", "content": base64.b64encode(file_xlsx).decode()},
            {"filename": f"copia-gestionale-{oggi}.json", "content": base64.b64encode(file_json).decode()},
        ],
    }
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(f"{EMAIL_BASE_URL}/api/v1/email/send", headers={"X-Email-Key": os.environ["EMERGENT_EMAIL_KEY"]}, json=payload)
    if resp.status_code >= 400:
        logger.error(f"Invio copia fallito: {resp.status_code} {resp.text}")
        return None
    logger.info(f"Copia dati inviata ({totale} record)")
    return resp.json().get("id")


async def _invia_in_sicurezza():
    try:
        await invia_copia()
    except Exception as e:
        logger.error(f"Errore invio copia: {e}")


@router.post("/cron/backup-settimanale")
async def cron_backup(request: Request, tasks: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    if not token or not hmac.compare_digest(token, os.environ["WEBHOOK_CRON_SECRET"]):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        corpo = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid body")
    run_id = request.headers.get("x-webhook-id") or (corpo or {}).get("run_id") or ""
    if run_id and run_id in _runs_visti:
        return {"status": "duplicate"}
    if run_id:
        _runs_visti.add(run_id)
    tasks.add_task(_invia_in_sicurezza)
    return {"status": "accepted"}
