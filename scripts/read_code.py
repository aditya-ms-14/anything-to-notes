"""python read_code.py <notes folder> <project folder or GitHub link>

Makes a map of a codebase, so you know what to read first:
  source/map.md    files, languages, where it starts, which file uses which, web addresses, settings

It only reads. It never runs the project, and it never opens .env or key files.
"""
import collections, json, os, re, subprocess, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from notesfile import ready, save, utf8

SKIP_DIR = {".git", "node_modules", "venv", ".venv", "env", "__pycache__", "dist", "build", "out", ".next", ".nuxt", "target", "vendor", ".idea", ".vscode", "coverage", ".pytest_cache", ".mypy_cache", "bower_components", "site-packages", ".gradle", "Pods"}
SKIP_FILE = re.compile(r"(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|uv\.lock|Cargo\.lock|go\.sum|\.min\.(js|css)|\.map|\.snap)$", re.I)
PRIVATE = re.compile(r"(^|/)(\.env(\.(?!example|sample|template).*)?|.*\.(pem|key|p12|pfx|jks|keystore)|id_rsa.*|credentials.*\.json|.*service[-_]account.*\.json|\.npmrc|\.pypirc)$", re.I)
CODE = {".py": "Python", ".js": "JavaScript", ".mjs": "JavaScript", ".cjs": "JavaScript", ".jsx": "JavaScript", ".ts": "TypeScript", ".tsx": "TypeScript", ".java": "Java", ".kt": "Kotlin", ".go": "Go", ".rs": "Rust", ".rb": "Ruby", ".php": "PHP", ".cs": "C#", ".cpp": "C++", ".cc": "C++", ".c": "C", ".h": "C", ".swift": "Swift", ".dart": "Dart", ".vue": "Vue", ".svelte": "Svelte", ".sql": "SQL", ".sh": "Shell", ".ps1": "PowerShell", ".html": "HTML", ".css": "CSS", ".scss": "CSS", ".ipynb": "Notebook", ".r": "R", ".lua": "Lua"}
SECRET = re.compile(r"""((?:pass(?:word)?|secret|token|api[-_]?key|auth)\w*["']?\s*[:=]\s*)(\S.*)""", re.I)
KEYS = re.compile(r"sk-[\w-]{16,}|gh[pousr]_\w{20,}|AKIA\w{12,}|xox[bp]-[\w-]{10,}|AIza[\w-]{20,}|(?<=://)[^/\s:@]+:[^/\s@]+(?=@)")


def clean(t):
    """Hide anything that looks like a password or key before it goes in the map."""
    return KEYS.sub("(hidden)", SECRET.sub(r"\1(hidden)", t))


