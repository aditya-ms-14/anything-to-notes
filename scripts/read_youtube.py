"""python read_youtube.py <notes folder> <video or playlist link> [--lang en] [--from 1] [--to 10]

Lists every video and saves its captions with times:
  source/v1.txt    what is said, with a [minute:second] mark every half minute or so
  pics/v1.jpg      the video's small picture
It also lists each video in notes.json. It never downloads the video itself.

No captions on a video? Save a transcript as a text file and put it at source/v1.txt yourself.
"""
import argparse, json, os, re, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from notesfile import fetch, ready, save, utf8

BLOCK = 35  # seconds of speech per paragraph


def clock(s):
    s = int(s)
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def pick(tracks, want):
    """The best caption track: the language asked for, then its relatives, then whatever is there."""
    keys = [k for k in tracks if k != "live_chat"]
    for test in (lambda k: k == want, lambda k: k.endswith("-orig") and k.startswith(want), lambda k: k.split("-")[0] == want):
        for k in keys:
            if test(k):
                return k
    return ""


def captions(ydl, info, want):
    """[(seconds, words)], plus a word about where they came from."""
    for name, tracks in (("captions", info.get("subtitles") or {}), ("automatic captions", info.get("automatic_captions") or {})):
        k = pick(tracks, want)
        if not k:
            continue
        for t in tracks[k]:
            if t.get("ext") != "json3":
                continue
            try:
                data = json.loads(ydl.urlopen(t["url"]).read().decode("utf-8"))
                got = [(e.get("tStartMs", 0) / 1000, "".join(x.get("utf8", "") for x in e.get("segs", []))) for e in data.get("events", [])]
                got = [(s, re.sub(r"\s+", " ", w).strip()) for s, w in got]
                got = [(s, w) for s, w in got if w]
                if got:
                    return got, f"{name}, {k}"
            except Exception:
                pass
    try:
        from youtube_transcript_api import YouTubeTranscriptApi
        tr = YouTubeTranscriptApi().fetch(info["id"], languages=[want, "en", "en-US", "en-GB", "hi"])
        return [(x.start, re.sub(r"\s+", " ", x.text).strip()) for x in tr], f"transcript, {tr.language_code}"
    except Exception:
        pass
    orig = info.get("language")
    if orig and orig.split("-")[0] != want:
        return captions(ydl, {**info, "language": None}, orig.split("-")[0])
    return [], ""


def paragraphs(words, chapters):
    """Group the words into short paragraphs that start with a time, under the video's own chapter names."""
    out, para, start, ch = [], [], None, 0
    chapters = sorted(chapters or [], key=lambda c: c["start_time"])

    def flush():
        nonlocal para, start
        if para:
            out.append(f"[{clock(start)}] " + " ".join(para))
        para, start = [], None

    for s, w in words:
        while ch < len(chapters) and s >= chapters[ch]["start_time"] - .5:
            flush()
            out.append(f"\n## {chapters[ch]['title']} [{clock(chapters[ch]['start_time'])}]")
            ch += 1
        if start is not None and (s - start >= BLOCK * 1.6 or (s - start >= BLOCK and re.search(r"[.?!]$", para[-1]))):
            flush()
        if start is None:
            start = s
        para.append(w)
    flush()
    return "\n".join(out)


def main():
    utf8()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder")
    ap.add_argument("link")
    ap.add_argument("--lang", default="en", help="caption language, like en or hi")
    ap.add_argument("--from", dest="lo", type=int, default=1, help="first video of a playlist")
    ap.add_argument("--to", dest="hi", type=int, default=0, help="last video of a playlist")
    a = ap.parse_args()
    if not re.match(r"https?://((www|m|music)\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)/", a.link):
        sys.exit("That doesn't look like a YouTube link.")
    try:
        import yt_dlp
    except ImportError:
        sys.exit("One-time setup first:  pip install -r requirements.txt")
    quiet = {"quiet": True, "no_warnings": True, "skip_download": True, "noprogress": True, "ignore_no_formats_error": True}
    with yt_dlp.YoutubeDL({**quiet, "extract_flat": "in_playlist", "noplaylist": "list=" not in a.link}) as y:
        top = y.extract_info(a.link, download=False)
    many = top.get("entries") is not None
    vids = [e for e in top["entries"] if e] if many else [top]
    lo, hi = max(1, a.lo), min(len(vids), a.hi or len(vids))
    print(f"{'Playlist' if many else 'Video'}: {top.get('title')}" + (f", {len(vids)} videos, reading {lo} to {hi}" if many else ""))

    cfg = ready(a.folder, "youtube", top.get("title") or "")
    cfg["mode"] = "youtube"
    missing = []
    for n in range(lo, hi + 1):
        e, key = vids[n - 1], f"v{n}"
        with yt_dlp.YoutubeDL(quiet) as y:
            try:
                info = y.extract_info(f"https://www.youtube.com/watch?v={e['id']}", download=False) if many else top
            except Exception as x:
                print(f"{key}: could not open {e.get('title') or e['id']}: {str(x)[:120]}")
                missing.append(key)
                continue
            words, src = captions(y, info, a.lang)
        url = f"https://www.youtube.com/watch?v={info['id']}"
        s = {"name": info.get("title") or info["id"], "unit": "time", "url": url, "channel": info.get("channel") or info.get("uploader") or "", "duration": clock(info.get("duration") or 0)}
        if info.get("license"):
            s["license"] = info["license"]
        try:
            pic = fetch(f"https://i.ytimg.com/vi/{info['id']}/mqdefault.jpg")[0]
            with open(os.path.join(a.folder, "pics", key + ".jpg"), "wb") as f:
                f.write(pic)
            s["thumb"] = key + ".jpg"
        except Exception:
            pass
        cfg["sources"][key] = s
        save(a.folder, cfg)  # after every video, so a long playlist can be stopped and picked up again
        desc = (info.get("description") or "").strip()
        with open(os.path.join(a.folder, "source", key + ".txt"), "w", encoding="utf-8", newline="\n") as f:
            f.write(f"{s['name']}\n{s['channel']}, {s['duration']}, {url}\nWords from: {src or 'NOTHING FOUND'}\n\nDESCRIPTION\n{desc[:1500]}\n\nWHAT IS SAID\n" + paragraphs(words, info.get("chapters")) + "\n")
        if not words:
            missing.append(key)
        print(f"{key}: {s['name']}  {s['duration']}, {sum(len(w.split()) for _, w in words)} words ({src or 'no captions'}){', ' + str(len(info['chapters'])) + ' chapters' if info.get('chapters') else ''}")
    save(a.folder, cfg)
    if missing:
        print("\nNo words for: " + ", ".join(missing) + ". Say so in the notes; don't guess what these videos said.")
    print(f"\nRead {os.path.join(a.folder, 'source')} next. Videos are listed in notes.json.")


if __name__ == "__main__":
    main()
