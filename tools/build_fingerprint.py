# -*- coding: utf-8 -*-
"""「作品指纹」的数据:给每张作品算取色和亮度分布,写到 tools/fingerprint.json,电影感页按它画色带和体检面板。

- 取色:缩到 160px 宽,中位切分量化成 5 色(quantize,和浏览器里给访客照片现算的 fpQuantize 是同一段算法),按占比从大到小排;主色、辅助色取前两名,点缀色取剩下三个里最鲜艳的一个(鲜艳度 = 三通道最大差 / 255,不到 0.14 记 -1,即没有明显的点缀色)。
- 亮度三分:按 Rec.709 亮度(0–255)三等分——暗部 < 85、中间调 85–170、亮部 ≥ 171,统计像素占比。
- 色相 / 明度:主色(主色偏灰则看辅助色)的色相角,饱和度低于 0.14 记 -1(中性色);整图平均亮度记 0–100。指纹条按它们重排时用。
- 《小姐》三幕剧照同样取一遍色(films,按页面上显示的 16:10 居中裁片取),配方 03 的色块用它。
- 各处取整一律用 half_up,和 JS 的 Math.round 对齐。

换图 / 改选片后重跑: python -I tools/build_fingerprint.py   然后重跑 build_pages.py。
"""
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


def half_up(x):
    """四舍五入(逢 .5 进位),同 JS 的 Math.round;Python 自带的 round 是逢 .5 取偶,两边会差 1。"""
    return int(x + 0.5)


def hsv(hexcol):
    """'#rrggbb' → [色相角 0–360, 饱和度 0–1],算法同 site.js 的 fpHsv(不用 colorsys:写法不同,临界值上会差一级)。"""
    v = [int(hexcol[i:i + 2], 16) for i in (1, 3, 5)]
    mx, mn = max(v), min(v)
    df = mx - mn
    hue = 0
    if df:
        hue = (v[1] - v[2]) / df if mx == v[0] else (v[2] - v[0]) / df + 2 if mx == v[1] else (v[0] - v[1]) / df + 4
        hue = (hue * 60 + 360) % 360
    return [hue, df / mx if mx else 0]


def quantize(d, n, k=5):
    """中位切分取色,和 site.js 的 fpQuantize 逐行对应:两边算同一张图要得到同一组色,改一边记得改另一边。
    反复挑“像素数 × 方差”最大的色盒(颜色最散、像素又多的那一盒),沿最宽的通道在像素数的中位数处切成两半;
    每盒取平均色,按占比从大到小排。分数 = 像素数 × 平方和 − 和²(即 像素数² × 方差),是整数,两边比较时没有浮点误差。
    d 是缩到 160px 宽后的 RGB 像素(每像素 3 个字节),n 是像素数。"""
    idx = list(range(n))
    boxes = [0, n]                                          # 每两个数是一段 idx 区间的首尾
    while len(boxes) // 2 < k:
        best, best_score, best_ch, best_end, best_mn = -1, -1, 0, 0, 0
        for b in range(0, len(boxes), 2):
            s, e = boxes[b], boxes[b + 1]
            if e - s < 2:
                continue
            mn, mx = [255] * 3, [0] * 3
            for i in range(s, e):
                o = idx[i] * 3
                for c in range(3):
                    v = d[o + c]
                    if v < mn[c]: mn[c] = v
                    if v > mx[c]: mx[c] = v
            wide = 0
            if mx[1] - mn[1] > mx[wide] - mn[wide]: wide = 1
            if mx[2] - mn[2] > mx[wide] - mn[wide]: wide = 2
            if mx[wide] == mn[wide]:                        # 单色盒不再切
                continue
            total = sq = 0
            for i in range(s, e):
                v = d[idx[i] * 3 + wide]
                total += v
                sq += v * v
            score = (e - s) * sq - total * total
            if score > best_score: best, best_score, best_ch, best_end, best_mn = b, score, wide, e, mn[wide]
        if best < 0:
            break
        s, e = boxes[best], best_end
        hist = [0] * 256
        for i in range(s, e):
            hist[d[idx[i] * 3 + best_ch]] += 1
        # 中位线取“累计不超过一半像素的最大取值”,取值相同的整组留在右边;连最小的那个取值都超过一半时,整组留在左边。
        # 两头对称:大面积同色(白底、死黑、过曝的天)不会退化成“一整盒 + 几个单像素色盒”
        half, acc, med = (e - s) >> 1, 0, -1
        for v in range(256):
            acc += hist[v]
            if acc > half:
                break
            if hist[v]:
                med = v
        if med < 0:
            med = best_mn
        l = s
        for i in range(s, e):
            if d[idx[i] * 3 + best_ch] <= med:
                idx[i], idx[l] = idx[l], idx[i]
                l += 1
        if l <= s or l >= e:                                # 按上面的取法不会发生,兜底保证两边都不空
            l = min(max(l, s + 1), e - 1)
        boxes[best:best + 2] = [s, l, l, e]
    out = []
    for b in range(0, len(boxes), 2):
        s, e = boxes[b], boxes[b + 1]
        sums = [0, 0, 0]
        for i in range(s, e):
            o = idx[i] * 3
            sums[0] += d[o]; sums[1] += d[o + 1]; sums[2] += d[o + 2]
        out.append(("#" + "".join("%02x" % half_up(t / (e - s)) for t in sums), half_up((e - s) / n * 100)))
    return sorted(out, key=lambda c: -c[1])


FILTER = Image.BOX               # 缩到 160px 宽用面积平均:不抖也不振铃,和浏览器里高质量缩图的结果最接近


def analyze(im):
    im = im.convert("RGB").resize((160, max(1, half_up(160 * im.height / im.width))), FILTER)
    w, h = im.size
    d = im.tobytes()
    n = w * h
    lum = [0.2126 * d[i * 3] + 0.7152 * d[i * 3 + 1] + 0.0722 * d[i * 3 + 2] for i in range(n)]
    light = sum(v >= LIGHT for v in lum)
    dark = sum(v < DARK for v in lum)
    zones = [half_up(light / n * 100), 0, half_up(dark / n * 100)]
    zones[1] = 100 - zones[0] - zones[2]
    cols = quantize(d, n)
    rgb = [[int(c[0][i:i + 2], 16) for i in (1, 3, 5)] for c in cols]
    chroma = [(max(c) - min(c)) / 255 for c in rgb]
    hue_s = [hsv(c[0]) for c in cols]
    accent, best = -1, -1
    for k in range(2, len(cols)):
        if chroma[k] > best: best, accent = chroma[k], k
    if best < ACCENT:
        accent = -1
    lead = hue_s[0][0] if hue_s[0][1] >= NEUTRAL else hue_s[1][0] if len(hue_s) > 1 and hue_s[1][1] >= NEUTRAL else -1
    return {"zones": zones, "pal": cols, "role": [0, 1, accent], "hue": -1 if lead < 0 else min(359, half_up(lead)),
            "lum": half_up(sum(lum) / n / 255 * 100)}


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
