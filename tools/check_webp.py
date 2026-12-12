# -*- coding: utf-8 -*-
"""检查 img/p 下 WebP 的真实像素(读 VP8X 头)。"""
import os, sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
P = r"E:\wed\web\img\p"

def webp_size(p):
    with open(p, "rb") as f:
        d = f.read(64)
    if d[:4] != b"RIFF" or d[8:12] != b"WEBP":
        return None
    t = d[12:16]
    if t == b"VP8X":
        w = int.from_bytes(d[24:27], "little") + 1
        h = int.from_bytes(d[27:30], "little") + 1
        return w, h
    return "chunk:" + t.decode("latin1")

for n in ("lake-mirror-1400.webp", "lake-mirror-800.webp", "bluehour-tianzhu-1400.webp",
          "bluehour-tianzhu-800.webp", "moon-mist-1400.webp", "mist-peaks-1400.webp"):
    p = os.path.join(P, n)
    print(f"{n:34s} {os.path.getsize(p)//1024:5d} KB  {webp_size(p)}")
