#!/usr/bin/env python3
"""List photos from a public Flickr search page (server-rendered modelExport JSON).

Usage: flickr.py "query" [...]  -> query | photo id | title | owner | licence id | page URL | best static URL
Licence ids: 0 All Rights Reserved, 1 BY-NC-SA, 2 BY-NC, 3 BY-NC-ND, 4 BY, 5 BY-SA, 6 BY-ND,
7 no known copyright, 8 US Gov, 9 CC0, 10 PDM.
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"


def extract_json(s, start):
    depth, i, instr, esc = 0, start, False, False
    while i < len(s):
        c = s[i]
        if instr:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                instr = False
        else:
            if c == '"':
                instr = True
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    return s[start:i + 1]
        i += 1


def walk(o, out):
    if isinstance(o, dict):
        if "sizes" in o and "id" in o and ("title" in o or "ownerNsid" in o):
            out.append(o)
        for v in o.values():
            walk(v, out)
    elif isinstance(o, list):
        for v in o:
            walk(v, out)


seen = set()
for q in sys.argv[1:]:
    url = "https://www.flickr.com/search/?" + urllib.parse.urlencode({"text": q})
    s = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60).read().decode("utf-8", "replace")
    i = s.find("modelExport:")
    blob = extract_json(s, s.index("{", i))
    data = json.loads(blob)
    recs = []
    walk(data, recs)
    for r in recs:
        if r["id"] in seen:
            continue
        seen.add(r["id"])
        sizes = r.get("sizes", {})
        sizes = sizes.get("data", sizes) if isinstance(sizes, dict) else {}
        best = None
        for k in ("b", "c", "z", "l", "h", "w"):
            v = sizes.get(k)
            if isinstance(v, dict):
                v = v.get("data", v)
                best = "https:" + v["url"] if v.get("url", "").startswith("//") else v.get("url")
                break
        owner = r.get("ownerNsid") or ""
        uname = r.get("username") or r.get("realname") or owner
        page = f"https://www.flickr.com/photos/{r.get('pathAlias') or owner}/{r['id']}"
        title = (r.get("title") or "").replace("|", "/").replace("\n", " ")[:90]
        print(" | ".join([q, r["id"], title, uname, str(r.get("license")), page, best or ""]), flush=True)
    time.sleep(2)
