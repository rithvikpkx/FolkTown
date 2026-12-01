import sys, math
import numpy as np
sys.path.insert(0, 'data/debug')
import topdown as T
def ray(cx, cz, ang, r1=14, step=0.25):
    a = math.radians(ang); out = []
    for i in range(int(r1 / step)):
        r = i * step; x = cx + math.cos(a) * r; z = cz + math.sin(a) * r
        c = T.crop('c', x - 0.1, z - 0.1, x + 0.1, z + 0.1).reshape(-1, 3).mean(0)
        R, G, B = c
        k = 'W' if min(c) > 150 and max(c) - min(c) < 45 else 'R' if R > G + 35 and R > B else 'g' if G > R + 10 and G > B else 'm' if R > 90 and R >= G else '.'
        out.append(k)
    return ''.join(out)
for name, cx, cz in [('west', -59.9, 251.7), ('east', 17.75, 251.3), ('mid', -22.0, 251.6)]:
    print(name)
    for ang in range(0, 360, 15): print(f'{ang:4d}', ray(cx, cz, ang, 14 if name != 'mid' else 4))
