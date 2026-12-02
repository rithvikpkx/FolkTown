#!/usr/bin/env python3
"""Copy staged reference photos into reference/alt/airport-*/ with sources.txt.

usage: assemble.py MANIFEST [folder...]
MANIFEST lines: folder | dest-name | kind | key
  kind wp      key = basename in /tmp/klaf/wp           (meta from wp_media.tsv)
  kind fl      key = flickr id in /tmp/klaf/fl          (meta from fl/meta.txt)
  kind cm      key = basename in /tmp/klaf/commons      (meta from commons/sources.txt)
  kind nr      key = basename in /tmp/klaf/nr ; page URL given as 5th field
  kind poly    key = basename in /tmp/klaf/nr (poly-*.jpg)
Rewrites sources.txt of every folder it touches (only for listed folders)."""
import os, sys, re, collections
sys.path.insert(0, os.path.dirname(__file__))
from commons import shrink

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
REF = os.path.join(ROOT, 'reference', 'alt')
S = '/tmp/klaf'

wp = {}
for line in open(f'{S}/wp_media.tsv'):
    p = line.rstrip('\n').split('\t')
    if len(p) >= 5:
        wp.setdefault(os.path.basename(p[0]), p)
fl = {}
for line in open(f'{S}/fl/meta.txt'):
    p = [x.strip() for x in line.split(' | ')]
    fl[p[0]] = p  # id, title, owner, licid, page, url
cm = {}
for line in open(f'{S}/commons/sources.txt'):
    p = [x.strip() for x in line.split(' | ')]
    cm[p[0]] = p

LIC = {'0': 'All Rights Reserved (needs-clearance)', '1': 'CC BY-NC-SA 2.0', '2': 'CC BY-NC 2.0',
       '3': 'CC BY-NC-ND 2.0', '4': 'CC BY 2.0', '5': 'CC BY-SA 2.0', '6': 'CC BY-ND 2.0',
       '7': 'No known copyright restrictions', '8': 'US Government work', '9': 'CC0', '10': 'Public Domain Mark'}
WPPHOTO = {'KAL': 'Kelsey Lefever', 'RR': 'Purdue University photographer RR', 'CFJ': 'Purdue University photographer CFJ',
           'RJW': 'Purdue University photographer RJW', 'RM': 'Purdue University photographer RM'}

rows = collections.OrderedDict()
only = set(sys.argv[2:])
for line in open(sys.argv[1]):
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    p = [x.strip() for x in line.split('|')]
    folder, dest, kind, key = p[:4]
    if only and folder not in only:
        continue
    if kind == 'wp':
        m = wp[key]
        src = f'{S}/wp/{key}'
        code = re.search(r'(KAL|RR|CFJ|RJW|RM)', key)
        author = 'Purdue University' + (f' ({WPPHOTO[code.group(1)]})' if code else '')
        meta = (m[4] or 'https://www.purdue.edu/airport/', m[0], author, 'unknown (needs-clearance)')
    elif kind == 'fl':
        m = fl[key]
        src = f'{S}/fl/{key}.jpg'
        meta = (m[4], m[5], f'{m[2]} (Flickr) "{m[1]}"', LIC.get(m[3], 'unknown (needs-clearance)'))
    elif kind == 'cm':
        m = cm[key]
        src = f'{S}/commons/{key}'
        meta = (m[1], m[2].split('?')[0], m[3], m[4])
    elif kind == 'nr':
        src = f'{S}/nr/{key}'
        meta = (p[4], 'https://www.purdue.edu/newsroom/wp-content/uploads/' + p[5], 'Purdue University' + (f' ({p[6]})' if len(p) > 6 else ''), 'unknown (needs-clearance)')
    elif kind == 'poly':
        src = f'{S}/nr/{key}'
        meta = ('https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center',
                'https://polytechnic.purdue.edu/sites/default/files/lab-photos/' + key.replace('poly-', ''),
                'Purdue Polytechnic Institute', 'unknown (needs-clearance)')
    elif kind == 'local':  # already in place, meta given inline
        src = None
        meta = tuple(p[4:8])
    else:
        raise SystemExit('bad kind ' + kind)
    out = os.path.join(REF, folder, dest)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if src:
        shrink(out, src)
    rows.setdefault(folder, []).append(' | '.join((dest,) + tuple(meta)))
    print(folder, dest, os.path.getsize(out))

for folder, lines in rows.items():
    with open(os.path.join(REF, folder, 'sources.txt'), 'w') as f:
        f.write('# filename | source page URL | direct image URL | author | licence\n')
        f.write('\n'.join(lines) + '\n')
