# -*- coding: utf-8 -*-
"""站点照片管线:G 盘原片 -> web/img/p/<slug>-<宽>.webp(三档宽度,丢弃 EXIF)。
   同时生成 manifest(含拍摄年份/机位类型)和分享图。"""
import os, sys, io, json
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 300_000_000
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
SRC = r"G:\未命名导出"
WEB = r"E:\wed\web"
OUT = os.path.join(WEB, "img", "p")
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(WEB, "img", "og"), exist_ok=True)

# slug, 源文件, 分类(按画面内容判断), 备注(仅文件名里明确写了才记地名)
PHOTOS = [
    # 风光
        ("storm-violet",     "4.21.jpg",                          "城市", ""),
    ("karst-night",      "C2_07797-HDR-1.jpg",                "夜景", ""),
    ("lake-mirror",      "未标题-1-恢复.jpg",                  "风光", ""),
    ("cloudsea",         "AC205440-HDR.jpg",                  "风光", ""),
    ("mist-hills",       "_DSC1453-已增强-降噪.jpg",           "风光", ""),
    ("mist-hills-2",     "_DSC1453.jpg",                      "风光", ""),
    ("mist-sun",         "_DSC1493.jpg",                      "风光", ""),
    ("mist-sun-2",       "_DSC1496-HDR.jpg",                  "风光", ""),
    ("mist-peaks",       "_DSC1501.jpg",                      "风光", ""),
    ("mist-peaks-2",     "_DSC1506.jpg",                      "风光", ""),
    ("forest-mist",      "C2_07359_GFX100II-1.jpg",          "自然", ""),
    ("forest-mist-2",    "C2_07388_GFX100II-1.jpg",          "自然", ""),
    ("moon-mist",        "_C2_1478.jpg",                      "风光", ""),
    ("sea-mist",         "_C2_1470.jpg",                      "风光", ""),
    ("mist-lake",        "_C2_1388-1.jpg",                    "自然", ""),
    ("clouds-pano",      "_DSC4191.jpg",                      "风光", ""),
    ("clouds-pano-2",    "_DSC4196.jpg",                      "风光", ""),
    ("magenta-sky",      "_DSC41961.jpg",                     "风光", ""),
    ("magenta-sky-2",    "_DSC4206.jpg",                      "风光", ""),
    ("storm-city",       "_DSC8765.jpg",                      "城市", ""),
    ("violet-lake",      "_DSC6267-已增强-降噪-编辑.jpg",       "城市", ""),
    ("pagoda-dusk",      "_DSC6308-已增强-降噪.jpg",            "城市", ""),
    ("red-sky",          "_DSC3092-编辑.jpg",                  "风光", ""),
    ("cumulus",          "_DSC6967.jpg",                      "自然", ""),
    ("rooftops-sunset",  "_DSC6124.jpg",                       "城市", ""),
    ("lake-skyline",     "_DSC7832-已增强-降噪-2.jpg",          "城市", ""),
    ("sunrays",          "AC200001-1.jpg",                     "风光", ""),
    ("sunset-clouds",    "AC209318-HDR.jpg",                   "风光", ""),
    ("river-pagoda",     "DSC05518.jpg",                       "城市", ""),
    # 航拍
    ("dusk-jinxiang",    "7.25金象山2.jpg",                    "城市", "金象山"),
    ("dusk-jinxiang-2",  "7.25金象山.jpg",                     "城市", "金象山"),
    ("bluehour-tianzhu", "8.5天柱岩.jpg",                      "城市", "天柱岩"),
    ("town-hills",       "DJI_0142.jpg",                       "航拍", ""),
    ("aerial-sunrays",   "DJI_0148-HDR-1.jpg",                 "航拍", ""),
    ("aerial-storm",     "DJI_0335.jpg",                       "航拍", ""),
    ("river-sandbar",    "DJI_20250805105234_0228_D-HDR-1.jpg", "航拍", ""),
    ("night-aerial",     "DJI_2025R.jpg",                      "航拍", ""),
    ("karst-pano",       "_DSC0557 全景.jpg",                   "风光", ""),
    ("river-pano",       "_DSC9674 全.jpg",                     "风光", ""),
    ("river-sunset-pano", "_C2_8292 全景-1.jpg",                "风光", ""),
    ("above-clouds",     "C2_08540-1.jpg",                    "风光", ""),
        ("banyan-aerial",    "DJI_0337-H.jpg",                     "航拍", ""),
    ("campus-aerial",    "DJI_0205-1.jpg",                     "航拍", ""),
        # 城市 / 夜景
    ("riverside-night",  "000264550007.jpg",                   "城市", ""),
    ("riverside-bluehour", "_DSC4059.jpg",                     "城市", ""),
    ("pagoda-gold",      "_C2_1698.jpg",                       "夜景", ""),
    ("pagoda-sunset",    "_C2_2174.jpg",                       "城市", ""),
    ("pagoda-sparks",    "_C2_1648.jpg",                       "夜景", ""),
    ("firework-wings",   "_C2_1773.jpg",                       "夜景", ""),
    ("tower-moon",       "_C2_1687.jpg",                       "夜景", ""),
    ("fire-show",        "_C2_1637.jpg",                       "夜景", ""),
    ("steel-wool",       "_DSC4390.jpg",                       "夜景", ""),
    ("lightning",        "_DSC7738.jpg",                       "夜景", ""),
    ("lightning-2",      "_DSC7779.jpg",                       "夜景", ""),
    ("moon-halo",        "_DSC5732-HDR.jpg",                   "夜景", ""),
    ("pavilion-bluehour", "南昌\\_DSC1903-HDR-1.jpg",          "城市", "南昌"),
    ("temple-red",       "未标题-3.jpg",                        "城市", ""),
    ("arch-bridge",      "_C2_6417.jpg",                       "城市", ""),
    ("stars",            "AC208138_GFX100II.jpg",               "夜景", ""),
    ("stars-2",          "_DSC7118_GFX100II-已增强-NR.jpg",     "夜景", ""),
    ("rain-street",      "C2_05817.jpg",                      "城市", ""),
    # 自然
    ("backlit-trees",    "_C2_0015.jpg",                       "自然", ""),
    ("backlit-trees-2",  "IMG_0225.jpg",                       "自然", ""),
    ("lakeside-banyan",  "_C2_0344.jpg",                       "自然", ""),
    ("river-boat",       "_C2_1019.jpg",                       "自然", ""),
    ("riverside-gold",   "_C2_1024.jpg",                       "自然", ""),
    ("mist-road",        "_C2_1309.jpg",                       "自然", ""),
    ("mist-bridge",      "_C2_1367-1.jpg",                     "自然", ""),
    ("mist-walk",        "_C2_1381-1.jpg",                     "自然", ""),
    ("cablecar",         "_C2_1359.jpg",                       "自然", ""),
    ("mist-valley",      "_C2_7162.jpg",                       "风光", ""),
    ("mist-pines",       "_C2_7175.jpg",                       "风光", ""),
    ("lake-boat",        "_C2_7131.jpg",                       "自然", ""),
    ("lake-blossom",     "_C2_7147.jpg",                       "自然", ""),
    ("blossom-pink",     "san.jpg",                            "自然", ""),
    ("plum",             "_DSC5528.jpg",                       "自然", ""),
    ("blossom-white",    "AC208141_GFX100II.jpg",              "自然", ""),
    ("lotus",            "C2_06019.jpg",                       "自然", ""),
    ("cosmos",           "_C2_6681.jpg",                        "自然", ""),
    ("bridge-mirror",    "_DSC5590 全景.jpg",                   "城市", ""),
    ("waterfall",        "_DSC3602-Pano-编辑-编辑.jpg",          "自然", ""),
]
WIDTHS = ((800, 80), (1400, 78), (2200, 74))

