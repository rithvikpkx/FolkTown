#!/usr/bin/env python3
"""Wikimedia Commons helper for gathering KLAF reference photos.

Usage:
  commons.py search "query" [more queries...]       -> list File: titles
  commons.py cat "Category:Name"                   -> list members (files + subcats)
  commons.py info "File:..." [...]                 -> url, size, author, licence
  commons.py get <folder> <outname> "File:..."     -> download 1280px thumb, append sources.txt
"""
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
import urllib.error

UA = "FolkTownRefBot/0.1 (reference gathering; contact ojas)"
API = "https://commons.wikimedia.org/w/api.php"


def api(params):
    params = dict(params, format="json")
    url = API + "?" + urllib.parse.urlencode(params)
    import time
    for attempt in range(6):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            time.sleep(1.0)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(5 * (attempt + 1))
                continue
            raise
    raise RuntimeError("rate limited")


def search(q):
    out = []
    off = 0
    while off < 200:
        d = api({"action": "query", "list": "search", "srnamespace": 6, "srlimit": 50, "sroffset": off, "srsearch": q})
        out += [x["title"] for x in d["query"]["search"]]
        if "continue" not in d:
            break
        off = d["continue"]["sroffset"]
        if off >= 50:
            break
    return out


def cat(c):
    out = []
    cont = {}
    while True:
        d = api(dict({"action": "query", "list": "categorymembers", "cmtitle": c, "cmlimit": 500}, **cont))
        out += [x["title"] for x in d["query"]["categorymembers"]]
        if "continue" not in d:
            break
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}
    return out


def strip(html):
    return re.sub(r"<[^>]+>", "", html or "").strip()


def info(titles, width=1280):
    d = api({"action": "query", "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": width, "titles": "|".join(titles)})
    res = []
    for p in d["query"]["pages"].values():
        ii = p.get("imageinfo", [{}])[0]
        md = ii.get("extmetadata", {})
        res.append({
            "title": p["title"],
            "url": ii.get("url"),
            "thumb": ii.get("thumburl"),
            "page": ii.get("descriptionurl"),
            "w": ii.get("width"), "h": ii.get("height"),
            "author": strip(md.get("Artist", {}).get("value", "unknown"))[:80],
            "licence": strip(md.get("LicenseShortName", {}).get("value", "unknown")),
            "date": strip(md.get("DateTimeOriginal", {}).get("value", ""))[:20],
            "desc": strip(md.get("ImageDescription", {}).get("value", ""))[:200],
        })
    return res


def get(folder, name, title):
    i = info([title])[0]
    if (i["w"] or 0) <= 1280:
        i = info([title], width=960)[0]
    src = i["thumb"] or i["url"]
    os.makedirs(folder, exist_ok=True)
    out = os.path.join(folder, name)
    import time
    for attempt in range(6):
        try:
            time.sleep(2)
            req = urllib.request.Request(src, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            break
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(10 * (attempt + 1))
    else:
        raise RuntimeError("rate limited")
    with open(out, "wb") as f:
        f.write(data)
    shrink(out)
    with open(os.path.join(folder, "sources.txt"), "a") as f:
        f.write(f"{name} | {i['page']} | {i['url']} | {i['author']} | {i['licence']}\n")
    print("ok", out, os.path.getsize(out))


def shrink(path, src=None):
    """Write `path` as JPEG, long side <= 1280, <= 300 KB (ImageMagick)."""
    src = src or path
    tmp = path + ".src"
    os.replace(src, tmp) if src == path else subprocess.run(["cp", src, tmp], check=True)
    q, size = 85, 1280
    while True:
        subprocess.run(["magick", tmp + "[0]", "-auto-orient", "-resize", f"{size}x{size}>", "-strip",
                        "-background", "white", "-alpha", "remove", "-sampling-factor", "4:2:0",
                        "-quality", str(q), "jpg:" + path], check=True, capture_output=True)
        if os.path.getsize(path) <= 300_000 or size < 500:
            break
        if q > 60:
            q -= 8
        else:
            size = int(size * 0.85)
    os.remove(tmp)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "search":
        seen = set()
        for q in sys.argv[2:]:
            for t in search(q):
                if t not in seen:
                    seen.add(t)
                    print(t)
    elif cmd == "cat":
        for t in cat(sys.argv[2]):
            print(t)
    elif cmd == "info":
        ts = sys.argv[2:]
        for k in range(0, len(ts), 40):
            for i in info(ts[k:k + 40]):
                print(f"{i['title']} | {i['w']}x{i['h']} | {i['author']} | {i['licence']} | {i['date']} | {i['desc']}")
    elif cmd == "get":
        get(sys.argv[2], sys.argv[3], sys.argv[4])
    elif cmd == "shrink":
        for p in sys.argv[2:]:
            shrink(p)