JS = (".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".vue", ".svelte")


def git(root, *a):
    try:
        return subprocess.run(["git", "-C", root, "-c", "core.quotepath=off", *a], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60).stdout.strip()
    except Exception:
        return ""


def listing(root):
    if os.path.exists(os.path.join(root, ".git")):
        fs = [f for f in git(root, "ls-files").split("\n") if f]
        if fs:
            return [f for f in fs if os.path.isfile(os.path.join(root, f)) and not any(p in SKIP_DIR for p in f.split("/")[:-1])]
    out = []
    for d, ds, fs in os.walk(root):
        ds[:] = [x for x in ds if x not in SKIP_DIR and not x.startswith(".git")]
        out += [os.path.relpath(os.path.join(d, f), root).replace("\\", "/") for f in fs]
    return sorted(out)


def read(root, f, limit=1_500_000):
    p = os.path.join(root, f)
    if os.path.getsize(p) > limit:
        return ""
    with open(p, encoding="utf-8", errors="replace") as h:
        return h.read()


def uses(f, t, files):
    """The project's own files that this one brings in."""
    got, here = set(), os.path.dirname(f)
    if f.endswith(".py"):
        for m in re.finditer(r"^\s*(?:from\s+(\.*)([\w.]*)\s+import\s+([\w, ]+)|import\s+([\w., ]+))", t, re.M):
            if m.group(4):
                mods = [x.strip().split(" ")[0] for x in m.group(4).split(",")]
                base = ""
            else:
                base = here
                for _ in range(max(0, len(m.group(1)) - 1)):
                    base = os.path.dirname(base)
                base = base if m.group(1) else ""
                mods = [m.group(2)] + [(m.group(2) + "." if m.group(2) else "") + x.strip() for x in m.group(3).split(",")]
            for mod in filter(None, mods):
                q = "/".join(filter(None, [base, mod.replace(".", "/")]))
                for c in (q + ".py", q + "/__init__.py"):
                    hit = c if c in files else next((x for x in files if x.endswith("/" + c) and not m.group(1)), None) if "/" in c else None
                    if hit and hit != f:
                        got.add(hit)
    elif f.endswith(JS):
        for m in re.finditer(r"""(?:from\s+|import\s+|import\(|require\()\s*['"]([^'"]+)['"]""", t):
            s = m.group(1)
            if s.startswith("."):
                q = os.path.normpath(os.path.join(here, s)).replace("\\", "/")
            elif s.startswith(("@/", "~/")):
                q = next((x for x in ("src/" + s[2:], s[2:]) if any(y == x or y.startswith(x + ".") or y.startswith(x + "/index") for y in files)), s[2:])
            else:
                continue
            for c in [q] + [q + e for e in JS] + [q + "/index" + e for e in JS]:
                if c in files and c != f:
                    got.add(c)
                    break
    return got


def main():
    utf8()
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    folder, where = sys.argv[1:]
    if re.match(r"https?://", where):
        os.makedirs(os.path.join(folder, "source"), exist_ok=True)
        root = os.path.join(folder, "source", "repo")
        if not os.path.exists(root):
            subprocess.run(["git", "clone", "--depth", "1", "--quiet", "--", where, root], check=True)
    else:
        root = where
    root = os.path.abspath(root)
    if not os.path.isdir(root):
        sys.exit("No such folder: " + root)
    name = re.sub(r"\.git$", "", where.rstrip("/\\").replace("\\", "/").split("/")[-1]) or os.path.basename(root)
    files = listing(root)
    hidden = [f for f in files if PRIVATE.search(f)]
    files = [f for f in files if f not in hidden and not SKIP_FILE.search(f)]
    fset, code = set(files), [f for f in files if os.path.splitext(f)[1].lower() in CODE]

    langs, size, graph, routes, env, starts, defs = collections.Counter(), {}, {}, [], collections.defaultdict(set), [], {}
    for f in code:
        t = read(root, f)
        if f.endswith(".ipynb"):
            try:
                t = "\n".join("".join(c["source"]) for c in json.loads(t)["cells"] if c["cell_type"] == "code")
            except Exception:
                t = ""
        n = t.count("\n") + 1 if t else 0
        size[f] = n
        langs[CODE[os.path.splitext(f)[1].lower()]] += n
        graph[f] = uses(f, t, fset)
        for m in re.finditer(r"""@(\w+)\.(get|post|put|delete|patch|route|websocket)\(\s*['"]([^'"]+)""", t):
            routes.append((f, t[:m.start()].count("\n") + 1, m.group(2).upper(), m.group(3)))
        for m in re.finditer(r"""\b(?:app|router|server)\.(get|post|put|delete|patch)\(\s*['"`](/[^'"`]*)""", t):
            if f.endswith(JS):
                routes.append((f, t[:m.start()].count("\n") + 1, m.group(1).upper(), m.group(2)))
        if re.search(r"(^|/)app/(.*/)?route\.(ts|js)$", f):
            path = "/" + re.sub(r"^.*?app/|/?route\.(ts|js)$", "", f)
            routes += [(f, t[:m.start()].count("\n") + 1, m.group(1), path) for m in re.finditer(r"export\s+(?:async\s+)?function\s+(GET|POST|PUT|DELETE|PATCH)", t)]
        for m in re.finditer(r"""(?:os\.environ(?:\.get)?[\[(]|os\.getenv\()\s*['"](\w+)|process\.env\.(\w+)|import\.meta\.env\.(\w+)""", t):
            env[next(x for x in m.groups() if x)].add(f)
        if re.search(r"""if __name__ == ['"]__main__['"]|\bFastAPI\(|\bFlask\(__name__|createRoot\(|\.listen\(|\bfunc main\(\)|\bfn main\(\)|public static void main|st\.set_page_config""", t):
            starts.append(f)
        if f.endswith(".py"):
            d = [(t[:m.start()].count("\n") + 1, m.group(2)) for m in re.finditer(r"^(class|def|async def)\s+(\w+)", t, re.M)]
        elif f.endswith(JS):
            d = [(t[:m.start()].count("\n") + 1, m.group(1)) for m in re.finditer(r"^export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const)\s+(\w+)", t, re.M)]
        else:
            d = []
        if d:
            defs[f] = d
    used = collections.Counter(x for g in graph.values() for x in g)
    top = lambda f: f.split("/")[0] + "/" if "/" in f else "(top level)"
    links = collections.Counter((top(a), top(b)) for a, g in graph.items() for b in g if top(a) != top(b))
    folders = collections.defaultdict(lambda: [0, 0])
    for f in files:
        folders[top(f)][0] += 1
        folders[top(f)][1] += size.get(f, 0)

    o = [f"# Map of {name}", "", f"{len(files)} files, {sum(size.values())} lines of code", "", "## Languages (lines)", *[f"- {k}: {v}" for k, v in langs.most_common()]]
    o += ["", "## Top folders", *[f"- {k}  {v[0]} files, {v[1]} lines" for k, v in sorted(folders.items(), key=lambda x: -x[1][1])[:20]]]
    o += ["", "## Where it probably starts", *([f"- {f}" for f in starts[:15]] or ["- (not obvious: look at the README and the scripts below)"])]
    for f in files:
        b = f.split("/")[-1]
        if f.count("/") <= 2:
            if b == "package.json":
                try:
                    j = json.loads(read(root, f))
                    o += ["", f"## {f}", "scripts: " + clean(json.dumps(j.get("scripts", {}))), "uses: " + ", ".join({**j.get("dependencies", {}), **j.get("devDependencies", {})})]
                except Exception:
                    pass
            elif b in ("requirements.txt", "pyproject.toml", "go.mod", "Cargo.toml", "Dockerfile", "docker-compose.yml", "docker-compose.yaml", "Makefile", "Procfile"):
                o += ["", f"## {f}", "```", clean(read(root, f)[:1800].strip()), "```"]
    o += ["", "## Files the others rely on most", *[f"- {f}  (used by {n})" for f, n in used.most_common(15)]]
    o += ["", "## Which folder uses which", *[f"- {a} -> {b}  ({n})" for (a, b), n in links.most_common(25)]]
    o += ["", "## Biggest files", *[f"- {f}  {n} lines" for f, n in sorted(size.items(), key=lambda x: -x[1])[:20]]]
    if routes:
        o += ["", f"## Web addresses ({len(routes)})", *[f"- {m} {p}   {f}:{n}" for f, n, m, p in routes[:80]]]
    if env:
        o += ["", "## Settings it reads (names only)", *[f"- {k}  ({', '.join(sorted(v)[:3])})" for k, v in sorted(env.items())]]
    if hidden:
        o += ["", "## Private files, not opened", *[f"- {f}" for f in hidden]]
    o += ["", "## What's defined where"]
    for f, d in sorted(defs.items(), key=lambda x: -size[x[0]])[:60]:
        o.append(f"- {f}: " + ", ".join(f"{x} :{n}" for n, x in d[:25]) + (" ..." if len(d) > 25 else ""))
    o += ["", "## Every file", *[f"- {f}" + (f"  {size[f]}" if f in size else "") for f in files[:400]]] + ([f"- ... and {len(files) - 400} more"] if len(files) > 400 else [])
    readme = next((f for f in files if re.match(r"readme(\.\w+)?$", f, re.I)), None)
    if readme:
        o += ["", f"## {readme} (start)", clean(read(root, readme)[:3500])]

    cfg = ready(folder, "codebase", name)
    cfg["mode"] = "codebase"
    src = {"name": name, "unit": "file", "root": os.path.relpath(root, folder).replace("\\", "/") if os.path.splitdrive(root)[0] == os.path.splitdrive(os.path.abspath(folder))[0] else root}
    remote = re.sub(r"\.git$", "", re.sub(r"^git@github\.com:", "https://github.com/", re.sub(r"://[^/@]+@", "://", git(root, "remote", "get-url", "origin"))))
    sha = git(root, "rev-parse", "HEAD")
    if remote.startswith("https://github.com/") and sha:
        src["url"] = f"{remote}/blob/{sha}/"
    cfg["sources"]["code"] = src
    save(folder, cfg)
    with open(os.path.join(folder, "source", "map.md"), "w", encoding="utf-8", newline="\n") as h:
        h.write("\n".join(o) + "\n")
    print(f"{name}: {len(files)} files, {sum(size.values())} lines, " + ", ".join(f"{k} {v}" for k, v in langs.most_common(4)))
    print(f"Read {os.path.join(folder, 'source', 'map.md')} next.")
    if "url" in src:
        print("Links in the notes will open " + remote + " (only works for people who can see that repo; delete \"url\" in notes.json to turn links off)")


if __name__ == "__main__":
    main()
