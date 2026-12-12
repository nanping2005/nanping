# -*- coding: utf-8 -*-
"""作品缩略图两档:给电影感页的「色彩图谱」「静帧墙」「调色台」用,从 800 档缩出来,写到 web/img/t/。

- <slug>-64.webp   约 2KB:色彩图谱的圆点、调色台的作品选择条
- <slug>-320.webp  约 15KB:静帧墙的格子

这两处一次要显示几十张,直接用 800 档太重(一面墙就要 5MB 左右)。
作品增删或换图后重跑: python -I tools/build_thumbs.py   然后重跑 build_pages.py 并部署。
"""
import io
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
OUT = os.path.join(S.WEB, "img", "t")
SIZES = ((64, 70), (320, 72))          # (宽, 质量)


def main():
    os.makedirs(OUT, exist_ok=True)
    total = [0] * len(SIZES)
    photos = S.manifest()
    for p in photos:
        with Image.open(os.path.join(S.IMG_P, f"{p['slug']}-800.webp")) as src:
            im = src.convert("RGB")
        for k, (w, q) in enumerate(SIZES):
            out = os.path.join(OUT, f"{p['slug']}-{w}.webp")
            im.resize((w, max(1, round(w * im.height / im.width))), Image.LANCZOS).save(out, quality=q, method=6)
            total[k] += os.path.getsize(out)
    n = len(photos)
    for (w, _q), acc in zip(SIZES, total):
        print(f"{n} 张 × {w}px:{acc // 1024} KB,平均 {acc // n // 1024} KB")


if __name__ == "__main__":
    main()
