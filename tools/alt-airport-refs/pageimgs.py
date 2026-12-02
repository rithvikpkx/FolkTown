#!/usr/bin/env python3
"""Fetch web pages and list their images (and optionally text).

Usage:
  pageimgs.py [--text] URL [...]   -> per page: '# URL', then 'img | src | alt' lines (+ text excerpt)
  pageimgs.py --links PATTERN URL  -> list hrefs matching regex PATTERN
"""
import html
import re
import sys
import time
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def imgs(url, s):
    out = []
    for m in re.finditer(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', s):
        out.append((m.group(1), "og:image"))
    for m in re.finditer(r"<img\b[^>]*>", s, re.I):
        tag = m.group(0)
        src = None
        for attr in ("data-src", "data-lazy-src", "src"):
            mm = re.search(attr + r'="([^"]+)"', tag)
            if mm and not mm.group(1).startswith("data:"):
                src = mm.group(1)
                break
        ss = re.search(r'srcset="([^"]+)"', tag)
        if ss:  # pick largest candidate
            cands = [c.strip().split(" ") for c in ss.group(1).split(",") if c.strip()]
            best = max(cands, key=lambda c: int(re.sub(r"\D", "", c[1]) or 0) if len(c) > 1 else 0)
            src = best[0]
        if not src:
            continue
        alt = re.search(r'alt="([^"]*)"', tag)
        out.append((urllib.parse.urljoin(url, html.unescape(src)), html.unescape(alt.group(1)) if alt else ""))
    seen, res = set(), []
    for u, a in out:
        if u in seen or re.search(r"(logo|icon|favicon|sprite|\.svg|\.gif)", u, re.I):
            continue
        seen.add(u)
        res.append((u, a))
    return res


def text(s):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", " ", s, flags=re.S | re.I)
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    return re.sub(r"\s+", " ", t)


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[0] == "--links":
        pat = re.compile(args[1])
        for u in args[2:]:
            s = fetch(u)
            for h in sorted(set(re.findall(r'href="([^"]+)"', s))):
                h = urllib.parse.urljoin(u, html.unescape(h))
                if pat.search(h):
                    print(h)
        sys.exit()
    want_text = args[0] == "--text"
    if want_text:
        args = args[1:]
    for u in args:
        time.sleep(0.5)
        try:
            s = fetch(u)
        except Exception as e:  # noqa: BLE001
            print("# ERR", u, e)
            continue
        print("#", u)
        for src, alt in imgs(u, s):
            print("img |", src, "|", alt[:120])
        if want_text:
            print("TEXT:", text(s)[:6000])
