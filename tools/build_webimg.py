# -*- coding: utf-8 -*-
"""电影感页「配方」的配图:把网上找的真实图片做成站内用的三档文件。

- 原图放在 _src/webimg/(不部署、不入库);缺哪张就按 Pexels 编号重新下载。
- 每张裁成 3:2,出 1400 / 800 两档 WebP 和 20px 模糊占位,写到 web/img/recipe/。
- 另外把影院座席那张压平成低饱和、低对比的"调色前"示意,给配方 06 的对比滑杆用(由同一张图模拟,不是原始素材)。

图片都是 Pexels 上的免费授权照片(https://www.pexels.com/license/),不要求署名;这里仍然记下作者,页面上会标出来源。
用法: python -I tools/build_webimg.py
"""
import io
import os
import subprocess
import sys
import urllib.parse

from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "_src", "webimg")
OUT = os.path.join(ROOT, "web", "img", "recipe")
RATIO = 3 / 2

# 名称: (Pexels 编号, 作者, 页面上的说明, 裁切中心(宽、高方向的比例))
# 作者与说明照 Pexels 页面原样记(2026-12-12 核对);胶片那张的作者在主页上写明“发布时请署名”,页面上必须带名字。
PEXELS = {
    "lens-contax": (17139642, "Igor Miličević", "Black and white close-up of a vintage camera lens", (0.5, 0.70)),
    "light-window": (18886987, "yudith djo", "Shadow of the Window Frame in the Light on the Wall", (0.5, 0.47)),
    "cinema-seats": (31593645, "Abhijit Dey", "Empty Red Seats in a Vintage Movie Theater", (0.5, 0.5)),
    "film-strip": (32728011, "DΛVΞ GΛRCIΛ", "Close-up of Film Strip with Soft Bokeh", (0.5, 0.5)),
    "cinema-bokeh": (30916053, "Pavan Sai .D", "Empty Movie Theater Seats with Popcorn Bucket", (0.5, 0.38)),
}


def fetch(pid):
    """下载原图到 _src/webimg/<编号>.jpg(已在就不重复下)。"""
    os.makedirs(SRC, exist_ok=True)
    path = os.path.join(SRC, f"{pid}.jpg")
    if os.path.exists(path) and os.path.getsize(path) > 50000:
        return path
    url = f"https://images.pexels.com/photos/{pid}/pexels-photo-{pid}.jpeg?" + urllib.parse.urlencode(
        {"auto": "compress", "cs": "tinysrgb", "w": 2400})
    r = subprocess.run(["curl.exe", "-s", "-L", "--max-time", "300", url, "-o", path])
    if r.returncode != 0 or not os.path.exists(path):
        sys.exit(f"下载失败:{url}")
    return path


def crop_32(im, focus):
    """按 3:2 裁一块,中心尽量落在 focus 上。"""
    w, h = im.size
    if w / h > RATIO:                      # 太宽:裁两侧
        cw, ch = round(h * RATIO), h
    else:                                  # 太高:裁上下
        cw, ch = w, round(w / RATIO)
    x0 = round(min(max(focus[0] * w - cw / 2, 0), w - cw))
    y0 = round(min(max(focus[1] * h - ch / 2, 0), h - ch))
    return im.crop((x0, y0, x0 + cw, y0 + ch))


def save_set(im, name):
    """出 1400 / 800 / 20 三档。"""
    w, h = im.size
    im.resize((1400, round(1400 * h / w)), Image.LANCZOS).save(os.path.join(OUT, f"{name}-1400.webp"), quality=80, method=6)
    im.resize((800, round(800 * h / w)), Image.LANCZOS).save(os.path.join(OUT, f"{name}-800.webp"), quality=78, method=6)
    im.resize((20, round(20 * h / w)), Image.LANCZOS).save(os.path.join(OUT, f"{name}-20.webp"), quality=60, method=6)


def flatten(im):
    """"调色前"示意:去饱和、压对比、抬起黑位。只是用来对比,不代表任何相机的原始素材。"""
    from PIL import ImageEnhance
    im = ImageEnhance.Color(im).enhance(0.42)
    lut = [round(v * 0.74 + 44) for v in range(256)]
    return im.point(lut * 3)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, (pid, author, note, focus) in PEXELS.items():
        with Image.open(fetch(pid)) as src:
            im = crop_32(src.convert("RGB"), focus)
        save_set(im, name)
        print(f"{name:14s} {im.size[0]}x{im.size[1]}  Pexels {pid}  {author or '作者未标注'}  {note}")
        if name == "cinema-bokeh":
            save_set(flatten(im), "cinema-flat")
            print(f"{'cinema-flat':14s} 由 {name} 压平得到(调色前示意)")


if __name__ == "__main__":
    main()
