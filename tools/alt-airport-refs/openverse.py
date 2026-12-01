#!/usr/bin/env python3
"""Search Openverse (CC-licensed images, mostly Flickr) and print one line per hit.

Usage: openverse.py "query" [...]  -> query | id | title | creator | licence | landing | url | w h
"""
import json
import sys
import time
import urllib.parse
import urllib.request

UA = "FolkTownRefBot/0.1 (reference gathering)"

seen = set()
for q in sys.argv[1:]:
    time.sleep(4)
    url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "page_size": 20})
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
            d = json.load(r)
    except Exception as e:  # noqa: BLE001
        print("ERR", q, e, flush=True)
        continue
    for x in d.get("results", []):
        if x["id"] in seen:
            continue
        seen.add(x["id"])
        title = x["title"][:80].replace("|", "/").replace("\n", " ")
        print(" | ".join([q, x["id"], title, x.get("creator") or "", f"{x['license']} {x['license_version']}",
                          x["foreign_landing_url"], x["url"], f"{x.get('width')}x{x.get('height')}"]), flush=True)
