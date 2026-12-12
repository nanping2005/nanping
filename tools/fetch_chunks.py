# -*- coding: utf-8 -*-
"""分块并行下载:大文件用 Range 一块一块取,避免单次连接被中途掐断(约 1.7MB 上限)。
   已下好的分块会跳过,中断后重跑可续;全部到齐后按顺序拼接。
   用法: python -I tools/fetch_chunks.py
"""
import json, os, shutil, subprocess, urllib.parse
from concurrent.futures import ThreadPoolExecutor

WEB = r"E:\wed\web"
BASE = "https://funny-trifle-45b2fc.netlify.app"
CHUNK = 1024 * 1024
WORKERS = 8


def want_len(url):
    r = subprocess.run(["curl.exe", "-s", "-I", "--max-time", "60", url], capture_output=True, text=True)
    for line in r.stdout.splitlines():
        if line.lower().startswith("content-length:"):
            return int(line.split(":", 1)[1].strip())
    return None


def fetch_one(url, parts, idx, start, end):
    path = os.path.join(parts, f"{idx:05d}.part")
    if os.path.exists(path) and os.path.getsize(path) == end - start + 1:
        return
    pos = start
    with open(path, "wb") as f:
        while pos <= end:
            r = subprocess.run(["curl.exe", "-s", "--max-time", "300", "-r", f"{pos}-{end}", url], capture_output=True)
            if r.returncode != 0 or not r.stdout:
                raise RuntimeError(f"range {pos}-{end} failed")
            take = r.stdout[: end - pos + 1]
            f.write(take)
            pos += len(take)


def fetch_chunks(url, out, total):
    parts = out + ".parts"
    os.makedirs(parts, exist_ok=True)
    ranges = [(s, min(s + CHUNK - 1, total - 1)) for s in range(0, total, CHUNK)]
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(lambda a: fetch_one(url, parts, a[0], a[1][0], a[1][1]), enumerate(ranges)))
    tmp = out + ".tmp"
    with open(tmp, "wb") as w:
        for i in range(len(ranges)):
            with open(os.path.join(parts, f"{i:05d}.part"), "rb") as f:
                shutil.copyfileobj(f, w)
    os.replace(tmp, out)
    shutil.rmtree(parts, ignore_errors=True)


here = os.path.dirname(os.path.abspath(__file__))
bad_path = os.path.join(here, "..", ".tmp-dbg", "bad_music.json")
tracks = json.load(open(os.path.join(WEB, "music", "music.json"), encoding="utf-8"))
names = [b["name"] for b in json.load(open(bad_path, encoding="utf-8"))] if os.path.exists(bad_path) else [t["file"] for t in tracks]
for name in names:
    url = BASE + "/music/" + urllib.parse.quote(name)
    out = os.path.join(WEB, "music", name)
    total = want_len(url)
    have = os.path.getsize(out) if os.path.exists(out) else 0
    if total is not None and have == total:
        print("skip", name[:40].encode("ascii", "replace").decode(), flush=True)
        continue
    print("fetch", name[:40].encode("ascii", "replace").decode(), f"{total / 1048576:.1f}MB", f"{len(range(0, total, CHUNK))} 块 × {WORKERS} 并行", flush=True)
    fetch_chunks(url, out, total)
    print("  done", round(os.path.getsize(out) / 1048576, 1), "MB", flush=True)
print("all done")
