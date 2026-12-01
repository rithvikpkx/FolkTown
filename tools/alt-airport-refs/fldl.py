#!/usr/bin/env python3
"""Download Flickr static images listed in /tmp/klaf/flickr.txt by photo id.
usage: fldl.py OUTDIR id [id...]
Tries _b (1024) size first, falls back to the listed URL."""
import sys, os, re, time, urllib.request

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) FolkTownRefBot/1.0"
rows = {}
for line in open('/tmp/klaf/flickr.txt'):
    p = [x.strip() for x in line.split('|')]
    if len(p) >= 7:
        rows.setdefault(p[1], p)
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
with open(os.path.join(out, 'meta.txt'), 'a') as meta:
    for pid in sys.argv[2:]:
        r = rows.get(pid)
        if not r:
            print('nourl', pid); continue
        url = r[6]
        cands = [re.sub(r'_[a-z]\.jpg$', '_b.jpg', url), url]
        ok = False
        for u in cands:
            try:
                req = urllib.request.Request(u, headers={'User-Agent': UA})
                data = urllib.request.urlopen(req, timeout=30).read()
                if len(data) < 2000:
                    continue
                fn = os.path.join(out, pid + '.jpg')
                open(fn, 'wb').write(data)
                meta.write(' | '.join([pid, r[2], r[3], r[4], r[5], u]) + '\n')
                print('ok', pid, len(data), r[2][:50])
                ok = True
                break
            except Exception as e:
                print('err', pid, u, e)
        if not ok:
            print('fail', pid)
        time.sleep(0.5)
