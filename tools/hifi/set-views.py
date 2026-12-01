#!/usr/bin/env python3
"""Apply team-suggested eye-level viewpoints to viewpoints.json.
usage: set_views.py <viewpoints.json>  (edits VIEWS below)"""
import json, math, sys

# id: (eye x, eye z, look x, look z, centre or None)
VIEWS = {
    'props-police': (-80, 258, -71.8, 258, (-71.8, 254.6)),
    'props-citybus': (-213.5, 168, -217.6, 182, (-217.65, 182.0)),
    'props-drum': (-403, -3, -402, 5, (-402, 5)),
    'props-diversity-tree': (-64, 136, -70.9, 138.4, (-70.9, 138.4)),
    'loeb-fountain': (-150.3, 266, -150.3, 252.7, None),
    'memorial-mall': (15, 250, -15, 250, None),
    'krach': (-607, 15, -607, -15, (-607, -30)),
    'bcc': (-435, 0, -452, -18, (-461, -26)),
    'bechtel': (-425, 11, -400, -14, (-400, -26)),
    'hagle': (-439, -11, -408, 14, (-402, 25)),
    'honors': (-461, -9, -461, 30, (-470, 110)),
    'stewart': (36, 262, 55, 252, (117, 245)),
    'hicks': (119, 322, 119, 306, (119, 312)),
    'engineering-fountain': (23.0, -136.0, 23.8, -150.9, (23.83, -150.88)),
    'math': (-185, 135, -156.4, 125.9, (-144, 122)),
    'cordova': (-620, -152, -664, -140, (-712, -131)),
    'props-statue': (-250.0, -804.5, -256.8, -818, (-256.8, -818)),
    'tss': (-560, -5, -541.6, -28.7, (-525, -50)),
    'wiley': (-586, -279, -588, -257, (-563, -240)),
    'belltower': (14, 22, 0, 0.7, (0, 0.7)),
    'walc': (27, -5, 48, -8, (71, -11.5)),
    'third-west': (-1262, 20, -1330, 32, (-1329, 46)),
    'recitation': (-58, 192, -95, 170, (-97, 165)),
    'slayter': (-745.4, -541.6, -721, -510, (-721, -510)),
    'stadium-mall': (-213.5, -441.9, -193.3, -417.1, (-125, -334)),
    'mackey': (-86, -598, -135, -640, (-178.1, -671.3)),
    'cary-quad': (-330, -578, -330, -533, (-330, -562)),
    'lawson': (-212, 4, -236, -19, (-248, -55)),
    'union': (250.9, 330, 250.9, 300, (248, 250)),
    'cl50': (-84, 135.5, -84, 115, (-84, 104)),
    'armory': (-187, -6, -187, -40, (-187, -81)),
    'windsor': (-575, 109.5, -627, 108, (-588, 108)),
}

def main(path):
    t = json.load(open(path))
    for k, (x, z, lx, lz, c) in VIEWS.items():
        e = t.setdefault(k, {'label': k})
        e['x'], e['z'] = x, z
        e['yaw'] = round(math.atan2(-(lx - x), -(lz - z)), 3)
        if c:
            e['c'] = list(c)
        e['d'] = round(math.hypot(e['c'][0] - x, e['c'][1] - z), 1)
    json.dump(t, open(path, 'w'), indent=1)
    open(path, 'a').write('\n')
    print('updated', len(VIEWS))

if __name__ == '__main__':
    main(sys.argv[1])
