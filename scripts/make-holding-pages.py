# Writes a holding page for each tool in tools.json.
# Run from the repo root: python3 scripts/make-holding-pages.py .
# Skip a tool once it is built by deleting its entry from this loop, or simply never re-run it.
import json, html, pathlib, sys
root = pathlib.Path(sys.argv[1])
data = json.loads((root / "tools.json").read_text())
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; "
       "img-src 'self' data:; connect-src 'none'; manifest-src 'self'; worker-src 'self'; "
       "base-uri 'none'; form-action 'none'")

for i, t in enumerate(data["tools"]):
    if t.get("status") == "live":
        continue  # never overwrite a built tool
    e = {k: html.escape(str(v)) for k, v in t.items() if isinstance(v, str)}
    cat = html.escape(data["categories"].get(t["category"], t["category"]))
    net_cls = "net" if t["network"]["sends"] == "nothing" else "net net--some"
    out = f"""<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="{CSP}">
  <meta name="referrer" content="no-referrer">
  <title>{e['name']} · Golden Country</title>
  <meta name="description" content="{e['description']}">
  <meta name="theme-color" content="#0a0907">
  <meta name="color-scheme" content="dark">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" href="/shared/icons/emblem.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/shared/icons/apple-touch-icon.png">
  <link rel="stylesheet" href="/shared/tokens.css">
  <link rel="stylesheet" href="/shared/base.css">
  <link rel="stylesheet" href="/shared/page.css">
  <script src="/shared/gc.js"></script>
  <script src="/shared/glyphs.js"></script>
  <script src="/shared/workshop.js" defer></script>
</head>
<body>
  <!-- Holding page. Replace this folder's contents when {e['name']} is built. -->
  <nav class="site-nav" aria-label="Site">
    <div class="wrap">
      <a class="brand" href="/#top">
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="32" cy="32" r="24"/><path d="M10 38 H54 M23 38 A9 9 0 0 1 41 38 M16 44 H48 M22 49 H42"/></svg>
        Golden Country
      </a>
      <p class="eyebrow"><a href="/why/">Why Golden Country</a></p>
    </div>
  </nav>

  <header class="page-head">
    <div class="wrap">
      <p class="eyebrow eyebrow--gold">No. {i+1:02d} · {cat}</p>
      <h1 class="display">{e['name']}</h1>
      <p class="lede">{e['reference']}</p>
    </div>
  </header>

  <main class="workshop">
    <div class="wrap">
      <div class="workshop-card reveal">
        <div class="workshop-glyph" data-glyph="{e['id']}"></div>
        <h2>In the workshop.</h2>
        <p>{e['description']}</p>
        <p>This tool is being built. It will open here when it is ready, and appear on the shelf at home.</p>
        <p><span class="{net_cls}">{html.escape(t['network']['label'])}</span></p>
        <p><a class="back" href="/#toolbox">Back to the tools</a></p>
      </div>
    </div>
  </main>
</body>
</html>
"""
    d = root / t["path"].strip("/")
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(out)
    print("wrote", d / "index.html")
