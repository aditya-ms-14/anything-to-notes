"""python crop.py <page picture> <left,top,right,bottom> <out.jpg>
Cut one diagram out of a page picture. The four numbers are fractions from 0 to 1,
so 0,0,1,0.5 is the top half."""
import sys
from PIL import Image

if len(sys.argv) != 4:
    sys.exit(__doc__)
im = Image.open(sys.argv[1]).convert("RGB")
x0, y0, x1, y1 = [float(v) for v in sys.argv[2].split(",")]
im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
if im.width > 1100:
    im = im.resize((1100, round(im.height * 1100 / im.width)), Image.LANCZOS)
im.save(sys.argv[3], quality=84)
print(sys.argv[3], im.size)
