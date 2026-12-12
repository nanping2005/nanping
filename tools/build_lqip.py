# -*- coding: utf-8 -*-
"""模糊占位(LQIP):给每张照片生成一张 20px 宽的底图 web/img/p/<slug>-20.webp。

   页面把占位图放在图片容器的背景上(--lqip),真图加载完再盖上去,加载瞬间不露白块。
   直接从已生成的 800 档缩出来,不依赖 G 盘原片;新增照片后重跑本脚本即可。
   用法: python -I tools/build_lqip.py
"""
import json
import os

from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_P = os.path.join(ROOT, "web", "img", "p")
WIDTH = 20

photos = json.load(open(os.path.join(ROOT, "tools", "photo_manifest.json"), encoding="utf-8"))
made = skipped = 0
total = 0
for p in photos:
    slug = p["slug"]
    src = None
    for size in (800, 1400, 2200):
        cand = os.path.join(IMG_P, f"{slug}-{size}.webp")
        if os.path.exists(cand):
            src = cand
            break
    if not src:
        skipped += 1
        continue
    im = Image.open(src).convert("RGB")
    w, h = im.size
    tiny = im.resize((WIDTH, max(1, round(h * WIDTH / w))), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
    dst = os.path.join(IMG_P, f"{slug}-{WIDTH}.webp")
    tiny.save(dst, "WEBP", quality=55, method=6)
    total += os.path.getsize(dst)
    made += 1

# 电影剧照同样补一份(不是照片管线里的,单独放 web/img/films/)
FILMS = os.path.join(ROOT, "web", "img", "films")
if os.path.isdir(FILMS):
    for name in sorted(os.listdir(FILMS)):
        if not name.endswith("-800.webp"):
            continue
        im = Image.open(os.path.join(FILMS, name)).convert("RGB")
        w, h = im.size
        tiny = im.resize((WIDTH, max(1, round(h * WIDTH / w))), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
        dst = os.path.join(FILMS, name.replace("-800.webp", f"-{WIDTH}.webp"))
        tiny.save(dst, "WEBP", quality=55, method=6)
        total += os.path.getsize(dst)
        made += 1

print(f"占位图 {made} 张,合计 {total / 1024:.0f} KB,跳过 {skipped} 张")
