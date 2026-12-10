"""python read_files.py <notes folder> <file, folder or web address> [more ...]

Reads almost anything (PDF, PowerPoint, Word, web page, e-book, notebook, text, photos)
and saves, for each one:
  source/s1.txt       the words, page by page
  source/s1/001.jpg   a picture of every page, to look at and cut diagrams from
It also lists each file in notes.json, so the notes can point back to the exact page.
"""
import html.parser, json, os, re, shutil, subprocess, sys, tempfile, zipfile
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from notesfile import fetch, ready, save, utf8

TEXT = {".txt", ".md", ".markdown", ".csv", ".tsv", ".tex", ".rst", ".srt", ".vtt", ".json"}
PICS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif", ".tif", ".tiff"}
WIDE = 1400


class Words(html.parser.HTMLParser):
    """The readable words of a web page."""
    SKIP = {"script", "style", "noscript", "svg", "nav", "footer", "form", "head"}
    BREAK = {"p", "br", "li", "h1", "h2", "h3", "h4", "tr", "div", "section", "article", "pre"}

    def __init__(self):
        super().__init__()
        self.out, self.off, self.title, self.in_title = [], 0, "", False

    def handle_starttag(self, tag, attrs):
        if tag == "title":
            self.in_title = True
        elif tag in self.SKIP:
            self.off += 1
        elif tag in ("h1", "h2", "h3"):
            self.out.append("\n\n" + "#" * int(tag[1]) + " ")
        elif tag in self.BREAK:
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        elif tag in self.SKIP and self.off:
            self.off -= 1

    def handle_data(self, d):
        if self.in_title:
            self.title += d
        elif not self.off:
            self.out.append(re.sub(r"\s+", " ", d))


def html_text(raw):
    w = Words()
    w.feed(re.sub(r"<head\b.*?(<title.*?</title>).*?</head>", r"\1", raw, flags=re.S | re.I))
    return w.title.strip(), re.sub(r"\n\s*\n+", "\n\n", "".join(w.out)).strip()


def pdf(path, pics, text=None):
    import pymupdf
    doc, pages = pymupdf.open(path), []
    os.makedirs(pics, exist_ok=True)
    for i, pg in enumerate(doc, 1):
        z = WIDE / max(1, pg.rect.width)
        pg.get_pixmap(matrix=pymupdf.Matrix(z, z)).save(os.path.join(pics, f"{i:03d}.jpg"), jpg_quality=80)
        t = pg.get_text().strip() if text is None else (text[i - 1] if i <= len(text) else "")
        if len(t) < 60:
            t += f"\n[almost no words on this page, so look at the picture {i:03d}.jpg]"
        pages.append(t)
    return pages


def slides_to_pdf(path, out):
    """PowerPoint itself on Windows, otherwise LibreOffice. Returns '' if neither is there."""
    if os.name == "nt":
        ps = ("$ErrorActionPreference='Stop'; $p=New-Object -ComObject PowerPoint.Application; $p.AutomationSecurity=3;"
              "$d=$p.Presentations.Open($env:N_IN,-1,0,0); $d.SaveAs($env:N_OUT,32); $d.Close();"
              "if($p.Presentations.Count -eq 0){$p.Quit()}")
        try:
            subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps], check=True, timeout=240, capture_output=True,
                           env={**os.environ, "N_IN": os.path.abspath(path), "N_OUT": os.path.abspath(out)})
            if os.path.exists(out):
                return out
        except Exception:
            pass
    so = shutil.which("soffice") or shutil.which("libreoffice") or "/Applications/LibreOffice.app/Contents/MacOS/soffice"
    if os.path.exists(so):
        try:
            subprocess.run([so, "--headless", "--convert-to", "pdf", "--outdir", os.path.dirname(out), path], check=True, timeout=240, capture_output=True)
            made = os.path.join(os.path.dirname(out), os.path.splitext(os.path.basename(path))[0] + ".pdf")
            if os.path.exists(made):
                return made
        except Exception:
            pass
    return ""


def pptx(path, pics, tmp):
    from pptx import Presentation

    def walk(shapes):
        for sh in shapes:
            if sh.shape_type == 6:
                yield from walk(sh.shapes)
            else:
                yield sh

    pages = []
    for s in Presentation(path).slides:
        L = []
        for sh in walk(s.shapes):
            if sh.has_text_frame and sh.text_frame.text.strip():
                L.append(sh.text_frame.text.strip())
            if getattr(sh, "has_table", False) and sh.has_table:
                L += [" | ".join(c.text.strip().replace("\n", " / ") for c in r.cells) for r in sh.table.rows]
        if s.has_notes_slide and s.notes_slide.notes_text_frame and s.notes_slide.notes_text_frame.text.strip():
            L.append("SPEAKER NOTES: " + s.notes_slide.notes_text_frame.text.strip())
        pages.append("\n".join(L))
    made = slides_to_pdf(path, os.path.join(tmp, "slides.pdf"))
    if made:
        return pdf(made, pics, pages)
    print("   (no PowerPoint or LibreOffice here, so there are no slide pictures, only words)")
    return pages


