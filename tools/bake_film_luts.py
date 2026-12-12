# -*- coding: utf-8 -*-
"""烤胶片 LUT:用 spektrafilm 的光谱胶片模型,把每种胶片算成 sRGB → sRGB 的 33³ 查找表,
   打包成小 PNG 放进 web/film/,给 /postcards 页在浏览器里做胶片模拟。

   ★ 不属于日常构建。LUT 已经烤好入库,平时不用跑这个脚本;
     只有换胶片、换 spektrafilm 版本或改增益时才重烤(改完要重跑 build_postcards.py)。
   ★ 要用单独装的环境(系统 Python 3.12 跑不了,spektrafilm 只支持 3.13):
       E:\\wed\\research\\py313\\python.exe -X utf8 tools\\bake_film_luts.py --out=E:\\wed\\research\\luts-out
     spektrafilm 源码默认在 E:\\wed\\research\\spektrafilm-src,可用第一个参数改。
     受限环境里这个解释器写不了 web/(会报 Permission denied),所以先写到 --out 指的目录,
     再拷进站点:*.png LICENSE.txt CHANGELOG.txt → web/film/,luts.json → tools/film_luts.json。
     --only=id,id 只重烤指定的几种。

   做法(与 spektrafilm 自带的 LUT creator 一致):
     1. 在 sRGB 编码空间里均匀取 33³ 个点,解码成线性光;
     2. 乘一个增益,让"源白点"落在胶片画面里中灰以上 stops 档(不加增益白色只有 0.82,发灰;
        加到 4 档又太亮 —— 2026-12-12 用站内照片对比过,见 WORKLOG);
     3. 过 spektrafilm 的拍摄 + 冲洗 + 放大 + 扫描流水线(lut_mode:颗粒、光晕等空间效果全关,
        因为它们做不成逐点的查找表);
     4. 编码回 sRGB,量化成 8 位。

   输出的 PNG 是 6×6 个 33×33 的小块拼成的 198×198 图:第 b 块是蓝 = b 的那一层,
   块内 x = 红、y = 绿。网页端 postcards.js 按同样的布局读。

   许可:胶片档案与由它烤出的 LUT 都是 CC BY-SA 4.0(作者 Andrea Volpato)。
   本脚本会把许可原文原样拷到 web/film/LICENSE.txt,并写 CHANGELOG.txt 说明改了什么。
"""
import hashlib
import io
import json
import os
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "film")
DEFAULT_SRC = r"E:\wed\research\spektrafilm-src"
N = 33          # 每边格数
K = 6           # PNG 每行几块(6×6 块 → 198×198,任何设备的纹理上限都够)
STILL, CINE, REVERSAL = 3.25, 3.5, 3.5   # 按胶片类型选的增益(档)

# id, 档案名, 相纸名, 显示名, 厂家, ISO, 类型, 颗粒强度(0–1,网页端近似颗粒用), 一句话
STOCKS = [
    ("portra400",   "kodak_portra_400",       "kodak_portra_endura",           "Portra 400",     "Kodak",    400, "neg", 0.10, ""),
    ("portra160",   "kodak_portra_160",       "kodak_portra_endura",           "Portra 160",     "Kodak",    160, "neg", 0.07, ""),
    ("ektar100",    "kodak_ektar_100",        "kodak_portra_endura",           "Ektar 100",      "Kodak",    100, "neg", 0.05, ""),
    ("gold200",     "kodak_gold_200",         "kodak_portra_endura",           "Gold 200",       "Kodak",    200, "neg", 0.09, ""),
    ("ultramax400", "kodak_ultramax_400",     "kodak_portra_endura",           "UltraMax 400",   "Kodak",    400, "neg", 0.11, ""),
    ("vision500t",  "kodak_vision3_500t",     "kodak_2383",                    "Vision3 500T",   "Kodak",    500, "cine", 0.07, ""),
    ("vision250d",  "kodak_vision3_250d",     "kodak_2383",                    "Vision3 250D",   "Kodak",    250, "cine", 0.06, ""),
    ("ektachrome",  "kodak_ektachrome_100",   "kodak_portra_endura",           "Ektachrome 100", "Kodak",    100, "rev", 0.05, ""),
    ("pro400h",     "fujifilm_pro_400h",      "fujifilm_crystal_archive_typeii", "Pro 400H",    "Fujifilm", 400, "neg", 0.09, ""),
    ("velvia",      "fujifilm_velvia_100",    "kodak_portra_endura",           "Velvia 100",     "Fujifilm", 100, "rev", 0.04, ""),
    ("xtra400",     "fujifilm_xtra_400",      "fujifilm_crystal_archive_typeii", "X-Tra 400",   "Fujifilm", 400, "neg", 0.10, ""),
    ("kodachrome",  "kodak_kodachrome_64",    "kodak_portra_endura",           "Kodachrome 64",  "Kodak",     64, "rev", 0.04, ""),
]
# 反转片直接扫胶片、不再印到相纸上,上面的相纸名只是流水线需要一个档案;对外记成 null。
BLURB = {
    "portra400":   "人像负片。肤色偏暖，高光收得柔。",
    "portra160":   "Portra 里最细的一档，反差略高。",
    "ektar100":    "风光负片。颗粒极细，蓝绿很足。",
    "gold200":     "街拍卷。偏黄，整体压得暗一点。",
    "ultramax400": "Gold 的浓烈版，红黄更冲。",
    "vision500t":  "电影灯光卷。阴影偏青、高光偏暖。",
    "vision250d":  "电影日光卷。颜色干净，层次平顺。",
    "ektachrome":  "反转片。颜色直接，反差大。",
    "pro400h":     "富士人像卷。阴影偏青绿，高光发白。",
    "velvia":      "风光反转片。蓝绿和洋红极饱和。",
    "xtra400":     "富士街拍卷。偏冷偏青。",
    "kodachrome":  "老反转片。暖黄、低饱和，像旧杂志。",
}