def find(name):
    p = os.path.join(SRC, name)
    if os.path.exists(p):
        return p
    hits = [q for q in __import__("glob").glob(os.path.join(SRC, "**", os.path.basename(name)), recursive=True)]
    return hits[0] if hits else None

manifest, total = [], 0
for slug, name, cat, place in PHOTOS:
    src = find(name)
    if not src:
        print("!! 未找到", name); continue
    im = ImageOps.exif_transpose(Image.open(src))
    if im.mode != "RGB":
        im = im.convert("RGB")
    w, h = im.size
    # 只读取拍摄时间与机型(用于年份标注),定位等其余 EXIF 一律不带出
    date, model = "", ""
    try:
        ex = Image.open(src).getexif()
        date = ex.get_ifd(0x8769).get(36867, "")[:10].replace(":", "-")
        model = str(ex.get(272, "")).strip()
    except Exception:
        pass
    sizes = {}
    for tw, q in WIDTHS:
        if tw > w:
            continue
        var = im if w == tw else im.resize((tw, round(h * tw / w)), Image.LANCZOS)
        dst = os.path.join(OUT, f"{slug}-{tw}.webp")
        var.save(dst, "WEBP", quality=q, method=4)
        sizes[tw] = os.path.getsize(dst)
        total += sizes[tw]
    manifest.append({"slug": slug, "src": name, "cat": cat, "place": place, "w": w, "h": h,
                     "date": date, "model": model, "sizes": sorted(sizes)})
    print(f"{slug:18s} {w:5d}x{h:<5d} {date or '----------'} {model[:22]:22s} {cat} {sorted(sizes)}")

json.dump(manifest, open(os.path.join(os.path.dirname(__file__), "photo_manifest.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)

# 分享图(1200x630)
hero = ImageOps.exif_transpose(Image.open(find("7.25金象山2.jpg"))).convert("RGB")
s = 1200 / hero.width
hero = hero.resize((1200, round(hero.height * s)), Image.LANCZOS)
top = max(0, round(hero.height * 0.55 - 315))
hero.crop((0, top, 1200, top + 630)).save(os.path.join(WEB, "img", "og", "og-home.jpg"), "JPEG", quality=86, optimize=True)
print(f"\n{len(manifest)} 张,{total/1e6:.1f} MB;manifest 与分享图已生成")