def docx(path, pics):
    W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    with zipfile.ZipFile(path) as z:
        out = []
        for p in ET.fromstring(z.read("word/document.xml")).iter(W + "p"):
            t = "".join(x.text or "" for x in p.iter(W + "t"))
            st = p.find(f"{W}pPr/{W}pStyle")
            if t.strip():
                out.append(("## " if st is not None and "eading" in st.get(W + "val", "") else "") + t.strip())
        for n in z.namelist():
            if n.startswith("word/media/") and os.path.splitext(n)[1].lower() in PICS:
                os.makedirs(pics, exist_ok=True)
                with open(os.path.join(pics, os.path.basename(n)), "wb") as f:
                    f.write(z.read(n))
    return ["\n".join(out)]


def epub(path):
    with zipfile.ZipFile(path) as z:
        names = sorted(n for n in z.namelist() if n.lower().endswith((".xhtml", ".html", ".htm")))
        return [t for t in (html_text(z.read(n).decode("utf-8", "replace"))[1] for n in names) if len(t) > 80]


def notebook(path):
    with open(path, encoding="utf-8") as f:
        nb = json.load(f)
    return ["\n\n".join(("" if c["cell_type"] == "markdown" else "CODE:\n") + "".join(c["source"]) for c in nb["cells"])]


def picture(path, pics):
    from PIL import Image, ImageOps
    os.makedirs(pics, exist_ok=True)
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if im.width > WIDE:
        im = im.resize((WIDE, round(im.height * WIDE / im.width)), Image.LANCZOS)
    im.save(os.path.join(pics, "001.jpg"), quality=84)
    return ["[a picture: look at 001.jpg]"]


def web(url):
    raw, kind, enc = fetch(url)
    if kind == "application/pdf":
        return "pdf", raw
    return "html", html_text(raw.decode(enc, "replace"))


def main():
    utf8()
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    folder, items = sys.argv[1], []
    for a in sys.argv[2:]:
        if os.path.isdir(a):
            items += [os.path.join(a, f) for f in sorted(os.listdir(a)) if os.path.isfile(os.path.join(a, f))]
        else:
            items.append(a)
    cfg, n = ready(folder, "notes"), 0
    have = {s.get("from"): k for k, s in cfg["sources"].items() if isinstance(s, dict)}
    for it in items:
        name = it if it.startswith("http") else os.path.basename(it)
        key = have.get(name)
        if not key:
            n = 1
            while f"s{n}" in cfg["sources"]:
                n += 1
            key = f"s{n}"
        pics, ext, unit, url = os.path.join(folder, "source", key), os.path.splitext(it)[1].lower(), "page", ""
        try:
            with tempfile.TemporaryDirectory() as tmp:
                title = os.path.splitext(name)[0]
                if it.startswith(("http://", "https://")):
                    url, (kind, got) = it, web(it)
                    if kind == "pdf":
                        p = os.path.join(tmp, "x.pdf")
                        with open(p, "wb") as f:
                            f.write(got)
                        pages, title = pdf(p, pics), it.rstrip("/").split("/")[-1]
                    else:
                        title, pages = got[0] or it, [got[1]]
                elif ext == ".pdf":
                    pages = pdf(it, pics)
                elif ext in (".pptx", ".ppsx"):
                    pages, unit = pptx(it, pics, tmp), "slide"
                elif ext == ".docx":
                    pages = docx(it, pics)
                elif ext == ".epub":
                    pages = epub(it)
                elif ext == ".ipynb":
                    pages = notebook(it)
                elif ext in (".html", ".htm"):
                    with open(it, encoding="utf-8", errors="replace") as f:
                        pages = [html_text(f.read())[1]]
                elif ext in PICS:
                    pages = picture(it, pics)
                elif ext in TEXT:
                    with open(it, encoding="utf-8", errors="replace") as f:
                        pages = [f.read()]
                else:
                    print(f"-- skipped {name}: I can't read {ext or 'this kind of file'}. Save it as PDF and try again.")
                    continue
        except Exception as e:
            print(f"-- could not read {name}: {type(e).__name__}: {str(e)[:160]}")
            continue
        with open(os.path.join(folder, "source", key + ".txt"), "w", encoding="utf-8", newline="\n") as f:
            f.write(f"{name}\n" + "".join(f"\n=== {unit} {i}\n{t}\n" for i, t in enumerate(pages, 1)))
        cfg["sources"][key] = {"name": title if url else name, "unit": unit, "from": name, **({"url": url} if url else {})}
        shots = len(os.listdir(pics)) if os.path.isdir(pics) else 0
        print(f"{key}: {name}  {len(pages)} {unit}s, {sum(map(len, pages))} letters, {shots} pictures")
    save(folder, cfg)
    print(f"\nRead {os.path.join(folder, 'source')} next. Sources are listed in notes.json.")


if __name__ == "__main__":
    main()