def eprint(*a):
    print(*a, file=sys.stderr)


def bake(film, paper, stops, scan_film):
    import numpy as np
    from spektrafilm.runtime.params_builder import digest_params, init_params
    from spektrafilm.runtime.pipeline import SimulationPipeline
    from spektrafilm_lut_creator.color_spaces import decode_cctf, encode_cctf, input_exposure_gain
    from spektrafilm_lut_creator.grid import cube_grid, grid_as_image

    params = init_params(film_profile=film, print_profile=paper)
    params.debug.lut_mode = True
    params.io.input_color_space = "sRGB"
    params.io.output_color_space = "sRGB"
    params.io.input_cctf_decoding = False          # 编解码归这里管,流水线只吃线性光
    params.io.output_cctf_encoding = False
    params.io.scan_film = scan_film                # 反转片必须 True,否则印出来是负像
    params = digest_params(params)
    pipe = SimulationPipeline(params)
    gain = input_exposure_gain("sRGB", stops)
    enc = grid_as_image(cube_grid(N), N)
    lin = (decode_cctf(enc, "sRGB") * gain).astype(np.float32)
    out = pipe.process(lin, inject="rgb_in", collect="rgb_out")
    code = np.clip(encode_cctf(np.asarray(out, dtype=float), "sRGB"), 0, 1)
    return code.reshape(N, N, N, 3), gain            # [b][g][r]


