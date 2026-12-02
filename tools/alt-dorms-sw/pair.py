# photo | render side by side at a common height, JPEG kept under 300 KB: pair.py out.jpg photo.jpg render.png [label] [H]
import sys, os
from io import BytesIO
from PIL import Image, ImageDraw

out, ph, rd = sys.argv[1], sys.argv[2], sys.argv[3]
label = sys.argv[4] if len(sys.argv) > 4 else ''
H = int(sys.argv[5]) if len(sys.argv) > 5 else 480
a, b = Image.open(ph).convert('RGB'), Image.open(rd).convert('RGB')
b = b.crop((0, 18, b.width, b.height))  # drop the stats line the shot tool prints at the top
y1 = b.height
while y1 > 50 and max(abs(v - 34) for px in b.crop((0, y1 - 1, b.width, y1)).getcolors(4096) or [(0, (0, 0, 0))] for v in px[1]) < 6: y1 -= 1
b = b.crop((0, 0, b.width, y1))  # and the flat grey letterbox at the bottom
a = a.resize((int(a.width * H / a.height), H)); b = b.resize((int(b.width * H / b.height), H))
s = Image.new('RGB', (a.width + b.width + 6, H + 18), (24, 24, 24))
s.paste(a, (0, 18)); s.paste(b, (a.width + 6, 18))
d = ImageDraw.Draw(s)
d.text((4, 3), 'photo: ' + os.path.basename(ph), fill=(255, 230, 0)); d.text((a.width + 10, 3), 'render  ' + label, fill=(255, 230, 0))
for q in (85, 78, 70, 62, 55, 48):
    buf = BytesIO(); s.save(buf, 'JPEG', quality=q, optimize=True)
    if buf.tell() <= 300_000: break
open(out, 'wb').write(buf.getvalue())
print(out, s.size, buf.tell() // 1024, 'KB q', q)
