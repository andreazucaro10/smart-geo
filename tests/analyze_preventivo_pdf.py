# Analisi PDF preventivo: sottolineatura oggetto, spazio cliente->oggetto, piè di pagina, intestazione/piede
import sys
import pymupdf as fitz

MM = 72 / 25.4


def spans(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                if s["text"].strip():
                    out.append(s)
    return out


def find(sp, txt):
    return [s for s in sp if txt in s["text"]]


def hlines(page):
    res = []
    for d in page.get_drawings():
        for it in d["items"]:
            if it[0] == "l":
                p1, p2 = it[1], it[2]
                if abs(p1.y - p2.y) < 0.3:
                    res.append((min(p1.x, p2.x), max(p1.x, p2.x), p1.y, d.get("width")))
    return res


def analyze(path):
    doc = fitz.open(path)
    print(f"== {path}: {doc.page_count} pagine")
    ok = True
    p1 = doc[0]
    sp = spans(p1)
    # Oggetto
    ogg = find(sp, "prestazioni professionali relative")
    o_lbl = find(sp, "Oggetto:")[0]
    print("Oggetto label font:", o_lbl["font"], [round(v, 2) for v in o_lbl["bbox"]])
    seg = [s for s in sp if abs(s["bbox"][1] - ogg[0]["bbox"][1]) < 2 and s["bbox"][0] >= ogg[0]["bbox"][0] - 0.1]
    tx0 = min(s["bbox"][0] for s in seg); tx1 = max(s["bbox"][2] for s in seg)
    text = "".join(s["text"] for s in sorted(seg, key=lambda s: s["bbox"][0]))
    print("Oggetto text:", repr(text), "x0", round(tx0, 2), "x1", round(tx1, 2), "ybot", round(ogg[0]["bbox"][3], 2))
    under = [l for l in hlines(p1) if ogg[0]["bbox"][1] < l[2] < ogg[0]["bbox"][3] + 4]
    for l in under:
        print("  underline", [round(v, 2) for v in l[:3]], "w", l[3])
        c_start = abs(l[0] - tx0) <= 0.5; c_end = l[1] >= tx1 - 0.5
        print("  start ok" if c_start else "  START FAIL", "| end ok" if c_end else f"  END FAIL (missing {tx1 - l[1]:.2f}pt)")
        ok &= c_start and c_end
    # label not underlined
    lbl_under = [l for l in hlines(p1) if o_lbl["bbox"][1] < l[2] < o_lbl["bbox"][3] + 4 and l[0] < o_lbl["bbox"][2]]
    print("Oggetto: underline overlap:", lbl_under)
    ok &= not lbl_under
    # Gap CF -> Oggetto
    cf = find(sp, "RSSMRA80A01L219X")[0]
    cl = sorted([s for s in sp if abs(s["bbox"][0] - cf["bbox"][0]) < 1 and s["bbox"][1] > 150], key=lambda s: s["origin"][1])
    pitch = [round(cl[i + 1]["origin"][1] - cl[i]["origin"][1], 2) for i in range(len(cl) - 1)]
    gap_base = o_lbl["origin"][1] - cf["origin"][1]
    gap_box = o_lbl["bbox"][1] - cf["bbox"][3]
    print("Blocco cliente righe:", [s["text"] for s in cl], "interlinea pt:", pitch)
    print(f"CF baseline->Oggetto baseline {gap_base:.2f}pt ({gap_base / MM:.2f}mm); CF bottom->Oggetto top {gap_box:.2f}pt ({gap_box / MM:.2f}mm)")
    ok &= gap_box >= 22 - 0.5 or gap_base >= 22
    # Header/footer per pagina
    for i, pg in enumerate(doc):
        imgs = pg.get_images(); foot = find(spans(pg), "Geometra Andrea Zucaro")
        print(f"Pagina {i + 1}: immagini={len(imgs)} piede={'si' if foot else 'no'}")
        if i == 0: ok &= len(imgs) >= 1
        else: ok &= len(imgs) == 0
        if i == doc.page_count - 1: ok &= bool(foot)
        else: ok &= not foot
    last = doc[-1]; sl = spans(last)
    fl = [l for l in hlines(last) if l[2] > 700]
    print("Linea piede:", [[round(v, 2) for v in l[:3]] for l in fl])
    ok &= any(abs(l[0] - 45.35) < 0.5 and abs(l[1] - 549.92) < 0.5 for l in fl)
    for col, (first, rest, edge) in enumerate([("Geometra Andrea Zucaro", ["Via Monte Grappa", "San Mauro Torinese (TO)"], "L"),
                                                 ("C.F. ZCRNDR00D10L219O", ["Partita IVA", "iscrizione albo"], "C"),
                                                 ("studio@geometrazucaro.it", ["andrea.zucaro@geopec.it", "Cellulare"], "R")]):
        f = [s for s in sl if first in s["text"] and s["bbox"][1] > 700][0]
        fx0, fx1 = f["bbox"][0], f["bbox"][2]; c0 = (fx0 + fx1) / 2
        print(f"Col{col + 1} '{f['text']}' x0={fx0:.2f} x1={fx1:.2f} centro={c0:.2f}")
        if edge == "L": e = abs(fx0 - 45.35); print(f"   inizio vs 45.35: diff {e:.2f}"); ok &= e < 1.0
        if edge == "R": e = abs(fx1 - 549.92); print(f"   fine vs 549.92: diff {e:.2f}"); ok &= e < 1.0
        if edge == "C": e = abs(c0 - 297.64); print(f"   centro vs 297.64: diff {e:.2f}"); ok &= e < 1.5
        for r in rest:
            ss = [s for s in sl if r in s["text"] and s["bbox"][1] > 700]
            x0 = min(s["bbox"][0] for s in ss); x1 = max(s["bbox"][2] for s in ss)
            c = (x0 + x1) / 2
            print(f"   '{''.join(s['text'] for s in ss)}' x0={x0:.2f} x1={x1:.2f} centro={c:.2f} diff={c - c0:+.2f}")
            ok &= abs(c - c0) <= 1.5
    print("RISULTATO:", "PASS" if ok else "FAIL")
    return ok


if __name__ == "__main__":
    for p in sys.argv[1:]:
        analyze(p)