def pack_png(table):
    """(N,N,N,3) → K×K 块拼成的 PNG 字节。块号 = b,块内 x = r、y = g;用不上的块留黑。"""
    import numpy as np
    from PIL import Image

    u8 = np.clip(np.rint(table * 255.0), 0, 255).astype(np.uint8)
    side = N * K
    img = np.zeros((side, side, 3), dtype=np.uint8)
    for b in range(N):
        r0 = (b // K) * N
        c0 = (b % K) * N
        img[r0:r0 + N, c0:c0 + N] = u8[b]
    buf = io.BytesIO()
    Image.fromarray(img, "RGB").save(buf, "PNG", optimize=True)
    return buf.getvalue()


def chip(table):
    """三个色块(暗 / 中 / 亮)给界面当选中胶片的小标色。"""
    import numpy as np

    out = []
    for v in (0.08, 0.45, 0.9):
        i = min(N - 1, int(round(v * (N - 1))))
        rgb = np.clip(np.rint(table[i, i, i] * 255.0), 0, 255).astype(int)
        out.append("#%02x%02x%02x" % tuple(int(x) for x in rgb))
    return out


def read_commit(src):
    """读克隆目录的 HEAD(浅克隆时 refs/heads/<分支> 里就是哈希);读不到记 None。"""
    import re

    git_dir = os.path.join(src, ".git")
    try:
        with open(os.path.join(git_dir, "HEAD"), encoding="utf-8") as f:
            head = f.read().strip()
        if head.startswith("ref: "):
            with open(os.path.join(git_dir, head[5:].strip()), encoding="utf-8") as f:
                head = f.read().strip()
        return head if re.fullmatch(r"[0-9a-f]{40}", head) else None
    except OSError:
        return None


def read_version(src):
    try:
        with open(os.path.join(src, "pyproject.toml"), encoding="utf-8") as f:
            for line in f:
                if line.startswith("version"):
                    return line.split('"')[1]
    except OSError:
        pass
    return None


def main(argv):
    args = [a for a in argv[1:] if not a.startswith("--")]
    only = None
    out = OUT
    for a in argv[1:]:
        if a.startswith("--only="):
            only = set(a[7:].split(","))
        if a.startswith("--out="):
            out = a[6:]
    repo = args[0] if args else DEFAULT_SRC
    src = repo if os.path.basename(repo) == "src" else os.path.join(repo, "src")   # 包在仓库的 src/ 下
    sys.path.insert(0, src)
    repo = os.path.dirname(src)

    import numpy as np

    version = read_version(repo)
    commit = read_commit(repo)
    os.makedirs(out, exist_ok=True)

    stocks = []
    for sid, film, paper, name, maker, iso, kind, grain, _ in STOCKS:
        if only and sid not in only:
            continue
        stops = {"neg": STILL, "cine": CINE, "rev": REVERSAL}[kind]
        scan = kind == "rev"
        t0 = time.time()
        table, gain = bake(film, paper, stops, scan)
        png = pack_png(table)
        with open(os.path.join(out, sid + ".png"), "wb") as f:
            f.write(png)
        stocks.append({
            "id": sid, "name": name, "maker": maker, "iso": iso, "kind": kind,
            "film": film, "paper": None if scan else paper, "scan_film": scan,
            "stops": stops, "gain": round(float(gain), 4),
            "grain": grain, "chip": chip(table), "blurb": BLURB.get(sid, ""),
            "file": "/film/" + sid + ".png", "bytes": len(png),
            "sha256": hashlib.sha256(png).hexdigest(),
        })
        print("%-12s %-26s %-22s stops=%.2f gain=%.2f  %.1fs  %.1f KB" % (
            sid, film, "(直接扫描)" if scan else paper, stops, gain, time.time() - t0, len(png) / 1024))

    if only:
        # 只重烤几种时,合并回已有的清单
        old_path = os.path.join(out, "luts.json")
        if not os.path.exists(old_path):
            old_path = os.path.join(OUT, "luts.json")
        with open(old_path, encoding="utf-8") as f:
            old = json.load(f)
        merged = {s["id"]: s for s in old["stocks"]}
        for s in stocks:
            merged[s["id"]] = s
        stocks = [merged[k] for k, *_ in STOCKS if k in merged]

    meta = {
        "schema": 1, "n": N, "k": K, "input": "sRGB", "output": "sRGB",
        "engine": {"name": "spektrafilm", "version": version, "commit": commit,
                   "url": "https://github.com/andreavolpato/spektrafilm", "license": "CC BY-SA 4.0"},
        "stocks": stocks,
    }
    # 清单与 LUT 放在一起,拷进 web/film/ 后再拷一份到 tools/film_luts.json 给 build_postcards.py 读
    with open(os.path.join(out, "luts.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
        f.write("\n")

    # 许可原文原样拷贝(与仓库根目录那份逐字节相同,spektrafilm 自己也是这么打包的)
    with open(os.path.join(repo, "SPEKTRAFILM_LICENSE.txt"), "rb") as f:
        lic = f.read()
    with open(os.path.join(out, "LICENSE.txt"), "wb") as f:
        f.write(lic)
    packed = os.path.join(src, "spektrafilm", "data", "license", "SPEKTRAFILM_LICENSE.txt")
    same = os.path.exists(packed) and open(packed, "rb").read() == lic

    changelog = """spektrafilm LUTs - CHANGELOG
===========================

本目录的 *.png 是从 spektrafilm 的胶片档案派生出来的 3D 查找表(LUT),
许可沿用 CC BY-SA 4.0,署名与许可见同目录的 LICENSE.txt。

    spektrafilm by Andrea Volpato
    https://github.com/andreavolpato/spektrafilm
    Licensed CC BY-SA 4.0
    Modified by 楠萍 (nanping.kdns.fr) - 见下

改动(相对于原胶片档案):
  - 引擎:spektrafilm {ver}{cmt}
  - 每种胶片用 tools/bake_film_luts.py(本站仓库)在 sRGB 输入 → sRGB 输出下取样成 33×33×33 的 LUT,
    不再是完整的光谱模型;颗粒、光晕、扩散等空间效果没有烤进去(查找表装不下逐点以外的效果)。
  - 输入端加了线性增益,让源白点落在胶片中灰以上若干档(负片 3.25 档,电影负片与反转片 3.5 档),
    否则白色只有 0.82,画面发灰。每种胶片的档数与增益记在 tools/film_luts.json 里。
  - 反转片(Ektachrome / Velvia / Kodachrome)走"直接扫描胶片"的路径,不经过相纸。
  - LUT 量化成 8 位,打包成 6×6 块、每块 33×33 像素的 PNG(198×198):块号 = 蓝,块内 x = 红、y = 绿。

胶片与相纸的名称是其各自所有者的商标,这里只用来说明所模拟的胶片;
本站与 Kodak、Fujifilm 没有关系,也未获其认可。
""".format(ver=version or "?", cmt=" (commit " + commit[:12] + ")" if commit else "")
    with open(os.path.join(out, "CHANGELOG.txt"), "w", encoding="utf-8", newline="\n") as f:
        f.write(changelog)

    total = sum(s["bytes"] for s in stocks)
    print("写出 %d 种 LUT,共 %.0f KB → %s(清单 luts.json;许可两份%s)" % (
        len(stocks), total / 1024, out, "一致" if same else "不一致(!!)"))
    if os.path.normcase(out) != os.path.normcase(OUT):
        print("拷进站点: *.png LICENSE.txt CHANGELOG.txt → web/film/,luts.json → tools/film_luts.json")


if __name__ == "__main__":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    main(sys.argv)
