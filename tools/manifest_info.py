# -*- coding: utf-8 -*-
"""打印 manifest 里指定 slug 的真实拍摄日期/机型/尺寸,并把它们的 800w 版拼成一张核对表。"""
import json, os, sys, io
from PIL import Image, ImageDraw, ImageFont

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
P = r"E:\wed\web\img\p"
man = {m["slug"]: m for m in json.load(open(r"E:\wed\tools\photo_manifest.json", encoding="utf-8"))}

slugs = sys.argv[1:] or sorted(man)
cols, tw, th, lab = 5, 384, 256, 34
per = cols * 5
try:
    font = ImageFont.load_default(size=14)
except TypeError:
    font = ImageFont.load_default()

if len(sys.argv) > 1:
    for si in range(0, len(slugs), per):
        chunk = slugs[si:si + per]
        rows = (len(chunk) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * tw, rows * (th + lab)), (16, 16, 16))
        d = ImageDraw.Draw(sheet)
        for i, slug in enumerate(chunk):
            m = man.get(slug)
            if not m:
                print("!! 不存在:", slug); continue
            x, y = (i % cols) * tw, (i // cols) * (th + lab)
            try:
                im = Image.open(os.path.join(P, f"{slug}-800.webp")).convert("RGB")
                im.thumbnail((tw - 6, th - 6))
                sheet.paste(im, (x + (tw - im.width) // 2, y + (th - im.height) // 2))
            except Exception as e:
                print("!! 读图失败", slug, e)
            d.text((x + 4, y + th + 2), f"{slug}  {m['date'] or '无日期'}", fill=(240, 240, 240), font=font)
            d.text((x + 4, y + th + 17), f"{m['cat']} {m['w']}x{m['h']} {m['model'][:20]}", fill=(170, 170, 170), font=font)
        out = rf"E:\wed\preview\use_{si // per}.jpg"
        sheet.save(out, quality=84)
        print("sheet:", out)

print(f"{'slug':20s} {'date':10s} {'cat':4s} {'w x h':13s} model")
for slug in slugs:
    m = man.get(slug)
    if m:
        print(f"{slug:20s} {m['date'] or '-':10s} {m['cat']:4s} {str(m['w'])+'x'+str(m['h']):13s} {m['model']}")
print("有日期的照片数:", sum(1 for m in man.values() if m["date"]), "/", len(man))
