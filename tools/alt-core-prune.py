# Delete irrelevant Commons hits: python3 tools/alt-core-prune.py <id> 08-20 25 27 ...
# removes data/raw/alt-academic-core/<id>/NN.jpg, reference/alt/<id>/NN.jpg and their sources.txt lines (numbers are not reused).
import os, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
bid = sys.argv[1]; kill = set()
for a in sys.argv[2:]:
    if '-' in a: lo, hi = map(int, a.split('-')); kill |= set(range(lo, hi + 1))
    else: kill.add(int(a))
names = {'%02d.jpg' % k for k in kill}
for d in ('data/raw/alt-academic-core', 'reference/alt'):
    for n in names:
        p = os.path.join(root, d, bid, n)
        if os.path.exists(p): os.remove(p)
src = os.path.join(root, 'reference/alt', bid, 'sources.txt')
lines = [l for l in open(src) if l.split('\t')[0] not in names]
open(src, 'w').writelines(lines)
print('kept', len(lines))
