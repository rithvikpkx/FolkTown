# python3 exarticles.py path1 path2 ...  -> for each Exponent article path, print og:image + inline bloximages + caption
import re, sys, urllib.request, html
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'}
for p in sys.argv[1:]:
    u = 'https://www.purdueexponent.org' + p
    try:
        s = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode(errors='ignore')
    except Exception as e:
        print('ERR', p, e); continue
    print('==', u)
    m = re.search(r'<meta property="og:image" content="([^"]+)"', s); print('  og:', m and m.group(1))
    d = re.search(r'"datePublished":\s*"([^"]+)"', s); print('  date:', d and d.group(1))
    imgs = sorted(set(re.findall(r'https://bloximages[^"\s?]+\.(?:jpg|jpeg|png)', s)))
    for i in imgs[:12]: print('  img:', i)
    for c in re.findall(r'<figcaption[^>]*>(.*?)</figcaption>', s, re.S)[:6]:
        print('  cap:', html.unescape(re.sub(r'<[^>]+>|\s+', ' ', c)).strip()[:220])
