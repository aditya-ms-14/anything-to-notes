"""Shared by the three readers: keeps notes.json up to date."""
import json, os, ssl, sys, urllib.request


def ready(folder, mode, title=""):
    """Make the notes folder and load (or start) its notes.json."""
    for d in ("source", "pages", "pics"):
        os.makedirs(os.path.join(folder, d), exist_ok=True)
    p = os.path.join(folder, "notes.json")
    if os.path.exists(p):
        with open(p, encoding="utf-8-sig") as f:
            cfg = json.load(f)
    else:
        cfg = {"title": title or "Notes", "subtitle": "", "mode": mode, "sources": {}}
    cfg.setdefault("sources", {})
    return cfg


def save(folder, cfg):
    with open(os.path.join(folder, "notes.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
        f.write("\n")


def utf8():
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass


def fetch(url, limit=20_000_000):
    """Open a web address, checking its certificate. Gives (bytes, type, encoding)."""
    try:
        import certifi
        safe = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        safe = ssl.create_default_context()
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; notes reader)"})
    with urllib.request.urlopen(req, timeout=40, context=safe) as r:
        return r.read(limit), r.headers.get_content_type(), r.headers.get_content_charset() or "utf-8"
