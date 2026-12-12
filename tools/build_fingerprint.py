# -*- coding: utf-8 -*-
"""「作品指纹」的数据:给每张作品算取色和亮度分布,写到 tools/fingerprint.json,电影感页按它画色带和体检面板。

- 取色:缩到 160px 宽,中位切分量化成 5 色,按占比从大到小排;主色、辅助色取前两名,点缀色取剩下三个里最鲜艳的一个(鲜艳度 = 三通道最大差 / 255,不到 0.14 记 -1,即没有明显的点缀色)。
- 亮度三分:按 Rec.709 亮度(0–255)三等分——暗部 < 85、中间调 85–170、亮部 ≥ 171,统计像素占比。
- 色相 / 明度:主色(主色偏灰则看辅助色)的色相角,饱和度低于 0.14 记 -1(中性色);整图平均亮度记 0–100。指纹条按它们重排时用。
- 《小姐》三幕剧照同样取一遍色(films,按页面上显示的 16:10 居中裁片取),配方 03 的色块用它。

换图 / 改选片后重跑: python -I tools/build_fingerprint.py   然后重跑 build_pages.py。
"""
import colorsys
import io
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(os.path.dirname(HERE), "web")
DARK, LIGHT = 85, 171          # 亮度三等分的分界(0–255)
NEUTRAL = 0.14                 # HSV 饱和度低于这个值算中性色
ACCENT = 0.14                  # 点缀色的最低鲜艳度(三通道最大差 / 255,约 36 级色差)
FILMS = {"hm1": "第一幕", "hm2": "第二幕", "hm3": "第三幕"}


def analyze(im):
    im = im.convert("RGB").resize((160, max(1, round(160 * im.height / im.width))), Image.LANCZOS)
    px = list(im.get_flattened_data()) if hasattr(im, "get_flattened_data") else list(im.getdata())
    n = len(px)
    lum = [0.2126 * r + 0.7152 * g + 0.0722 * b for r, g, b in px]
    light = round(sum(v >= LIGHT for v in lum) / n * 100)
    dark = round(sum(v < DARK for v in lum) / n * 100)
    zones = [light, 100 - light - dark, dark]
    q = im.quantize(colors=5, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[:15]
    cols = []
    for cnt, idx in sorted(q.getcolors(), reverse=True):
        r, g, b = pal[idx * 3: idx * 3 + 3]
        cols.append(("#%02x%02x%02x" % (r, g, b), round(cnt / n * 100)))
    rgb = [[int(c[0][i:i + 2], 16) for i in (1, 3, 5)] for c in cols]
    chroma = [(max(c) - min(c)) / 255 for c in rgb]
    hsv = [colorsys.rgb_to_hsv(*(v / 255 for v in c)) for c in rgb]
    accent = max(range(2, len(cols)), key=lambda k: chroma[k]) if len(cols) > 2 else 1
    if chroma[accent] < ACCENT:
        accent = -1
    lead = hsv[0] if hsv[0][1] >= NEUTRAL else hsv[1] if len(hsv) > 1 and hsv[1][1] >= NEUTRAL else None
    hue = round(lead[0] * 360) if lead else -1
    return {"zones": zones, "pal": cols, "role": [0, 1, accent], "hue": hue,
            "lum": round(sum(lum) / n / 255 * 100)}


def crop_1610(im):
    """页面上剧照统一按 16:10 裁满显示,取色也按同一块裁,色块才对得上看到的画面。"""
    w, h = im.size
    cw, ch = (round(h * 1.6), h) if w / h > 1.6 else (w, round(w / 1.6))
    x0, y0 = (w - cw) // 2, (h - ch) // 2
    return im.crop((x0, y0, x0 + cw, y0 + ch))


def main():
    photos = {}
    for p in S.manifest():
        path = os.path.join(WEB, S.url(p["slug"], 800).lstrip("/"))
        with Image.open(path) as im:
            photos[p["slug"]] = analyze(im)
    films = {}
    for slug in FILMS:
        with Image.open(os.path.join(WEB, "img", "films", f"{slug}-800.webp")) as im:
            films[slug] = analyze(crop_1610(im))
    out = os.path.join(HERE, "fingerprint.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"photos": photos, "films": films}, f, ensure_ascii=False, separators=(",", ":"))
    lums = sorted(v["lum"] for v in photos.values())
    print(f"{len(photos)} 张作品 + {len(films)} 张剧照 → {os.path.basename(out)}")
    zones = [v["zones"] for v in photos.values()]
    print(f"平均亮度 {lums[0]}–{lums[-1]},中性色 {sum(v['hue'] < 0 for v in photos.values())} 张,"
          f"无明显点缀色 {sum(v['role'][2] < 0 for v in photos.values())} 张")
    print("亮 / 中 / 暗 平均占比: "
          + " / ".join(str(round(sum(z[i] for z in zones) / len(zones))) for i in range(3)))
    for slug, name in FILMS.items():
        print(f"  《小姐》{name}: " + "  ".join(f"{c} {s}%" for c, s in films[slug]["pal"]))


if __name__ == "__main__":
    main()
