import sys
from PIL import Image, ImageStat
for f in sys.argv[1:]:
    im=Image.open(f).convert('RGB'); print(f, [round(x) for x in ImageStat.Stat(im).mean], im.size)
